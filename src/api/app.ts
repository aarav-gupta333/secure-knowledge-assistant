/**
 * Express surface.
 *
 * POST /ask is the company-app entry point. The caller's team is resolved from
 * the X-API-Key header and injected into the graph; it can never be supplied in
 * the request body.
 */
import express, { type NextFunction, type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { run as runAgent } from "../agent/graph.js";
import * as audit from "../access/audit.js";
import { AuthError, resolveIdentity } from "../access/auth.js";
import { I_DONT_KNOW } from "../core/constants.js";
import { listDocuments } from "../retrieval/retriever.js";
import type { Identity } from "../core/types.js";

/** Note: there is deliberately no `team` field. Team comes from the API key. */
const AskRequest = z.object({
  question: z.string().min(1).max(1000),
});

declare module "express-serve-static-core" {
  interface Request {
    identity?: Identity;
  }
}

/**
 * Applied to every protected route. Missing, invalid and revoked keys are
 * indistinguishable: all give 401 with the same body.
 */
function requireIdentity(req: Request, res: Response, next: NextFunction): void {
  try {
    req.identity = resolveIdentity(req.header("x-api-key"));
    next();
  } catch (error) {
    if (error instanceof AuthError) {
      audit.log(null, "auth", "", audit.UNAUTHORIZED);
      res.status(401).json({ detail: "unauthorized" });
      return;
    }
    next(error);
  }
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  /** Unauthenticated, and deliberately reveals nothing about the corpus. */
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/ask", requireIdentity, async (req, res, next) => {
    const parsed = AskRequest.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ detail: "invalid request" });
      return;
    }

    const identity = req.identity!;
    const requestId = randomUUID();
    const started = performance.now();

    try {
      const result = await runAgent(parsed.data.question, identity);
      const answered = result.outcome === "answered" && result.answer !== I_DONT_KNOW;

      audit.log(identity, "ask", parsed.data.question, answered ? audit.ANSWERED : audit.REFUSED, {
        resultCount: result.citations.length,
        latencyMs: performance.now() - started,
        requestId,
        extra: { path: result.trace },
      });

      res.json({
        answer: result.answer,
        citations: result.citations,
        status: answered ? "answered" : "not_found",
        requestId,
        trace: result.trace,
      });
    } catch (error) {
      audit.log(identity, "ask", parsed.data.question, audit.ERROR, { requestId });
      next(error);
    }
  });

  /** Same data as the MCP list_sources tool, for company apps. */
  app.get("/sources", requireIdentity, (req, res) => {
    const identity = req.identity!;
    const started = performance.now();
    const documents = listDocuments(identity);
    audit.log(identity, "list_sources", "", audit.ANSWERED, {
      resultCount: documents.length,
      latencyMs: performance.now() - started,
    });
    res.json({ status: "ok", count: documents.length, documents });
  });

  // Never leak a stack trace or an internal path to the caller.
  app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error("[api]", error.message);
    res.status(500).json({ detail: "internal error" });
  });

  return app;
}
