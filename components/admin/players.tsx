"use client";
import {
teamPosition
} from "@/lib/team-competition";
import { divisionLeague,leagueLabel,matchesLeague } from "@/lib/league";
import {
useEffect,useState
} from "react";
import { rankingEntries } from "@/lib/ranking-groups";
import DataRows from "@/components/data-rows";
import {
MembershipPaymentControl
} from "@/components/admin-payments";
import {
ChevronDown,
CirclePause,
CirclePlay,
Ellipsis,
KeyRound,
MailPlus,
Pencil,
Snowflake,
UserRoundCheck,
UserRoundMinus,
Trash2,Download,History,Plus,X
} from "lucide-react";
import {
fmtDate,
fmtTime
} from "@/lib/rules";
import {
type LeagueType,type Player
} from "@/lib/types";
import {
frozenRanking
} from "@/lib/weekly";
import {
clubDay,addClubDays
} from "@/lib/calendar";
import { request,Avatar,DivisionBadge,Empty,Section,Modal,Actions,uploadPhoto,PlayerHistory,playerData } from "@/components/screens/shared";

export function AdminPlayers(
  a: Actions & {
    league: LeagueType;
    initialRegistrationFilter?: string;
    initialSearch?: string;
  },
) {
  const { s, run, busy, notify, refresh, league } = a,
    [filter, setFilter] = useState("all"),
    [registrationFilter, setRegistrationFilter] = useState(
      a.initialRegistrationFilter ?? "approved",
    ),
    [editing, setEditing] = useState<Player | "new" | null>(null),
    [history, setHistory] = useState<Player | null>(null),
    [vacationPlayer, setVacationPlayer] = useState<Player | null>(null),
    [deleting, setDeleting] = useState<Player | null>(null),
    [link, setLink] = useState("");
  useEffect(() => {
    setRegistrationFilter(a.initialRegistrationFilter ?? "approved");
  }, [a.initialSearch, a.initialRegistrationFilter]);
  const leaguePlayers = s.players.filter((p) => matchesLeague(p, league));
  const registrationCounts = {
    approved: leaguePlayers.filter(
      (p) => !p.awaitingApproval && !p.registrationRejectedAt,
    ).length,
    pending: leaguePlayers.filter(
      (p) => p.awaitingApproval && !p.registrationRejectedAt,
    ).length,
    rejected: leaguePlayers.filter((p) => !!p.registrationRejectedAt).length,
  };
  const registrationPlayers = leaguePlayers.filter((p) =>
    registrationFilter === "pending"
      ? p.awaitingApproval && !p.registrationRejectedAt
      : registrationFilter === "rejected"
        ? !!p.registrationRejectedAt
        : !p.awaitingApproval && !p.registrationRejectedAt,
  );
  const matchesPlayerFilter = (p: Player, value: string) =>
    value === "all" ||
    p.divisionId === value ||
    p.status === value ||
    (value === "spectator" && p.spectator === true);
  const list = registrationPlayers
    .filter((p) => matchesPlayerFilter(p, filter))
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "pt-PT", { sensitivity: "base" }) ||
        a._id.localeCompare(b._id),
    );
  async function account(p: Player, action: string) {
    try {
      const res = await request("/api/auth/" + action, { playerId: p._id });
      setLink(res.link);
      notify(
        res.sent
          ? "Email enviado."
          : "Endereço criado. Copia e envia ao jogador.",
      );
      await refresh();
    } catch (e) {
      notify((e as Error).message, true);
    }
  }
  return (
    <>
      <div className="tabs toolbar player-filters" aria-label="Estado das inscrições">
        {(
          [
            ["approved", "Aprovadas"],
            ["pending", "Pendentes"],
            ["rejected", "Recusadas"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            className={registrationFilter === value ? "active" : ""}
            aria-pressed={registrationFilter === value}
            onClick={() => {
              setRegistrationFilter(value);
              setFilter("all");
            }}
          >
            {label} ({registrationCounts[value]})
          </button>
        ))}
      </div>
      {registrationFilter === "rejected" && (
        <p className="space-bottom">
          As contas recusadas são eliminadas automaticamente 2 dias após a
          recusa. Podes aprovar uma inscrição antes dessa data para impedir a
          eliminação.
        </p>
      )}
      <div className="toolbar">
        <div className="tabs player-filters">
          {[
            ["all", "Todos"],
            ...s.divisions.map((d) => [d._id, d.name]),
            ["spectator", "Espetadores"],
            ["active", "Ativos"],
            ["suspended", "Suspensos"],
            ["removed", "Removidos"],
          ].map(([v, l]) => (
            <button
              key={v}
              className={filter === v ? "active" : ""}
              onClick={() => setFilter(v)}
            >
              {l} (
              {
                registrationPlayers.filter((p) => matchesPlayerFilter(p, v))
                  .length
              }
              )
            </button>
          ))}
        </div>
        <button className="primary" onClick={() => setEditing("new")}>
          <Plus size={14} />
          Adicionar jogador
        </button>
      </div>
      <details className="player-transfer">
        <summary>Importar / exportar jogadores</summary>
        <div className="row wrap">
          <a className="button small" href="/api/transfer?format=csv">
            <Download size={13} />
            CSV
          </a>
          <a className="button small" href="/api/transfer">
            <Download size={13} />
            Excel
          </a>
          <label
            className="button small"
            style={{ color: "var(--text)", cursor: "pointer" }}
          >
            Importar CSV / Excel
            <input
              className="sr-only"
              type="file"
              accept=".csv,.xlsx"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const f = new FormData();
                  f.set("file", file);
                  const res = await request("/api/transfer", f);
                  notify(`${res.count} jogadores importados.`);
                  await refresh();
                } catch (e) {
                  notify((e as Error).message, true);
                }
              }}
            />
          </label>
        </div>
        <p className="muted">
          Colunas: Nome, Email, Telefone, Divisão, Posição, Parceiro, Estado.
          Emails existentes atualizam o jogador sem duplicar o histórico.
        </p>
      </details>
      <Section
        title={`${registrationFilter === "pending" ? "Inscrições pendentes" : registrationFilter === "rejected" ? "Inscrições recusadas" : "Jogadores aprovados"} · ${list.length}`}
      >
        <DataRows
          data={list}
          searchText={(p) => `${p.name} ${p.email} ${p.number}`}
          label="jogadores"
          initialSearch={a.initialSearch ?? ""}
        >
          {(rows) => (
            <div className="table-scroll players-table">
              {/* Roles stay explicit: phone CSS turns rows into cards. */}
              <table role="table">
                <thead>
                  <tr>
                    <th>Jogador</th>
                    <th>Divisão / Posição</th>
                    <th>Estado</th>
                    {registrationFilter === "approved" && <th>Quota</th>}
                    {registrationFilter === "rejected" && (
                      <th>Eliminação automática</th>
                    )}
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => (
                    <tr key={p._id} role="row">
                      <td role="cell">
                        <div className="row">
                          <Avatar p={p} />
                          <div>
                            <strong>{p.name}</strong>
                            <small style={{ display: "block" }}>
                              {p.email || "Sem email"} ·{" "}
                              {p.userId ? "Com conta" : "Sem conta"}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td role="cell">
                        {p.spectator ? (
                          <span className="badge">Espetador</span>
                        ) : (
                          <>
                            <DivisionBadge s={s} id={p.divisionId} />{" "}
                            <strong>#{teamPosition(s.players, p._id)}</strong>
                            <select
                              className="division-select"
                              aria-label={`Divisão de ${p.name}`}
                              value={p.divisionId}
                              disabled={busy}
                              onChange={(e) => {
                                const divisionId = e.target.value;
                                if (divisionId === p.divisionId) return;
                                void run(
                                  {
                                    type: "admin.player.save",
                                    playerId: p._id,
                                    ...playerData(p),
                                    divisionId,
                                    position: p.position || 1,
                                    teamPosition:
                                      rankingEntries(s.players, divisionId)
                                        .length + 1,
                                  },
                                  "Divisão atualizada.",
                                );
                              }}
                            >
                              <option value="" disabled>
                                Sem divisão
                              </option>
                              {s.divisions.map((d) => (
                                <option key={d._id} value={d._id}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          </>
                        )}
                      </td>
                      <td role="cell">
                        <span className="badge">
                          {p.registrationRejectedAt
                            ? "Inscrição recusada"
                            : p.awaitingApproval
                              ? "Por aprovar"
                              : {
                                  active: "Ativo",
                                  inactive: "Inativo",
                                  suspended: "Suspenso",
                                  removed: "Removido",
                                }[p.status]}
                        </span>
                        {frozenRanking(s, p._id) && (
                          <small className="gold" style={{ display: "block" }}>
                            Ranking congelado
                          </small>
                        )}
                      </td>
                      {registrationFilter === "approved" && (
                        <td role="cell">
                          {p.status !== "removed" ? (
                            <MembershipPaymentControl
                              p={p}
                              run={run}
                              busy={busy}
                            />
                          ) : (
                            "—"
                          )}
                        </td>
                      )}
                      {registrationFilter === "rejected" && (
                        <td role="cell">
                          {p.registrationRejectedAt &&
                            (() => {
                              const expiry = new Date(
                                Date.parse(p.registrationRejectedAt) +
                                  2 * 86400000,
                              ).toISOString();
                              return (
                                <span>
                                  {fmtDate(expiry)} · {fmtTime(expiry)}
                                </span>
                              );
                            })()}
                        </td>
                      )}
                      <td role="cell">
                        <div className="table-actions admin-player-actions">
                          <button
                            className="small"
                            onClick={() => setEditing(p)}
                          >
                            <Pencil size={15} aria-hidden="true" /> Editar
                          </button>
                          <button
                            className="small"
                            disabled={busy || (!p.spectator && !p.divisionId)}
                            title={
                              !p.spectator && !p.divisionId
                                ? "Atribui primeiro uma divisão ao jogador."
                                : undefined
                            }
                            onClick={() => {
                              if (
                                confirm(
                                  `${p.awaitingApproval || p.registrationRejectedAt ? "Aprovar inscrição" : p.status === "active" ? "Suspender" : "Reativar"} ${p.name}?`,
                                )
                              )
                                void run(
                                  {
                                    type: p.spectator
                                      ? "admin.spectator.save"
                                      : "admin.player.save",
                                    playerId: p._id,
                                    ...playerData(p),
                                    status:
                                      p.status === "active"
                                        ? "suspended"
                                        : "active",
                                    position: p.registrationRejectedAt
                                      ? s.players.filter(
                                          (other) =>
                                            other.divisionId === p.divisionId &&
                                            other.status !== "removed",
                                        ).length + 1
                                      : Math.max(1, p.position),
                                  },
                                  "Estado atualizado.",
                                );
                            }}
                          >
                            {p.awaitingApproval || p.registrationRejectedAt ? (
                              <UserRoundCheck size={15} aria-hidden="true" />
                            ) : p.status === "active" ? (
                              <CirclePause size={15} aria-hidden="true" />
                            ) : (
                              <CirclePlay size={15} aria-hidden="true" />
                            )}
                            {p.awaitingApproval || p.registrationRejectedAt
                              ? "Aprovar inscrição"
                              : p.status === "active"
                                ? "Suspender"
                                : "Reativar"}
                          </button>
                          {p.awaitingApproval && (
                            <button
                              className="small danger"
                              disabled={busy}
                              onClick={() => {
                                if (
                                  confirm(
                                    `Recusar a inscrição de ${p.name}? Esta pessoa não terá acesso à liga e a conta será eliminada automaticamente após 2 dias.`,
                                  )
                                )
                                  void run(
                                    {
                                      type: "admin.registration.reject",
                                      playerId: p._id,
                                    },
                                    "Inscrição recusada.",
                                  );
                              }}
                            >
                              <X size={15} aria-hidden="true" /> Recusar
                              inscrição
                            </button>
                          )}
                          <details className="admin-player-more">
                            <summary>
                              <Ellipsis size={15} aria-hidden="true" />
                              <span>Mais ações</span>
                              <ChevronDown
                                size={13}
                                className="admin-player-actions-chevron"
                                aria-hidden="true"
                              />
                            </summary>
                            <div className="admin-player-action-list">
                              {!p.spectator &&
                                (p.status === "active" ||
                                  s.exceptions.some(
                                    (entry) =>
                                      entry.playerId === p._id &&
                                      entry.vacation &&
                                      entry.to >= clubDay(Date.now()),
                                  )) &&
                                !p.awaitingApproval &&
                                !p.registrationRejectedAt && (
                                  <button
                                    className="small"
                                    onClick={() => setVacationPlayer(p)}
                                  >
                                    <Snowflake size={15} aria-hidden="true" />
                                    {frozenRanking(s, p._id)
                                      ? "Gerir congelamento"
                                      : "Congelar ranking"}
                                  </button>
                                )}
                              <button
                                className="small"
                                onClick={() => setHistory(p)}
                              >
                                <History size={15} aria-hidden="true" />{" "}
                                Histórico
                              </button>
                              {p.status !== "removed" &&
                                !p.awaitingApproval &&
                                !p.registrationRejectedAt && (
                                  <button
                                    className="small danger"
                                    disabled={busy}
                                    onClick={() => {
                                      if (
                                        confirm(
                                          `Remover ${p.name} da liga? O jogador sai do ranking. Os jogos e o histórico ficam guardados.`,
                                        )
                                      )
                                        void run(
                                          {
                                            type: p.spectator
                                              ? "admin.spectator.save"
                                              : "admin.player.save",
                                            playerId: p._id,
                                            ...playerData(p),
                                            status: "removed",
                                          },
                                          "Jogador removido da liga.",
                                        );
                                    }}
                                  >
                                    <UserRoundMinus
                                      size={15}
                                      aria-hidden="true"
                                    />{" "}
                                    Remover jogador
                                  </button>
                                )}
                              {p._id !== s.actor.playerId && (
                                <button
                                  className="small danger"
                                  disabled={busy}
                                  onClick={() => setDeleting(p)}
                                >
                                  <Trash2 size={15} aria-hidden="true" />{" "}
                                  Eliminar jogador e conta
                                </button>
                              )}
                              {p.email && (
                                <button
                                  className="small"
                                  onClick={() =>
                                    account(
                                      p,
                                      p.userId ? "reset-player" : "invite",
                                    )
                                  }
                                >
                                  {p.userId ? (
                                    <KeyRound size={15} aria-hidden="true" />
                                  ) : (
                                    <MailPlus size={15} aria-hidden="true" />
                                  )}
                                  {p.userId ? "Recuperar acesso" : "Convidar"}
                                </button>
                              )}
                            </div>
                          </details>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DataRows>
        {!list.length && (
          <Empty
            text={
              registrationFilter === "pending"
                ? "Não existem inscrições pendentes."
                : registrationFilter === "rejected"
                  ? "Não existem inscrições recusadas."
                  : "Não existem jogadores com estes filtros."
            }
          />
        )}
      </Section>
      {deleting && (
        <PlayerDeleteDialog
          {...a}
          player={deleting}
          close={() => setDeleting(null)}
        />
      )}
      {vacationPlayer && (
        <AdminVacationDialog
          {...a}
          player={
            s.players.find((p) => p._id === vacationPlayer._id) ??
            vacationPlayer
          }
          close={() => setVacationPlayer(null)}
        />
      )}
      {editing && (
        <PlayerEditor
          {...a}
          league={league}
          p={editing === "new" ? undefined : editing}
          close={() => setEditing(null)}
        />
      )}{" "}
      {history && (
        <Modal title={history.name} close={() => setHistory(null)}>
          <PlayerHistory s={s} p={history} />
        </Modal>
      )}
      {link && (
        <Modal title="Endereço de acesso" close={() => setLink("")}>
          <div className="stack">
            <p>
              Este endereço expira em 24 horas. Partilha-o apenas com o jogador.
            </p>
            <input
              aria-label="Endereço de acesso"
              value={link}
              readOnly
              onFocus={(e) => e.target.select()}
            />
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  notify("Endereço copiado.");
                } catch {
                  notify("Seleciona e copia o endereço manualmente.");
                }
              }}
            >
              Copiar endereço
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function AdminVacationDialog(
  a: Actions & { player: Player; close: () => void },
) {
  const { s, run, busy, player, close } = a;
  const periods = s.exceptions.filter(
    (entry) =>
      entry.playerId === player._id &&
      entry.vacation &&
      entry.to >= clubDay(Date.now()),
  );
  return (
    <Modal title={`Congelar ranking · ${player.name}`} close={close}>
      <div className="stack">
        <p>
          O jogador mantém a posição durante as férias, pode receber desafios e
          joga após o regresso. Se já tiver um jogo confirmado nesse período,
          altera a marcação primeiro.
        </p>
        {periods.map((entry) => (
          <div className="inset stack" key={entry._id}>
            <strong>
              {fmtDate(entry.from)} → {fmtDate(entry.to)}
            </strong>
            {entry.note && <small>{entry.note}</small>}
            <button
              className="small"
              disabled={busy}
              onClick={() => {
                if (
                  confirm(`Terminar este período de férias de ${player.name}?`)
                )
                  void run(
                    { type: "exception.delete", exceptionId: entry._id },
                    "Período de férias removido. O estado do ranking foi atualizado.",
                  );
              }}
            >
              Terminar congelamento
            </button>
          </div>
        ))}
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const result = await run(
              {
                type: "exception.add",
                playerId: player._id,
                vacation: true,
                from: data.get("from"),
                to: data.get("to"),
                note: String(data.get("note") ?? ""),
              },
              "Férias registadas. O ranking fica congelado nas datas indicadas.",
            );
            if (result) close();
          }}
        >
          <div className="form-grid">
            <label>
              Início do congelamento
              <input
                name="from"
                type="date"
                defaultValue={clubDay(Date.now())}
                required
              />
            </label>
            <label>
              Fim do congelamento
              <input
                name="to"
                type="date"
                defaultValue={addClubDays(clubDay(Date.now()), 7)}
                required
              />
            </label>
          </div>
          <label>
            Motivo do congelamento
            <input name="note" maxLength={2000} defaultValue="Férias" />
          </label>
          <button className="primary" disabled={busy}>
            Guardar congelamento
          </button>
        </form>
      </div>
    </Modal>
  );
}

export function AdminPartners(a: Actions) {
  const { s, run, busy } = a;
  const [division, setDivision] = useState(s.divisions[0]?._id ?? "");
  const [partnerDrafts, setPartnerDrafts] = useState<Record<string, string>>(
    {},
  );
  const players = s.players
    .filter(
      (p) =>
        p.divisionId === division &&
        p.status !== "removed" &&
        !p.awaitingApproval &&
        !p.registrationRejectedAt,
    )
    .sort((a, b) => a.position - b.position);
  return (
    <Section title="Parceiros por categoria">
      <div className="stack">
        <p>
          Escolhe um parceiro da mesma categoria para cada jogador. Ao guardar,
          a atribuição é aplicada automaticamente aos dois jogadores. O próprio
          jogador fica excluído das opções.
        </p>
        <label>
          Categoria dos parceiros
          <select
            value={division}
            onChange={(event) => setDivision(event.target.value)}
          >
            {s.divisions.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        {players.map((p) => (
          <form
            className="inset"
            key={p._id}
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const result = await run(
                {
                  type: "admin.partner.set",
                  playerId: p._id,
                  partnerId: String(data.get("partner")).trim(),
                },
                "Parceiro atualizado.",
              );
              if (result)
                setPartnerDrafts((drafts) => {
                  const next = { ...drafts };
                  delete next[p._id];
                  return next;
                });
            }}
          >
            <div className="row between wrap">
              <strong>
                #{teamPosition(s.players, p._id)} · {p.name}
              </strong>
              {p.partner && <small>Parceiro atual: {p.partner}</small>}
            </div>
            <label>
              Parceiro de {p.name}
              <select
                name="partner"
                aria-label={`Parceiro de ${p.name}`}
                onChange={(event) =>
                  setPartnerDrafts((drafts) => ({
                    ...drafts,
                    [p._id]: event.target.value,
                  }))
                }
                value={
                  partnerDrafts[p._id] ??
                  p.partnerId ??
                  (players.filter(
                    (other) => other._id !== p._id && other.name === p.partner,
                  ).length === 1
                    ? players.find(
                        (other) =>
                          other._id !== p._id && other.name === p.partner,
                      )!._id
                    : "")
                }
              >
                <option value="">Sem parceiro</option>
                {players
                  .filter((other) => other._id !== p._id)
                  .map((other) => (
                    <option key={other._id} value={other._id}>
                      #{teamPosition(s.players, other._id)} · {other.name}
                    </option>
                  ))}
              </select>
            </label>
            <button className="small" disabled={busy}>
              Guardar parceiro
            </button>
          </form>
        ))}
        {!players.length && (
          <Empty text="Não existem jogadores aprovados nesta categoria." />
        )}
      </div>
    </Section>
  );
}

export function PlayerDeleteDialog({
  player,
  run,
  busy,
  close,
}: Actions & { player: Player; close: () => void }) {
  const [confirmation, setConfirmation] = useState("");
  return (
    <Modal title="Eliminar jogador e conta" close={close}>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          const result = await run(
            { type: "admin.player.delete", playerId: player._id, confirmation },
            "Jogador e conta eliminados.",
          );
          if (result?.deletedPlayerId) close();
        }}
      >
        <p>
          <strong>{player.name}</strong>
          <br />
          {player.email || "Sem email"}
        </p>
        <p>
          Esta ação é permanente: elimina o perfil e a conta de acesso, termina
          as sessões e liberta o email para uma nova inscrição. Os registos de
          auditoria são preservados.
        </p>
        <p>
          Jogadores com jogos, títulos ou rankings arquivados devem usar Remover
          jogador para manter o histórico de competição.
        </p>
        <label>
          Escreve ELIMINAR para confirmar
          <input
            autoComplete="off"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            required
          />
        </label>
        <div className="row wrap">
          <button type="button" onClick={close} disabled={busy}>
            Cancelar
          </button>
          <button
            className="danger"
            disabled={busy || confirmation !== "ELIMINAR"}
          >
            Eliminar definitivamente
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function PlayerEditor({
  s,
  run,
  busy,
  notify,
  p,
  league,
  close,
}: Actions & { p?: Player; league?: LeagueType; close: () => void }) {
  const [photo, setPhoto] = useState(p?.photo ?? "");
  const [spectator, setSpectator] = useState(p?.spectator === true);
  return (
    <Modal title={p ? "Editar jogador" : "Adicionar jogador"} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          const teamPosition = Number(data.teamPosition || 1);
          if (
            await run(
              {
                type: spectator ? "admin.spectator.save" : "admin.player.save",
                playerId: p?._id,
                ...data,
                photo,
                position:
                  p && !p.spectator && p.divisionId ? p.position : teamPosition,
                teamPosition,
              },
              "Jogador guardado.",
            )
          )
            close();
        }}
      >
        <label>
          Nome
          <input name="name" defaultValue={p?.name} minLength={2} required />
        </label>
        <label>
          Tipo de acesso
          <select
            value={spectator ? "spectator" : "player"}
            onChange={(e) => setSpectator(e.target.value === "spectator")}
          >
            <option value="player">Jogador</option>
            <option value="spectator">Espetador</option>
          </select>
        </label>
        {spectator && (
          <p>
            Sem divisão, desafios, cromo ou caderneta. Pode acompanhar a liga e
            apostar.
          </p>
        )}
        <div className="form-grid">
          <label>
            Email
            <input
              name="email"
              type="email"
              defaultValue={p?.email}
              required={!!p?.userId}
            />
          </label>
          <label>
            Telefone
            <input name="phone" defaultValue={p?.phone} />
          </label>
          {!spectator && (
            <>
              {!s.leagueDivisions?.some((d) => d.leagueType === "women") && (
                <label>
                  Liga
                  <select
                    name="leagueType"
                    defaultValue={
                      p ? (p.leagueType ?? "both") : (league ?? "both")
                    }
                  >
                    <option value="men">Masculina</option>
                    <option value="women">Feminina</option>
                    <option value="both">Mista</option>
                  </select>
                </label>
              )}
              <label>
                Divisão
                <select
                  name="divisionId"
                  defaultValue={p?.divisionId ?? ""}
                  required
                >
                  <option value="" disabled>
                    Escolher categoria
                  </option>
                  {(s.leagueDivisions ?? s.divisions).map((d) => (
                    <option value={d._id} key={d._id}>
                      {d.name}
                      {s.leagueDivisions &&
                        ` · ${leagueLabel(divisionLeague(d))}`}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Posição da dupla
                <input
                  type="number"
                  name="teamPosition"
                  defaultValue={p ? teamPosition(s.players, p._id) || 1 : 1}
                  min={1}
                  required
                />
              </label>
            </>
          )}
          <label>
            Estado
            <select name="status" defaultValue={p?.status ?? "active"}>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
              <option value="suspended">Suspenso</option>
              <option value="removed">Removido da época</option>
            </select>
          </label>
          {!spectator && (
            <label>
              Parceiro
              <input name="partner" defaultValue={p?.partner} />
            </label>
          )}
        </div>
        <label>
          Fotografia
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file)
                try {
                  setPhoto(await uploadPhoto(file));
                } catch (e) {
                  notify((e as Error).message, true);
                }
            }}
          />
        </label>
        {photo && (
          <img
            src={photo}
            className="avatar large"
            alt="Fotografia do jogador"
          />
        )}
        <p style={{ fontSize: 12 }}>
          As mudanças de posição e divisão preservam o histórico. Para remover
          ou transferir, resolve primeiro os desafios ativos.
        </p>
        <button disabled={busy} className="primary">
          Guardar jogador
        </button>
      </form>
    </Modal>
  );
}
