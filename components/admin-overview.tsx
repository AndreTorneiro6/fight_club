"use client";
import { jornadaSuperseded, matchdayWeekLabel } from "@/lib/matchday";
import { adminWeekTasks } from "@/lib/admin-week-tasks";
import { LiveMatchScore } from "./live-match-score";
import { todayMatches } from "@/lib/result-readiness";
import { matchOrder } from "@/lib/match-order";
import { weeklyPublishedAt } from "@/lib/weekly-publication";
import {
  divisionRoundCompletion,
  divisionRankingPublished,
} from "@/lib/round-transition";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  canRecordOfficialResult,
  isMatchInProgress,
  nextMatchTransition,
} from "@/lib/result-readiness";
import { clubWeek } from "@/lib/calendar";
import { ArrowRight, CalendarDays, CheckCircle2 } from "lucide-react";
import { effectiveStatus } from "@/lib/rules";
import { rankingEntries } from "@/lib/ranking-groups";
import { weeklyChallengeWeek, weeklyOpeningAt } from "@/lib/weekly";
import { challengeTeamName } from "@/lib/team-competition";
import { matchesLeague } from "@/lib/league";
import type { LeagueType, View } from "@/lib/types";

export default function AdminOverview({
  state: s,
  league,
  onSelect,
  onRegistrations,
}: {
  state: View;
  league: LeagueType;
  onSelect: (tab: string) => void;
  onRegistrations: () => void;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const boundary = nextMatchTransition(s.challenges, now);
    const delay = Math.max(
      1,
      Math.min(30000, (boundary ?? Infinity) - Date.now()),
    );
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [s.challenges, now]);
  useEffect(() => {
    const sync = () => setNow(Date.now());
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  const [scheduleDivision, setScheduleDivision] = useState("all"),
    [showAllUnscheduled, setShowAllUnscheduled] = useState(false);
  const unscheduled = s.challenges
    .filter(
      (c) =>
        !c.scheduledAt &&
        ["accepted", "schedule_pending"].includes(c.status) &&
        s.seasons.some(
          (e) =>
            e._id === c.seasonId &&
            ["active", "paused"].includes(e.status) &&
            (!e.firstCompetitionWeek ||
              (c.weekStart ?? clubWeek(c.createdAt).start) >=
                e.firstCompetitionWeek),
        ),
    )
    .sort(matchOrder(now));
  const visibleUnscheduled = unscheduled.filter(
    (c) => scheduleDivision === "all" || c.divisionId === scheduleDivision,
  );
  const week = weeklyChallengeWeek(s),
    round = s.weeklyRounds.find((r) => r.weekStart === week),
    pending = s.players.filter(
      (p) =>
        matchesLeague(p, league) &&
        p.awaitingApproval &&
        !p.registrationRejectedAt,
    ).length,
    club = s.challenges.filter(
      (c) =>
        c.status === "schedule_pending" &&
        c.scheduleProposal?.challengerConfirmed &&
        c.scheduleProposal?.defenderConfirmed,
    ),
    ongoing = s.challenges.filter((c) => isMatchInProgress(c, now)),
    results = s.challenges.filter(
      (c) =>
        c.status !== "disputed" &&
        !isMatchInProgress(c, now) &&
        canRecordOfficialResult(c, now),
    ),
    disputes = s.challenges.filter((c) => c.status === "disputed"),
    overdue = s.challenges.filter(
      (c) =>
        c.weekStart === week &&
        effectiveStatus(c) === "expired" &&
        !club.some((p) => p._id === c._id),
    ),
    tasks: {
      label: string;
      count: number;
      detail: string;
      action?: () => void;
      href?: string;
    }[] = [
      {
        label: "Jogos por confirmar",
        count: club.length,
        detail:
          "As duas duplas já aceitaram o horário. Falta a confirmação do clube.",
        action: () => onSelect("approvals"),
      },
      {
        label: "Jogos em curso",
        count: ongoing.length,
        detail:
          "Acompanha os jogos iniciados. O pedido de resultado aparece no fim do horário previsto.",
        action: () => onSelect("games"),
      },
      {
        label: "Resultados por registar",
        count: results.length,
        detail:
          "Há jogos terminados sem resultado confirmado. Regista os sets para atualizar o ranking e apurar os palpites.",
        action: () => onSelect("results"),
      },
      {
        label: "Disputas por resolver",
        count: disputes.length,
        detail: "Estes confrontos precisam de uma decisão da organização.",
        action: () => onSelect("challenges"),
      },
      {
        label: "Desafios expirados nesta jornada",
        count: overdue.length,
        detail:
          "Ficaram sem resposta. Decide se é necessário prolongar o prazo para aceitar.",
        action: () => onSelect("challenges"),
      },
      ...adminWeekTasks(s, now),
      {
        label: "Inscrições por aprovar",
        count: pending,
        detail: "Revê os novos jogadores antes de lhes dar acesso à liga.",
        action: onRegistrations,
      },
    ].filter((t) => t.count > 0),
    attention = [...ongoing, ...disputes, ...club, ...results, ...overdue]
      .sort(matchOrder(now))
      .slice(0, 5),
    activePlayers = s.players.filter(
      (p) =>
        matchesLeague(p, league) &&
        p.status === "active" &&
        !p.awaitingApproval &&
        !p.registrationRejectedAt,
    );
  const handoffLinks = s.seasons
    .filter((e) => e.status === "active")
    .flatMap((season) =>
      s.weeklyRounds.flatMap((r) =>
        s.divisions.flatMap((d) => {
          const complete = divisionRoundCompletion(
            s,
            season._id,
            d._id,
            r.weekStart,
          );
          if (
            !complete.ready ||
            jornadaSuperseded(s, season, d._id, r.weekStart)
          )
            return [];
          const next = s.weeklyRounds.find(
            (n) => n.weekStart === complete.nextWeek,
          );
          if (
            divisionRankingPublished(s, season._id, d._id, r.weekStart) &&
            (!complete.hasNextWeek ||
              (weeklyPublishedAt(next, d._id) &&
                next &&
                weeklyOpeningAt(next, d._id)))
          )
            return [];
          return [
            <Link
              key={`${r.weekStart}:${d._id}`}
              className="button"
              href={`/admin?tab=turnover&division=${d._id}&week=${r.weekStart}&season=${season._id}`}
            >
              {d.name} · {matchdayWeekLabel(s, r.weekStart, d._id)} · Continuar
              publicação <ArrowRight size={15} />
            </Link>,
          ];
        }),
      ),
    );
  return (
    <div className="admin-overview">
      <section className="panel admin-week-entry">
        <div>
          <div className="eyebrow gold">ORGANIZAR A COMPETIÇÃO</div>
          <h2>A semana começa aqui</h2>
          <p className="muted">
            Papéis, jogos obrigatórios, agendamento e correções num só espaço.
          </p>
        </div>
        <Link className="button primary" href="/admin?tab=week">
          Gerir jornada <ArrowRight size={16} />
        </Link>
      </section>
      <section
        className="panel admin-league-stats"
        aria-labelledby="admin-stats-title"
      >
        <h2 id="admin-stats-title">Estado geral da liga</h2>
        <div className="admin-overview-metrics">
          {[
            ["JOGADORES ATIVOS", activePlayers.length],
            [
              "DUPLAS NA LIGA",
              s.divisions.reduce(
                (n, d) => n + rankingEntries(activePlayers, d._id).length,
                0,
              ),
            ],
            [
              "JOGOS MARCADOS",
              s.challenges.filter((c) => c.status === "scheduled").length,
            ],
            [
              "JOGOS CONCLUÍDOS",
              s.challenges.filter((c) => c.status === "completed").length,
            ],
          ].map(([label, value]) => (
            <div className="admin-overview-metric" key={label}>
              <div>
                <div className="eyebrow muted">{label}</div>
                <div className="value">{value}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
      <div className="admin-overview-main">
        <section
          className="panel admin-action-panel"
          aria-labelledby="admin-actions-title"
        >
          <div className="row between wrap">
            <div>
              <div className="eyebrow gold">PRIORIDADE</div>
              <h2 id="admin-actions-title">O que precisas de fazer</h2>
            </div>
            <span className="badge">
              {tasks.reduce((n, t) => n + t.count, 0)} pendentes
            </span>
          </div>
          <p className="muted">
            Jogos, decisões da organização e preparação da semana atual e da
            próxima.
          </p>
          {tasks.length ? (
            <div className="admin-task-list">
              {tasks.map((task) => {
                const content = (
                  <>
                    <span className="admin-task-count">{task.count}</span>
                    <span className="admin-task-copy">
                      <strong>{task.label}</strong>
                      <small>{task.detail}</small>
                    </span>
                    <ArrowRight size={18} />
                  </>
                );
                return task.href ? (
                  <Link
                    className="button admin-task"
                    key={task.href}
                    href={task.href}
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    className="admin-task"
                    key={task.label}
                    onClick={task.action}
                  >
                    {content}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="admin-all-clear">
              <CheckCircle2 size={24} />
              <div>
                <strong>Sem decisões pendentes</strong>
                <p>
                  As confirmações, resultados, disputas, inscrições e a
                  preparação semanal estão em dia.
                </p>
              </div>
            </div>
          )}
          {attention.length > 0 && (
            <div className="admin-next-actions">
              <h3>Confrontos a rever</h3>
              {attention.map((c) => (
                <Link key={c._id} href={`/desafios/${c._id}`}>
                  <span>
                    {challengeTeamName(c, c.challengerId, s.players)}{" "}
                    <span className="muted">×</span>{" "}
                    {challengeTeamName(c, c.defenderId, s.players)}
                  </span>
                  <span className="badge">
                    {c.status === "disputed"
                      ? "Disputa"
                      : isMatchInProgress(c, now)
                        ? "Em curso · A aguardar resultado"
                        : canRecordOfficialResult(c, now)
                          ? "Resultado por registar"
                          : effectiveStatus(c) === "expired"
                            ? "Prazo ultrapassado"
                            : "Confirmar jogo"}
                  </span>
                  <ArrowRight size={14} />
                </Link>
              ))}
            </div>
          )}
        </section>
        <section
          className="panel admin-unscheduled-panel"
          aria-labelledby="admin-unscheduled-title"
        >
          <div className="row between wrap">
            <div>
              <div className="eyebrow gold">MARCAÇÕES</div>
              <h2 id="admin-unscheduled-title">Jogos por marcar</h2>
            </div>
            <span className="badge">{visibleUnscheduled.length}</span>
          </div>
          <p className="muted">Dia, hora ou campo ainda por confirmar.</p>
          <div
            className="tabs admin-unscheduled-filter"
            role="group"
            aria-label="Divisão dos jogos por marcar"
          >
            {[["all", "Todos"], ...s.divisions.map((d) => [d._id, d.name])].map(
              ([value, label]) => (
                <button
                  key={value}
                  className={scheduleDivision === value ? "active" : ""}
                  aria-pressed={scheduleDivision === value}
                  onClick={() => {
                    setScheduleDivision(value);
                    setShowAllUnscheduled(false);
                  }}
                >
                  {label} (
                  {value === "all"
                    ? unscheduled.length
                    : unscheduled.filter((c) => c.divisionId === value).length}
                  )
                </button>
              ),
            )}
          </div>
          {visibleUnscheduled.length ? (
            <div className="admin-unscheduled-list">
              {visibleUnscheduled
                .slice(0, showAllUnscheduled ? undefined : 6)
                .map((c) => (
                  <Link
                    className="admin-unscheduled-game"
                    key={c._id}
                    href={`/desafios/${c._id}`}
                    aria-label={`Marcar jogo #${c.number}`}
                  >
                    <small className="admin-game-meta">
                      {s.divisions.find((d) => d._id === c.divisionId)?.name} ·
                      {matchdayWeekLabel(
                        s,
                        c.weekStart ?? clubWeek(c.createdAt).start,
                        c.divisionId,
                      )}
                      {c.deferredUntil
                        ? ` · Adiado até ${c.deferredUntil}`
                        : ""}
                    </small>
                    <strong className="admin-game-teams">
                      {challengeTeamName(c, c.challengerId, s.players)}{" "}
                      <span className="muted">×</span>{" "}
                      {challengeTeamName(c, c.defenderId, s.players)}
                    </strong>
                    <small className="admin-game-status">
                      {c.scheduleProposal
                        ? `Horário proposto: ${new Date(c.scheduleProposal.start).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })} · ${c.scheduleProposal.challengerConfirmed && c.scheduleProposal.defenderConfirmed ? "Aguarda confirmação do clube" : "Aguarda acordo das duplas"}`
                        : "Sem horário proposto"}
                    </small>
                    <ArrowRight
                      className="admin-game-arrow gold"
                      size={17}
                      aria-hidden="true"
                    />
                  </Link>
                ))}
            </div>
          ) : (
            <p className="muted">Não existem jogos por marcar nesta seleção.</p>
          )}
          {visibleUnscheduled.length > 6 && (
            <button onClick={() => setShowAllUnscheduled((v) => !v)}>
              {showAllUnscheduled
                ? "Mostrar menos"
                : `Ver todos os ${visibleUnscheduled.length} jogos por marcar`}
            </button>
          )}
        </section>
      </div>
      <aside
        className="admin-overview-sidebar"
        aria-label="Jornada e publicações"
      >
        <section
          className="panel admin-week-panel"
          aria-labelledby="admin-week-title"
        >
          <div className="row between wrap">
            <div>
              <div className="eyebrow muted">COMPETIÇÃO</div>
              <h2 id="admin-week-title">Esta jornada</h2>
            </div>
            <CalendarDays size={20} />
          </div>
          <p className="muted">
            {matchdayWeekLabel(s, week)} ·{" "}
            {round?.weekType === "OPEN_ATTACK"
              ? "Ataque livre"
              : "Papéis semanais"}
          </p>
          <div className="admin-division-status">
            {s.divisions.map((d) => {
              const opening = round ? weeklyOpeningAt(round, d._id) : null;
              const label = !weeklyPublishedAt(round, d._id)
                ? "Papéis por publicar"
                : opening === null
                  ? "Abertura por definir"
                  : opening && Date.parse(opening) > now
                    ? `Abre ${new Date(opening).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" })}`
                    : "Desafios abertos";
              return (
                <div key={d._id}>
                  <strong>{d.name}</strong>
                  <small>{label}</small>
                </div>
              );
            })}
          </div>
          <button onClick={() => onSelect("weekly")}>
            Gerir papéis e abertura <ArrowRight size={15} />
          </button>
          <div className="row wrap">
            <Link href="/epocas" className="link">
              Épocas
            </Link>
            <button className="ghost small" onClick={() => onSelect("posters")}>
              Cartazes
            </button>
            <button
              className="ghost small"
              onClick={() => onSelect("rankings")}
            >
              Rankings
            </button>
          </div>
        </section>
        <section
          className="panel admin-today-panel stack"
          aria-labelledby="admin-today-title"
        >
          <div className="row between wrap">
            <h2 id="admin-today-title">Jogos de hoje</h2>
            <span className="badge">
              {todayMatches(s.challenges, now).length}
            </span>
          </div>
          {!todayMatches(s.challenges, now).length && (
            <p className="muted">Não há jogos marcados para hoje.</p>
          )}
          {todayMatches(s.challenges, now).map((c) => (
            <Link
              className="admin-today-game"
              key={c._id}
              href={`/desafios/${c._id}`}
            >
              <strong>
                #{c.number} · {challengeTeamName(c, c.challengerId, s.players)}{" "}
                × {challengeTeamName(c, c.defenderId, s.players)}
              </strong>
              <span>
                {new Date(c.scheduledAt!).toLocaleTimeString("pt-PT", {
                  timeZone: "Europe/Lisbon",
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                ·{" "}
                {s.courts.find((court) => court._id === c.courtId)?.name ??
                  "Campo por indicar"}
              </span>
              <span className="badge">
                {c.status === "completed"
                  ? "Resultado oficial"
                  : c.status === "disputed"
                    ? "Disputa"
                    : isMatchInProgress(c, now)
                      ? "Em curso"
                      : canRecordOfficialResult(c, now)
                        ? "Resultado por registar"
                        : "Agendado"}
              </span>
              {c.status === "completed" ? (
                <span>{c.score}</span>
              ) : (
                <LiveMatchScore c={c} />
              )}
            </Link>
          ))}
        </section>
        {handoffLinks.length > 0 && (
          <section
            className="panel admin-turnover-panel"
            aria-label="Fecho das jornadas"
          >
            <h2>Preparar próxima jornada</h2>
            <p className="muted">
              Confirma o ranking, revê e publica os papéis e decide a abertura.
            </p>
            <div className="stack">{handoffLinks}</div>
          </section>
        )}
      </aside>
    </div>
  );
}
