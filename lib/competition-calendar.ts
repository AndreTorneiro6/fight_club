import type { State } from "./types";
import { clubWeek } from "./calendar";
export function firstCompetitionWeek(s: Pick<State, "seasons">) {
  return (
    s.seasons.find((e) => e.status === "active") ??
    s.seasons.find((e) => e.status === "paused")
  )?.firstCompetitionWeek;
}
export function seasonWeek(
  s: Pick<State, "seasons">,
  value: string | number = Date.now(),
) {
  const week = clubWeek(value).start,
    first = firstCompetitionWeek(s);
  return first && week < first ? first : week;
}

/**
 * A week's round is shared by both leagues but stamped with one season. From the
 * other league's view it belongs to the season running that week.
 */
export function roundSeasonId(
  s: Pick<State, "seasons">,
  r: { seasonId?: string; weekStart: string },
) {
  if (!r.seasonId || s.seasons.some((x) => x._id === r.seasonId))
    return r.seasonId;
  return s.seasons.find(
    (x) =>
      (x.status === "active" || x.status === "paused") &&
      r.weekStart >= clubWeek(x.start).start &&
      r.weekStart <= x.end,
  )?._id;
}
