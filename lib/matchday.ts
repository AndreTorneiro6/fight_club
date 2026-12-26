import { challengeTeamRanks } from "./challenge-team-ranks";
import { formatSetScores, parseLegacySetScores } from "./set-scores";
import { isTitleMatch, isOfficialTitleMatch } from "./title-matches";
import { clubDay, clubWeek, addClubDays } from "./calendar";
import { weeklyPublishedAt } from "./weekly-publication";
import { weeklyOpeningAt } from "./weekly";
import { teamMembers } from "./ranking-groups";
import type { Season, State } from "./types";

export type PosterMode = "fixtures" | "results" | "title" | "title_results";
export const isResultPoster = (mode: PosterMode) =>
  mode === "results" || mode === "title_results";
export const isTitlePoster = (mode: PosterMode) =>
  mode === "title" || mode === "title_results";
export type MatchdayCard = {
  id: string;
  number: number;
  division: string;
  divisionCode: string;
  left: string[];
  right: string[];
  start?: string;
  court?: string;
  score?: string;
  winner?: "left" | "right";
  completed: boolean;
  titleFight?: boolean;
  attackerRank?: number;
  defenderRank?: number;
};
export function matchdayCards(
  state: State,
  week: string,
  divisionId: string,
  mode: PosterMode,
): MatchdayCard[] {
  return state.challenges
    .flatMap((challenge) => {
      if (["cancelled", "refused", "expired"].includes(challenge.status))
        return [];
      if (
        isTitlePoster(mode)
          ? !isOfficialTitleMatch(challenge, state)
          : isTitleMatch(challenge, state)
      )
        return [];
      if (divisionId !== "all" && challenge.divisionId !== divisionId)
        return [];
      const match = state.matches.find(
        (match) => match.challengeId === challenge._id,
      );
      const start = match?.start ?? challenge.scheduledAt;
      const assignedWeek = start
        ? clubWeek(start).start
        : (challenge.weekStart ??
          clubWeek(challenge.completedAt ?? challenge.createdAt).start);
      if (assignedWeek !== week) return [];
      const result = state.results.find(
        (result) => result.challengeId === challenge._id,
      );
      const completed = challenge.status === "completed";
      if (isResultPoster(mode) && !completed) return [];
      const division = state.divisions.find(
        (division) => division._id === challenge.divisionId,
      );
      const season = state.seasons.find(
        (season) => season._id === challenge.seasonId,
      );
      const players = season?.archivedRankings ?? state.players;
      const names = (
        id: string,
        snapshot?: { playerId: string; name: string }[],
      ) =>
        snapshot?.length
          ? snapshot.map((member) => member.name)
          : teamMembers(players, id).map((member) => member.name);
      const sets =
        result?.setScores ??
        challenge.setScores ??
        parseLegacySetScores(result?.score || challenge.score);
      const winnerId = completed
        ? (result?.winnerId ?? challenge.winnerId)
        : undefined;
      const ranks = challengeTeamRanks(state, challenge);
      return [
        {
          id: challenge._id,
          titleFight: isTitleMatch(challenge, state),
          attackerRank: ranks.attacker,
          defenderRank: ranks.defender,
          number: challenge.number,
          division: division?.name ?? "Liga",
          divisionCode: division?.code ?? "bronze",
          left: names(challenge.challengerId, challenge.challengerTeam),
          right: names(challenge.defenderId, challenge.defenderTeam),
          start,
          court: state.courts.find(
            (court) => court._id === (match?.courtId ?? challenge.courtId),
          )?.name,
          completed,
          score:
            completed && sets?.length
              ? result?.setScores?.length || challenge.setScores?.length
                ? formatSetScores(sets)
                : result?.score || challenge.score
              : undefined,
          winner:
            winnerId === challenge.challengerId
              ? ("left" as const)
              : winnerId === challenge.defenderId
                ? ("right" as const)
                : undefined,
        },
      ];
    })
    .sort(
      (a, b) =>
        (a.start ?? "9999").localeCompare(b.start ?? "9999") ||
        a.number - b.number,
    );
}
type JornadaState = Pick<
  State,
  "seasons" | "weeklyRounds" | "challenges" | "divisions"
>;

const dayMonth = (day: string) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "UTC",
  });

/** The weeks whose challenges have opened for a division, oldest first. */
export function launchedWeeks(
  state: JornadaState,
  season: Season,
  divisionId: string,
  now = Date.now(),
) {
  const first = season.firstCompetitionWeek ?? clubWeek(season.start).start;
  const inSeason = (w: string) => w >= first && w <= season.end;
  const current = clubWeek(now).start;
  const launched = new Set(
    state.weeklyRounds
      .filter((r) => {
        const publishedAt = weeklyPublishedAt(r, divisionId);
        if (!inSeason(r.weekStart) || !publishedAt) return false;
        const opening = weeklyOpeningAt(r, divisionId);
        return opening !== null && Date.parse(opening ?? publishedAt) <= now;
      })
      .map((r) => r.weekStart),
  );
  // A finished week with games was played, even if its opening was later held.
  for (const c of state.challenges) {
    const w = c.weekStart;
    if (
      w &&
      w < current &&
      inSeason(w) &&
      c.divisionId === divisionId &&
      !c.competitionRoundId &&
      !["cancelled", "refused", "expired"].includes(c.status)
    )
      launched.add(w);
  }
  return [...launched].sort();
}

/** Weeks run Monday to Sunday. When a jornada only opened after its own week
 * had started and the following week opens nothing new, that week is still
 * being played as the same jornada. Returns the jornada's own week. */
export function continuationWeek(
  state: JornadaState,
  divisionId: string,
  week: string,
  now = Date.now(),
) {
  const origin = addClubDays(week, -7);
  const season = state.seasons.find(
    (e) => e.start <= clubWeek(week).end && e.end >= week,
  );
  if (!season) return undefined;
  const launched = launchedWeeks(state, season, divisionId, now);
  if (launched.includes(week) || !launched.includes(origin)) return undefined;
  return runsOn(state, divisionId, origin) ? origin : undefined;
}

/** Whether a jornada opened after its own week had started and still has games
 * to play in the following one. */
function runsOn(state: JornadaState, divisionId: string, origin: string) {
  const week = addClubDays(origin, 7);
  const round = state.weeklyRounds.find((r) => r.weekStart === origin);
  const opened = round
    ? (weeklyOpeningAt(round, divisionId) ??
      weeklyPublishedAt(round, divisionId))
    : undefined;
  if (!opened || clubDay(opened) <= origin) return false;
  return state.challenges.some(
    (c) =>
      c.weekStart === origin &&
      c.divisionId === divisionId &&
      !c.competitionRoundId &&
      !["cancelled", "refused", "expired"].includes(c.status) &&
      !(c.deferredUntil && c.deferredUntil > origin) &&
      !(c.scheduledAt && clubDay(c.scheduledAt) < week),
  );
}

/** The last day of a jornada: its own Sunday, or the next one when it runs on.
 * A game booked after it counts as postponed. */
export function jornadaEnd(
  state: JornadaState,
  divisionId: string,
  week: string,
) {
  return clubWeek(runsOn(state, divisionId, week) ? addClubDays(week, 7) : week)
    .end;
}

/** A later jornada already opened, so this one needs no more handover work. */
export function jornadaSuperseded(
  state: JornadaState,
  season: Season,
  divisionId: string,
  week: string,
  now = Date.now(),
) {
  return launchedWeeks(state, season, divisionId, now).some((w) => w > week);
}

/** The week whose papers and games a division is playing today. */
export function runningWeek(
  state: JornadaState,
  divisionId: string,
  now = Date.now(),
) {
  const week = clubWeek(now).start;
  return continuationWeek(state, divisionId, week, now) ?? week;
}

/** The division's current jornada, the days it covers and the week of the
 * next one. A jornada opened ahead of its Monday is current once it opens. */
export function jornadaSpan(
  state: JornadaState,
  divisionId: string,
  now = Date.now(),
) {
  const calendar = clubWeek(now).start,
    following = addClubDays(calendar, 7);
  const season =
    state.seasons.find((e) => e.status === "active") ??
    state.seasons.find((e) => e.status === "paused");
  const early =
    !!season &&
    launchedWeeks(state, season, divisionId, now).includes(following);
  const week = early ? following : runningWeek(state, divisionId, now);
  const reached = early ? following : calendar,
    after = addClubDays(reached, 7);
  const last =
    continuationWeek(state, divisionId, after, now) === week ? after : reached;
  // An early or carried jornada starts on the day it opened, not on its Monday.
  const round = state.weeklyRounds.find((r) => r.weekStart === week);
  const opened =
    (early || last > week) && round
      ? (weeklyOpeningAt(round, divisionId) ??
        weeklyPublishedAt(round, divisionId))
      : undefined;
  return {
    week,
    start: opened ? clubDay(opened) : week,
    end: clubWeek(last).end,
    next: addClubDays(last, 7),
  };
}

function divisionJornada(
  state: JornadaState,
  season: Season,
  week: string,
  divisionId: string,
  now: number,
) {
  const first = season.firstCompetitionWeek ?? clubWeek(season.start).start;
  const weeks = launchedWeeks(state, season, divisionId, now);
  const index = weeks.indexOf(week);
  if (index >= 0) return index + 1;
  // Not launched yet: preview the number it takes when its challenges open.
  const carried = continuationWeek(state, divisionId, week, now);
  if (carried) return weeks.indexOf(carried) + 1;
  const last = weeks.at(-1);
  let next = [clubWeek(now).start, first, last ? addClubDays(last, 7) : first]
    .sort()
    .at(-1)!;
  // A week still playing the previous jornada takes no new number.
  if (continuationWeek(state, divisionId, next, now))
    next = addClubDays(next, 7);
  if (week < next) return undefined;
  return (
    weeks.length +
    1 +
    Math.round((Date.parse(week) - Date.parse(next)) / (7 * 86400000))
  );
}

/** A division's jornada: its Nth week with challenges launched in the season.
 * Without a division, defined only when every division is on the same number. */
export function matchdayNumber(
  state: JornadaState,
  week: string,
  divisionId?: string,
  now = Date.now(),
): number | undefined {
  const season = state.seasons.find(
    (season) => season.start <= clubWeek(week).end && season.end >= week,
  );
  if (
    !season ||
    (season.firstCompetitionWeek && week < season.firstCompetitionWeek)
  )
    return undefined;
  if (divisionId && divisionId !== "all")
    return divisionJornada(state, season, week, divisionId, now);
  const numbers = new Set(
    state.divisions.map((d) =>
      divisionJornada(state, season, week, d._id, now),
    ),
  );
  return numbers.size === 1 ? [...numbers][0] : undefined;
}

/** The jornada printed on a poster. Posters group games by the day they are
 * played, so games carried into a later week keep their own jornada. */
export function posterJornada(
  state: JornadaState,
  week: string,
  divisionId: string,
  cards: { id: string }[],
  now = Date.now(),
) {
  const own = new Set(
    cards.map((card) => {
      const c = state.challenges.find((c) => c._id === card.id);
      return c?.weekStart
        ? matchdayNumber(state, c.weekStart, c.divisionId, now)
        : undefined;
    }),
  );
  if (!own.size) return matchdayNumber(state, week, divisionId, now);
  // Games from different jornadas on one poster have no single number.
  return own.size === 1 ? [...own][0] : undefined;
}

/** How a competition week is named everywhere: by jornada, per division. */
export function matchdayWeekLabel(
  state: JornadaState,
  week: string,
  divisionId?: string,
  now = Date.now(),
) {
  const number = matchdayNumber(state, week, divisionId, now);
  if (number !== undefined) return `Jornada ${number}`;
  if (!divisionId || divisionId === "all") {
    const each = state.divisions.flatMap((d) => {
      const n = matchdayNumber(state, week, d._id, now);
      return n === undefined ? [] : [`${d.name}: Jornada ${n}`];
    });
    if (each.length) return each.join(" · ");
  }
  // Preparation and never-opened weeks have no number; keep them identifiable.
  const { start, end } = clubWeek(week);
  return `Sem jornada (${dayMonth(start)} a ${dayMonth(end)})`;
}
