import { formatSetScores, type SetScore } from "./set-scores";
import { LeagueError } from "./rules";

export type PredictionFormat = "set_tally" | "set_winners";
export type PredictionFormatSetting = PredictionFormat | "both";
export type PredictionEditPolicy = "editable" | "single";
export type SetWinner = "attacker" | "defender";
export type MatchVoteFormat =
  | PredictionFormat
  | "winner_only"
  | "set_scores";

export interface VotePredictionFields {
  winnerId: string;
  format?: MatchVoteFormat;
  setScore?: "2-0" | "2-1";
  setWinners?: SetWinner[];
  setScores?: SetScore[];
}

export function voteFormat(vote: VotePredictionFields): MatchVoteFormat {
  if (vote.format) return vote.format;
  if (vote.setWinners?.length) return "set_winners";
  if (vote.setScore) return "set_tally";
  if (vote.setScores?.length) return "set_scores";
  return "winner_only";
}

/** Two matching set wins finish 2-0; a split after two sets needs the deciding set. */
export function validateSetWinners(setWinners: SetWinner[]) {
  if (setWinners.length < 2 || setWinners.length > 3)
    throw new LeagueError("Indica o vencedor de dois ou três sets.");
  const [first, second, third] = setWinners;
  if (first === second) {
    if (third)
      throw new LeagueError("O jogo já terminou; remove o set adicional.");
    return { winnerSide: first, setScore: "2-0" as const };
  }
  if (!third)
    throw new LeagueError(
      "Com um set para cada dupla, indica o vencedor do terceiro set.",
    );
  return { winnerSide: third, setScore: "2-1" as const };
}

export function setWinnersWinnerSide(
  setWinners: SetWinner[],
): SetWinner | undefined {
  if (setWinners.length < 2) return;
  if (setWinners[0] === setWinners[1]) return setWinners[0];
  return setWinners[2];
}

export function setWinnersFromSetScores(sets: SetScore[]): SetWinner[] {
  const winners: SetWinner[] = sets.map((set) =>
    set.attacker > set.defender ? "attacker" : "defender",
  );
  return winners.length >= 2 && winners[0] !== winners[1]
    ? winners.slice(0, 3)
    : winners.slice(0, 2);
}

export function setTallyFromSetScores(
  sets: SetScore[],
): "2-0" | "2-1" | undefined {
  if (sets.length < 2) return;
  let attacks = 0,
    defenses = 0;
  for (const set of sets) {
    if (set.attacker > set.defender) attacks++;
    else defenses++;
  }
  if (Math.max(attacks, defenses) !== 2) return;
  return Math.min(attacks, defenses) === 0 ? "2-0" : "2-1";
}

export interface PredictionTeams {
  attackerId: string;
  attackerName: string;
  defenderId: string;
  defenderName: string;
}

export function predictionWinnerName(
  vote: VotePredictionFields,
  teams: PredictionTeams,
) {
  const side = vote.setWinners?.length
    ? setWinnersWinnerSide(vote.setWinners)
    : undefined;
  const id =
    vote.winnerId === teams.attackerId || vote.winnerId === teams.defenderId
      ? vote.winnerId
      : side === "attacker"
        ? teams.attackerId
        : side === "defender"
          ? teams.defenderId
          : "";
  return id === teams.attackerId
    ? teams.attackerName
    : id === teams.defenderId
      ? teams.defenderName
      : "Equipa";
}

export function votePredictionText(
  vote: VotePredictionFields,
  teams: PredictionTeams,
) {
  const format = voteFormat(vote);
  const winner = predictionWinnerName(vote, teams);
  if (format === "set_winners" && vote.setWinners?.length)
    return `${winner} vence · sets: ${vote.setWinners
      .map((side) =>
        side === "attacker" ? teams.attackerName : teams.defenderName,
      )
      .join(" / ")}`;
  if (format === "set_tally" && vote.setScore)
    return `${winner} vence · ${vote.setScore}`;
  if (format === "set_scores" && vote.setScores?.length)
    return `${winner} vence · ${formatSetScores(vote.setScores)}`;
  return `${winner} vence`;
}
