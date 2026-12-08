/**
 * Document loading, section splitting and chunk construction.
 *
 * Nothing here is hardcoded per file: ingestion is a directory walk, so the same
 * code handles the 12 sample documents or the ~40 the brief describes.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import YAML from "yaml";

import type { ChunkLevel } from "../core/config.js";
import { scrub } from "./sanitize.js";
import type { Chunk } from "../core/types.js";

const FRONT_MATTER = /^---\s*\n([\s\S]*?)\n---\s*\n/;
const HEADING_SUB = /^(#{2,3})\s+(.+?)\s*$/gm;
const HEADING_CHAPTER = /^(##)\s+(.+?)\s*$/gm;
/** "19.8 Post-incident review" or "19.8. Post-incident review" */
const NUMBERED = /^(\d+(?:\.\d+)+)\.?\s+(.*)$/;

export interface RawDocument {
  docId: string;
  title: string;
  team: string;
  date: string;
  version: number;
  /** Front-matter `status`, e.g. "current" or "superseded by version 2.0". */
  status: string;
  body: string;
  sourceFile: string;
}

/** A document that says it is superseded is never indexed, whatever its version. */
const SUPERSEDED = /\bsupersede|\bobsolete\b|\bretired\b|\barchived\b|\bwithdrawn\b/i;

export function parseDocument(filePath: string): RawDocument {
  const raw = readFileSync(filePath, "utf8");
  const match = FRONT_MATTER.exec(raw);
  const name = path.basename(filePath);
  if (!match) throw new Error(`${name}: missing YAML front matter`);

  const meta = (YAML.parse(match[1] ?? "") ?? {}) as Record<string, unknown>;
  const missing = ["title", "doc_id", "team"].filter((key) => meta[key] === undefined);
  if (missing.length) throw new Error(`${name}: front matter missing ${missing.join(", ")}`);

  return {
    docId: String(meta.doc_id),
    title: String(meta.title),
    team: String(meta.team).trim().toLowerCase(),
    date: meta.date === undefined ? "" : String(meta.date),
    version: Number(meta.version ?? 1),
    status: meta.status === undefined ? "" : String(meta.status),
    body: raw.slice(match[0].length),
    sourceFile: name,
  };
}

export function loadDocuments(folder: string): RawDocument[] {
  return readdirSync(folder)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => parseDocument(path.join(folder, name)));
}

/**
 * Leave Policy v1 and v2 share a doc_id; only the current one is searchable.
 *
 * Two independent signals, so neither alone has to be right: a document whose
 * front-matter `status` says it is superseded is dropped outright, and among
 * what remains the highest version per doc_id wins.
 */
export function keepCurrentVersions(docs: RawDocument[]): {
  current: RawDocument[];
  superseded: RawDocument[];
} {
  const live = docs.filter((doc) => !SUPERSEDED.test(doc.status));

  const best = new Map<string, RawDocument>();
  for (const doc of live) {
    const previous = best.get(doc.docId);
    if (!previous || doc.version > previous.version) best.set(doc.docId, doc);
  }
  const currentFiles = new Set([...best.values()].map((d) => d.sourceFile));
  return {
    current: [...best.values()],
    superseded: docs.filter((d) => !currentFiles.has(d.sourceFile)),
  };
}

export interface SplitOptions {
  level?: ChunkLevel;
  onSanitize?: (file: string, heading: string, removed: string[]) => void;
}

/**
 * level="chapter" -> split on "##" only       (~450 words per chunk)
 * level="sub"     -> split on "##" and "###"  (~100 words per chunk)
 *
 * Each subsection chunk is prefixed with its chapter heading so the embedding
 * keeps the surrounding context that small chunks otherwise lose.
 */
export function splitSections(doc: RawDocument, options: SplitOptions = {}): Chunk[] {
  const level = options.level ?? "sub";
  const pattern = level === "chapter" ? HEADING_CHAPTER : HEADING_SUB;
  pattern.lastIndex = 0;

  const marks = [...doc.body.matchAll(pattern)];
  if (marks.length === 0) {
    const { clean, removed } = scrub(doc.body);
    return [
      {
        chunkId: `${doc.docId}::body`,
        docId: doc.docId,
        title: doc.title,
        team: doc.team,
        version: doc.version,
        date: doc.date,
        chapter: "",
        section: "Document",
        sectionNo: "",
        text: clean,
        sourceFile: doc.sourceFile,
        suspicious: removed.length > 0,
        score: 0,
      },
    ];
  }

  const chunks: Chunk[] = [];
  let chapter = "";

  for (let i = 0; i < marks.length; i += 1) {
    const mark = marks[i]!;
    const start = (mark.index ?? 0) + mark[0].length;
    const next = marks[i + 1];
    const end = next ? next.index ?? doc.body.length : doc.body.length;

    const heading = (mark[2] ?? "").trim();
    if (mark[1] === "##") chapter = heading;

    const { clean: content, removed } = scrub(doc.body.slice(start, end).trim());
    if (removed.length) options.onSanitize?.(doc.sourceFile, heading, removed);

    // A chapter heading immediately followed by its subsections carries no
    // content of its own, so skip the empty parent.
    if (!content && mark[1] === "##" && level === "sub") continue;

    const numbered = NUMBERED.exec(heading);
    const sectionNo = numbered ? numbered[1] ?? "" : "";
    const prefix = chapter && chapter !== heading ? `${chapter} > ${heading}` : heading;

    chunks.push({
      chunkId: `${doc.docId}::${sectionNo || heading}`,
      docId: doc.docId,
      title: doc.title,
      team: doc.team,
      version: doc.version,
      date: doc.date,
      chapter,
      section: heading,
      sectionNo,
      text: `${prefix}\n${content}`.trim(),
      sourceFile: doc.sourceFile,
      suspicious: removed.length > 0,
      score: 0,
    });
  }
  return chunks;
}

export function buildChunks(folder: string, options: SplitOptions = {}): {
  chunks: Chunk[];
  superseded: RawDocument[];
} {
  const docs = loadDocuments(folder);
  if (docs.length === 0) {
    throw new Error(
      `No .md documents found in ${folder}. Copy the assessment documents there, ` +
        "or point SKA_DOCUMENTS_DIR at them.",
    );
  }
  const { current, superseded } = keepCurrentVersions(docs);
  const chunks = current.flatMap((doc) => splitSections(doc, options));
  return { chunks, superseded };
}
