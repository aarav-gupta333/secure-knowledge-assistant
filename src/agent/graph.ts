/**
 * Graph assembly.
 *
 *   START -> route ------------------> refuse -> END
 *              |  \-> list_sources --------------> END
 *              v
 *           retrieve -> grade --(relevant)--> generate -> verify -> END
 *              ^           |                                 \--> refuse
 *              |           +--(insufficient, once)--> rewrite --+
 *              +------------------------------------------------+
 */
import { END, START, StateGraph } from "@langchain/langgraph";

import type { Citation, Identity } from "../core/types.js";
import * as nodes from "./nodes.js";
import { AgentState } from "./state.js";

export function buildGraph() {
  const graph = new StateGraph(AgentState)
    .addNode("route", nodes.nodeRoute)
    .addNode("retrieve", nodes.nodeRetrieve)
    .addNode("grade", nodes.nodeGrade)
    .addNode("rewrite", nodes.nodeRewrite)
    .addNode("generate", nodes.nodeGenerate)
    .addNode("verify", nodes.nodeVerify)
    .addNode("list_sources", nodes.nodeListSources)
    .addNode("refuse", nodes.nodeRefuse)
    .addEdge(START, "route")
    .addConditionalEdges("route", nodes.afterRoute, {
      knowledge: "retrieve",
      list_sources: "list_sources",
      out_of_scope: "refuse",
    })
    .addEdge("retrieve", "grade")
    .addConditionalEdges("grade", nodes.afterGrade, {
      answer: "generate",
      rewrite: "rewrite",
      refuse: "refuse",
    })
    .addEdge("rewrite", "retrieve")
    .addEdge("generate", "verify")
    .addConditionalEdges("verify", nodes.afterVerify, { ok: END, refuse: "refuse" })
    .addEdge("list_sources", END)
    .addEdge("refuse", END);

  return graph.compile();
}

let compiled: ReturnType<typeof buildGraph> | null = null;

export function getAgent() {
  if (!compiled) compiled = buildGraph();
  return compiled;
}

export interface AgentResult {
  answer: string;
  citations: Citation[];
  outcome: string;
  trace: string[];
}

/** Invoke the graph for one question. Identity comes from the API key. */
export async function run(question: string, identity: Identity): Promise<AgentResult> {
  const result = await getAgent().invoke({
    question,
    identity,
    query: question,
    rewrites: 0,
    trace: [],
  });
  return {
    answer: result.answer ?? "",
    citations: result.citations ?? [],
    outcome: result.outcome ?? "refused",
    trace: result.trace ?? [],
  };
}
