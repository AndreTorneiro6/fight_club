"use client";
import { LiveMatchScore, LiveMatchScoreEditor } from "./live-match-score";
import { matchOrder } from "@/lib/match-order";
import { useEffect, useState } from "react";
import { formatSetScores } from "@/lib/set-scores";
import {
  officialVotingResult,
  officialResultNews,
  matchVoteOutcome,
  voteOutcomeLabel,
} from "@/lib/match-vote-outcome";
import type { View } from "@/lib/types";
import { challengeTeamRanks } from "@/lib/challenge-team-ranks";
import { isTitleMatch } from "@/lib/title-matches";
import { challengeTeamName } from "@/lib/team-competition";
import {
  isVotingMatch,
  votingPeriod,
  type VotingPeriod,
  matchVotingCutoff,
  matchVotingSettings,
  votingCountdown,
} from "@/lib/match-voting-targets";
import { votePredictionText } from "@/lib/match-vote-format";
import ChallengeChat from "./challenge-chat";
import MatchScorePrediction from "./match-score-prediction";
import styles from "./admin-match-voting.module.css";

export default function AdminMatchVoting({
  state: s,
  run,
  busy,
  connection,
  view = "games",
}: {
  state: View;
  run: (cmd: unknown, message?: string) => Promise<unknown>;
  busy: boolean;
  connection?: "connecting" | "live" | "reconnecting";
  /** The rules have their own admin tab, apart from the games. */
  view?: "games" | "rules";
}) {
  const [division, setDivision] = useState("all"),
    [period, setPeriod] = useState<VotingPeriod>("current"),
    [group, setGroup] = useState<"open" | "mine" | "waiting" | "result">(
      "open",
    ),
    [selected, setSelected] = useState<string>(),
    [clock, setClock] = useState(Date.now()),
    [rulesDraft, setRulesDraft] = useState<ReturnType<
      typeof matchVotingSettings
    > | null>(null);
  useEffect(() => {
    const selectedId =
      new URLSearchParams(window.location.search).get("jogo") ?? undefined;
    setSelected(selectedId);
    const linked = s.challenges.find((c) => c._id === selectedId);
    if (linked) setPeriod(votingPeriod(linked));
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const allGames = s.challenges
    .filter(
      (c) =>
        isVotingMatch(s, c) &&
        (division === "all" || c.divisionId === division),
    )
    .sort(matchOrder(clock));
  const games = allGames.filter((c) => votingPeriod(c, clock) === period);
  const game = allGames.find((c) => c._id === selected);
  function votingState(c: View["challenges"][number]) {
    const stored = (s.matchVotes ?? []).find(
      (v) => v.challengeId === c._id && v.userId === s.actor.userId,
    );
    const cutoff = matchVotingCutoff(s, c);
    const lockAt =
      stored && cutoff && stored.lockAt < cutoff ? stored.lockAt : cutoff;
    const open =
      !!lockAt &&
      clock < Date.parse(lockAt) &&
      ["scheduled", "accepted", "schedule_pending"].includes(c.status);
    return {
      stored,
      mine: stored?.withdrawnAt ? undefined : stored,
      lockAt,
      open,
    };
  }
  const grouped = {
    open: games.filter((c) => votingState(c).open),
    mine: games.filter((c) => votingState(c).mine),
    waiting: games.filter(
      (c) => !votingState(c).open && !officialVotingResult(s, c),
    ),
    result: games.filter((c) => !!officialVotingResult(s, c)),
  };
  const settings = matchVotingSettings(s);
  const rules = rulesDraft ?? settings;
  return (
    <section className={`stack ${styles.root}`} aria-label="Central de Apostas">
      <header className="panel stack">
        <div className="row between wrap">
          <h2>Central de Apostas</h2>
          <span className="badge">Um palpite por pessoa</span>
        </div>
        {view === "games" && (
          <>
            <div
              className={`tabs ${styles.groups}`}
              role="group"
              aria-label="Semana das apostas"
            >
              {(
                [
                  ["current", "Esta semana"],
                  ["past", "Anteriores"],
                  ["future", "Próximas"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={period === id}
                  className={period === id ? "active" : ""}
                  onClick={() => {
                    setPeriod(id);
                    setSelected(undefined);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div
              className={`tabs ${styles.groups}`}
              role="group"
              aria-label="Estado das apostas"
            >
              {(
                [
                  ["open", "Abertas"],
                  ["mine", "Os meus palpites"],
                  ["waiting", "A aguardar"],
                  ["result", "Resultados"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={group === id}
                  className={group === id ? "active" : ""}
                  onClick={() => {
                    setGroup(id);
                    setSelected(undefined);
                  }}
                >
                  {label} <span className="badge">{grouped[id].length}</span>
                </button>
              ))}
            </div>
            <p>
              {s.actor.role === "spectator"
                ? "Prevê o resultado dos jogos e acompanha a conversa sobre o jogo."
                : "Prevê o resultado dos jogos e conversa sobre o jogo."}
            </p>
          </>
        )}
        <details>
          <summary>Como funcionam os palpites</summary>
          <p className="muted">
            Um palpite por pessoa e jogo.{" "}
            {settings.predictionFormat === "set_tally"
              ? "Escolhe a dupla vencedora e o resultado final em sets (2-0 ou 2-1), sem marcador por set."
              : settings.predictionFormat === "set_winners"
                ? "Escolhe o vencedor de cada set, sem marcador de jogos."
                : settings.predictionFormat === "set_scores"
                  ? "Indica o marcador de jogos de cada set."
                  : "Podes escolher entre resultado final em sets, vencedor de cada set ou marcador de cada set."}{" "}
            {settings.editPolicy === "editable"
              ? "Podes alterar o palpite até ao fecho."
              : "Depois de guardar, só podes eliminar o palpite antes do fecho."}{" "}
            {settings.allowPublicPredictions
              ? "Podes tornar o teu palpite público; caso contrário, o teu nome não aparece e o palpite só entra nos totais agregados."
              : "Os nomes não são apresentados; os palpites só entram nos totais agregados."}{" "}
            Vencedor certo: {settings.winnerPoints} pontos. As previsões não
            alteram resultados oficiais, moedas ou o ranking.
          </p>
        </details>
        {view === "rules" && s.actor.role === "admin" && (
          <form
            className={`inset stack ${styles.rulesForm}`}
            aria-label="Regras das apostas"
            onSubmit={async (event) => {
              event.preventDefault();
              const saved = await run(
                {
                  type: "admin.match-vote.settings",
                  expectedVersion: settings.version,
                  lockMinutes: rules.lockMinutes,
                  predictionFormat: rules.predictionFormat,
                  allowPublicPredictions: rules.allowPublicPredictions,
                  editPolicy: rules.editPolicy,
                  winnerPoints: rules.winnerPoints,
                },
                "Regras das apostas atualizadas.",
              );
              if (saved) setRulesDraft(null);
            }}
          >
            <h3>Regras das apostas</h3>
            <div className={styles.rulesGrid}>
              <label>
                Fechar votação antes do jogo
                <select
                  aria-label="Fechar votação antes do jogo"
                  value={rules.lockMinutes}
                  disabled={busy}
                  onChange={(event) =>
                    setRulesDraft({
                      ...rules,
                      lockMinutes: Number(event.target.value) as 30 | 60,
                    })
                  }
                >
                  <option value={30}>30 minutos antes</option>
                  <option value={60}>1 hora antes</option>
                </select>
              </label>
              <label>
                Formato dos palpites
                <select
                  aria-label="Formato dos palpites"
                  value={rules.predictionFormat}
                  disabled={busy}
                  onChange={(event) =>
                    setRulesDraft({
                      ...rules,
                      predictionFormat: event.target.value as
                        "set_tally" | "set_winners" | "set_scores" | "both",
                    })
                  }
                >
                  <option value="set_tally">
                    Vencedor + resultado em sets (2-0 / 2-1)
                  </option>
                  <option value="set_winners">Vencedor de cada set</option>
                  <option value="set_scores">Resultado de cada set</option>
                  <option value="both">Todos (o jogador escolhe)</option>
                </select>
              </label>
              <label>
                Alteração de palpites
                <select
                  aria-label="Alteração de palpites"
                  value={rules.editPolicy}
                  disabled={busy}
                  onChange={(event) =>
                    setRulesDraft({
                      ...rules,
                      editPolicy: event.target.value as "editable" | "single",
                    })
                  }
                >
                  <option value="editable">
                    Permitir alterar até ao fecho
                  </option>
                  <option value="single">
                    Escolha única (eliminar para trocar)
                  </option>
                </select>
              </label>
              <label>
                Pontos pelo vencedor certo
                <input
                  aria-label="Pontos pelo vencedor certo"
                  type="number"
                  required
                  min="0"
                  max="100"
                  value={rules.winnerPoints}
                  disabled={busy}
                  onChange={(event) =>
                    setRulesDraft({
                      ...rules,
                      winnerPoints: Number(event.target.value),
                    })
                  }
                />
              </label>
            </div>
            <label className={styles.checkSetting}>
              <input
                type="checkbox"
                aria-label="Permitir palpites públicos"
                checked={rules.allowPublicPredictions}
                disabled={busy}
                onChange={(event) =>
                  setRulesDraft({
                    ...rules,
                    allowPublicPredictions: event.target.checked,
                  })
                }
              />
              Permitir que os jogadores tornem os palpites públicos
            </label>
            <div className="row wrap">
              <button className="primary" disabled={busy} type="submit">
                {busy ? "A guardar…" : "Guardar regras das apostas"}
              </button>
              {rulesDraft && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRulesDraft(null)}
                >
                  Cancelar alterações
                </button>
              )}
            </div>
          </form>
        )}
        {view === "games" && (
          <div className="tabs" role="group" aria-label="Divisão da votação">
            {[["all", "Todos"], ...s.divisions.map((d) => [d._id, d.name])].map(
              ([id, label]) => (
                <button
                  key={id}
                  aria-pressed={division === id}
                  className={division === id ? "active" : ""}
                  onClick={() => {
                    setDivision(id);
                    setSelected(undefined);
                  }}
                >
                  {label}
                </button>
              ),
            )}
          </div>
        )}
      </header>
      {view === "rules" ? null : game ? (
        <>
          <button
            className={styles.back}
            onClick={() => setSelected(undefined)}
          >
            ← Voltar aos jogos
          </button>
          {renderGame(game, true)}
          <ChallengeChat
            key={game._id}
            s={s}
            c={game}
            run={run}
            busy={busy}
            connection={connection}
            community
          />
        </>
      ) : (
        <div className={styles.grid}>
          {grouped[group].map((c) => renderGame(c, false))}
          {!grouped[group].length && (
            <p className="panel">
              {group === "mine"
                ? "Ainda não tens palpites guardados neste período e divisão. Escolhe um jogo em Abertas para participar."
                : group === "open"
                  ? "Não existem apostas abertas neste período e divisão."
                  : group === "waiting"
                    ? "Não existem jogos a aguardar resultado neste período e divisão."
                    : "Não existem resultados oficiais neste período e divisão."}
            </p>
          )}
        </div>
      )}
    </section>
  );
  function renderGame(c: View["challenges"][number], detail: boolean) {
    const { stored, mine, lockAt, open } = votingState(c);
    const official = officialVotingResult(s, c);
    const summary = s.matchVoteSummaries?.find(
      (item) => item.challengeId === c._id,
    );
    const total = summary?.total ?? 0;
    const messages = (s.matchDiscussionMessages ?? []).filter(
      (m) => m.challengeId === c._id,
    ).length;
    const ranks = challengeTeamRanks(s, c);
    const titleFight = isTitleMatch(c, s);
    const knownRanks = !!ranks.attacker && !!ranks.defender;
    const attackerName = challengeTeamName(c, c.challengerId, s.players);
    const defenderName = challengeTeamName(c, c.defenderId, s.players);
    const teams = {
      attackerId: c.challengerId,
      attackerName,
      defenderId: c.defenderId,
      defenderName,
    };
    const publicVotes = (s.matchPublicVotes ?? []).filter(
      (vote) => vote.challengeId === c._id,
    );
    return (
      <article
        key={c._id}
        className={`panel stack ${styles.game}`}
        aria-label={`Votação do jogo ${c.number}`}
      >
        <div className="row between wrap">
          <span className="eyebrow gold">
            {s.divisions.find((d) => d._id === c.divisionId)?.name} · Jogo #
            {c.number}
          </span>
          <span className="badge">
            {official
              ? "Resultado oficial"
              : open
                ? "Votação aberta"
                : "A aguardar resultado"}
          </span>
        </div>
        <h3>
          {attackerName} × {defenderName}
        </h3>
        {!official && <LiveMatchScore c={c} />}
        {!official && (
          <LiveMatchScoreEditor s={s} c={c} run={run} busy={busy} />
        )}
        {official && (
          <section
            className="inset stack"
            aria-label={`Resultado oficial do jogo ${c.number}`}
          >
            <h4>Resultado oficial</h4>
            <strong>
              {official.sets
                ? formatSetScores(official.sets)
                : official.result.score || "Sets não indicados"}
            </strong>
            <small>Sets na ordem ATAQUE / DEFESA.</small>
            <p>{officialResultNews(s, c)}</p>
            {mine && (
              <p role="status">
                <strong>
                  {
                    voteOutcomeLabel[
                      matchVoteOutcome(
                        mine,
                        official.result.winnerId,
                        official.sets,
                        official.result.score,
                      )
                    ]
                  }
                </strong>
                {mine.points !== undefined && (
                  <>
                    {" "}
                    · {mine.points} {mine.points === 1 ? "ponto" : "pontos"}
                  </>
                )}
              </p>
            )}
          </section>
        )}
        {!official && (
          <div className={styles.stakes}>
            <strong>
              {titleFight
                ? "Jogo do título · 1.º lugar em disputa"
                : ranks.defender
                  ? `${ranks.defender}.º lugar em disputa`
                  : "Disputa de ranking"}
            </strong>
            <small>
              {knownRanks
                ? `Se o ataque vencer, as duplas trocam o ${ranks.attacker}.º e o ${ranks.defender}.º lugares. Se a defesa vencer, mantêm as posições.`
                : "As posições históricas deste jogo não estão disponíveis."}
            </small>
          </div>
        )}
        {!open && !official && (
          <p role="status">
            A votação fechou. A aguardar confirmação do resultado pelo
            administrador.
          </p>
        )}
        <p className="muted">
          {lockAt
            ? `Votos até ${new Date(lockAt).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}`
            : "A aguardar horário confirmado"}
        </p>
        {open && lockAt && (
          <div
            className={styles.countdown}
            role="timer"
            aria-label={`Tempo para fechar votação do jogo ${c.number}`}
          >
            Fecha em <strong>{votingCountdown(lockAt, clock)}</strong>
          </div>
        )}
        <div
          className={styles.choices}
          role="group"
          aria-label={`Palpites por dupla do jogo ${c.number}`}
        >
          {[c.challengerId, c.defenderId].map((id) => {
            const count = (summary?.outcomes ?? [])
              .filter((outcome) => outcome.winnerId === id)
              .reduce((sum, outcome) => sum + outcome.count, 0);
            const percent = total ? Math.round((count / total) * 100) : 0;
            return (
              <div
                key={id}
                className={`${styles.teamSummary} ${mine?.winnerId === id ? styles.selectedTeam : ""}`}
              >
                <small className={styles.position}>
                  {id === c.challengerId ? "ATAQUE" : "DEFESA"} ·{" "}
                  {id === c.challengerId
                    ? ranks.attacker
                      ? `${ranks.attacker}.º lugar`
                      : "Posição indisponível"
                    : ranks.defender
                      ? `${ranks.defender}.º lugar`
                      : "Posição indisponível"}
                </small>
                <strong>{challengeTeamName(c, id, s.players)}</strong>
                <span>
                  {mine?.winnerId === id ? "✓ O teu voto · " : ""}
                  {count} {count === 1 ? "voto" : "votos"} · {percent}%
                </span>
                <span className={styles.track}>
                  <span style={{ width: `${percent}%` }} />
                </span>
              </div>
            );
          })}
        </div>
        <section
          className={styles.anonymousResults}
          aria-label={`Palpites por resultado do jogo ${c.number}`}
        >
          <div className="row between wrap">
            <h4>Palpites por resultado</h4>
            <span className="badge">Anónimos</span>
          </div>
          <small className="muted">
            Totais de todos os palpites, público e privado. Os autores dos
            palpites privados não são apresentados.
          </small>
          {summary?.outcomes.length ? (
            <ul>
              {summary.outcomes.map((outcome) => (
                <li
                  key={JSON.stringify([
                    outcome.winnerId,
                    outcome.setScore,
                    outcome.setWinners,
                    outcome.setScores,
                  ])}
                >
                  <strong>{votePredictionText(outcome, teams)}</strong>
                  <span>
                    {outcome.count}{" "}
                    {outcome.count === 1 ? "palpite" : "palpites"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Ainda não existem palpites.</p>
          )}
        </section>
        {settings.allowPublicPredictions && (
          <section
            className={styles.anonymousResults}
            aria-label={`Palpites públicos do jogo ${c.number}`}
          >
            <div className="row between wrap">
              <h4>Palpites públicos</h4>
              <span className="badge">Opcional</span>
            </div>
            {publicVotes.length ? (
              <ul>
                {publicVotes.map((vote, index) => (
                  <li key={`${vote.playerName}-${index}`}>
                    <strong>
                      {vote.playerName}
                      {vote.own ? " (tu)" : ""}
                    </strong>
                    <span>{votePredictionText(vote, teams)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Ainda não existem palpites públicos.</p>
            )}
          </section>
        )}
        <MatchScorePrediction
          game={c}
          attacker={attackerName}
          defender={defenderName}
          own={stored}
          open={open}
          busy={busy}
          settings={settings}
          run={run}
        />
        <small className="muted">
          Posições das duplas guardadas para este jogo.
        </small>
        <div className="row between wrap">
          <small>
            {total} votos · {messages} mensagens
          </small>
          {!detail && (
            <button onClick={() => setSelected(c._id)}>
              Abrir conversa do jogo
            </button>
          )}
        </div>
      </article>
    );
  }
}
