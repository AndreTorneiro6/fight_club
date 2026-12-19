import type { State } from "./types";
import { clubWeek } from "./calendar";
import { dynamicWeeklyEnabled, dynamicWeeklyPlan } from "./dynamic-weekly";
import { jornadaSpan } from "./matchday";
import { weeklyOpeningAt } from "./weekly";
import { weeklyPublishedAt } from "./weekly-publication";
import { waitingMandatoryMatchups } from "./mandatory-matchups";
import { usesManagedCompetition } from "./competition-mode";

export const LAST_GAME_ASSIGNED = "mandatory.matchup.auto-assigned";

/** The one game still missing from a division's open jornada. `pair` is set
 * only when a single pairing can make it; otherwise the administrator chooses.
 */
export function lastRemainingGame(
  s: State,
  divisionId: string,
  now = Date.now(),
) {
  if (
    !dynamicWeeklyEnabled(s) ||
    !s.seasons.some((e) => e.status === "active") ||
    usesManagedCompetition(s, divisionId)
  )
    return undefined;
  const { week } = jornadaSpan(s, divisionId, now);
  const round = s.weeklyRounds.find((r) => r.weekStart === week);
  const publishedAt = weeklyPublishedAt(round, divisionId);
  if (!round || !publishedAt) return undefined;
  const opening = weeklyOpeningAt(round, divisionId);
  if (opening === null || Date.parse(opening ?? publishedAt) > now)
    return undefined;
  const games = s.challenges.filter(
    (c) =>
      !c.competitionRoundId &&
      c.divisionId === divisionId &&
      (c.weekStart ?? clubWeek(c.createdAt).start) === week &&
      !["cancelled", "refused", "expired"].includes(c.status),
  );
  // "Left" means the jornada already has games, and an unanswered challenge
  // may still become one of them.
  if (
    !games.length ||
    games.some(
      (c) => c.status === "pending" && Date.parse(c.respondBy) > now,
    ) ||
    waitingMandatoryMatchups(s, week, divisionId).length ||
    round.manualMatchups?.[divisionId]?.pairs.some((p) => !p.challengeId)
  )
    return undefined;
  const plan = dynamicWeeklyPlan(s, divisionId, week);
  if (plan.errors.length || plan.canonical.length !== 1) return undefined;
  const pair = plan.forced.length === 1 ? plan.forced[0] : undefined;
  // Once assigned, an administrator's removal or cancellation is respected.
  if (
    pair &&
    s.audit.some((a) => {
      if (a.action !== LAST_GAME_ASSIGNED) return false;
      const d = JSON.parse(a.details);
      return (
        d.weekStart === week &&
        d.attackerKey === pair.attackerKey &&
        d.defenderKey === pair.defenderKey
      );
    })
  )
    return undefined;
  return { week, pair };
}
