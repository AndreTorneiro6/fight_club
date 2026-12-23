import { roundSeasonId } from "./competition-calendar";
import { matchdayWeekLabel } from "./matchday";
import { weeklyPublishedAt } from "./weekly-publication";
import { divisionRankingPublished } from "./round-transition";
import { randomUUID } from "node:crypto";
import type { State, Actor } from "./types";
import { ensure } from "./rules";
import { weeklyOpeningAt } from "./weekly";
import { clubWeek, clubDay, addClubDays } from "./calendar";

export function scheduleWeeklyOpening(
  s: State,
  actor: Actor,
  weekStart: string,
  expectedVersion: number,
  opensAt: string | null,
  reason: string,
  timestamp = Date.now(),
  divisionId?: string,
) {
  ensure(
    actor.role === "admin",
    "Apenas administradores podem definir a abertura.",
    403,
  );
  const r = s.weeklyRounds.find((r) => r.weekStart === weekStart);
  ensure(r, "Papéis semanais não encontrados.", 404);
  ensure(
    Number.isInteger(expectedVersion) && (r.version ?? 0) === expectedVersion,
    "Outro administrador alterou os papéis. Atualiza antes de continuar.",
    409,
  );
  ensure(
    typeof reason === "string" &&
      reason.trim().length >= 3 &&
      reason.length <= 2000,
    "Indica o motivo da alteração.",
  );
  ensure(
    !divisionId || s.divisions.some((d) => d._id === divisionId),
    "Divisão inválida.",
  );
  ensure(
    opensAt !== null || !!divisionId,
    "Seleciona uma divisão para aguardar abertura manual.",
  );
  ensure(
    opensAt === null ||
      (Number.isFinite(Date.parse(opensAt)) &&
        Date.parse(opensAt) >= timestamp),
    "Escolhe uma abertura atual ou futura.",
  );
  if (opensAt !== null)
    for (const [d, source] of Object.entries(r.divisionTransitions ?? {})) {
      if (divisionId && divisionId !== d) continue;
      ensure(
        weeklyPublishedAt(r, d),
        "Publica primeiro os papéis desta divisão.",
      );
      ensure(
        divisionRankingPublished(
          s,
          roundSeasonId(s, r)!,
          d,
          source.previousWeek,
          timestamp,
        ),
        "Publica primeiro o ranking semanal desta divisão.",
      );
    }
  const canonical = opensAt === null ? null : new Date(opensAt).toISOString();
  const releasingHeldDivision =
    canonical !== null &&
    !!divisionId &&
    Object.hasOwn(r.divisionChallengeOpenings ?? {}, divisionId) &&
    r.divisionChallengeOpenings?.[divisionId] === null;
  ensure(
    weekStart >= clubWeek(timestamp).start &&
      (canonical === null ||
        (clubDay(canonical) >= addClubDays(weekStart, -7) &&
          Date.parse(canonical) <= Date.parse(clubWeek(weekStart).endsAt))),
    "A abertura deve estar entre a semana anterior e o fim da semana dos jogos.",
  );
  ensure(
    releasingHeldDivision ||
      !s.challenges.some(
        (c) =>
          (!divisionId || c.divisionId === divisionId) &&
          !c.competitionRoundId &&
          (c.weekStart ?? clubWeek(c.createdAt).start) === weekStart &&
          !["cancelled", "refused", "expired"].includes(c.status),
      ),
    "Já existem desafios nesta semana. Resolve os compromissos antes de alterar a abertura.",
  );
  const previous = divisionId
    ? weeklyOpeningAt(r, divisionId)
    : r.challengesOpenAt;
  if (divisionId) {
    r.divisionChallengeOpenings ??= {};
    r.divisionChallengeOpenings[divisionId] = canonical;
  } else {
    r.challengesOpenAt = canonical!;
  }
  if (divisionId && r.divisionOpeningDelays)
    delete r.divisionOpeningDelays[divisionId];
  r.version = (r.version ?? 0) + 1;
  delete r.openingNotifiedAt;
  if (!weeklyPublishedAt(r, divisionId)) {
    delete r.approvedAt;
    delete r.approvedBy;
    delete r.approvedVersion;
    delete r.approvalSnapshot;
  }
  s.audit.push({
    _id: randomUUID(),
    userId: actor.userId,
    action: "week.opening.scheduled",
    details: JSON.stringify({
      weekStart,
      divisionId,
      previous,
      opensAt: canonical,
      reason: reason.trim(),
    }),
    createdAt: new Date(timestamp).toISOString(),
  });
  return { ok: true };
}
export function notifyWeeklyOpenings(s: State, timestamp = Date.now()) {
  const now = new Date(timestamp).toISOString(),
    current = clubWeek(timestamp).start,
    next = addClubDays(current, 7);
  const season = s.seasons.find((season) => season.status === "active");
  if (!season || !s.settings[0].weeklyCompetition) return;
  for (const r of s.weeklyRounds) {
    if (
      !weeklyPublishedAt(r) ||
      ![current, next].includes(r.weekStart) ||
      (r.seasonId && roundSeasonId(s, r) !== season._id)
    )
      continue;
    let created = 0;
    for (const p of s.players.filter(
      (p) =>
        p.status === "active" &&
        !p.awaitingApproval &&
        !p.registrationRejectedAt,
    )) {
      if (
        !s.divisions.some((d) => d._id === p.divisionId) ||
        !weeklyPublishedAt(r, p.divisionId)
      )
        continue;
      const opensAt = weeklyOpeningAt(r, p.divisionId);
      if (!opensAt || opensAt > now) continue;
      const dedupe = `weekly-open:${r.weekStart}:${opensAt}:${p._id}`;
      if (s.notifications.some((n) => n.dedupe === dedupe)) continue;
      created++;
      s.notifications.push({
        _id: randomUUID(),
        playerId: p._id,
        kind: "challenge",
        title: "🥊 Os desafios estão abertos!",
        body: `${matchdayWeekLabel(s, r.weekStart, p.divisionId, timestamp)}: já podes desafiar. ${r.weekType === "OPEN_ATTACK" ? "SEMANA DE ATAQUE LIVRE — todas as duplas elegíveis podem desafiar acima, exceto o campeão." : "Consulta o teu papel de ATAQUE ou DEFESA e os adversários elegíveis."}`,
        weeklyChallengeOpening: {
          weekStart: r.weekStart,
          opensAt,
          divisionId: p.divisionId,
        },
        deliveryChannels: ["push"],
        createdAt: now,
        read: false,
        dedupe,
      });
    }
    if (!created) continue;
    r.openingNotifiedAt = now;
    s.audit.push({
      _id: randomUUID(),
      userId: "system",
      action: "week.opening.notified",
      details: JSON.stringify({
        weekStart: r.weekStart,
        opensAt: r.challengesOpenAt,
      }),
      createdAt: now,
    });
  }
}

/** Admin opt-in only: draft plans start on publication; published rounds start on explicit activation. */
export function configureWeeklyOpeningDelay(
  s: State,
  actor: Actor,
  input: {
    weekStart: string;
    divisionId: string;
    expectedVersion: number;
    minutes: number;
    activate: boolean;
    reason: string;
  },
  timestamp = Date.now(),
) {
  ensure(
    actor.role === "admin",
    "Apenas administradores podem ativar a contagem.",
    403,
  );
  const r = s.weeklyRounds.find((r) => r.weekStart === input.weekStart);
  ensure(r, "Papéis semanais não encontrados.", 404);
  ensure(
    s.divisions.some((d) => d._id === input.divisionId),
    "Divisão inválida.",
  );
  ensure(
    Number.isInteger(input.minutes) &&
      input.minutes >= 0 &&
      input.minutes <= 10080,
    "Intervalo inválido.",
  );
  ensure(
    (r.version ?? 0) === input.expectedVersion,
    "Outro administrador alterou os papéis. Atualiza antes de continuar.",
    409,
  );
  ensure(input.reason.trim().length >= 3, "Indica o motivo.");
  if (weeklyPublishedAt(r, input.divisionId)) {
    ensure(input.activate, "Confirma a ativação da contagem.");
    scheduleWeeklyOpening(
      s,
      actor,
      input.weekStart,
      input.expectedVersion,
      new Date(timestamp + input.minutes * 60000).toISOString(),
      input.reason,
      timestamp,
      input.divisionId,
    );
  } else {
    ensure(!input.activate, "Publica os papéis antes de ativar a contagem.");
    r.version = (r.version ?? 0) + 1;
    delete r.approvedAt;
    delete r.approvedBy;
    delete r.approvedVersion;
    delete r.approvalSnapshot;
  }
  r.divisionOpeningDelays = {
    ...r.divisionOpeningDelays,
    [input.divisionId]: input.minutes,
  };
  s.audit.push({
    _id: randomUUID(),
    userId: actor.userId,
    action: "week.opening.delay.configured",
    createdAt: new Date(timestamp).toISOString(),
    details: JSON.stringify({
      ...input,
      opensAt: weeklyPublishedAt(r, input.divisionId)
        ? weeklyOpeningAt(r, input.divisionId)
        : null,
    }),
  });
  return { ok: true, version: r.version };
}
