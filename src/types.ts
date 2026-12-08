/** Domain objects shared by retrieval, the API and the MCP server. */

export type Team = "hr" | "finance" | "general";

/** A resolved caller. Produced only from an API key, never from user input. */
export interface Identity {
  /** Non-secret label, safe to write to the audit log. */
  readonly keyId: string;
  readonly team: Team;
}

export interface Chunk {
  chunkId: string;
  docId: string;
  title: string;
  team: string;
  version: number;
  date: string;
  chapter: string;
  section: string;
  /** "19.8" for numbered handbook subsections, otherwise "". */
  sectionNo: string;
  text: string;
  sourceFile: string;
  /** Instruction-like text was removed from this section at ingestion. */
  suspicious: boolean;
  score: number;
}

export interface Citation {
  docId: string;
  title: string;
  section: string;
  sectionNo: string;
  label: string;
}

/** "Employee Handbook, 19.8" or "Leave Policy v2, Annual Leave". */
export function citationLabel(chunk: Chunk): string {
  return chunk.sectionNo ? `${chunk.title}, ${chunk.sectionNo}` : `${chunk.title}, ${chunk.section}`;
}

export function toCitation(chunk: Chunk): Citation {
  return {
    docId: chunk.docId,
    title: chunk.title,
    section: chunk.section,
    sectionNo: chunk.sectionNo,
    label: citationLabel(chunk),
  };
}

export function toResult(chunk: Chunk, includeText = true): Record<string, unknown> {
  const out: Record<string, unknown> = { ...toCitation(chunk), score: Number(chunk.score.toFixed(4)) };
  if (includeText) out.content = chunk.text;
  return out;
}
