import { PUBLIC_TEAM } from "../core/constants.js";
import type { Team } from "../core/types.js";

export const VALID_TEAMS: ReadonlySet<string> = new Set(["hr", "finance", "general"]);

export function isTeam(value: string): value is Team {
  return VALID_TEAMS.has(value);
}

export function allowedTeams(team: Team): string[] {
  if (!VALID_TEAMS.has(team)) throw new Error(`unknown team: ${team}`);
  return team === "general" ? [PUBLIC_TEAM] : [team, PUBLIC_TEAM];
}
