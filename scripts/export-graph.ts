/**
 * Export the LangGraph diagram to docs/graph.mmd and, when the renderer is
 * reachable, docs/graph.png.
 *
 *   npm run graph
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { getAgent } from "../src/agent/graph.js";
import { ROOT } from "../src/core/config.js";

const outDir = path.join(ROOT, "docs");
mkdirSync(outDir, { recursive: true });

const graph = await getAgent().getGraphAsync();

const mermaid = graph.drawMermaid();
writeFileSync(path.join(outDir, "graph.mmd"), mermaid, "utf8");
console.log(`wrote ${path.join(outDir, "graph.mmd")}`);

try {
  const blob = await graph.drawMermaidPng();
  const buffer = Buffer.from(await blob.arrayBuffer());
  writeFileSync(path.join(outDir, "graph.png"), buffer);
  console.log(`wrote ${path.join(outDir, "graph.png")}`);
} catch (error) {
  console.log(`[graph] PNG not rendered (${(error as Error).message}); graph.mmd written instead`);
}
