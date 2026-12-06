/* =====================================================================
   One import point for reading the question bank from the School Wits API.
   Components import from "@/lib/api" and never reach into a file under it.

   While the move off Supabase is under way (docs/migration-plan.md), public
   pages read from here; sign-in and admin pages still use "@/lib/supabase".
   ===================================================================== */
export type {
  ContentBlock,
  MarkSchemeRow,
  Module,
  ModuleQuestion,
  Paper,
  Question,
  QuestionContent,
  QuestionPart,
  SolutionSegment,
} from "./types";

export { getAllPapers, invalidatePaperCache } from "./papers";
export {
  getFacets,
  getTopicsForSubject,
  scopeFacets,
  type Facets,
  type PaperFilters,
  type ScopedFacets,
} from "./facets";
export {
  getAllQuestions,
  getPaperKeysForTopic,
  getQuestionsByPaperKey,
  hasAnyFilter,
  MIN_NARROWING,
  narrowingCount,
  paperLabel,
  resultsReady,
  searchQuestions,
  whatIsMissing,
  type SearchFilters,
} from "./questions";
export { getAllModules, getModule, getModuleQuestions, isPurchased, markPurchased } from "./modules";
export {
  getSyllabuses,
  invalidateSyllabusCache,
  type QualificationGroup,
  type Syllabus,
  type Syllabuses,
} from "./syllabuses";

import { invalidatePaperCache } from "./papers";
import { invalidateSyllabusCache } from "./syllabuses";

/** Call after writing a paper: both reference-data caches derive from the same rows. */
export function invalidateReferenceData() {
  invalidatePaperCache();
  invalidateSyllabusCache();
}
