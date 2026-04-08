import type { EvaluationV1 } from "@/lib/evaluation-schema";

/** Prefer model draft; optionally tighten from structured issues */
export function buildRevisionPromptFromEvaluation(evaluation: EvaluationV1): string {
  return evaluation.revision_prompt_draft.trim();
}
