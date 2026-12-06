import { check, supabase } from "./client";
import { questionRowToRecord, type Question } from "./mappers";
import type { SearchFilters } from "@/lib/api/questions";

// The rules for when to search live with the API client; one copy of each.
export {
  hasAnyFilter,
  MIN_NARROWING,
  narrowingCount,
  paperLabel,
  resultsReady,
  whatIsMissing,
  type SearchFilters,
} from "@/lib/api/questions";


/** Filtering runs in Postgres; the generated search_vector holds the flattened text. */
export async function searchQuestions(filters: SearchFilters = {}): Promise<Question[]> {
  let query = supabase.from("questions").select("*, papers!inner(*)");

  if (filters.subject) query = query.eq("papers.subject", filters.subject);
  if (filters.paper) query = query.eq("papers.paper", String(filters.paper));
  if (filters.variant) query = query.eq("papers.variant", String(filters.variant));
  if (filters.session) query = query.eq("papers.session", filters.session);
  if (filters.year) query = query.eq("papers.year", String(filters.year));
  // `contains` hits the GIN index on topics[]; one matching topic is enough.
  if (filters.topic) query = query.contains("topics", [filters.topic]);

  const needle = (filters.text || "").trim();
  if (needle) {
    // 'simple' must match the config the column was generated with.
    query = query.textSearch("search_vector", needle, { config: "simple", type: "websearch" });
  }

  const { data, error } = await query;
  check(error);
  return (data || [])
    .map((row) => questionRowToRecord(row, row.papers))
    .sort((a, b) => (a.paperKey === b.paperKey ? a.id - b.id : a.paperKey.localeCompare(b.paperKey)));
}

/**
 * The papers that have at least one question on a topic. The landing page
 * hands over a subject and a topic, and offering a paper with none of that
 * topic in it leads to an empty page.
 */
export async function getPaperKeysForTopic(subject: string, topic: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("questions")
    .select("papers!inner(paper_key)")
    .eq("papers.subject", subject)
    .contains("topics", [topic]);
  check(error);
  const rows = (data || []) as unknown as { papers: { paper_key: string } }[];
  return new Set(rows.map((r) => r.papers.paper_key));
}

/** Every question with its content. The module builder filters client-side,
    so it needs the whole pool rather than one query per filter change. */
export async function getAllQuestions(): Promise<Question[]> {
  const { data, error } = await supabase.from("questions").select("*, papers(*)");
  check(error);
  return (data || []).map((row) => questionRowToRecord(row, row.papers));
}

export async function getQuestionsByPaperKey(paperKey: string): Promise<Question[]> {
  const { data, error } = await supabase
    .from("questions")
    .select("*, papers!inner(*)")
    .eq("papers.paper_key", paperKey);
  check(error);
  return (data || []).map((row) => questionRowToRecord(row, row.papers)).sort((a, b) => a.id - b.id);
}
