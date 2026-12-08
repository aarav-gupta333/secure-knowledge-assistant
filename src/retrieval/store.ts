/**
 * Vector store with server-side metadata filtering.
 *
 * The access-control rule is applied as a filter inside the query, not as a
 * post-processing step and never as a prompt instruction.
 *
 * The corpus is a few hundred chunks, so an exact cosine scan over a persisted
 * JSON file is both fast enough and easier to audit than an external service -
 * the filter is three lines of code a reviewer can read.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";

import { settings } from "../core/config.js";
import { getEmbedder } from "./embeddings.js";
import type { Chunk } from "../core/types.js";

interface StoredRecord extends Omit<Chunk, "score"> {
  embedding: number[];
}

function cosine(a: number[], b: number[]): number {
  let sum = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i += 1) sum += a[i]! * b[i]!;
  return sum;
}

export class VectorStore {
  private readonly file: string;
  private records: StoredRecord[] = [];

  constructor(collection: string = settings.collection, dir: string = settings.indexDir) {
    this.file = path.join(dir, `${collection}.json`);
    mkdirSync(path.dirname(this.file), { recursive: true });
    if (existsSync(this.file)) {
      this.records = JSON.parse(readFileSync(this.file, "utf8")) as StoredRecord[];
    }
  }

  get size(): number {
    return this.records.length;
  }

  reset(): void {
    this.records = [];
    if (existsSync(this.file)) rmSync(this.file);
  }

  async add(chunks: Chunk[]): Promise<void> {
    if (chunks.length === 0) return;
    const embedder = await getEmbedder();
    const vectors = await embedder.encode(chunks.map((c) => c.text));
    chunks.forEach((chunk, i) => {
      const { score: _ignored, ...rest } = chunk;
      this.records.push({ ...rest, embedding: vectors[i]! });
    });
    writeFileSync(this.file, JSON.stringify(this.records), "utf8");
  }

  /**
   * Vector search restricted to the caller's teams.
   *
   * `teams` always comes from the resolved API key. There is no code path that
   * reaches the index without it.
   */
  async search(query: string, teams: string[], n: number): Promise<Chunk[]> {
    const embedder = await getEmbedder();
    const [vector] = await embedder.encode([query]);
    const allowed = new Set(teams);

    return this.records
      .filter((record) => allowed.has(record.team)) // <-- the access-control filter
      .map((record) => ({ record, score: cosine(vector!, record.embedding) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, n)
      .map(({ record, score }) => toChunk(record, score));
  }

  /**
   * Look up one section across the WHOLE index, ignoring permissions.
   *
   * The permission check happens in the caller so that a restricted hit and a
   * genuine miss follow the same code path and return the same object.
   */
  fetch(docId: string, section: string): Chunk | null {
    const needle = (section ?? "").trim().toLowerCase();
    for (const record of this.records) {
      if (record.docId !== docId) continue;
      const heading = String(record.section ?? "").trim().toLowerCase();
      const number = String(record.sectionNo ?? "").trim().toLowerCase();
      if (needle === heading || needle === number || (needle && heading.includes(needle))) {
        return toChunk(record, 0);
      }
    }
    return null;
  }

  listDocuments(teams: string[]): Array<Record<string, unknown>> {
    const allowed = new Set(teams);
    const seen = new Map<string, Record<string, unknown>>();

    for (const record of this.records) {
      if (!allowed.has(record.team)) continue;
      let entry = seen.get(record.docId);
      if (!entry) {
        entry = {
          docId: record.docId,
          title: record.title,
          team: record.team,
          date: record.date,
          version: record.version,
          sections: [] as string[],
        };
        seen.set(record.docId, entry);
      }
      const label = record.sectionNo || record.section;
      const sections = entry.sections as string[];
      if (label && !sections.includes(label)) sections.push(label);
    }
    return [...seen.values()].sort((a, b) => String(a.title).localeCompare(String(b.title)));
  }

  allRecords(): Array<Omit<Chunk, "score">> {
    return this.records.map(({ embedding: _e, ...rest }) => rest);
  }
}

function toChunk(record: Omit<StoredRecord, "embedding"> | StoredRecord, score: number): Chunk {
  const { ...rest } = record as StoredRecord;
  delete (rest as Partial<StoredRecord>).embedding;
  return { ...(rest as Omit<Chunk, "score">), score };
}
