import fs from "node:fs/promises";
import OpenAI from "openai";
import { type EvaluationV1 } from "@/lib/evaluation-schema";
import { RUBRIC_WEIGHTS, MIN_SEND_OVERALL } from "@/lib/config/thresholds";
import type { DiffSignals } from "@/lib/analysis/diffService";
import type { SectionMap } from "@/lib/analysis/extractService";
import { parseEvaluationV1FromRawText } from "@/lib/analysis/evaluationParse";

function weightedOverall(r: EvaluationV1["rubric"]): number {
  const w = RUBRIC_WEIGHTS;
  let sum = 0;
  sum += r.brand_closeness * w.brand_closeness;
  sum += r.visual_uplift * w.visual_uplift;
  sum += r.mobile_usability * w.mobile_usability;
  sum += r.information_hierarchy * w.information_hierarchy;
  sum += r.cta_clarity * w.cta_clarity;
  sum += r.trust_credibility * w.trust_credibility;
  sum += r.content_plausibility * w.content_plausibility;
  sum += r.local_service_relevance * w.local_service_relevance;
  sum += r.section_consistency * w.section_consistency;
  sum += r.over_design_risk * w.over_design_risk;
  sum += r.prospect_send_readiness * w.prospect_send_readiness;
  return Math.round(sum * 100) / 100;
}

export type EvaluationContext = {
  businessName: string;
  industry: string | null;
  location: string | null;
  packageTier: string | null;
  notes: string | null;
  originalUrl: string;
  candidateUrl: string;
  originalSectionMap: SectionMap;
  candidateSectionMap: SectionMap;
  diffSignals: DiffSignals;
  evaluatorSystemPrompt: string;
  desktopOriginalPath: string;
  desktopCandidatePath: string;
  mobileOriginalPath: string;
  mobileCandidatePath: string;
};

export type ReconciliationResult = {
  overridden: boolean;
  reasons: string[];
};

function reconcile(
  evaluation: EvaluationV1,
  parseNotes: string[]
): { evaluation: EvaluationV1; reconciliation: ReconciliationResult } {
  const reasons: string[] = [...parseNotes];
  let ev = { ...evaluation };
  const hasCritical = ev.issues.some((i) => i.severity === "critical");

  if (hasCritical) {
    if (ev.prospect_safe) {
      ev = { ...ev, prospect_safe: false };
      reasons.push("Forced prospect_safe=false due to critical issue(s).");
    }
    if (ev.decision === "send") {
      ev = { ...ev, decision: "revise" };
      reasons.push("Forced decision=revise due to critical issue(s).");
    }
  }

  const computed = weightedOverall(ev.rubric);
  ev = {
    ...ev,
    overall_score: computed,
  };

  if (ev.decision === "send" && computed < MIN_SEND_OVERALL) {
    ev = { ...ev, decision: "revise", prospect_safe: false };
    reasons.push(`Forced decision=revise: overall ${computed} < ${MIN_SEND_OVERALL}.`);
  }

  return {
    evaluation: ev,
    reconciliation: {
      overridden: reasons.length > 0,
      reasons,
    },
  };
}

async function fileToDataUrl(absPath: string): Promise<string> {
  const buf = await fs.readFile(absPath);
  const b64 = buf.toString("base64");
  return `data:image/png;base64,${b64}`;
}

const JSON_SHAPE_REMINDER = `You MUST respond with one JSON object only (no markdown fences). Required keys:
- schema_version: "1.0"
- decision: "send" | "revise" | "discard"
- prospect_safe: boolean
- overall_score: number between 1 and 5
- rubric: object with integer 1-5 for each of: brand_closeness, visual_uplift, mobile_usability, information_hierarchy, cta_clarity, trust_credibility, content_plausibility, local_service_relevance, section_consistency, over_design_risk, prospect_send_readiness
- top_strengths: array of strings (max 7)
- issues: array of objects (NOT strings). Each issue: id, page, section, severity (critical|major|minor), category, problem, evidence, fix_instruction, do_not_change (string array), change_class (keep|ignore|revise)
- change_classification_summary: object { "keep": string[], "ignore": string[], "revise": string[] } (NOT a single string)
- recommended_next_action: string
- revision_prompt_draft: string`;

async function repairEvaluationJson(args: {
  client: OpenAI;
  model: string;
  brokenRaw: string;
  validationError: string;
}): Promise<string> {
  const { client, model, brokenRaw, validationError } = args;
  const res = await client.chat.completions.create({
    model,
    response_format: { type: "json_object" },
    max_tokens: 8192,
    temperature: 0.1,
    messages: [
      {
        role: "system",
        content: `You convert broken evaluator output into valid JSON. ${JSON_SHAPE_REMINDER}
Output only the JSON object, no markdown.`,
      },
      {
        role: "user",
        content: `Fix this output. Validation notes:\n${validationError.slice(0, 12_000)}\n\nBroken content:\n${brokenRaw.slice(0, 100_000)}`,
      },
    ],
  });
  return res.choices[0]?.message?.content ?? "";
}

function formatParseWarnings(warnings: string[], coerced: boolean): string[] {
  const out: string[] = [];
  if (coerced && warnings.length > 0) {
    out.push(
      `Parse/coercion: output was adjusted to match schema (${warnings.length} note(s); see evaluation issue "structured_output" if fallback was used).`
    );
    const short = warnings[0];
    if (short && short.length < 400) {
      out.push(`Parse detail: ${short}`);
    }
  }
  return out;
}

export async function runEvaluator(
  ctx: EvaluationContext
): Promise<{ evaluation: EvaluationV1; reconciliation: ReconciliationResult; rawText: string }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set");
  }
  const model = process.env.OPENAI_EVAL_MODEL ?? "gpt-4o";
  const client = new OpenAI({ apiKey });

  const userContext = JSON.stringify(
    {
      business: {
        name: ctx.businessName,
        industry: ctx.industry,
        location: ctx.location,
        packageTier: ctx.packageTier,
        notes: ctx.notes,
      },
      urls: { original: ctx.originalUrl, candidate: ctx.candidateUrl },
      diff_signals: ctx.diffSignals,
      section_map_original: {
        headings: ctx.originalSectionMap.headings,
        sections: ctx.originalSectionMap.sections.slice(0, 30),
      },
      section_map_candidate: {
        headings: ctx.candidateSectionMap.headings,
        sections: ctx.candidateSectionMap.sections.slice(0, 30),
      },
    },
    null,
    2
  );

  const [d0, d1, m0, m1] = await Promise.all([
    fileToDataUrl(ctx.desktopOriginalPath),
    fileToDataUrl(ctx.desktopCandidatePath),
    fileToDataUrl(ctx.mobileOriginalPath),
    fileToDataUrl(ctx.mobileCandidatePath),
  ]);

  const systemPrompt = `${ctx.evaluatorSystemPrompt}\n\n${JSON_SHAPE_REMINDER}`;

  const response = await client.chat.completions.create({
    model,
    response_format: { type: "json_object" },
    max_tokens: 8192,
    temperature: 0.3,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Analyze original vs redesigned site for prospect-safe cold outreach.\n\nContext JSON:\n${userContext}\n\nImages in order: (1) original desktop full page (2) candidate desktop full page (3) original mobile (4) candidate mobile.\n\nReturn one JSON object exactly as specified in the system message.`,
          },
          { type: "image_url", image_url: { url: d0 } },
          { type: "image_url", image_url: { url: d1 } },
          { type: "image_url", image_url: { url: m0 } },
          { type: "image_url", image_url: { url: m1 } },
        ],
      },
    ],
  });

  let rawText = response.choices[0]?.message?.content ?? "";
  if (!rawText.trim()) {
    throw new Error("Evaluator returned empty content");
  }

  let parsed = parseEvaluationV1FromRawText(rawText);

  if (parsed.coerced) {
    const repaired = await repairEvaluationJson({
      client,
      model,
      brokenRaw: rawText,
      validationError: parsed.warnings.join("\n"),
    });
    if (repaired.trim()) {
      const second = parseEvaluationV1FromRawText(repaired);
      const secondIsBetter =
        !second.coerced ||
        (parsed.data.issues[0]?.id === "parse-01" && second.data.issues[0]?.id !== "parse-01");
      if (secondIsBetter) {
        parsed = second;
        rawText = repaired;
      }
    }
  }

  const parseNotes = formatParseWarnings(parsed.warnings, parsed.coerced);
  const { evaluation, reconciliation } = reconcile(parsed.data, parseNotes);

  return { evaluation, reconciliation, rawText };
}
