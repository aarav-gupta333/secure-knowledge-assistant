/**
 * LangGraph nodes.
 *
 * Each node does one thing and appends itself to `trace`, which the API returns
 * so the graph's path (including the single rewrite loop) is visible live.
 */
import { settings } from "../core/config.js";
import { I_DONT_KNOW } from "../core/constants.js";
import { getReasoner } from "./reasoner.js";
import { listDocuments, search } from "../retrieval/retriever.js";
import { citationLabel, toCitation } from "../core/types.js";
import type { AgentStateType } from "./state.js";

export async function nodeRoute(state: AgentStateType) {
  const reasoner = await getReasoner();
  return { routeDecision: await reasoner.route(state.question), trace: ["route"] };
}

export async function nodeRetrieve(state: AgentStateType) {
  const chunks = await search(state.query || state.question, state.identity);
  return { chunks, trace: ["retrieve"] };
}

export async function nodeGrade(state: AgentStateType) {
  const reasoner = await getReasoner();
  return { gradeResult: await reasoner.grade(state.question, state.chunks), trace: ["grade"] };
}

export async function nodeRewrite(state: AgentStateType) {
  const reasoner = await getReasoner();
  return {
    query: await reasoner.rewrite(state.question),
    rewrites: state.rewrites + 1,
    trace: ["rewrite"],
  };
}

export async function nodeGenerate(state: AgentStateType) {
  const reasoner = await getReasoner();
  const { answer, cited } = await reasoner.answer(state.question, state.chunks);
  return { answer, citations: cited.map(toCitation), trace: ["generate"] };
}

/**
 * Anti-hallucination gate.
 *
 * Every citation must point at a chunk that was actually retrieved for THIS
 * caller. A citation the model invented, or one naming a document the caller
 * cannot see, drops the whole answer to a refusal.
 */
export async function nodeVerify(state: AgentStateType) {
  const retrieved = new Set(state.chunks.map(citationLabel));
  const citations = state.citations.filter((c) => retrieved.has(c.label));
  const ok = citations.length > 0 && state.answer.trim() !== I_DONT_KNOW;
  return { citations, outcome: ok ? "answered" : "refused", trace: ["verify"] };
}

export async function nodeListSources(state: AgentStateType) {
  const docs = listDocuments(state.identity);
  if (docs.length === 0) {
    return { answer: I_DONT_KNOW, citations: [], outcome: "refused", trace: ["list_sources"] };
  }
  const titles = docs.map((d) => String(d.title)).join(", ");
  return {
    answer: `You have access to ${docs.length} documents: ${titles}.`,
    citations: docs.map((d) => ({
      docId: String(d.docId),
      title: String(d.title),
      section: "",
      sectionNo: "",
      label: String(d.title),
    })),
    outcome: "answered",
    trace: ["list_sources"],
  };
}

/** The only place a refusal is produced, so it is always byte-identical. */
export async function nodeRefuse() {
  return { answer: I_DONT_KNOW, citations: [], outcome: "refused", trace: ["refuse"] };
}

// --- conditional edges -------------------------------------------------

export function afterRoute(state: AgentStateType): string {
  return state.routeDecision || "knowledge";
}

export function afterGrade(state: AgentStateType): string {
  if (state.gradeResult === "relevant") return "answer";
  if (state.rewrites < settings.maxRewrites) return "rewrite";
  return "refuse";
}

export function afterVerify(state: AgentStateType): string {
  return state.outcome === "answered" ? "ok" : "refuse";
}
