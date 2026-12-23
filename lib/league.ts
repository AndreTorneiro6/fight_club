import type { Division, LeagueType, Player, State } from "./types";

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

export const divisionLeague = (d: Pick<Division, "leagueType">): LeagueType =>
  d.leagueType ?? "men";

export const hasWomenDivisions = (s: Pick<State, "divisions">) =>
  s.divisions.some((d) => d.leagueType === "women");

/** Leagues separate once the women have divisions or a season of their own. */
export const hasWomenLeague = (s: Pick<State, "divisions" | "seasons">) =>
  hasWomenDivisions(s) ||
  s.seasons.some(
    (x) => x.leagueType === "women" && x.status !== "completed",
  );

/** A player's division decides; without one, the league they registered for. */
export function playerLeague(
  s: Pick<State, "divisions">,
  p: Pick<Player, "divisionId" | "leagueType">,
): LeagueType | null {
  const division = s.divisions.find((d) => d._id === p.divisionId);
  return division ? divisionLeague(division) : (p.leagueType ?? null);
}

/** One pass per league; a single unscoped pass while there is only one. */
export const leaguePasses = (
  s: Pick<State, "divisions" | "seasons">,
): (LeagueType | null)[] => (hasWomenLeague(s) ? ["men", "women"] : [null]);

/**
 * Runs league logic on a view holding only that league's divisions and seasons,
 * so "the active season" and "every division" mean this league's. Everything
 * else is shared with `s`; arrays the logic replaces are copied back.
 */
export function inLeague<T>(
  s: State,
  league: LeagueType | null,
  run: (view: State) => T,
): T {
  if (!league) return run(s);
  const view: State = {
    ...s,
    divisions: s.divisions.filter((d) => divisionLeague(d) === league),
    seasons: s.seasons.filter(
      (season) => !season.leagueType || season.leagueType === league,
    ),
  };
  const before = { ...view };
  const result = run(view);
  for (const key of Object.keys(view) as (keyof State)[])
    if (view[key] !== before[key]) Object.assign(s, { [key]: view[key] });
  return result;
}

/** The single league of the active seasons; null when both (or neither) run. */
export function onlyActiveLeague(
  seasons: { status: string; leagueType?: LeagueType | null }[],
): LeagueType | null {
  const active = seasons.filter((s) => s.status === "active");
  return active.length === 1 ? (active[0].leagueType ?? null) : null;
}

export const LEAGUE_COOKIE = "fc_league";
/** The league an administrator chose to look at; men's until they choose. */
export function requestedLeague(request: Request): LeagueType {
  return new RegExp(`(?:^|;\\s*)${LEAGUE_COOKIE}=women(?:;|$)`).test(
    request.headers.get("cookie") ?? "",
  )
    ? "women"
    : "men";
}

/**
 * Narrows a freshly read snapshot to one league. Players see their own league,
 * administrators the one they chose. Never save the result back.
 */
export function scopeToLeague(
  s: State,
  actor: { playerId?: string; role: string },
  chosen?: LeagueType,
): LeagueType | undefined {
  const me = s.players.find((p) => p._id === actor.playerId);
  const league =
    actor.role === "admin" ? chosen : me && (playerLeague(s, me) ?? undefined);
  if (!league) return undefined;
  const separated = league === "women" || hasWomenLeague(s);
  const players = s.players.filter(
    (p) => p._id === actor.playerId || (playerLeague(s, p) ?? league) === league,
  );
  s.divisions = s.divisions.filter((d) => divisionLeague(d) === league);
  const divisionIds = new Set(s.divisions.map((d) => d._id));
  s.players = players;
  s.seasons = s.seasons.filter(
    (x) => !x.leagueType || x.leagueType === league,
  );
  s.challenges = s.challenges.filter(
    (c) => !c.divisionId || divisionIds.has(c.divisionId),
  );
  s.champions = s.champions.filter((c) => divisionIds.has(c.divisionId));
  return separated ? league : undefined;
}
