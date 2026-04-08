import { evaluationV1Schema, type EvaluationV1 } from "@/lib/evaluation-schema";

const RUBRIC_KEYS = [
  "brand_closeness",
  "visual_uplift",
  "mobile_usability",
  "information_hierarchy",
  "cta_clarity",
  "trust_credibility",
  "content_plausibility",
  "local_service_relevance",
  "section_consistency",
  "over_design_risk",
  "prospect_send_readiness",
] as const;

/** Pull a JSON object from model output (markdown fences, leading prose). */
export function extractJsonObjectFromText(text: string): string {
  const trimmed = text.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)```/m.exec(trimmed);
  if (fence?.[1]) {
    return fence[1].trim();
  }
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * Prefer nested { evaluation | result | data | output: {...} } when it carries real payload
 * (models often omit `decision` on the wrapper).
 */
export function unwrapEvaluationRoot(parsed: unknown): Record<string, unknown> {
  if (!isRecord(parsed)) {
    return {};
  }
  for (const key of ["evaluation", "result", "data", "output"]) {
    const inner = parsed[key];
    if (!isRecord(inner)) continue;
    const hasPayload =
      "rubric" in inner ||
      "issues" in inner ||
      typeof inner.decision === "string" ||
      typeof inner.revision_prompt_draft === "string";
    if (hasPayload) {
      return inner;
    }
  }
  return parsed;
}

function clampInt(n: number): number {
  return Math.min(5, Math.max(1, Math.round(n)));
}

/** Ensure issue id matches /^[a-z0-9][a-z0-9-]{0,63}$/ */
function slugIssueId(raw: string, fallback: string): string {
  const t = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (/^[a-z0-9][a-z0-9-]{0,63}$/.test(t)) return t;
  return fallback;
}

function defaultRubricObject(): Record<string, number> {
  return Object.fromEntries(RUBRIC_KEYS.map((k) => [k, 3])) as Record<string, number>;
}

/** Best-effort fixes before Zod (string issues, wrong types, missing rubric keys). */
export function normalizeEvaluationShape(raw: Record<string, unknown>): Record<string, unknown> {
  const o = { ...raw };

  if (typeof o.decision === "string") {
    const d = o.decision.toLowerCase().trim();
    if (d === "send" || d === "revise" || d === "discard") {
      o.decision = d;
    } else if (/discard|reject|no-go/.test(d)) {
      o.decision = "discard";
    } else if (/send|approve|ship|ok|pass/.test(d)) {
      o.decision = "send";
    } else {
      o.decision = "revise";
    }
  } else {
    o.decision = "revise";
  }

  if (o.schema_version == null) {
    o.schema_version = "1.0";
  }

  if (typeof o.prospect_safe !== "boolean") {
    o.prospect_safe = o.decision === "send";
  }

  const rubricIn = o.rubric;
  const rubric: Record<string, number> = {};
  if (isRecord(rubricIn)) {
    for (const k of RUBRIC_KEYS) {
      const v = rubricIn[k];
      if (typeof v === "number" && !Number.isNaN(v)) {
        rubric[k] = clampInt(v);
      } else {
        rubric[k] = 3;
      }
    }
  } else {
    Object.assign(rubric, defaultRubricObject());
  }
  o.rubric = rubric;

  if (Array.isArray(o.top_strengths)) {
    o.top_strengths = o.top_strengths
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .slice(0, 7);
  } else {
    o.top_strengths = [];
  }

  if (Array.isArray(o.issues)) {
    o.issues = o.issues.map((item, i) => {
      if (typeof item === "string") {
        const slug = `issue-${i + 1}`;
        return {
          id: slug,
          page: "home",
          section: "general",
          severity: "minor" as const,
          category: "general",
          problem: item,
          evidence: "From evaluator output (coerced from string).",
          fix_instruction: "Review and address this point while preserving what already works.",
          do_not_change: [] as string[],
          change_class: "revise" as const,
        };
      }
      if (isRecord(item)) {
        const sev = item.severity;
        const severity =
          sev === "critical" || sev === "major" || sev === "minor" ? sev : "minor";
        const cc = item.change_class;
        const change_class =
          cc === "keep" || cc === "ignore" || cc === "revise" ? cc : "revise";
        return {
          id: slugIssueId(
            typeof item.id === "string" && item.id ? item.id : `issue-${i + 1}`,
            `issue-${i + 1}`
          ),
          page: typeof item.page === "string" ? item.page : "home",
          section: typeof item.section === "string" ? item.section : "general",
          severity,
          category: typeof item.category === "string" ? item.category : "general",
          problem: typeof item.problem === "string" ? item.problem : "Unspecified issue",
          evidence: typeof item.evidence === "string" ? item.evidence : "",
          fix_instruction:
            typeof item.fix_instruction === "string" ? item.fix_instruction : "Review and fix.",
          do_not_change: Array.isArray(item.do_not_change)
            ? (item.do_not_change as unknown[]).filter((x): x is string => typeof x === "string")
            : [],
          change_class,
        };
      }
      const fallback = `issue-${i + 1}`;
      return {
        id: fallback,
        page: "home",
        section: "general",
        severity: "minor" as const,
        category: "general",
        problem:
          typeof item === "number" || typeof item === "boolean"
            ? String(item)
            : JSON.stringify(item).slice(0, 2000),
        evidence: "Coerced from non-object issue entry.",
        fix_instruction: "Review and fix.",
        do_not_change: [] as string[],
        change_class: "revise" as const,
      };
    });
  } else {
    o.issues = [];
  }

  const ccs = o.change_classification_summary;
  if (typeof ccs === "string") {
    try {
      const p = JSON.parse(ccs) as unknown;
      if (isRecord(p) && Array.isArray(p.keep) && Array.isArray(p.ignore) && Array.isArray(p.revise)) {
        o.change_classification_summary = p;
      } else {
        o.change_classification_summary = { keep: [], ignore: [], revise: [ccs] };
      }
    } catch {
      o.change_classification_summary = { keep: [], ignore: [], revise: [ccs] };
    }
  } else if (!isRecord(ccs) || !Array.isArray((ccs as { keep?: unknown }).keep)) {
    const rec = isRecord(ccs) ? ccs : {};
    o.change_classification_summary = {
      keep: Array.isArray(rec.keep) ? rec.keep.filter((x): x is string => typeof x === "string") : [],
      ignore: Array.isArray(rec.ignore)
        ? rec.ignore.filter((x): x is string => typeof x === "string")
        : [],
      revise: Array.isArray(rec.revise)
        ? rec.revise.filter((x): x is string => typeof x === "string")
        : [],
    };
  }

  if (typeof o.recommended_next_action !== "string" || !o.recommended_next_action.trim()) {
    o.recommended_next_action =
      o.decision === "send"
        ? "Ship for outreach when ready."
        : "Iterate on the candidate in Lovable using the revision prompt.";
  }

  if (typeof o.revision_prompt_draft !== "string" || !o.revision_prompt_draft.trim()) {
    o.revision_prompt_draft =
      "Keep:\n- Current layout and structure that work\n\nFix:\n- Issues listed above\n\nDo not change:\n- Business facts unless verified\n\nConstraints:\n- No invented testimonials; keep copy prospect-safe.";
  }

  let sum = 0;
  for (const k of RUBRIC_KEYS) {
    sum += rubric[k] ?? 3;
  }
  const avg = sum / RUBRIC_KEYS.length;
  if (typeof o.overall_score !== "number" || Number.isNaN(o.overall_score)) {
    o.overall_score = Math.round(avg * 100) / 100;
  } else {
    o.overall_score = Math.min(5, Math.max(1, o.overall_score));
  }

  return o;
}

function buildMinimalEvaluationV1(warningsJoined: string): EvaluationV1 {
  const rubric = defaultRubricObject() as unknown as EvaluationV1["rubric"];
  return {
    schema_version: "1.0",
    decision: "revise",
    prospect_safe: false,
    overall_score: 3,
    rubric,
    top_strengths: ["Evaluator returned malformed JSON; review manually or adjust the evaluator prompt."],
    issues: [
      {
        id: "parse-01",
        page: "home",
        section: "pipeline",
        severity: "major",
        category: "structured_output",
        problem: "The model did not return valid evaluation JSON matching the app schema.",
        evidence: warningsJoined.slice(0, 1500),
        fix_instruction:
          "Tighten the active evaluator prompt in Prompt Registry, or switch OPENAI_EVAL_MODEL to a stronger JSON-capable model, then re-run.",
        do_not_change: [],
        change_class: "revise",
      },
    ],
    change_classification_summary: {
      keep: [],
      ignore: [],
      revise: ["Fix evaluator JSON structure"],
    },
    recommended_next_action:
      "Re-run analysis after updating the evaluator prompt, or inspect raw model output in the evaluation artifact.",
    revision_prompt_draft:
      "Keep:\n- What already works in the candidate\n\nFix:\n- Issues found during manual review\n\nDo not change:\n- Verified business facts\n\nConstraints:\n- Prospect-safe copy only",
  };
}

export type ParseEvaluationV1Result = {
  data: EvaluationV1;
  coerced: boolean;
  /** Human-readable notes (schema coercion, or emergency fallback) */
  warnings: string[];
};

/**
 * Parse model output into a valid EvaluationV1. Never throws; uses emergency defaults if needed.
 */
export function parseEvaluationV1FromRawText(rawText: string): ParseEvaluationV1Result {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonObjectFromText(rawText));
  } catch (e) {
    warnings.push(`JSON.parse failed: ${e instanceof Error ? e.message : String(e)}`);
    return {
      data: buildMinimalEvaluationV1(warnings.join(" ")),
      coerced: true,
      warnings,
    };
  }

  const unwrapped = unwrapEvaluationRoot(parsed);
  const normalized = normalizeEvaluationShape(unwrapped);
  const first = evaluationV1Schema.safeParse(normalized);
  if (first.success) {
    return { data: first.data, coerced: false, warnings: [] };
  }
  warnings.push(first.error.message);
  return {
    data: buildMinimalEvaluationV1(warnings.join("\n")),
    coerced: true,
    warnings,
  };
}
