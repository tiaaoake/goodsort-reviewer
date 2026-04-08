/** Minimum overall score (1–5) to allow "send" without other overrides */
export const MIN_SEND_OVERALL = 3.8;

/** If any critical issue exists, prospect_safe is forced false and decision leans revise/discard */
export const CRITICAL_FORCES_NOT_SAFE = true;

/** Weights for computing overall_score from rubric (sum should be 1) */
export const RUBRIC_WEIGHTS = {
  brand_closeness: 0.12,
  visual_uplift: 0.08,
  mobile_usability: 0.12,
  information_hierarchy: 0.1,
  cta_clarity: 0.12,
  trust_credibility: 0.12,
  content_plausibility: 0.1,
  local_service_relevance: 0.08,
  section_consistency: 0.08,
  over_design_risk: 0.04,
  prospect_send_readiness: 0.14,
} as const;
