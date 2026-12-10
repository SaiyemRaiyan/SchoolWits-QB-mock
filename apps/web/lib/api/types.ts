/* =====================================================================
   The shapes the API sends (apps/api/src/modules/mappers.ts builds them).
   Everything above lib/ speaks these types.
   ===================================================================== */
import type { QuestionContent } from "@schoolwits/render/types";

export type Paper = {
  /** The real Postgres id. */
  pk: number;
  subject: string;
  subjectCode: string;
  paper: string;
  variant: string;
  session: string;
  year: number;
  paperKey: string;
  label: string;
  createdAt: number;
};

export type Question = {
  /** Postgres primary key. Not the same as `id`. */
  pk: number;
  uid: string;
  paperKey: string;
  subject: string;
  subjectCode: string;
  paper: string;
  variant: string;
  session: string;
  year: number;
  /** Per-paper question number, which is not unique across the bank. */
  id: number;
  kind: string;
  topics: string[];
  /** The topics joined for display; `topics` is the list to match on. */
  topic: string;
  marks: number | null;
  ref: string | null;
  qText: string | null;
  /** The parsed question object. Rendered by @schoolwits/render at display time. */
  content: QuestionContent | null;
  videoId: string | null;
  videoUrl: string;
  /**
   * Worked solutions and videos are paid and start hidden. The API leaves a
   * hidden one out for everyone but admins, who get it with this flag false.
   */
  solutionVisible: boolean;
  videoVisible: boolean;
  createdAt: number;
};

export type Module = {
  id: number;
  title: string;
  subject: string;
  topics: string[];
  /** The display string every card shows, derived rather than stored. */
  topicLabel: string;
  description: string;
  premium: boolean;
  price: number;
  currency: string;
  questionUids: string[];
  createdAt: number;
};

export type ModuleQuestion = Question & {
  /** True when this module holds its own edited copy of the question. */
  hasOverride: boolean;
  sortOrder: number;
};

/* The parser contract lives with the renderer that reads it. Re-exported so
   callers keep importing every question type from one place. */
export type {
  ContentBlock,
  MarkSchemeRow,
  QuestionContent,
  QuestionPart,
  SolutionSegment,
} from "@schoolwits/render/types";
