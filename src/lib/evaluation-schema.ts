import { z } from "zod";

export const issueSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  page: z.string(),
  section: z.string(),
  severity: z.enum(["critical", "major", "minor"]),
  category: z.string(),
  problem: z.string(),
  evidence: z.string(),
  fix_instruction: z.string(),
  do_not_change: z.array(z.string()),
  change_class: z.enum(["keep", "ignore", "revise"]),
});

export const evaluationV1Schema = z.object({
  schema_version: z.literal("1.0"),
  decision: z.enum(["send", "revise", "discard"]),
  prospect_safe: z.boolean(),
  overall_score: z.number().min(1).max(5),
  rubric: z.object({
    brand_closeness: z.number().int().min(1).max(5),
    visual_uplift: z.number().int().min(1).max(5),
    mobile_usability: z.number().int().min(1).max(5),
    information_hierarchy: z.number().int().min(1).max(5),
    cta_clarity: z.number().int().min(1).max(5),
    trust_credibility: z.number().int().min(1).max(5),
    content_plausibility: z.number().int().min(1).max(5),
    local_service_relevance: z.number().int().min(1).max(5),
    section_consistency: z.number().int().min(1).max(5),
    over_design_risk: z.number().int().min(1).max(5),
    prospect_send_readiness: z.number().int().min(1).max(5),
  }),
  top_strengths: z.array(z.string().min(1)).max(7),
  issues: z.array(issueSchema),
  change_classification_summary: z.object({
    keep: z.array(z.string()),
    ignore: z.array(z.string()),
    revise: z.array(z.string()),
  }),
  recommended_next_action: z.string().min(1),
  revision_prompt_draft: z.string().min(1),
});

export type EvaluationV1 = z.infer<typeof evaluationV1Schema>;
