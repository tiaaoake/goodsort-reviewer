import type { SectionMap } from "@/lib/analysis/extractService";

export type DiffSignals = {
  original_word_count: number;
  candidate_word_count: number;
  word_count_ratio: number;
  headings_original: string[];
  headings_candidate: string[];
  headings_only_in_original: string[];
  headings_only_in_candidate: string[];
  section_count_original: number;
  section_count_candidate: number;
};

export function compareSectionMaps(original: SectionMap, candidate: SectionMap): DiffSignals {
  const ho = new Set(original.headings.map((h) => h.toLowerCase()));
  const hc = new Set(candidate.headings.map((h) => h.toLowerCase()));
  const onlyO = original.headings.filter((h) => !hc.has(h.toLowerCase()));
  const onlyC = candidate.headings.filter((h) => !ho.has(h.toLowerCase()));

  const ratio =
    original.wordCount > 0 ? candidate.wordCount / original.wordCount : candidate.wordCount > 0 ? 999 : 1;

  return {
    original_word_count: original.wordCount,
    candidate_word_count: candidate.wordCount,
    word_count_ratio: Math.round(ratio * 1000) / 1000,
    headings_original: original.headings,
    headings_candidate: candidate.headings,
    headings_only_in_original: onlyO,
    headings_only_in_candidate: onlyC,
    section_count_original: original.sections.length,
    section_count_candidate: candidate.sections.length,
  };
}
