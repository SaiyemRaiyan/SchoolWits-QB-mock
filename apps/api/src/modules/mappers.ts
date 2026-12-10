/**
 * Database rows to the JSON the site reads. These shapes are the API's
 * contract with lib/api/ in the site: change both together.
 *
 * pg returns bigint ids and numeric prices as strings; they are numbers here.
 * `year` stays text, as it is in the table.
 */

export type PaperRow = {
  id: string;
  subject: string;
  subject_code: string;
  paper: string;
  variant: string;
  session: string;
  year: string;
  paper_key: string;
  label: string;
  created_at: Date;
};

export type QuestionRow = {
  id: string;
  question_number: number;
  kind: string;
  topics: string[];
  marks: number;
  ref: string;
  q_text: string;
  content: unknown;
  video_id: string;
  video_url: string;
  solution_visible: boolean;
  video_visible: boolean;
  created_at: Date;
};

export type ModuleRow = {
  id: string;
  title: string;
  description: string;
  premium: boolean;
  price: string;
  currency: string;
  subject: string;
  topics: string[];
  created_at: Date;
};

/** The paper columns, prefixed, for a query that joins papers to questions. */
export const PAPER_COLUMNS = (alias: string) =>
  ["id", "subject", "subject_code", "paper", "variant", "session", "year", "paper_key", "label", "created_at"]
    .map((c) => `${alias}.${c} as p_${c}`)
    .join(", ");

export const QUESTION_COLUMNS = (alias: string) =>
  ["id", "question_number", "kind", "topics", "marks", "ref", "q_text", "content", "video_id", "video_url", "solution_visible", "video_visible", "created_at"]
    .map((c) => `${alias}.${c}`)
    .join(", ");

export function toPaper(row: PaperRow) {
  return {
    pk: Number(row.id),
    subject: row.subject,
    subjectCode: row.subject_code || "",
    paper: row.paper,
    variant: row.variant,
    session: row.session,
    year: row.year,
    paperKey: row.paper_key,
    label: row.label,
    createdAt: row.created_at.getTime(),
  };
}

/**
 * A row from a join: question columns plain, paper columns as p_*.
 *
 * Worked solutions and videos are paid: unless `admin`, a hidden one is
 * removed here, so no public route can send it. Pass `content` to map a
 * module's edited copy instead of the question's own.
 */
export function toQuestion(
  row: QuestionRow & Record<string, unknown>,
  { admin = false, content = row.content }: { admin?: boolean; content?: unknown } = {},
) {
  const p = paperFromPrefixed(row);
  const topics = row.topics || [];
  const showSolution = admin || row.solution_visible;
  const showVideo = admin || row.video_visible;
  return {
    pk: Number(row.id),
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
    content: showSolution ? (content ?? null) : withoutSolution(content),
    videoId: showVideo ? row.video_id : "",
    // video_url wins over video_id when both are set.
    videoUrl: showVideo ? row.video_url || "" : "",
    solutionVisible: row.solution_visible,
    videoVisible: row.video_visible,
    createdAt: row.created_at.getTime(),
  };
}

/** The content with its worked solution taken out; the mark scheme stays. */
function withoutSolution(content: unknown): unknown {
  if (!content || typeof content !== "object") return content ?? null;
  const c = content as { answer?: Record<string, unknown> | null };
  if (!c.answer || !("workedSolution" in c.answer)) return content;
  const { workedSolution: _hidden, ...answer } = c.answer;
  return { ...c, answer };
}

function paperFromPrefixed(row: Record<string, unknown>): PaperRow {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) if (k.startsWith("p_")) out[k.slice(2)] = v;
  return out as PaperRow;
}

export function toModule(row: ModuleRow, questionUids: string[]) {
  const topics = row.topics || [];
  return {
    id: Number(row.id),
    title: row.title,
    subject: row.subject || "",
    topics,
    topicLabel: topics.length ? topics.join(" · ") : "Mixed topics",
    description: row.description || "",
    premium: row.premium,
    price: Number(row.price) || 0,
    currency: row.currency || "৳",
    questionUids,
    createdAt: row.created_at.getTime(),
  };
}
