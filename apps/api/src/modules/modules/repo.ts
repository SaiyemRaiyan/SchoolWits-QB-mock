/**
 * Question packs ("modules"): the list, one, and one's questions.
 */
import type { Db } from "../../db.js";
import { PAPER_COLUMNS, QUESTION_COLUMNS, toModule, toQuestion, type ModuleRow, type QuestionRow } from "../mappers.js";

/** module id -> its question uids, in the module's order. */
async function uidsByModule(db: Db, moduleId?: number) {
  const { rows } = await db.query<{ module_id: string; uid: string }>(
    `select mq.module_id, p.paper_key || '::' || q.question_number as uid
       from module_questions mq
       join questions q on q.id = mq.question_id
       join papers p on p.id = q.paper_id
      ${moduleId === undefined ? "" : "where mq.module_id = $1"}
      order by mq.sort_order, mq.question_id`,
    moduleId === undefined ? [] : [moduleId],
  );
  const map = new Map<number, string[]>();
  for (const r of rows) {
    const id = Number(r.module_id);
    map.set(id, [...(map.get(id) ?? []), r.uid]);
  }
  return map;
}

export async function listModules(db: Db) {
  const [{ rows }, uids] = await Promise.all([
    db.query<ModuleRow>("select * from modules order by id"),
    uidsByModule(db),
  ]);
  return rows.map((m) => toModule(m, uids.get(Number(m.id)) ?? []));
}

export async function getModule(db: Db, id: number) {
  const { rows } = await db.query<ModuleRow>("select * from modules where id = $1", [id]);
  if (!rows[0]) return null;
  const uids = await uidsByModule(db, id);
  return toModule(rows[0], uids.get(id) ?? []);
}

/** A module's questions in its order, with the module's own edited copy applied. */
export async function moduleQuestions(db: Db, id: number, admin = false) {
  const { rows } = await db.query<QuestionRow & Record<string, unknown>>(
    `select ${QUESTION_COLUMNS("q")}, ${PAPER_COLUMNS("p")},
            mq.sort_order as mq_sort_order, mq.content_override as mq_override
       from module_questions mq
       join questions q on q.id = mq.question_id
       join papers p on p.id = q.paper_id
      where mq.module_id = $1
      order by mq.sort_order, mq.question_id`,
    [id],
  );
  return rows.map((r) => ({
    ...toQuestion(r, { admin, content: r.mq_override ?? r.content }),
    hasOverride: r.mq_override != null,
    sortOrder: r.mq_sort_order as number,
  }));
}
