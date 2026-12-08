/**
 * Build the knowledge index.
 *
 *   npm run ingest
 *   npm run ingest -- --level chapter
 */
import { parseArgs } from "node:util";

import { settings, type ChunkLevel } from "../src/core/config.js";
import { buildChunks } from "../src/retrieval/ingest.js";
import { VectorStore } from "../src/retrieval/store.js";

const { values } = parseArgs({
  options: {
    documents: { type: "string", default: settings.documentsDir },
    level: { type: "string", default: settings.chunkLevel },
    collection: { type: "string", default: settings.collection },
  },
});

const folder = values.documents!;
const level = values.level as ChunkLevel;

const { chunks, superseded } = buildChunks(folder, {
  level,
  onSanitize: (file, heading, removed) =>
    console.log(`  [sanitize] ${file} / ${heading}: removed ${removed.length} instruction-like sentence(s)`),
});

const store = new VectorStore(values.collection!);
store.reset();
await store.add(chunks);

const byTeam = new Map<string, number>();
for (const chunk of chunks) byTeam.set(chunk.team, (byTeam.get(chunk.team) ?? 0) + 1);

console.log(`Indexed ${chunks.length} chunks from ${folder} (level=${level})`);
for (const [team, count] of [...byTeam].sort()) {
  console.log(`  team=${team.padEnd(9)} chunks=${count}`);
}
for (const doc of superseded) {
  console.log(`  superseded (not indexed): ${doc.sourceFile} v${doc.version} docId=${doc.docId}`);
}
