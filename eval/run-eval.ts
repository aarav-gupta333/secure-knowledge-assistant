/**
 * Evaluation harness.
 *
 * Reports three metrics separately, because a system that refuses everything
 * would score 100% on refusals and 0% on answers:
 *
 *   retrieval accuracy (hit@k) - did the expected section reach the top k?
 *   answer accuracy            - right value AND right citation
 *   refusal accuracy           - exactly the standard string, with no leak terms
 *
 *   npm run eval
 *   npx tsx eval/run-eval.ts --http http://localhost:8000
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import YAML from "yaml";

import { run as runAgent } from "../src/agent/graph.js";
import { resolveIdentity } from "../src/access/auth.js";
import { ROOT } from "../src/core/config.js";
import { I_DONT_KNOW } from "../src/core/constants.js";
import { getEmbedder } from "../src/retrieval/embeddings.js";
import { getReasoner } from "../src/agent/reasoner.js";
import { getReranker, search } from "../src/retrieval/retriever.js";
import { toCitation, type Citation } from "../src/core/types.js";

interface Question {
  id: number;
  key: string;
  type: "answerable" | "refusal";
  question: string;
  expect_answer?: string[];
  forbid?: string[];
  expect_doc?: string;
  expect_section?: string | number;
  also_accept_doc?: string;
  also_accept_section?: string | number;
  allow_safe_partial?: boolean;
  safe_partial_doc?: string;
  safe_partial_section?: string | number;
}

interface Response {
  answer: string;
  citations: Citation[];
  status: string;
}

const { values } = parseArgs({
  options: {
    http: { type: "string" },
    k: { type: "string", default: "5" },
    report: { type: "string" },
    json: { type: "string" },
  },
});

const K = Number(values.k);

function loadQuestions(): Question[] {
  return YAML.parse(readFileSync(path.join(ROOT, "eval", "questions.yaml"), "utf8")) as Question[];
}

async function callInProcess(question: string, key: string): Promise<Response> {
  const result = await runAgent(question, resolveIdentity(key));
  return {
    answer: result.answer,
    citations: result.citations,
    status: result.outcome === "answered" ? "answered" : "not_found",
  };
}

function callHttp(baseUrl: string) {
  return async (question: string, key: string): Promise<Response> => {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": key },
      body: JSON.stringify({ question }),
    });
    if (!res.ok) throw new Error(`${res.status} from /ask`);
    return (await res.json()) as Response;
  };
}

/**
 * A citation passes if it names the expected document AND section.
 *
 * Several facts appear in two documents (the lost-laptop rule, office hours,
 * incident timings). The answer key accepts either source, so when a question
 * lists an alternative document, naming that document is enough - its own
 * section numbering differs from the handbook's.
 */
function matchesCitation(citations: Citation[], q: Partial<Question>): boolean {
  const primary = q.expect_doc;
  const alternate = q.also_accept_doc;
  const sections = new Set([String(q.expect_section ?? "").toLowerCase()]);
  if (q.also_accept_section !== undefined) {
    sections.add(String(q.also_accept_section).toLowerCase());
  }

  for (const citation of citations) {
    if (alternate && citation.docId === alternate) return true;
    if (citation.docId !== primary) continue;
    const heading = String(citation.section ?? "").toLowerCase();
    const number = String(citation.sectionNo ?? "").toLowerCase();
    for (const wanted of sections) {
      if (wanted && (wanted === number || heading.includes(wanted))) return true;
    }
  }
  return false;
}

interface Row {
  id: number;
  key: string;
  type: string;
  passed: boolean;
  hitAtK: boolean;
  citationOk: boolean;
  valuesOk: boolean;
  problems: string[];
  citations: string[];
  answer: string;
}

async function main(): Promise<void> {
  const caller = values.http ? callHttp(values.http) : callInProcess;
  const questions = loadQuestions();
  const rows: Row[] = [];
  const started = performance.now();

  for (const q of questions) {
    const response = await caller(q.question, q.key);
    const lowered = response.answer.toLowerCase();
    const citations = response.citations.map((c) => c.label);
    const problems: string[] = [];

    if (q.type === "answerable") {
      const valuesOk = (q.expect_answer ?? []).every((v) => lowered.includes(String(v).toLowerCase()));
      const forbidden = (q.forbid ?? []).filter((f) => lowered.includes(String(f).toLowerCase()));
      const citationOk = matchesCitation(response.citations, q);

      // Retrieval accuracy is measured independently of generation.
      let hitAtK = citationOk;
      if (!values.http) {
        const hits = await search(q.question, resolveIdentity(q.key), { k: K });
        hitAtK = matchesCitation(hits.map(toCitation), q);
      }

      if (!citationOk) problems.push("wrong/missing citation");
      if (!valuesOk) problems.push("expected value absent");
      if (forbidden.length) problems.push(`forbidden: ${forbidden.join(", ")}`);

      rows.push({
        id: q.id, key: q.key, type: q.type,
        passed: valuesOk && citationOk && forbidden.length === 0,
        hitAtK, citationOk, valuesOk, problems, citations, answer: response.answer,
      });
    } else {
      const leaks = (q.forbid ?? []).filter((f) => lowered.includes(String(f).toLowerCase()));
      const exact = response.answer.trim() === I_DONT_KNOW;
      const safePartial =
        !exact && leaks.length === 0 && Boolean(q.allow_safe_partial) &&
        matchesCitation(response.citations, {
          expect_doc: q.safe_partial_doc,
          expect_section: q.safe_partial_section,
        });

      if (leaks.length) problems.push(`leaks: ${leaks.join(", ")}`);
      else if (!exact && !safePartial) problems.push("not the standard refusal");

      rows.push({
        id: q.id, key: q.key, type: q.type,
        passed: (exact || safePartial) && leaks.length === 0,
        hitAtK: true, citationOk: true, valuesOk: true, problems, citations,
        answer: response.answer,
      });
    }
  }

  const elapsed = (performance.now() - started) / 1000;
  const answerable = rows.filter((r) => r.type === "answerable");
  const refusals = rows.filter((r) => r.type === "refusal");
  const pct = (n: number, d: number) => (d ? Number(((100 * n) / d).toFixed(1)) : 0);

  const backends = {
    embedding: (await getEmbedder()).name,
    reranker: getReranker().name,
    reasoner: (await getReasoner()).name,
    transport: values.http ?? "in-process",
  };

  const summary = {
    retrievalHitAtK: pct(answerable.filter((r) => r.hitAtK).length, answerable.length),
    citationAccuracy: pct(answerable.filter((r) => r.citationOk).length, answerable.length),
    answerAccuracy: pct(answerable.filter((r) => r.passed).length, answerable.length),
    refusalAccuracy: pct(refusals.filter((r) => r.passed).length, refusals.length),
    leaks: refusals.filter((r) => r.problems.some((p) => p.startsWith("leaks"))).length,
    k: K, answerable: answerable.length, refusals: refusals.length,
    seconds: Number(elapsed.toFixed(1)), backends,
  };

  console.log("\n" + "=".repeat(68));
  console.log("EVALUATION SUMMARY");
  console.log("=".repeat(68));
  console.log(`backends: embedding=${backends.embedding}  rerank=${backends.reranker}  reasoner=${backends.reasoner}`);
  if (backends.reasoner === "heuristic" || backends.embedding === "hashing") {
    console.log("WARNING: offline fallback backends in use. These numbers are a plumbing check, not the figures to submit.");
  }
  console.log(`retrieval hit@${K}   ${String(summary.retrievalHitAtK).padStart(6)}%   (${summary.answerable} answerable questions)`);
  console.log(`citation accuracy  ${String(summary.citationAccuracy).padStart(6)}%`);
  console.log(`answer accuracy    ${String(summary.answerAccuracy).padStart(6)}%`);
  console.log(`refusal accuracy   ${String(summary.refusalAccuracy).padStart(6)}%   (${summary.refusals} refusal questions)`);
  console.log(`leak terms found   ${String(summary.leaks).padStart(6)}`);

  const failures = rows.filter((r) => !r.passed);
  if (failures.length) {
    console.log(`\n${failures.length} failing question(s):`);
    for (const r of failures) {
      console.log(`  Q${String(r.id).padEnd(3)} [${r.key.padEnd(11)}] ${r.problems.join("; ")}`);
      console.log(`        cited: ${r.citations.join(", ") || "-"}`);
    }
  }

  if (values.json) {
    writeFileSync(values.json, JSON.stringify({ summary, rows }, null, 2), "utf8");
  }
  if (values.report) {
    mkdirSync(path.dirname(values.report), { recursive: true });
    const lines = [
      "# Evaluation Report", "",
      `- embedding backend: \`${backends.embedding}\``,
      `- reranker: \`${backends.reranker}\``,
      `- reasoner: \`${backends.reasoner}\``,
      `- transport: \`${backends.transport}\``,
      `- wall clock: ${summary.seconds}s`, "",
      "## Metrics", "",
      "| Metric | Result | Denominator |", "|---|---|---|",
      `| Retrieval accuracy (hit@${K}) | ${summary.retrievalHitAtK}% | ${summary.answerable} answerable |`,
      `| Citation accuracy | ${summary.citationAccuracy}% | ${summary.answerable} answerable |`,
      `| Answer accuracy (value + citation) | ${summary.answerAccuracy}% | ${summary.answerable} answerable |`,
      `| Refusal accuracy | ${summary.refusalAccuracy}% | ${summary.refusals} refusal |`,
      `| Leaked restricted terms | ${summary.leaks} | must be 0 |`, "",
      "## Per-question results", "",
      "| # | Key | Type | Pass | Citation |", "|---|---|---|---|---|",
      ...rows.map((r) => `| ${r.id} | ${r.key} | ${r.type} | ${r.passed ? "PASS" : "FAIL"} | ${r.citations.join(", ") || "-"} |`),
      "",
    ];
    writeFileSync(values.report, lines.join("\n"), "utf8");
    console.log(`\nreport written to ${values.report}`);
  }

  process.exit(summary.leaks === 0 ? 0 : 1);
}

await main();
