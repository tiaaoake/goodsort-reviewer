import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { ArtifactType } from "@prisma/client";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const run = await prisma.run.findUnique({
    where: { id },
    include: {
      project: true,
      scorecard: true,
      issues: true,
      revisionPrompts: true,
      artifacts: true,
    },
  });
  if (!run) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const evalArt = run.artifacts.find((a) => a.type === ArtifactType.evaluation_json);
  let evaluation: unknown = null;
  if (evalArt) {
    try {
      const raw = await fs.readFile(path.join(process.cwd(), evalArt.path), "utf8");
      evaluation = JSON.parse(raw);
    } catch {
      evaluation = { error: "Could not read evaluation file" };
    }
  }

  const payload = {
    run: {
      id: run.id,
      runNumber: run.runNumber,
      candidateUrl: run.candidateUrl,
      decision: run.decision,
      prospectSafe: run.prospectSafe,
      overallScore: run.overallScore,
      pipelineStatus: run.pipelineStatus,
      createdAt: run.createdAt,
      reconciliation: run.reconciliationJson
        ? (() => {
            try {
              return JSON.parse(run.reconciliationJson);
            } catch {
              return run.reconciliationJson;
            }
          })()
        : null,
    },
    project: {
      id: run.project.id,
      businessName: run.project.businessName,
      originalUrl: run.project.originalUrl,
    },
    scorecard: run.scorecard,
    issues: run.issues,
    revisionPrompts: run.revisionPrompts,
    evaluation,
  };

  return NextResponse.json(payload, {
    headers: {
      "Content-Disposition": `attachment; filename="run-${run.runNumber}-export.json"`,
    },
  });
}
