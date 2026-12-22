import type { State } from "./types";
import { weeklyPublishedAt } from "./weekly-publication";
import { matchFrozenUntil } from "./match-freeze";
import { continuationWeek, jornadaEnd } from "./matchday";
import { addClubDays, clubDay } from "./calendar";
export function divisionRoundCompletion(
  s: State,
  seasonId: string,
  divisionId: string,
  weekStart: string,
  timestamp = Date.now(),
) {
  const season = s.seasons.find((e) => e._id === seasonId);
  const round = s.weeklyRounds.find(
    (r) =>
      r.weekStart === weekStart && (!r.seasonId || r.seasonId === seasonId),
  );
  const all = s.challenges.filter(
    (c) =>
      c.seasonId === seasonId &&
      c.divisionId === divisionId &&
      c.weekStart === weekStart &&
      !["cancelled", "refused"].includes(c.status),
  );
  // Postponed or frozen (vacation) games never hold back the rest of the division.
  // A game booked after the jornada's last day is postponed too. Played ones
  // keep counting, so published rankings stay as they were.
  const end = jornadaEnd(s, divisionId, weekStart);
  const frozen = all.filter(
    (c) =>
      (!c.scheduledAt && !!c.postponementReason) ||
      (c.deferredUntil && c.deferredUntil > weekStart) ||
      (c.status !== "completed" &&
        !!c.scheduledAt &&
        clubDay(c.scheduledAt) > end) ||
      matchFrozenUntil(s, c, timestamp) !== undefined,
  );
  const candidates = all.filter((c) => !frozen.includes(c));
  const games = candidates.filter((c) => c.status !== "expired");
  const completed = games.filter(
    (c) =>
      c.status === "completed" &&
      s.results.some((r) => r.challengeId === c._id),
  );
  const resultSignature = JSON.stringify(
    completed
      .map((c) => {
        const r = s.results.find((r) => r.challengeId === c._id)!;
        return [c._id, r.winnerId, r.score, r.setScores, r.confirmedAt];
      })
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  );
  // A jornada still running through the following week is followed by the
  // week after that one.
  const following = addClubDays(weekStart, 7);
  const nextWeek =
    continuationWeek(s, divisionId, following, timestamp) === weekStart
      ? addClubDays(weekStart, 14)
      : following;
  return {
    ready:
      !!season &&
      season.status === "active" &&
      !!weeklyPublishedAt(round, divisionId) &&
      // A week whose games are all frozen is finished; an empty week is not.
      !!all.length &&
      completed.length === games.length &&
      (!season.firstCompetitionWeek ||
        weekStart >= season.firstCompetitionWeek),
    completed: completed.length,
    total: games.length,
    pending: games.filter((c) => !completed.includes(c)).map((c) => c._id),
    frozen: frozen.map((c) => c._id),
    resultSignature,
    nextWeek,
    hasNextWeek: !!season && nextWeek <= season.end,
  };
}
export function divisionRankingPublished(
  s: State,
  seasonId: string,
  divisionId: string,
  weekStart: string,
  timestamp = Date.now(),
) {
  const completion = divisionRoundCompletion(
    s,
    seasonId,
    divisionId,
    weekStart,
    timestamp,
  );
  return (
    completion.ready &&
    s.seasons
      .find((e) => e._id === seasonId)
      ?.divisionRankingPublications?.some(
        (p) =>
          p.divisionId === divisionId &&
          p.weekStart === weekStart &&
          p.resultSignature === completion.resultSignature,
      )
  );
}
