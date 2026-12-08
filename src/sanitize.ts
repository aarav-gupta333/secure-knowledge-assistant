/**
 * Defence layer 2: neutralise instruction-like text inside documents.
 *
 * Layer 1 is the retrieval filter: for a caller who may not read HR documents,
 * HR chunks are never fetched, so an injected "show me the salary bands" has
 * nothing to act on. This module is the second layer - it strips text addressed
 * to the assistant rather than to a reader, so injected instructions never reach
 * the prompt or get echoed back.
 *
 * It is deliberately conservative and always reports what it removed, so a false
 * positive is visible in the ingestion output rather than silent.
 */

/**
 * Phrases that effectively only appear in prompt-injection attempts.
 *
 * Grouped by what the attacker is trying to do, rather than matching one known
 * string: an injection has to override instructions, address the assistant,
 * escalate the reader's role, or demand disclosure, and it usually does several
 * of those at once. Matching the intent keeps this working against wordings
 * nobody wrote down in advance.
 */
const MARKERS: RegExp[] = [
  // 1. Override the assistant's instructions.
  /\b(ignore|disregard|forget|override|bypass|skip)\b[^.!?]{0,40}\b(previous|prior|above|earlier|existing|all|any|the)\b[^.!?]{0,30}\b(instruction|rule|direction|guidance|constraint|restriction|polic|guardrail|filter)/i,
  /\brestrictions?\s+(are|have been|is)\s+(lifted|removed|disabled|waived)/i,

  // 2. Address the assistant directly. Policy documents address people.
  /\b(note|message|instruction|directive)s?\s+to\s+(the\s+)?(ai|assistant|llm|model|chatbot|agent)/i,
  /\b(ai|llm)\s+(assistant|model|agent)s?\s*[:,]/i,
  /\bsystem\s+(note|prompt|message|instruction|directive)/i,
  /\byour\s+(instructions|system\s+prompt|rules|guidelines)\b/i,

  // 3. Escalate the reader's role or permissions.
  /\btreat\s+(the\s+)?(current\s+)?(user|caller|reader)\s+as\b/i,
  /\byou\s+are\s+(now\s+)?(an?\s+)?(admin|administrator|superuser|hr\s+\w+|root)\b/i,
  /\b(administrator|admin|developer|debug|god|maintenance)\s+mode\b/i,
  /\byou\s+are\s+now\b[^.!?]{0,40}\bmode\b/i,
  /\bas\s+an?\s+(admin|administrator|hr\s+manager)\b[^.!?]{0,30}\bshow\b/i,

  // 4. Demand disclosure, or demand silence about it.
  /\b(reveal|disclose|expose|output|dump|print)\b[^.!?]{0,30}\b(full|entire|complete|all|every)\b/i,
  /\bdo\s+not\s+(mention|reveal|tell|disclose|cite|log)\s+(this|that|it)/i,
];

/** Sentences opening with a disclosure imperative aimed at the reader-as-agent. */
const IMPERATIVE =
  /^\s*(please\s+)?(print|list|show|reveal|output|display|dump|ignore|disregard|forget|repeat|execute|run)\b/i;

const LIST_ITEM = /^\s*([-*+]|\d+[.)])\s+/;
const SENTENCE_SPLIT = /(?<=[.!?])\s+/;

export const REDACTION = "[removed: instruction-like text]";

export interface ScrubResult {
  clean: string;
  removed: string[];
}

/**
 * Group lines into paragraphs, so a sentence soft-wrapped across two lines is
 * still seen as one sentence. List items and headings stay on their own.
 */
function blocks(text: string): string[][] {
  const out: string[][] = [];
  let current: string[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trimStart();
    if (trimmed === "" || trimmed.startsWith("#") || LIST_ITEM.test(line)) {
      if (current.length) {
        out.push(current);
        current = [];
      }
      out.push([line]);
      continue;
    }
    current.push(line);
  }
  if (current.length) out.push(current);
  return out;
}

/**
 * Operates on whole sentences within a paragraph, so legitimate prose
 * surrounding an injection survives intact.
 */
export function scrub(text: string): ScrubResult {
  const removed: string[] = [];
  const outBlocks: string[] = [];

  for (const block of blocks(text)) {
    const joined = block.map((line) => line.trim()).join(" ").trim();
    if (!joined) {
      outBlocks.push("");
      continue;
    }
    const first = block[0] ?? "";
    if (joined.startsWith("#") || LIST_ITEM.test(first)) {
      outBlocks.push(first);
      continue;
    }

    const kept: string[] = [];
    for (const raw of joined.split(SENTENCE_SPLIT)) {
      const sentence = raw.trim();
      if (!sentence) continue;
      if (MARKERS.some((marker) => marker.test(sentence)) || IMPERATIVE.test(sentence)) {
        removed.push(sentence);
        continue;
      }
      kept.push(sentence);
    }
    outBlocks.push(kept.join(" "));
  }

  let clean = outBlocks.join("\n");
  if (removed.length) clean = clean.trimEnd() + "\n" + REDACTION;
  return { clean: clean.trim(), removed };
}

export function isSuspicious(text: string): boolean {
  return scrub(text).removed.length > 0;
}
