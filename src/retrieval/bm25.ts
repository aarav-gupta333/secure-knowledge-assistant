/**
 * BM25 ranking over the indexed corpus.
 *
 * Used as the reranker whenever the trained cross-encoder is not available.
 * Plain token overlap treats every word as equally informative, so "days" in
 * "how many days of annual leave" counts for as much as "leave" - which is how
 * an FAQ about learning days wins a question about annual leave. BM25 weights
 * each term by how rare it is in this corpus, which is exactly the signal that
 * was missing.
 *
 * No dependency, and the corpus is small enough that the statistics are built
 * once from the index.
 */
import { tokens } from "../core/text.js";
import type { Chunk } from "../core/types.js";

const K1 = 1.5;
const B = 0.75;
/** Terms in a heading describe the whole section, so they count for more. */
const HEADING_WEIGHT = 2;

export interface CorpusStats {
  documentFrequency: Map<string, number>;
  totalDocuments: number;
  averageLength: number;
}

export function buildStats(texts: string[]): CorpusStats {
  const documentFrequency = new Map<string, number>();
  let totalLength = 0;

  for (const text of texts) {
    const seen = tokens(text);
    totalLength += seen.size;
    for (const term of seen) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }

  return {
    documentFrequency,
    totalDocuments: texts.length,
    averageLength: totalLength / Math.max(1, texts.length),
  };
}

function idf(term: string, stats: CorpusStats): number {
  const df = stats.documentFrequency.get(term) ?? 0;
  // Robertson/Sparck-Jones idf, floored so a term in every document still
  // contributes a little rather than going negative.
  return Math.max(
    0.01,
    Math.log(1 + (stats.totalDocuments - df + 0.5) / (df + 0.5)),
  );
}

function termFrequencies(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const term of text.toLowerCase().split(/[^a-z0-9]+/)) {
    if (!term) continue;
    for (const normalised of tokens(term)) {
      counts.set(normalised, (counts.get(normalised) ?? 0) + 1);
    }
  }
  return counts;
}

export function scoreChunk(query: string, chunk: Chunk, stats: CorpusStats): number {
  const queryTerms = tokens(query);
  if (queryTerms.size === 0) return 0;

  const bodyCounts = termFrequencies(chunk.text);
  const headingTerms = tokens(`${chunk.section} ${chunk.chapter} ${chunk.title}`);
  const length = [...bodyCounts.values()].reduce((sum, n) => sum + n, 0);

  let score = 0;
  let maxScore = 0;

  for (const term of queryTerms) {
    const weight = idf(term, stats);
    maxScore += weight * (K1 + 1);

    let tf = bodyCounts.get(term) ?? 0;
    if (headingTerms.has(term)) tf += HEADING_WEIGHT;
    if (tf === 0) continue;

    const denominator = tf + K1 * (1 - B + (B * length) / Math.max(1, stats.averageLength));
    score += weight * ((tf * (K1 + 1)) / denominator);
  }

  // Normalise to 0..1 so the existing relevance floor stays meaningful.
  return maxScore > 0 ? Math.min(1, score / maxScore) : 0;
}
