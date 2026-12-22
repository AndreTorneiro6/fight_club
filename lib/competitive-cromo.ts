import { attributeKeys, type PadelAttributes } from "./padel-attributes";
import type { Challenge, State } from "./types";

const divisionRating: Record<string, number> = {
  ouro: 80,
  prata: 70,
  bronze: 60,
};
const clamp = (value: number) => Math.max(0, Math.min(99, value));

function team(challenge: Challenge, side: "challenger" | "defender") {
  return new Set([
    challenge[`${side}Id`],
    ...(challenge[`${side}Team`] ?? []).map((player) => player.playerId),
  ]);
}

function seeded(value: string) {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Stable result-driven variation: every confirmed win raises two attributes; every loss lowers them. */
export function competitiveCromoAssessment(
  state: State,
  playerId: string,
  seasonId?: string,
) {
  const player = state.players.find((entry) => entry._id === playerId),
    division = state.divisions.find(
      (entry) => entry._id === player?.divisionId,
    ),
    attributes = Object.fromEntries(
      attributeKeys.map((key) => [key, 50]),
    ) as PadelAttributes;
  let wins = 0,
    losses = 0;
  const results = state.results
    .filter(
      (result) =>
        (!seasonId || result.seasonId === seasonId) &&
        Number.isFinite(Date.parse(result.confirmedAt)),
    )
    .map((result) => ({
      result,
      challenge: state.challenges.find(
        (challenge) =>
          challenge._id === result.challengeId &&
          challenge.status === "completed" &&
          (!seasonId || challenge.seasonId === seasonId),
      ),
    }))
    .filter(
      ({ result, challenge }) =>
        challenge &&
        !challenge.refusalReason &&
        !/falta de comparência|recusa|forfeit|walkover|w\/o|autom[aá]tic/i.test(
          result.score,
        ),
    )
    .sort(
      (a, b) =>
        a.result.confirmedAt.localeCompare(b.result.confirmedAt) ||
        a.result._id.localeCompare(b.result._id),
    );
  for (const { result, challenge } of results) {
    const challenger = team(challenge!, "challenger"),
      defender = team(challenge!, "defender"),
      own = challenger.has(playerId)
        ? challenger
        : defender.has(playerId)
          ? defender
          : null;
    if (!own) continue;
    const won = own.has(result.winnerId),
      direction = won ? 1 : -1,
      first = seeded(`${result._id}:${playerId}:first`) % attributeKeys.length,
      secondOffset =
        1 +
        (seeded(`${result._id}:${playerId}:second`) %
          (attributeKeys.length - 1)),
      second = (first + secondOffset) % attributeKeys.length;
    attributes[attributeKeys[first]] = clamp(
      attributes[attributeKeys[first]] +
        direction * (1 + (seeded(`${result._id}:${playerId}:a`) % 3)),
    );
    attributes[attributeKeys[second]] = clamp(
      attributes[attributeKeys[second]] +
        direction * (1 + (seeded(`${result._id}:${playerId}:b`) % 2)),
    );
    if (won) wins++;
    else losses++;
  }
  const manual = state.gamificationProfiles?.find(
    (profile) => profile.playerId === playerId,
  );
  return {
    overall:
      manual?.overall ??
      clamp((divisionRating[division?.code ?? ""] ?? 60) + wins - losses),
    attributes: manual?.attributes ?? attributes,
    ...(manual?.overall !== undefined || manual?.attributes
      ? { manual: true }
      : {}),
    wins,
    losses,
  };
}
