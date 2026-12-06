import type { Module, Paper, Question } from "@/lib/api/types";
import type { QuestionContent } from "@/lib/render/types";

export type {
  ContentBlock,
  MarkSchemeRow,
  Module,
  Paper,
  Question,
  QuestionContent,
  QuestionPart,
  SolutionSegment,
} from "@/lib/api/types";

/* =====================================================================
   Postgres columns are snake_case; everything above this folder speaks
   camelCase. These functions are the only place that knows both, so a
   column rename stays a one-file change.
   ===================================================================== */

type PaperRow = {
  id: number;
  subject: string;
  subject_code: string | null;
  paper: string;
  variant: string;
  session: string;
  year: number;
  paper_key: string;
  label: string;
  created_at: string | null;
};

export function paperRowToRecord(row: PaperRow): Paper {
  return {
    pk: row.id,
    subject: row.subject,
    subjectCode: row.subject_code || "",
    paper: row.paper,
    variant: row.variant,
    session: row.session,
    year: row.year,
    paperKey: row.paper_key,
    label: row.label,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
  };
}

export function questionRowToRecord(row: QuestionRow, paperRow?: PaperRow): Question {
  const p = paperRow || row.papers!;
  const topics = row.topics || [];
  return {
    pk: row.id,
    uid: `${p.paper_key}::${row.question_number}`,
    paperKey: p.paper_key,
    subject: p.subject,
    subjectCode: p.subject_code || "",
    paper: p.paper,
    variant: p.variant,
    session: p.session,
    year: p.year,
    id: row.question_number,
    kind: row.kind || "structured",
    topics,
    topic: topics.join(" · "),
    marks: row.marks,
    ref: row.ref,
    qText: row.q_text,
    content: row.content || null,
    videoId: row.video_id,
    // video_url wins over video_id when both are set (migration 0019).
    videoUrl: row.video_url || "",
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
  };
}

type QuestionRow = {
  id: number;
  question_number: number;
  kind: string | null;
  topics: string[] | null;
  marks: number | null;
  ref: string | null;
  q_text: string | null;
  content: QuestionContent | null;
  video_id: string | null;
  video_url: string | null;
  created_at: string | null;
  papers?: PaperRow;
};

export function moduleRowToRecord(
  row: {
    id: number;
    title: string;
    subject: string | null;
    topics: string[] | null;
    description: string | null;
    premium: boolean;
    price: number | string | null;
    currency: string | null;
    created_at: string | null;
  },
  questionUids: string[] = [],
): Module {
  const topics = row.topics || [];
  return {
    id: row.id,
    title: row.title,
    subject: row.subject || "",
    topics,
    topicLabel: topics.length ? topics.join(" · ") : "Mixed topics",
    description: row.description || "",
    premium: row.premium,
    price: Number(row.price) || 0,
    currency: row.currency || "৳",
    questionUids,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
  };
}
