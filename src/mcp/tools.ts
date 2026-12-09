import * as audit from "../access/audit.js";
import { AuthError, resolveIdentity } from "../access/auth.js";
import { NOT_FOUND, UNAUTHORIZED } from "../core/constants.js";
import { allowedTeams } from "../access/permissions.js";
import { fetchSection, listDocuments, search } from "../retrieval/retriever.js";
import { constantTime } from "../access/security.js";
import { toResult, type Identity } from "../core/types.js";

// the key comes from this server's own env, set by the MCP client config,
// so a model can't assert a different team through a tool argument
export function callerIdentity(): Identity | null {
  try {
    return resolveIdentity(process.env.SKA_API_KEY);
  } catch (error) {
    if (error instanceof AuthError) {
      audit.log(null, "mcp", "", audit.UNAUTHORIZED);
      return null;
    }
    throw error;
  }
}

export async function searchKnowledge(query: string, topK = 5): Promise<Record<string, unknown>> {
  const caller = callerIdentity();
  if (!caller) return { ...UNAUTHORIZED };

  const started = performance.now();
  const hits = await search(query, caller, { k: Math.max(1, Math.min(topK, 10)) });
  audit.log(caller, "search_knowledge", query, hits.length ? audit.ANSWERED : audit.NOT_FOUND, {
    resultCount: hits.length,
    latencyMs: performance.now() - started,
  });

  if (hits.length === 0) return { ...NOT_FOUND };
  return { status: "ok", results: hits.map((hit) => toResult(hit)) };
}

export async function getDocumentSection(
  docId: string,
  section: string,
): Promise<Record<string, unknown>> {
  return constantTime(() => {
    const caller = callerIdentity();
    if (!caller) return { ...UNAUTHORIZED };

    const started = performance.now();
    const chunk = fetchSection(docId, section);
    const permitted = chunk !== null && allowedTeams(caller.team).includes(chunk.team);

    audit.log(
      caller,
      "get_document_section",
      `${docId}#${section}`,
      permitted ? audit.ANSWERED : audit.NOT_FOUND,
      { resultCount: permitted ? 1 : 0, latencyMs: performance.now() - started },
    );

    if (!permitted) return { ...NOT_FOUND };
    return { status: "ok", ...toResult(chunk!) };
  });
}

export async function listSources(): Promise<Record<string, unknown>> {
  const caller = callerIdentity();
  if (!caller) return { ...UNAUTHORIZED };

  const started = performance.now();
  const documents = listDocuments(caller);
  audit.log(caller, "list_sources", "", audit.ANSWERED, {
    resultCount: documents.length,
    latencyMs: performance.now() - started,
  });
  return { status: "ok", count: documents.length, documents };
}
