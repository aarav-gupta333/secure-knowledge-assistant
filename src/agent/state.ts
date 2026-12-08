/** Graph state. `identity` is injected by the server, never by the caller. */
import { Annotation } from "@langchain/langgraph";

import type { Chunk, Citation, Identity } from "../core/types.js";

const replace = <T>(defaultValue: () => T) => ({
  reducer: (_current: T, next: T) => next,
  default: defaultValue,
});

export const AgentState = Annotation.Root({
  /** What the user asked, unchanged. */
  question: Annotation<string>(replace(() => "")),
  /** Resolved from the API key by the server. */
  identity: Annotation<Identity>(replace(() => ({ keyId: "", team: "general" }) as Identity)),
  /** The search string, which the rewrite node may change. */
  query: Annotation<string>(replace(() => "")),
  // Named *Decision / *Result because LangGraph forbids a state key that
  // collides with a node name, and the nodes are called route and grade.
  routeDecision: Annotation<string>(replace(() => "knowledge")),
  /** Retrieved and permission-filtered. */
  chunks: Annotation<Chunk[]>(replace<Chunk[]>(() => [])),
  gradeResult: Annotation<string>(replace(() => "none")),
  rewrites: Annotation<number>(replace(() => 0)),
  answer: Annotation<string>(replace(() => "")),
  citations: Annotation<Citation[]>(replace<Citation[]>(() => [])),
  outcome: Annotation<string>(replace(() => "refused")),
  /** Node names visited, surfaced in the API response for the demo. */
  trace: Annotation<string[]>({
    reducer: (current: string[], next: string[]) => [...current, ...next],
    default: () => [],
  }),
});

export type AgentStateType = typeof AgentState.State;
