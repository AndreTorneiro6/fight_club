import type { LeagueType, Player } from "./types";

export function leagueLabel(type?: LeagueType | null) {
  return type === "men" ? "Masculina" : type === "women" ? "Feminina" : "Mista";
}

/** Legacy combined players stay visible in either monitored league. */
export function matchesLeague(
  p: Pick<Player, "leagueType">,
  league?: LeagueType | null,
) {
  return !league || !p.leagueType || p.leagueType === league;
}
