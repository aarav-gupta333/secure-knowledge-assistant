/**
 * Single source of truth for the two strings the assessment checks byte-for-byte.
 *
 * Rule 2 of the brief: a restricted document must produce exactly the same reply
 * as a missing one. Defining these once is what makes that guarantee hold.
 */

export const I_DONT_KNOW =
  "I don't know. I could not find this information in the documents available to you.";

export const NOT_FOUND = {
  status: "not_found",
  message: "No matching document section was found.",
} as const;

export const UNAUTHORIZED = {
  status: "unauthorized",
  message: "Invalid or missing API key.",
} as const;

export const PUBLIC_TEAM = "all";
