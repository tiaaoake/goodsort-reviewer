import fs from "node:fs/promises";
import path from "node:path";
import {
  ArtifactType,
  IssueChangeClass,
  IssueSeverity,
  PipelineStatus,
  Prisma,
  PromptName,
  RevisionPromptType,
  RunDecision,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { ensureRunDir } from "@/lib/storage";
import { capturePagePair } from "@/lib/analysis/screenshotService";
import { buildSectionMap } from "@/lib/analysis/extractService";
import { compareSectionMaps } from "@/lib/analysis/diffService";
import { runEvaluator } from "@/lib/analysis/evaluateService";
import { buildRevisionPromptFromEvaluation } from "@/lib/analysis/revisionPromptService";

export async function executeRunPipeline(runId: string): Promise<void> {
  const run = await prisma.run.findUnique({
    where: { id: runId },
    include: { project: true },
  });
  if (!run) throw new Error("Run not found");

  const { project } = run;
  const runDir = await ensureRunDir(project.id, run.id);

  await prisma.run.update({
    where: { id: runId },
    data: { pipelineStatus: PipelineStatus.capturing, errorMessage: null },
  });

  try {
    const original = await capturePagePair(runDir, "original", project.originalUrl);
    const candidate = await capturePagePair(runDir, "candidate", run.candidateUrl);

    const htmlOriginalAbs = path.join(process.cwd(), original.htmlRelative);
    const htmlCandidateAbs = path.join(process.cwd(), candidate.htmlRelative);

    const htmlO = await fs.readFile(htmlOriginalAbs, "utf8");
    const htmlC = await fs.readFile(htmlCandidateAbs, "utf8");
    const mapO = buildSectionMap(htmlO, "original");
    const mapC = buildSectionMap(htmlC, "candidate");
    const diff = compareSectionMaps(mapO, mapC);

    const sectionMapPath = path.join(runDir, "section_map.json");
    await fs.writeFile(
      sectionMapPath,
      JSON.stringify({ original: mapO, candidate: mapC }, null, 2),
      "utf8"
    );

    const textOPath = path.join(runDir, "extracted_original.txt");
    const textCPath = path.join(runDir, "extracted_candidate.txt");
    await fs.writeFile(textOPath, mapO.visibleTextSample.slice(0, 120_000), "utf8");
    await fs.writeFile(textCPath, mapC.visibleTextSample.slice(0, 120_000), "utf8");

    const diffPath = path.join(runDir, "diff_signals.json");
    await fs.writeFile(diffPath, JSON.stringify(diff, null, 2), "utf8");

    const rel = (p: string) => path.relative(process.cwd(), p);

    const artifactRows: Prisma.ArtifactCreateManyInput[] = [
      {
        runId,
        type: ArtifactType.desktop_screenshot_original,
        path: original.desktopRelative,
        metadataJson: JSON.stringify({ url_role: "original" }),
      },
      {
        runId,
        type: ArtifactType.desktop_screenshot_candidate,
        path: candidate.desktopRelative,
        metadataJson: JSON.stringify({ url_role: "candidate" }),
      },
      {
        runId,
        type: ArtifactType.mobile_screenshot_original,
        path: original.mobileRelative,
        metadataJson: JSON.stringify({ url_role: "original" }),
      },
      {
        runId,
        type: ArtifactType.mobile_screenshot_candidate,
        path: candidate.mobileRelative,
        metadataJson: JSON.stringify({ url_role: "candidate" }),
      },
      {
        runId,
        type: ArtifactType.html_snapshot_original,
        path: original.htmlRelative,
        metadataJson: JSON.stringify({ url_role: "original" }),
      },
      {
        runId,
        type: ArtifactType.html_snapshot_candidate,
        path: candidate.htmlRelative,
        metadataJson: JSON.stringify({ url_role: "candidate" }),
      },
      {
        runId,
        type: ArtifactType.section_map,
        path: rel(sectionMapPath),
        metadataJson: null,
      },
      {
        runId,
        type: ArtifactType.extracted_text_original,
        path: rel(textOPath),
        metadataJson: null,
      },
      {
        runId,
        type: ArtifactType.extracted_text_candidate,
        path: rel(textCPath),
        metadataJson: null,
      },
      {
        runId,
        type: ArtifactType.diff_signals,
        path: rel(diffPath),
        metadataJson: null,
      },
    ];

    await prisma.artifact.createMany({ data: artifactRows });

    await prisma.run.update({
      where: { id: runId },
      data: { pipelineStatus: PipelineStatus.evaluating },
    });

    const evaluatorVersion = await prisma.promptVersion.findFirst({
      where: { promptName: PromptName.evaluator_prompt, active: true },
    });
    if (!evaluatorVersion) {
      throw new Error("No active evaluator_prompt in Prompt Registry");
    }

    const evalResult = await runEvaluator({
      businessName: project.businessName,
      industry: project.industry,
      location: project.location,
      packageTier: project.packageTier,
      notes: project.notes,
      originalUrl: project.originalUrl,
      candidateUrl: run.candidateUrl,
      originalSectionMap: mapO,
      candidateSectionMap: mapC,
      diffSignals: diff,
      evaluatorSystemPrompt: evaluatorVersion.promptText,
      desktopOriginalPath: path.join(process.cwd(), original.desktopRelative),
      desktopCandidatePath: path.join(process.cwd(), candidate.desktopRelative),
      mobileOriginalPath: path.join(process.cwd(), original.mobileRelative),
      mobileCandidatePath: path.join(process.cwd(), candidate.mobileRelative),
    });

    const evaluation = evalResult.evaluation;
    const evalPath = path.join(runDir, "evaluation.json");
    let rawModel: unknown = {};
    try {
      rawModel = JSON.parse(evalResult.rawText || "{}");
    } catch {
      rawModel = { parse_error: true, raw: evalResult.rawText };
    }
    const evaluationPayload = {
      ...evaluation,
      _reconciliation: evalResult.reconciliation,
      _raw_model: rawModel,
    };
    await fs.writeFile(evalPath, JSON.stringify(evaluationPayload, null, 2), "utf8");

    await prisma.artifact.create({
      data: {
        runId,
        type: ArtifactType.evaluation_json,
        path: rel(evalPath),
        metadataJson: JSON.stringify({ reconciliation: evalResult.reconciliation }),
      },
    });

    const decision =
      evaluation.decision === "send"
        ? RunDecision.send
        : evaluation.decision === "discard"
          ? RunDecision.discard
          : RunDecision.revise;

    await prisma.$transaction(async (tx) => {
      await tx.scorecard.create({
        data: {
          runId,
          brandCloseness: evaluation.rubric.brand_closeness,
          visualUplift: evaluation.rubric.visual_uplift,
          mobileUsability: evaluation.rubric.mobile_usability,
          informationHierarchy: evaluation.rubric.information_hierarchy,
          ctaClarity: evaluation.rubric.cta_clarity,
          trustCredibility: evaluation.rubric.trust_credibility,
          contentPlausibility: evaluation.rubric.content_plausibility,
          localServiceRelevance: evaluation.rubric.local_service_relevance,
          sectionConsistency: evaluation.rubric.section_consistency,
          overDesignRisk: evaluation.rubric.over_design_risk,
          prospectSendReadiness: evaluation.rubric.prospect_send_readiness,
          overallScore: evaluation.overall_score,
        },
      });

      if (evaluation.issues.length > 0) {
        await tx.issue.createMany({
          data: evaluation.issues.map((i) => ({
            runId,
            issueKey: i.id,
            pageName: i.page,
            sectionName: i.section,
            severity:
              i.severity === "critical"
                ? IssueSeverity.critical
                : i.severity === "major"
                  ? IssueSeverity.major
                  : IssueSeverity.minor,
            category: i.category,
            problem: i.problem,
            evidence: i.evidence,
            fixInstruction: i.fix_instruction,
            changeClass:
              i.change_class === "keep"
                ? IssueChangeClass.keep
                : i.change_class === "ignore"
                  ? IssueChangeClass.ignore
                  : IssueChangeClass.revise,
            doNotChangeJson: JSON.stringify(i.do_not_change),
          })),
        });
      }

      const promptText = buildRevisionPromptFromEvaluation(evaluation);
      await tx.revisionPrompt.create({
        data: {
          runId,
          promptText,
          promptType: RevisionPromptType.auto_generated,
        },
      });

      await tx.run.update({
        where: { id: runId },
        data: {
          pipelineStatus: PipelineStatus.complete,
          decision,
          prospectSafe: evaluation.prospect_safe,
          overallScore: evaluation.overall_score,
          reconciliationJson: JSON.stringify(evalResult.reconciliation),
        },
      });
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await prisma.run.update({
      where: { id: runId },
      data: {
        pipelineStatus: PipelineStatus.failed,
        errorMessage: msg,
      },
    });
    throw e;
  }
}
