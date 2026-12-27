import { playerMandatoryMatchups } from "./mandatory-matchups";
import { usesManagedCompetition } from "./competition-mode";
import {
  ADMIN_MATCHMAKING_MESSAGE,
  adminMatchmakingEnabled,
} from "./weekly-matchmaking-mode";
import { rankingEntries } from "./ranking-groups";
import { teamPosition } from "./team-competition";
import { weeklyPublishedAt } from "./weekly-publication";
import {
  weeklyChallengeWeek,
  weeklyOpeningAt,
  weeklyRole,
  weeklyTeamCommitment,
  weeklyTeamCommitmentMessage,
} from "./weekly";
import {
  challengeReason,
  effectiveStatus,
  involves,
  limitChallenges,
  terminal,
} from "./rules";
import type { Player, State, View } from "./types";

/** Who this player can challenge right now, or the single reason why not. */
export function challengeOptions(s: State, p: Player, now = Date.now()) {
  const eligible = s.players.filter((x) => !challengeReason(s, p, x, now));
  const teams = rankingEntries(s.players, p.divisionId)
    .map((entry, index) => ({
      ...entry,
      rank: index + 1,
      target: entry.members.find((member) =>
        eligible.some((player) => player._id === member._id),
      ),
    }))
    .filter((entry) => entry.target);
  const weekly = s.settings[0].weeklyCompetition;
  const round = s.weeklyRounds.find(
    (r) =>
      r.weekStart === weeklyChallengeWeek(s, now, p.divisionId) &&
      weeklyPublishedAt(r, p.divisionId),
  );
  const opening = round ? weeklyOpeningAt(round, p.divisionId) : undefined;
  const openingBlock =
    weekly && round
      ? opening === null
        ? "Os desafios desta divisão aguardam abertura pelo administrador."
        : opening && Date.parse(opening) > now
          ? `Os desafios abrem em ${new Date(opening).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })} (Portugal). Os adversários elegíveis aparecem nessa altura.`
          : ""
      : "";
  const commitment = weeklyTeamCommitment(s, p._id, now);
  const active = limitChallenges(s, p, now);
  const role = weeklyRole(s, p._id, now);
  const blocked =
    (!p.divisionId
      ? "Ainda não tens divisão. O clube coloca-te numa divisão antes do primeiro desafio."
      : "") ||
    (adminMatchmakingEnabled(s, p.divisionId)
      ? ADMIN_MATCHMAKING_MESSAGE
      : "") ||
    openingBlock ||
    (commitment ? weeklyTeamCommitmentMessage(commitment) : "") ||
    (weekly && !role
      ? "A aguardar a publicação do teu papel semanal pelo administrador."
      : weekly && role === "defense"
        ? "Esta semana estás em defesa. Consulta os desafios recebidos."
        : p.status !== "active"
          ? "A tua conta de jogador não está ativa."
          : !weekly && active.length >= s.settings[0].maxActiveChallenges
            ? `Já tens ${active.length} desafios ativos. O limite é ${s.settings[0].maxActiveChallenges}. Continua um dos desafios abaixo ou pede ao administrador para resolver um pendente.`
            : teamPosition(s.players, p._id) === 1
              ? "Estás em primeiro lugar: não há jogadores acima de ti para desafiar. Podes receber desafios."
              : teams.length === 0
                ? "Os adversários dentro do teu alcance já estão ocupados ou têm um desafio contigo. Consulta os teus desafios em curso."
                : "");
  return {
    /** Official jornadas choose opponents on their own page. */
    managed: usesManagedCompetition(s, p.divisionId),
    role: weekly ? role : undefined,
    teams,
    blocked,
    openingBlock,
    commitment,
    active,
    mandatory: playerMandatoryMatchups(s, p._id),
  };
}

/** Running challenges of this player, with their unread chat messages. */
export function challengeChats(s: View, playerId: string) {
  return s.challenges
    .filter(
      (c) =>
        !terminal.has(effectiveStatus(c)) && involves(c, playerId, s.players),
    )
    .map((challenge) => ({
      challenge,
      unread: unreadChat(s, playerId, challenge._id),
    }))
    .sort((a, b) => b.unread.length - a.unread.length);
}

/** Unread chat notices of one challenge. Match discussions live in Apostas. */
export function unreadChat(s: View, playerId: string, challengeId: string) {
  return s.notifications.filter(
    (n) =>
      !n.read &&
      n.playerId === playerId &&
      n.challengeId === challengeId &&
      !!n.chatMessageId &&
      !n.bettingNotice,
  );
}
