import { settings } from "../core/config.js";
import { allowedTeams } from "../access/permissions.js";
import { VectorStore } from "./store.js";
import { buildStats, scoreChunk, type CorpusStats } from "./bm25.js";
import type { Chunk, Identity } from "../core/types.js";

// FAQ and glossary chapters restate facts owned elsewhere. They match a user's
// phrasing too easily, and make a worse citation than the section they summarise.
const RESTATEMENT_CHAPTER = /frequently asked questions|\bfaq\b|glossary|appendix|appendices/i;
const RESTATEMENT_PENALTY = 0.75;

function canonicalWeight(chunk: Chunk): number {
  return RESTATEMENT_CHAPTER.test(`${chunk.chapter} ${chunk.section}`) ? RESTATEMENT_PENALTY : 1;
}

export interface Reranker {
  readonly name: string;
  score(query: string, chunks: Chunk[]): Promise<number[]>;
}

export class Bm25Reranker implements Reranker {
  readonly name = "bm25";
  private stats: CorpusStats | null = null;

  private corpusStats(): CorpusStats {
    if (!this.stats) {
      this.stats = buildStats(getStore().allRecords().map((record) => record.text));
    }
    return this.stats;
  }

  async score(query: string, chunks: Chunk[]): Promise<number[]> {
    const stats = this.corpusStats();
    return chunks.map((chunk) => scoreChunk(query, chunk, stats));
  }
}

let reranker: Reranker | null = null;
let store: VectorStore | null = null;

export function getReranker(): Reranker {
  if (!reranker) reranker = new Bm25Reranker();
  return reranker;
}

export function getStore(): VectorStore {
  if (!store) store = new VectorStore();
  return store;
}

export interface SearchOptions {
  k?: number;
  floor?: number;
}

export async function search(
  query: string,
  identity: Identity,
  options: SearchOptions = {},
): Promise<Chunk[]> {
  const k = options.k ?? settings.topK;
  const floor = options.floor ?? settings.relevanceFloor;
  const teams = allowedTeams(identity.team);

  const candidates = await getStore().search(query, teams, settings.candidates);
  if (candidates.length === 0) return [];

  const scores = await getReranker().score(query, candidates);
  return candidates
    .map((chunk, i) => ({ ...chunk, score: (scores[i] ?? 0) * canonicalWeight(chunk) }))
    .sort((a, b) => b.score - a.score)
    // floor before slice, so a question with no good match returns nothing
    .filter((chunk) => chunk.score >= floor)
    .slice(0, k);
}

export function fetchSection(docId: string, section: string): Chunk | null {
  return getStore().fetch(docId, section);
}

export function listDocuments(identity: Identity): Array<Record<string, unknown>> {
  return getStore().listDocuments(allowedTeams(identity.team));
}
