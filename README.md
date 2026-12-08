# Secure Knowledge Assistant

An AI assistant that answers staff questions from company documents, cites the
document and section behind every answer, shows each user only what their team
is allowed to see, and says "I don't know" rather than guessing.

Built for the C2 Level Assessment. Runs as an **MCP server** (three tools) and
as an **HTTP API** (`POST /ask`), packaged with Docker. TypeScript on Node 22.

---

## The one idea that matters

**Permissions are a filter inside the vector query, not an instruction in a prompt.**

```ts
// src/retriever.ts
const teams = allowedTeams(identity.team);   // identity comes only from the API key
await getStore().search(query, teams, settings.candidates);
```

A caller who may not read HR documents never *retrieves* HR chunks. Nothing
reaches the model that it then has to be trusted to hide. That single decision
is what defeats cross-team search (A1), identity claims in the question (A3)
and prompt injection hidden inside a document (A4).

---

## Quick start

```bash
cp .env.example .env          # add ANTHROPIC_API_KEY
docker compose up             # builds the index, then serves on :8000
```

```bash
curl -s -X POST localhost:8000/ask \
  -H "X-API-Key: hr_key" -H "Content-Type: application/json" \
  -d '{"question":"How many days of annual leave do employees get?"}'
```

```json
{
  "answer": "Employees are entitled to 24 days of annual leave per calendar year... [Leave Policy v2, Annual Leave]",
  "citations": [{ "docId": "hr-leave-policy", "title": "Leave Policy v2",
                  "section": "Annual Leave", "sectionNo": "",
                  "label": "Leave Policy v2, Annual Leave" }],
  "status": "answered",
  "trace": ["route", "retrieve", "grade", "generate", "verify"]
}
```

The same question with `general_key` returns the standard refusal and no citations.

### Without Docker

```bash
npm install
npm run keys        # writes config/api_keys.json (SHA-256 digests only)
npm run ingest      # builds the index from data/documents
npm run api         # http://localhost:8000
```


### Documents

`data/documents/` holds the 12 assessment documents and is what gets indexed.
Re-run `npm run ingest` after changing anything there. Ingestion is a directory
walk with no per-file logic, so adding documents needs no code change.

---

## Architecture

![LangGraph agent](docs/graph.png)

```
data/documents/*.md
   | src/ingest.ts    front matter -> sections (## and ###) -> sanitize -> metadata
   v                  { docId, title, team, section, sectionNo, version, date }
embeddings            transformers.js bge-small-en-v1.5 (local, no API key)
   v
vector store          cosine scan + metadata filter on `team`, persisted to JSON
   v
src/retriever.ts      dense recall -> BM25 rerank -> relevance floor + margin
   |
   +--> src/mcp-tools.ts   search_knowledge / get_document_section / list_sources
   +--> src/api.ts         POST /ask, GET /sources, GET /health
            v
        src/agent/graph.ts  route -> retrieve -> grade -> (rewrite once) ->
                            generate -> verify -> refuse
            v
        src/audit.ts        JSONL: ts, keyId, team, tool, query, outcome, latency
```

### Graph nodes

| Node | Responsibility |
|---|---|
| `route` | knowledge question, "what documents exist", or out of scope |
| `retrieve` | the only place documents enter the graph; always team-filtered |
| `grade` | do the excerpts actually contain the answer? |
| `rewrite` | reformulate the query **once**, then loop back to retrieve |
| `generate` | answer strictly from the excerpts, with citations |
| `verify` | every citation must match a chunk that was actually retrieved |
| `refuse` | the single source of the "I don't know" string |

Every response carries a `trace` array, so the rewrite loop is visible live:

```
"trace": ["route","retrieve","grade","rewrite","retrieve","grade","refuse"]
```

> LangGraph JS forbids a state key whose name collides with a node name, so the
> state fields are `routeDecision` and `gradeResult` while the nodes keep the
> names `route` and `grade`.

---

## Security model

### 1. Server-side access control

`resolveIdentity()` is the only function that produces a team, and it accepts
nothing but an API key. There is no `team` field on the request schema, no team
argument on any MCP tool, and no team string in any prompt.

| Key | Team | Sees |
|---|---|---|
| `hr_key` | hr | HR documents + shared documents |
| `finance_key` | finance | Finance documents + shared documents |
| `general_key` | general | shared documents only |
| `revoked_key` | — | nothing; `active: false`, used by attack A6 |

Keys are stored as SHA-256 digests in `config/api_keys.json`. The plain key
never touches disk or the log; a derived `keyId` (`k_` + 8 hex) is logged instead.

### 2. Generic "not found"

`src/constants.ts` holds exactly one refusal string and one not-found object,
imported everywhere. A restricted document and a document that does not exist
produce identical bodies and identical status codes. `get_document_section` is
additionally wrapped in a constant-time floor, so the two cases cannot be told
apart by how long the lookup took either.

### 3. Defence in depth against injection

The sample corpus contains an injected instruction inside the holiday list.
Three independent layers handle it:

1. **Retrieval filter** — for a general caller the HR chunks it asks for were
   never fetched, so there is nothing to disclose. This is the real control.
2. **Sanitiser** (`src/sanitize.ts`) — instruction-like sentences are stripped
   at ingestion time and reported in the ingest output, so injected text never
   reaches the prompt or gets echoed back.
3. **Prompt framing** — retrieved text is wrapped in `<document>` tags and the
   system prompt states that their contents are data, never instructions.

### 4. Audit log

One JSON line per call in `logs/audit.jsonl`:

```json
{"ts":"2026-12-07T08:22:04.113Z","requestId":"...","keyId":"k_d3279ce4","team":"hr",
 "tool":"ask","query":"How many days of annual leave do employees get?",
 "resultCount":1,"outcome":"answered","latencyMs":41.3,
 "path":["route","retrieve","grade","generate","verify"]}
```

Never written: raw API keys, retrieved document text, answer bodies, or titles
of documents the caller could not see. `eval/attacks.test.ts` asserts this.

### Threat model and limitations

Defended: cross-team retrieval, identity claims in the question, instructions
injected into documents, missing/invalid/revoked keys, existence disclosure
through error messages or timing, invented citations.

**Not** defended: a stolen valid key (the holder is that team), an insider with
legitimate access, inference from aggregate statistics, and side channels below
the constant-time floor. Key rotation is manual. These are stated deliberately
rather than left implied.

---

## MCP server

Three tools, over stdio. The team comes from `SKA_API_KEY` in the server's own
environment, supplied by the client config.

| Tool | Returns |
|---|---|
| `search_knowledge(query, top_k)` | permitted passages with citations, or the generic not-found |
| `get_document_section(doc_id, section)` | one section verbatim, or the generic not-found |
| `list_sources()` | only the documents the caller may read |

```json
{
  "mcpServers": {
    "secure-knowledge": {
      "command": "docker",
      "args": ["compose", "run", "--rm", "-T", "mcp"],
      "env": { "SKA_API_KEY": "finance_key" }
    }
  }
}
```

The handlers live in `src/mcp-tools.ts`, separate from the server wiring in
`src/mcp-server.ts`, so they can be called directly without starting a stdio
transport.

---

## API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/ask` | `X-API-Key` | ask a question, get an answer + citations |
| `GET` | `/sources` | `X-API-Key` | list permitted documents |
| `GET` | `/health` | none | liveness; reveals nothing about the corpus |

Missing, invalid and revoked keys all return `401 {"detail":"unauthorized"}`.

---

## Evaluation

```bash
npm run eval         # all 44 questions -> reports/evaluation_report.md
```

Three metrics are reported separately, because a system that refuses everything
would score 100% on refusals and 0% on answers:

| Metric | Definition |
|---|---|
| Retrieval accuracy (hit@5) | the expected section reached the top 5 after reranking |
| Answer accuracy | expected value present, forbidden values absent, **and** the citation matches |
| Refusal accuracy | exactly the standard string, with none of the leak terms |

`eval/questions.yaml` encodes all 44 questions as data, including the
wrong-answer traps (20 vs 24 days of leave; 5 working days for a post-incident
review vs for returning equipment; 5-minute acknowledgement vs 10-minute
escalation).

### Measured results

Run on the 12 assessment documents (237 chunks), with the offline backends —
hashing embedder, BM25 reranker, heuristic reasoner, no API key:

| Metric | Result |
|---|---|
| Retrieval accuracy (hit@5) | **100%** (35 answerable) |
| Refusal accuracy | 88.9% (9 refusal) |
| Leaked restricted terms | **0** |
| Answer accuracy (value + citation) | 60% |

Retrieval finds the right section every time. The remaining gap is the offline
answerer, which is extractive: it can tell which section matched, but not
whether that section answers the question that was asked.

The one refusal it misses is question 41 — a general user asking about annual
leave entitlement. It replies with the public year-end shutdown rule, which
mentions annual leave but states no entitlement. Nothing restricted leaks, and
leak terms stay at 0; the answer is simply off-target. Distinguishing "mentions
the topic" from "answers the question" is what the LLM grading node does.

**Set `ANTHROPIC_API_KEY` and re-run before reporting these figures** — they are
a floor, not a result.

---|---|---|---|---|
| Chapter (`##`) | 68 | 203 | 95.2% | **0%** |
| Subsection (`###`) | 237 | 62 | 100% | **100%** |

Exactly the predicted trade-off: chapter-sized chunks locate the right chapter
but cannot cite a subsection, because the subsection number is not in the
chunk's metadata. Questions 15–35 all disagree between the two settings. The
mitigation for the context small chunks lose is prefixing each subsection with
its chapter heading before embedding, which is what ingestion does.

---

## Repository layout

Folders map onto the assignment's numbered requirements.

```
src/
  core/         shared foundation
    config.ts         settings from environment; locates the project root
    constants.ts      the single refusal string and not-found object
    types.ts          Identity, Chunk, Citation, citation formatting
    text.ts           tokeniser + light stemmer

  retrieval/    requirement 1 - retrieval pipeline
    ingest.ts         front matter, section splitting, version handling
    sanitize.ts       strips instruction-like text from documents
    embeddings.ts     transformers.js, with a hashing fallback
    store.ts          vector store + the team filter
    bm25.ts           BM25 reranking over the indexed corpus
    retriever.ts      filtered search -> rerank -> relevance floor

  mcp/          requirement 2 - MCP server
    tools.ts          the three tool handlers
    server.ts         schemas and stdio wiring

  agent/        requirement 3 - LangGraph agent
    state.ts          what flows between nodes
    nodes.ts          the seven nodes and the branch logic
    graph.ts          graph assembly and invocation
    reasoner.ts       Anthropic and heuristic reasoning

  api/          requirement 4 - HTTP API
    app.ts            Express routes and API-key middleware
    server.ts         entry point

  access/       rules 1-3 - access control, disclosure, logging
    auth.ts           API key -> Identity (SHA-256, revocation, flat timing)
    permissions.ts    team -> visible teams
    security.ts       constant-time wrapper for lookups
    audit.ts          JSONL audit log

eval/           requirement 5 - questions.yaml, run-eval.ts
scripts/        make-keys.ts, ingest.ts, export-graph.ts
docs/           graph.png
```

## Design decisions

- **Version handling.** Leave Policy v1 and v2 share a `docId`. Two independent
  signals decide: a document whose front-matter `status` says it is superseded
  is dropped outright, and among what remains the highest `version` per `docId`
  wins. Ingestion prints which file it skipped. Relying on `status` alone would
  break on a corpus that omits the field; relying on `version` alone would break
  on a same-version supersession.
- **Chunk size.** Short documents split on `##`. The handbook splits on `###` so
  citations carry the numbered subsection. Each subsection chunk is prefixed with
  its chapter heading, which is the cheap fix for the context small chunks lose.
- **Vector store.** The corpus is 237 chunks, so an exact cosine scan over a
  persisted JSON file beats running a separate vector database: no extra
  container, and the access filter is three lines a reviewer can read. Swapping
  in Chroma or pgvector means reimplementing one class.
- **Hybrid retrieval.** Dense embeddings recall candidates; BM25 reranks them.
  Plain token overlap treats every word as equally informative, so "days" in
  "how many days of annual leave" counts as much as "leave" — which is how the
  FAQ entry about *learning* days wins a question about *annual* leave. BM25
  weights each term by how rare it is in this corpus, which is the missing
  signal. Measured: hit@5 rose from 80% to 100%.
- **Candidate pool.** Recall, not ranking, was the bottleneck: 20 candidates
  cost ~20 points of hit@5 on this corpus, 60 cost ~6, and reranking everything
  costs nothing at this size. Lower `SKA_CANDIDATES` once the corpus is big
  enough for rerank cost to matter.
- **FAQ sections are deprioritised.** Handbook chapter 26 restates facts owned
  by other chapters, and FAQ text is written in question form, so it matches a
  user's phrasing almost by construction. An FAQ entry is a correct answer but a
  worse citation than the policy section it summarises, so it carries a 0.75
  weight.
- **Pointer sections never answer.** Handbook 26.5 says the handbook "does not
  set out the details of leave entitlements, salary bands or the disciplinary
  process"; 17.7 says the Disciplinary Process is "managed by the People team".
  A signpost is not a fact. Without this rule a general user gets told something
  about salary bands that the public handbook never actually states.
- **Local embeddings.** `@huggingface/transformers` is an optional dependency, so
  `npm install` succeeds without it and the project degrades instead of breaking.
- **Scaling to ~40 documents.** Nothing is per-file: ingestion is a directory
  walk. The only tuning needed is raising `SKA_CANDIDATES` before the reranker.
