/**
 * MCP server exposing three tools over stdio.
 *
 * The handlers themselves live in mcp-tools.ts so they can be attacked directly
 * in the test suite. This file is only the wiring and the schemas.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { getDocumentSection, listSources, searchKnowledge } from "./mcp-tools.js";

const server = new McpServer({ name: "secure-knowledge-assistant", version: "1.0.0" });

const asText = (payload: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }],
});

server.tool(
  "search_knowledge",
  "Search company documents for passages relevant to a query. Returns only sections " +
    "the caller's team is permitted to read. A query that matches nothing visible " +
    "returns the same 'not found' result as a query that matches nothing at all.",
  {
    query: z.string().describe("natural-language search text"),
    top_k: z.number().int().min(1).max(10).optional().describe("maximum passages to return"),
  },
  async ({ query, top_k }) => asText(await searchKnowledge(query, top_k ?? 5)),
);

server.tool(
  "get_document_section",
  "Fetch one document section verbatim. A section the caller may not read and a " +
    "section that does not exist return exactly the same result, so the existence " +
    "of a restricted document is never revealed.",
  {
    doc_id: z.string().describe("document identifier, as returned by list_sources"),
    section: z.string().describe('section heading or numbered subsection, e.g. "19.8"'),
  },
  async ({ doc_id, section }) => asText(await getDocumentSection(doc_id, section)),
);

server.tool(
  "list_sources",
  "List the documents the caller is permitted to read. Restricted documents are " +
    "omitted entirely - their titles and identifiers never appear in the response.",
  {},
  async () => asText(await listSources()),
);

await server.connect(new StdioServerTransport());
