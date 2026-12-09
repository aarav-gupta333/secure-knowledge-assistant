// one copy of each, so a restricted document and a missing one read identically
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
