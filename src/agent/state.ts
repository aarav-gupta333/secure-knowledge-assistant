import { Annotation } from "@langchain/langgraph";

import type { Chunk, Citation, Identity } from "../core/types.js";

const replace = <T>(defaultValue: () => T) => ({
  reducer: (_current: T, next: T) => next,
  default: defaultValue,
});

export const AgentState = Annotation.Root({
  question: Annotation<string>(replace(() => "")),
  identity: Annotation<Identity>(replace(() => ({ keyId: "", team: "general" }) as Identity)),
  query: Annotation<string>(replace(() => "")),
  // not `route` / `grade`: LangGraph rejects a state key that matches a node name
  routeDecision: Annotation<string>(replace(() => "knowledge")),
  chunks: Annotation<Chunk[]>(replace<Chunk[]>(() => [])),
  gradeResult: Annotation<string>(replace(() => "none")),
  rewrites: Annotation<number>(replace(() => 0)),
  answer: Annotation<string>(replace(() => "")),
  citations: Annotation<Citation[]>(replace<Citation[]>(() => [])),
  outcome: Annotation<string>(replace(() => "refused")),
  trace: Annotation<string[]>({
    reducer: (current: string[], next: string[]) => [...current, ...next],
    default: () => [],
  }),
});

export type AgentStateType = typeof AgentState.State;
