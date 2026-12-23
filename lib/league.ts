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
  // Another league's seasons and managed competitions are invisible, so they
  // cannot date or switch off this league's automation.
  const hidden = new Set(
    s.seasons
      .filter((x) => x.leagueType && x.leagueType !== league)
      .map((x) => x._id),
  );
  const narrowed: Record<string, unknown[]> = {
    divisions: s.divisions.filter((d) => divisionLeague(d) === league),
    seasons: s.seasons.filter((x) => !hidden.has(x._id)),
  };
  if (s.competitionConfigurations)
    narrowed.competitionConfigurations = s.competitionConfigurations.filter(
      (c) => !hidden.has(c.seasonId),
    );
  const view = { ...s, ...narrowed } as State;
  const before = { ...view } as unknown as Record<string, unknown>,
    sizes = new Map(
      Object.entries(narrowed).map(([key, list]) => [key, list.length]),
    );
  const result = run(view);
  for (const [key, value] of Object.entries(view)) {
    const size = sizes.get(key);
    if (size === undefined) {
      if (value !== before[key]) Object.assign(s, { [key]: value });
    } else if (value !== before[key] || (value as unknown[]).length !== size) {
      // Keep the other league's entries around whatever this pass changed.
      const shown = new Set(narrowed[key]);
      const all = s[key as keyof State] as unknown as unknown[];
      Object.assign(s, {
        [key]: [...all.filter((x) => !shown.has(x)), ...(value as unknown[])],
      });
    }
  }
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
/** The league an administrator chose to look at, if they have chosen one. */
export function requestedLeague(request: Request): LeagueType | undefined {
  const chosen = new RegExp(`(?:^|;\\s*)${LEAGUE_COOKIE}=(men|women)(?:;|$)`).exec(
    request.headers.get("cookie") ?? "",
  )?.[1];
  return chosen as LeagueType | undefined;
}

/**
 * An administrator using the player view can look at the other league: in this
 * read-only snapshot only, their profile stands in that league's top division.
 */
function previewAsPlayer(s: State, playerId: string, league: LeagueType) {
  const me = s.players.find((p) => p._id === playerId);
  if (!me || me.spectator || playerLeague(s, me) === league) return;
  const [division] = s.divisions
    .filter((d) => divisionLeague(d) === league)
    .sort((a, b) => a.tier - b.tier);
  if (!division) return;
  const position =
    1 +
    Math.max(
      0,
      ...s.players
        .filter((p) => p.divisionId === division._id && p.status !== "removed")
        .map((p) => p.position),
    );
  Object.assign(me, {
    divisionId: division._id,
    leagueType: league,
    position,
    previousPosition: position,
    partner: "",
    partnerId: undefined,
  });
}

/**
 * Narrows a freshly read snapshot to one league. Players see their own league,
 * administrators the one they chose. Never save the result back.
 */
export function scopeToLeague(
  s: State,
  actor: { playerId?: string; role: string; accountRole?: string },
  chosen?: LeagueType,
): LeagueType | undefined {
  if (
    chosen &&
    actor.playerId &&
    actor.accountRole === "admin" &&
    actor.role === "player"
  )
    previewAsPlayer(s, actor.playerId, chosen);
  const me = s.players.find((p) => p._id === actor.playerId);
  const league =
    actor.role === "admin"
      ? (chosen ?? "men")
      : me && (playerLeague(s, me) ?? undefined);
  if (!league) return undefined;
  const separated = league === "women" || hasWomenLeague(s);
  // Unlabelled players without a division, pending sign-ups included, are men:
  // nobody reaches the women's league without being placed or invited there.
  if (separated)
    for (const p of s.players)
      p.leagueType = playerLeague(s, p) ?? "men";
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
