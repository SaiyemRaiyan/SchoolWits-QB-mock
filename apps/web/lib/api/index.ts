/* =====================================================================
   One import point for reading the question bank from the School Wits API.
   Components import from "@/lib/api" and never reach into a file under it.

   Reading is public; the admin functions (upload, edit, modules) send the
   login cookie and the API refuses anyone who is not an admin.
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
export {
  addModuleQuestion,
  deleteModule,
  getAllModules,
  getModule,
  getModuleQuestions,
  isPurchased,
  markPurchased,
  saveModule,
  type SaveModuleInput,
} from "./modules";
export { AUTH_CHANGED, getMe, signInWithGoogle, signOut, type Me } from "./auth";
export { assertUploadableFigure, FIGURE_ACCEPT, FIGURE_TYPES, MAX_FIGURE_BYTES } from "./figures";
export {
  deletePaper,
  type ParsedPaper,
  type ParsedQuestion,
  type ParseResult,
  type ParseWarning,
} from "./parse-paper";
export {
  addQuestionFigure,
  extractYouTubeId,
  getQuestionLeaves,
  resetQuestionOverride,
  saveQuestionEdits,
  setVideoSource,
  uploadQuestionFigure,
  type EditResponse,
  type FigureContainer,
  type Leaf,
  type LeafKind,
} from "./edit";
export {
  commitUpload,
  deleteUpload,
  getUpload,
  getUploads,
  retryUpload,
  uploadFolder,
  type UploadJob,
  type UploadStatus,
} from "./uploads";
export { getLockPapers, getLockQuestions, setLocks, type LockPaper, type LockQuestion } from "./locks";
export {
  addSyllabus,
  deleteSyllabus,
  getAdminSyllabuses,
  updateSyllabus,
  type AdminSyllabus,
  type MissingSyllabus,
  type SyllabusInput,
} from "./subjects-admin";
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
