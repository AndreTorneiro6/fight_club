import type { State } from "./types";
import type { SetScore } from "./set-scores";
import {
  isVotingMatch,
  matchVotingSettings,
} from "./match-voting-targets";
import type { SetWinner, MatchVoteFormat } from "./match-vote-format";
export interface MatchVoteSummary {
  challengeId: string;
  total: number;
  outcomes: {
    winnerId: string;
    setScores?: SetScore[];
    setScore?: "2-0" | "2-1";
    setWinners?: SetWinner[];
    count: number;
  }[];
}
/** No voter identifiers, timestamps, record IDs or per-person ordering leave this projection. */
export function anonymousMatchVotes(state: State): MatchVoteSummary[] {
  const games = new Set(
    state.challenges.filter((c) => isVotingMatch(state, c)).map((c) => c._id),
  );
  const summaries = new Map<string, MatchVoteSummary>();
  for (const vote of state.matchVotes ?? []) {
    if (vote.withdrawnAt || !games.has(vote.challengeId)) continue;
    let summary = summaries.get(vote.challengeId);
    if (!summary) {
      summary = { challengeId: vote.challengeId, total: 0, outcomes: [] };
      summaries.set(vote.challengeId, summary);
    }
    const key = JSON.stringify([
      vote.winnerId,
      vote.setScore ?? null,
      vote.setWinners ?? null,
      vote.setScores ?? null,
    ]);
    const existing = summary.outcomes.find(
      (o) =>
        JSON.stringify([
          o.winnerId,
          o.setScore ?? null,
          o.setWinners ?? null,
          o.setScores ?? null,
        ]) === key,
    );
    if (existing) existing.count++;
    else
      summary.outcomes.push({
        winnerId: vote.winnerId,
        ...(vote.setScore ? { setScore: vote.setScore } : {}),
        ...(vote.setWinners
          ? { setWinners: [...vote.setWinners] as SetWinner[] }
          : {}),
        ...(vote.setScores
          ? {
              setScores: vote.setScores.map((s) => ({
                attacker: s.attacker,
                defender: s.defender,
              })),
            }
          : {}),
        count: 1,
      });
    summary.total++;
  }
  return [...summaries.values()]
    .sort((a, b) => a.challengeId.localeCompare(b.challengeId))
    .map((summary) => ({
      ...summary,
      outcomes: summary.outcomes.sort(
        (a, b) =>
          b.count - a.count ||
          JSON.stringify([a.setScore, a.setWinners, a.setScores, a.winnerId]).localeCompare(
            JSON.stringify([b.setScore, b.setWinners, b.setScores, b.winnerId]),
          ),
      ),
    }));
}
export interface PublicMatchVote {
  challengeId: string;
  playerName: string;
  winnerId: string;
  format?: MatchVoteFormat;
  setScore?: "2-0" | "2-1";
  setWinners?: SetWinner[];
  setScores?: SetScore[];
  own: boolean;
}
/** Explicitly public bets show the author's name; private bets never enter this projection. */
export function publicMatchVotes(
  state: State,
  actor: { userId: string },
): PublicMatchVote[] {
  if (!matchVotingSettings(state).allowPublicPredictions) return [];
  const games = new Set(
    state.challenges.filter((c) => isVotingMatch(state, c)).map((c) => c._id),
  );
  const rows: PublicMatchVote[] = [];
  for (const vote of state.matchVotes ?? []) {
    if (
      vote.withdrawnAt ||
      !vote.isPublic ||
      !games.has(vote.challengeId)
    )
      continue;
    const player = state.players.find(
      (p) => p._id === vote.playerId && p.userId === vote.userId,
    );
    rows.push({
      challengeId: vote.challengeId,
      playerName: player?.name ?? "Jogador",
      winnerId: vote.winnerId,
      ...(vote.format ? { format: vote.format } : {}),
      ...(vote.setScore ? { setScore: vote.setScore } : {}),
      ...(vote.setWinners
        ? { setWinners: [...vote.setWinners] as SetWinner[] }
        : {}),
      ...(vote.setScores
        ? {
            setScores: vote.setScores.map((s) => ({
              attacker: s.attacker,
              defender: s.defender,
            })),
          }
        : {}),
      own: vote.userId === actor.userId,
    });
  }
  return rows.sort(
    (a, b) =>
      a.challengeId.localeCompare(b.challengeId) ||
      +b.own - +a.own ||
      a.playerName.localeCompare(b.playerName, "pt-PT") ||
      JSON.stringify([a.winnerId, a.setScore, a.setWinners, a.setScores]).localeCompare(
        JSON.stringify([b.winnerId, b.setScore, b.setWinners, b.setScores]),
      ),
  );
}
