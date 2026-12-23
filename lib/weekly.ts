import { runningWeek } from "./matchday";
import {
  assignedMandatoryMatchup,
  waitingMandatoryMatchups,
} from "./mandatory-matchups";
import { weeklyPublishedAt } from "./weekly-publication";
import { dynamicWeeklyEnabled, dynamicTargetReason } from "./dynamic-weekly";
import { firstCompetitionWeek, roundSeasonId } from "./competition-calendar";
import { canBeChallenged, canChallenge } from "./weekly-role-rules";
import { challengeMemberIds, challengeSide } from "./team-competition";
import { rankingEntries, teamMembers } from "./ranking-groups";
import type { Challenge, Player, State, WeeklyRound } from "./types";
import { addClubDays, clubDay, clubWeek } from "./calendar";
import {
  CONSECUTIVE_REMATCH_MESSAGE,
  consecutiveRematch,
} from "./consecutive-rematch";

export function weeklyPositionReason(
  players: Player[],
  playerId: string,
  role: "attack" | "defense" | "super_attack",
) {
  const player = players.find((entry) => entry._id === playerId);
  if (!player) return null;
  const teams = rankingEntries(players, player.divisionId);
  const boundary = role !== "defense" ? teams[0] : teams.at(-1);
  if (!boundary?.members.some((member) => member._id === playerId)) return null;
  return role !== "defense"
    ? "A primeira equipa do ranking não pode atacar."
    : "A última equipa do ranking não pode defender.";
}

export function frozenRanking(s: State, playerId: string, now = Date.now()) {
  const today = clubDay(now);
  return s.exceptions.some(
    (entry) =>
      entry.playerId === playerId &&
      entry.vacation &&
      entry.from <= today &&
      entry.to >= today,
  );
}
/** Publication opens preparation for the immediately following playing week.
 * Older commitments keep their saved week; drafts and distant weeks cannot open challenges. */
export function weeklyChallengeWeek(
  s: State,
  now = Date.now(),
  divisionId?: string,
) {
  const current = clubWeek(now).start,
    next = addClubDays(current, 7);
  const season =
    s.seasons.find((season) => season.status === "active") ??
    s.seasons.find((season) => season.status === "paused");
  const selected = s.weeklyRounds.some(
    (r) =>
      r.weekStart === next &&
      weeklyPublishedAt(r, divisionId) &&
      Date.parse(weeklyPublishedAt(r, divisionId)!) <= now &&
      (!r.seasonId || roundSeasonId(s, r) === season?._id),
  )
    ? next
    : divisionId
      ? runningWeek(s, divisionId, now)
      : current;
  const first = firstCompetitionWeek(s);
  return first && selected < first ? first : selected;
}
export function weeklyOpeningAt(
  round: Pick<WeeklyRound, "challengesOpenAt" | "divisionChallengeOpenings">,
  divisionId: string,
) {
  return Object.prototype.hasOwnProperty.call(
    round.divisionChallengeOpenings ?? {},
    divisionId,
  )
    ? round.divisionChallengeOpenings![divisionId]
    : round.challengesOpenAt;
}
export function weeklyRole(
  s: State,
  playerId: string,
  now = Date.now(),
  weekStart = weeklyChallengeWeek(
    s,
    now,
    s.players.find((p) => p._id === playerId)?.divisionId,
  ),
) {
  const round = s.weeklyRounds.find((entry) => entry.weekStart === weekStart);
  const divisionId = s.players.find((p) => p._id === playerId)?.divisionId;
  if (
    divisionId &&
    weeklyPublishedAt(round, divisionId) &&
    round?.weekType === "OPEN_ATTACK"
  ) {
    const teams = rankingEntries(s.players, divisionId);
    const team = teams.findIndex((t) =>
      t.members.some((m) => m._id === playerId),
    );
    if (team >= 0)
      return team === 0 ? ("defense" as const) : ("attack" as const);
  }
  return weeklyPublishedAt(
    round,
    s.players.find((p) => p._id === playerId)?.divisionId,
  )
    ? round!.assignments.find((entry) => entry.playerId === playerId)?.role
    : undefined;
}

export function weeklyReason(
  s: State,
  attacker: Player,
  defender: Player,
  now = Date.now(),
  ignoreId?: string,
  /** The administrator chose this pairing: the assistant never vetoes it. */
  byAdmin = false,
  requestedWeek?: string,
  administrativePreparation = false,
) {
  const attackingTeam = teamMembers(s.players, attacker._id);
  const defendingTeam = teamMembers(s.players, defender._id);
  if (
    attacker._id !== defender._id &&
    attackingTeam.some((member) => member._id === defender._id)
  )
    return "Não podes desafiar a tua própria equipa.";
  if (!s.settings[0].weeklyCompetition) return null;
  const week =
    requestedWeek ??
    (ignoreId
      ? s.challenges.find((c) => c._id === ignoreId)?.weekStart
      : undefined) ??
    weeklyChallengeWeek(s, now, attacker.divisionId);
  const selected = s.weeklyRounds.find((r) => r.weekStart === week);
  const assigned = assignedMandatoryMatchup(
    s,
    week,
    attacker._id,
    defender._id,
  );
  const existingAssignment =
    !!ignoreId &&
    selected?.manualMatchups?.[attacker.divisionId]?.pairs.some(
      (pair) =>
        pair.challengeId === ignoreId &&
        attackingTeam.some((m) => m._id === pair.challengerId) &&
        defendingTeam.some((m) => m._id === pair.defenderId),
    );
  const manual =
    administrativePreparation || !!assigned || !!existingAssignment;
  if (!manual) {
    if (!weeklyPublishedAt(selected, attacker.divisionId))
      return "A aguardar a publicação dos papéis semanais pelo administrador.";
    const opensAt = weeklyOpeningAt(selected!, attacker.divisionId);
    if (opensAt === null)
      return "Os desafios desta divisão aguardam abertura pelo administrador.";
    if (opensAt && Date.parse(opensAt) > now)
      return `Os desafios desta jornada abrem em ${new Date(opensAt).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })} (Portugal).`;
  }
  const open = selected?.weekType === "OPEN_ATTACK";
  if (!open && !manual) {
    const role = (p: Player) =>
      selected?.assignments.find((a) => a.playerId === p._id)?.role;
    if ([...attackingTeam, ...defendingTeam].some((p) => !role(p)))
      return "Aguarda a atribuição do papel semanal pelo administrador.";
    if (attackingTeam.some((p) => !canChallenge(role(p))))
      return "Esta dupla está em defesa e deve aguardar um desafio.";
    // Keep games created before their current papers valid.
    if (
      (!ignoreId || byAdmin) &&
      defendingTeam.some((p) => !canBeChallenged(role(p)))
    )
      return "Esta dupla está em Ataque e não pode ser desafiada; não está em defesa esta semana.";
  }
  const participantIds = [...attackingTeam, ...defendingTeam].map((m) => m._id);
  if (
    waitingMandatoryMatchups(s, week, attacker.divisionId).some(
      (pair) =>
        pair.id !== assigned?.id &&
        [pair.challengerId, pair.defenderId].some((id) =>
          participantIds.includes(id),
        ),
    )
  )
    return "Uma destas duplas já tem um jogo obrigatório atribuído nesta semana.";
  const positionReason =
    weeklyPositionReason(s.players, attacker._id, "attack") ??
    weeklyPositionReason(s.players, defender._id, "defense");
  if (positionReason && !assigned && !existingAssignment) return positionReason;
  for (const p of [...attackingTeam, ...defendingTeam]) {
    if (
      s.matches.some(
        (match) =>
          clubWeek(match.start).start === week &&
          s.challenges.some(
            (c) =>
              c._id === match.challengeId &&
              (c.weekStart ?? clubWeek(c.createdAt).start) === week &&
              c._id !== ignoreId &&
              !!challengeSide(c, p._id, s.players) &&
              !["cancelled", "refused", "expired"].includes(c.status),
          ),
      )
    )
      return attackingTeam.some((member) => member._id === p._id)
        ? "Já tens um jogo nesta semana."
        : "Este jogador já tem um jogo nesta semana.";

    if (
      s.challenges.some(
        (c) =>
          c._id !== ignoreId &&
          !(c.status === "pending" && Date.parse(c.respondBy) <= now) &&
          (c.status !== "pending" ||
            (attackingTeam.some((m) => m._id === p._id) &&
              challengeMemberIds(c, "attack", s.players).some((id) =>
                attackingTeam.some((m) => m._id === id),
              ))) &&
          (c.weekStart ?? clubWeek(c.createdAt).start) === week &&
          !!challengeSide(c, p._id, s.players) &&
          !["cancelled", "refused", "expired"].includes(c.status),
      )
    )
      return attackingTeam.some((member) => member._id === p._id)
        ? "Já tens um desafio atribuído nesta semana."
        : "Este defensor já tem um desafio nesta semana.";
  }
  // A new challenge, or an admin pairing (`byAdmin`), must respect the
  // rematch and coverage rules; responding to an existing one is not re-judged.
  const check = !ignoreId || byAdmin;
  if (
    check &&
    consecutiveRematch(
      s,
      attackingTeam
        .map((m) => m._id)
        .sort()
        .join(":"),
      defendingTeam
        .map((m) => m._id)
        .sort()
        .join(":"),
      week,
    )
  )
    return CONSECUTIVE_REMATCH_MESSAGE;
  if (check && !manual && !byAdmin && dynamicWeeklyEnabled(s)) {
    const others = ignoreId
      ? { ...s, challenges: s.challenges.filter((c) => c._id !== ignoreId) }
      : s;
    const reason = dynamicTargetReason(
      others,
      attacker._id,
      defender._id,
      week,
    );
    if (reason) return reason;
  }
  return null;
}
export function weeklyWindow(
  s: State,
  ids: string[],
  now = Date.now(),
  weekStart = weeklyChallengeWeek(
    s,
    now,
    s.players.find((p) => p._id === ids[0])?.divisionId,
  ),
) {
  ids = [
    ...new Set(
      ids.flatMap((id) =>
        teamMembers(s.players, id).map((member) => member._id),
      ),
    ),
  ];
  const week = clubWeek(weekStart);
  let deferredUntil: string | undefined;
  // Consecutive vacations can extend a deferred challenge until both players return.
  for (let pass = 0; pass <= s.exceptions.length; pass++) {
    const bound = deferredUntil ? clubWeek(deferredUntil).end : week.end;
    const relevant = s.exceptions.filter(
      (entry) =>
        ids.includes(entry.playerId) &&
        entry.vacation &&
        entry.from <= bound &&
        entry.to >= [clubDay(now), week.start].sort().at(-1)!,
    );
    const last = relevant
      .map((entry) => entry.to)
      .sort()
      .at(-1);
    const next = last ? addClubDays(last, 1) : undefined;
    if (!next || next === deferredUntil) break;
    deferredUntil = next;
  }
  return {
    weekStart: week.start,
    deferredUntil,
    // No deadline to play: games only have to fit in the season.
    playBy: `${
      (
        s.seasons.find((e) => e.status === "active") ??
        s.seasons.find((e) => e.status === "paused")
      )?.end ?? "9999-12-31"
    }T23:59:59Z`,
  };
}
export function weeklyBookingReason(
  s: State,
  c: Challenge,
  start: string,
  now = Date.now(),
) {
  if (!s.settings[0].weeklyCompetition) return null;
  const teamIds = [c.challengerId, c.defenderId].flatMap((id) =>
    teamMembers(s.players, id).map((member) => member._id),
  );
  if (c.deferredUntil && clubDay(start) < c.deferredUntil)
    return c.postponementReason
      ? "Marca o jogo a partir da data de disponibilidade."
      : "Marca o jogo após o regresso de férias dos jogadores.";
  // Recoveries keep their original competition week. The engine separately
  // rejects overlapping player/court bookings, even across different weeks.
  const competitionWeek = c.weekStart ?? clubWeek(c.createdAt).start;
  if (
    s.matches.some(
      (match) =>
        match.challengeId !== c._id &&
        s.challenges.some(
          (other) =>
            other._id === match.challengeId &&
            (other.weekStart ?? clubWeek(other.createdAt).start) ===
              competitionWeek &&
            !["cancelled", "refused", "expired"].includes(other.status) &&
            teamIds.some((id) =>
              [other.challengerId, other.defenderId].includes(id),
            ),
        ),
    )
  )
    return "Um dos jogadores já tem um jogo dessa jornada. O limite é um jogo por semana de competição.";
  return null;
}

/** Pending incoming challenges remain visible while a team can also attack. */
export function weeklyPendingReceived(
  s: State,
  defenderId: string,
  now = Date.now(),
  weekStart = weeklyChallengeWeek(
    s,
    now,
    s.players.find((p) => p._id === defenderId)?.divisionId,
  ),
) {
  const members = teamMembers(s.players, defenderId).map((m) => m._id),
    week = weekStart;
  return s.challenges
    .filter(
      (c) =>
        (c.weekStart ?? clubWeek(c.createdAt).start) === week &&
        members.includes(c.defenderId) &&
        c.status === "pending" &&
        Date.parse(c.respondBy) > now,
    )
    .sort(
      (a, b) =>
        a.createdAt.localeCompare(b.createdAt) ||
        a.number - b.number ||
        a._id.localeCompare(b._id),
    );
}

/** A single order for both ends prevents cross-partner/cross-role priority bypasses. */
function weeklyQueue(s: State, now: number, week: string) {
  const ordered = s.challenges
    .filter(
      (c) =>
        !c.competitionRoundId &&
        (c.weekStart ?? clubWeek(c.createdAt).start) === week &&
        c.status === "pending" &&
        Date.parse(c.respondBy) > now,
    )
    .sort(
      (a, b) =>
        a.createdAt.localeCompare(b.createdAt) ||
        a.number - b.number ||
        a._id.localeCompare(b._id),
    );
  const previous = addClubDays(week, -7);
  const benefited = new Set(
    s.challenges
      .filter(
        (c) =>
          (c.weekStart ?? clubWeek(c.createdAt).start) === previous &&
          c.weeklyPriorityWinner &&
          c.weeklyPriorityReason?.includes("disputada"),
      )
      .flatMap((c) => challengeMemberIds(c, "attack", s.players)),
  );
  const defenders = [
    ...new Set(
      ordered.map((c) =>
        teamMembers(s.players, c.defenderId)
          .map((m) => m._id)
          .sort()
          .join(":"),
      ),
    ),
  ];
  const reasons = new Map<string, string>();
  for (const key of defenders) {
    const ids = new Set(key.split(":"));
    const group = ordered.filter((c) =>
      challengeMemberIds(c, "defense", s.players).some((id) => ids.has(id)),
    );
    if (!group.length) continue;
    const rotated =
      group.length > 1 &&
      challengeMemberIds(group[0], "attack", s.players).some((id) =>
        benefited.has(id),
      );
    const winner = rotated
      ? (group.find(
          (c) =>
            !challengeMemberIds(c, "attack", s.players).some((id) =>
              benefited.has(id),
            ),
        ) ?? group[0])
      : group[0];
    if (rotated && winner !== group[0]) {
      ordered.splice(ordered.indexOf(winner), 1);
      ordered.splice(ordered.indexOf(group[0]), 0, winner);
    }
    reasons.set(
      winner._id,
      group.length > 1
        ? rotated
          ? "Rotação de prioridade disputada"
          : "Primeira submissão válida disputada"
        : "Primeiro desafio válido da dupla",
    );
  }
  return { ordered, reasons };
}
export function weeklyPriority(
  s: State,
  playerId: string,
  now = Date.now(),
  weekStart = weeklyChallengeWeek(
    s,
    now,
    s.players.find((p) => p._id === playerId)?.divisionId,
  ),
) {
  const { ordered, reasons } = weeklyQueue(s, now, weekStart);
  const head = ordered.find((c) => !!challengeSide(c, playerId, s.players));
  return head
    ? {
        id: head._id,
        reason: reasons.get(head._id) ?? "Primeiro desafio válido da dupla",
      }
    : undefined;
}
export function weeklyChallengePriority(
  s: State,
  c: Challenge,
  now = Date.now(),
) {
  const week = c.weekStart ?? clubWeek(c.createdAt).start;
  const { ordered, reasons } = weeklyQueue(s, now, week);
  const heads = [c.challengerId, c.defenderId].map((id) =>
    ordered.find((other) => !!challengeSide(other, id, s.players)),
  );
  const blocker = heads.find((head) => head && head._id !== c._id);
  return {
    eligible: !blocker && heads.every((head) => head?._id === c._id),
    id: blocker?._id ?? c._id,
    reason: blocker
      ? `O desafio #${blocker.number} tem prioridade na fila da dupla.`
      : (reasons.get(c._id) ?? "Primeiro desafio válido da dupla"),
  };
}

/** One weekly competitive slot belongs to the pair, including a partner's outgoing request. */
export function weeklyTeamCommitment(
  s: State,
  playerId: string,
  now = Date.now(),
) {
  if (!s.settings[0].weeklyCompetition) return undefined;
  const week = weeklyChallengeWeek(
    s,
    now,
    s.players.find((p) => p._id === playerId)?.divisionId,
  );
  return s.challenges
    .filter(
      (c) =>
        !c.competitionRoundId &&
        (c.weekStart ?? clubWeek(c.createdAt).start) === week &&
        !!challengeSide(c, playerId, s.players) &&
        !["cancelled", "refused", "expired"].includes(c.status) &&
        (c.status !== "pending" ||
          (Date.parse(c.respondBy) > now &&
            challengeSide(c, playerId, s.players) === "attack")),
    )
    .sort(
      (a, b) =>
        Number(a.status === "pending") - Number(b.status === "pending") ||
        a.createdAt.localeCompare(b.createdAt),
    )[0];
}
export function weeklyTeamCommitmentMessage(c: Challenge) {
  if (c.status === "pending")
    return "A tua dupla já enviou um desafio nesta jornada. Aguarda a resposta do adversário; podes continuar a propor horários nesse desafio.";
  if (c.status === "accepted" && c.mandatoryAssignment)
    return "O adversário da tua dupla já está definido nesta jornada. Combina os dias e horários no desafio da dupla.";
  if (c.status === "accepted")
    return "A tua dupla já tem um desafio aceite nesta jornada. Combina os dias e horários no desafio da dupla.";
  if (c.status === "schedule_pending")
    return "A tua dupla já tem um desafio aceite com horário em confirmação. Continua esse desafio para acompanhar as confirmações.";
  if (c.status === "completed")
    return "A tua dupla já disputou o jogo desta jornada. Consulta o resultado no desafio da dupla.";
  return "A tua dupla já tem um jogo nesta jornada. Consulta o desafio da dupla para acompanhar o jogo.";
}
