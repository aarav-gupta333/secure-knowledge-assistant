export type Team = "hr" | "finance" | "general";

export interface Identity {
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
  sectionNo: string;
  text: string;
  sourceFile: string;
  score: number;
}

export interface Citation {
  docId: string;
  title: string;
  section: string;
  sectionNo: string;
  label: string;
}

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

export function toResult(chunk: Chunk): Record<string, unknown> {
  return { ...toCitation(chunk), score: Number(chunk.score.toFixed(4)), content: chunk.text };
}
