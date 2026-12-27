"use client";
import {
teamPosition,
challengeSide
} from "@/lib/team-competition";
import { challengeDistance } from "@/lib/challenge-distance";
import {
useEffect,
useRef,
useState
} from "react";
import { rankingEntries,teamMembers } from "@/lib/ranking-groups";
import { teamRecord } from "@/lib/ranking-groups";
import CourtAvailability from "@/components/court-availability";
import { SeasonOverview,SeasonEditor } from "@/components/season-overview";
import { PrizeSponsor } from "@/components/sponsors";
import Link from "next/link";
import {
ArrowRight,Crown,History,Plus,Settings2,Gift,
BookOpen,X
} from "lucide-react";
import {
activeChallenges,fmtDate
} from "@/lib/rules";
import {
type Settings,
type View
} from "@/lib/types";
import { ClubRegulation } from "@/components/club-regulation";
import { Avatar,DivisionBadge,Empty,Section,Heading,teamPlayerStats,Modal,Actions } from "@/components/screens/shared";

export const settingLabels: Record<
  keyof Omit<
    Settings,
    | "_id"
    | "rulesText"
    | "prizes"
    | "contentVersion"
    | "reminders"
    | "remindedToday"
    | "divisionChallengeDistances"
    | "ouroNormalReach"
    | "extendDays"
    | "playDays"
    | "scheduleDays"
    | "weeklyDynamicDivisionIds"
    | "weeklyDynamicRoles"
    | "manualMatchmakingDivisionIds"
  >,
  string
> = {
  leagueEmailsEnabled:
    "Permitir notificações da liga por email · desativado: apenas questões de conta",
  weeklyCompetition: "Competição semanal · um jogo e papéis publicados",
  weeklyMandatoryChallenges:
    "Desafios semanais obrigatórios · combinar apenas horário",
  autoWeeklyRoles: "Gerar rascunhos de papéis automaticamente",
  roleDraftLeadDays: "Antecedência dos rascunhos de papéis · dias",
  autoWeeklyRanking: "Publicar e notificar o resumo do ranking automaticamente",
  autoWeeklyTurnover:
    "Publicar ranking assim que a divisão termina os jogos · papéis e abertura pelo administrador",
  weeklyRankingDay: "Dia do resumo semanal do ranking",
  weeklyRankingHour: "Hora do resumo semanal · Portugal · 0–23",
  requireClubConfirmation: "Exigir confirmação do clube e campo",
  initialSuggestionCount: "Opções iniciais de calendário · 3 ou 4",
  maxPositionsAbove: "Posições que pode desafiar acima",
  maxActiveChallenges:
    "Máximo de desafios simultâneos · fora da competição semanal",
  minDaysBetween: "Intervalo mínimo entre desafios · dias",
  acceptHours: "Prazo para aceitar · horas",
  matchMinutes: "Duração do jogo · minutos",
  slotStepMinutes: "Intervalo entre horários · minutos",
  rankingModel: "Modelo de ranking",
  refusalRule: "Regra de recusa",
  cancellationRule: "Regra de cancelamento",
  reminderHours: "Antecedência dos alertas · horas",
  promotionCount: "Duplas que sobem",
  relegationCount: "Duplas que descem",
  promotionPlacement: "Posição de entrada dos promovidos",
  relegationPlacement: "Posição de entrada dos despromovidos",
  titleMaxPosition:
    "Desafiar o campeão · última posição permitida (ex.: 4 = as duplas em 2.º, 3.º e 4.º lugar)",
  titleChangesOnWin: "Transferir título se o contender vencer",
  titleAffectsRanking: "Title Fight altera o ranking",
  seasonMonths: "Duração sugerida de época · meses",
  extendResponseHours: "Prolongamento de resposta · horas",
};

export function Rules({ s, run, busy }: Actions) {
  const [settings, setSettings] = useState({
    divisionChallengeDistances: {},
    weeklyMandatoryChallenges: false,
    autoWeeklyRoles: true,
    roleDraftLeadDays: 7,
    autoWeeklyRanking: true,
    autoWeeklyTurnover: true,
    weeklyRankingDay: 0,
    weeklyRankingHour: 20,
    ...s.settings[0],
  });
  const incomingSettings = JSON.stringify({
    divisionChallengeDistances: {},
    weeklyMandatoryChallenges: false,
    autoWeeklyRoles: true,
    roleDraftLeadDays: 7,
    autoWeeklyRanking: true,
    autoWeeklyTurnover: true,
    weeklyRankingDay: 0,
    weeklyRankingHour: 20,
    ...s.settings[0],
  });
  const settingsBaseline = useRef(incomingSettings);
  useEffect(() => {
    const previous = settingsBaseline.current;
    settingsBaseline.current = incomingSettings;
    setSettings((draft) =>
      JSON.stringify(draft) === previous ? JSON.parse(incomingSettings) : draft,
    );
  }, [incomingSettings]);
  const options: Record<string, [string, string][]> = {
    weeklyRankingDay: [
      ["0", "Domingo"],
      ["1", "Segunda-feira"],
      ["2", "Terça-feira"],
      ["3", "Quarta-feira"],
      ["4", "Quinta-feira"],
      ["5", "Sexta-feira"],
      ["6", "Sábado"],
    ],
    promotionPlacement: [
      ["top", "Topo da nova divisão"],
      ["bottom", "Fundo da nova divisão"],
    ],
    relegationPlacement: [
      ["top", "Topo da nova divisão"],
      ["bottom", "Fundo da nova divisão"],
    ],
    rankingModel: [
      ["swap", "Troca de posições"],
      ["leapfrog", "Subida com deslocação"],
    ],
    refusalRule: [
      ["busy_only", "Apenas com outro desafio aceite/ativo"],
      ["reason", "Recusa com motivo"],
      ["forfeit", "Recusa dá derrota (exceto lesão)"],
    ],
    cancellationRule: [
      ["admin_only", "Apenas administrador"],
      ["participants", "Jogadores participantes"],
    ],
  };
  return (
    <Section
      title="Regras da competição"
      right={<Settings2 size={18} className="gold" />}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await run(
            { type: "admin.settings.save", settings },
            "Regras atualizadas.",
          );
        }}
      >
        <p style={{ fontSize: 12 }}>
          As regras aplicam-se às novas ações. Os prazos já atribuídos a
          desafios mantêm-se até uma intervenção do administrador.
        </p>
        <div className="form-grid">
          {s.divisions.map((d) => (
            <label key={d._id}>
              Distância de ataque · {d.name}
              <select
                aria-label={`Distância de ataque · ${d.name}`}
                disabled={busy}
                value={challengeDistance(s, d._id)}
                onChange={async (e) => {
                  const distance = Number(e.target.value);
                  const result = await run(
                    {
                      type: "admin.challenge.distance.set",
                      divisionId: d._id,
                      distance,
                      expectedDistance: challengeDistance(s, d._id),
                      reason: "Distância de ataque alterada pelo administrador",
                    },
                    "Distância atualizada. As novas opções já estão em vigor; os confrontos existentes foram preservados.",
                  );
                  if (result)
                    setSettings((current) => ({
                      ...current,
                      divisionChallengeDistances: {
                        ...current.divisionChallengeDistances,
                        [d._id]: distance,
                      },
                    }));
                }}
              >
                {Array.from(
                  {
                    length: Math.max(
                      1,
                      rankingEntries(s.players, d._id).length - 1,
                    ),
                  },
                  (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1} posições
                    </option>
                  ),
                )}
              </select>
            </label>
          ))}
          {Object.entries(settingLabels).map(([key, label]) => (
            <label
              key={key}
              className={
                typeof settings[key as keyof Settings] === "boolean"
                  ? "check"
                  : ""
              }
            >
              {label}
              {options[key] ? (
                <select
                  value={String(settings[key as keyof Settings])}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      [key]:
                        key === "weeklyRankingDay"
                          ? Number(e.target.value)
                          : e.target.value,
                    })
                  }
                >
                  {options[key].map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              ) : typeof settings[key as keyof Settings] === "boolean" ? (
                <input
                  type="checkbox"
                  checked={Boolean(settings[key as keyof Settings])}
                  onChange={(e) =>
                    setSettings({ ...settings, [key]: e.target.checked })
                  }
                />
              ) : (
                <input
                  type="number"
                  min={0}
                  required
                  value={Number(settings[key as keyof Settings])}
                  onChange={(e) =>
                    setSettings({ ...settings, [key]: Number(e.target.value) })
                  }
                />
              )}
            </label>
          ))}
        </div>
        <button className="primary" disabled={busy}>
          Guardar regras
        </button>
      </form>
      <div className="divider" />
      <h3>Capacidade das divisões</h3>
      <div className="three-grid space-top">
        {s.divisions.map((d) => (
          <form
            className="inset"
            key={d._id}
            onSubmit={async (e) => {
              e.preventDefault();
              await run({
                type: "admin.division.save",
                divisionId: d._id,
                capacity: Number(new FormData(e.currentTarget).get("capacity")),
              });
            }}
          >
            <label>
              {d.name}
              <input
                name="capacity"
                type="number"
                min={1}
                defaultValue={d.capacity}
              />
            </label>
            <button disabled={busy}>Guardar</button>
          </form>
        ))}
      </div>
    </Section>
  );
}

export function Courts({ s, run, busy }: Actions) {
  return (
    <Section title="Campos e reservas">
      <div className="stack">
        <CourtAvailability
          isAdmin={s.actor.role === "admin"}
          revision={JSON.stringify([s.courts, s.matches])}
        />
        <p style={{ fontSize: 12 }}>
          Reservas de desafios impedem sobreposição no mesmo campo. Abre um
          desafio para marcar manualmente.
        </p>
        {s.courts.map((c) => (
          <form
            key={c._id}
            className="inset"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              await run(
                {
                  type: "admin.court.save",
                  courtId: c._id,
                  name: f.get("name"),
                  playtomicResourceId: f.get("playtomicResourceId"),
                  active: f.get("active") === "on",
                },
                "Campo atualizado.",
              );
            }}
          >
            <div className="row wrap">
              <label className="flex-1">
                Nome
                <input name="name" defaultValue={c.name} />
              </label>
              <label className="check">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={c.active}
                />
                Ativo
              </label>
              <label className="flex-1">
                ID do campo no Playtomic
                <input
                  name="playtomicResourceId"
                  defaultValue={c.playtomicResourceId ?? ""}
                  maxLength={100}
                />
              </label>
              <button disabled={busy}>Guardar</button>
            </div>
          </form>
        ))}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (
              await run(
                {
                  type: "admin.court.save",
                  name: new FormData(form).get("name"),
                  active: true,
                },
                "Campo adicionado.",
              )
            )
              form.reset();
          }}
        >
          <div className="row">
            <input
              aria-label="Nome do novo campo"
              name="name"
              placeholder="Novo campo"
              required
              minLength={2}
            />
            <button disabled={busy}>
              <Plus size={14} />
              Adicionar
            </button>
          </div>
        </form>
      </div>
    </Section>
  );
}

export function Champions({ s }: Actions) {
  return (
    <>
      <Heading
        eyebrow="O LEGADO DA LIGA"
        title="Hall of Champions"
        description="Os nomes que conquistaram o topo. As defesas que fizeram história."
      />
      <div className="three-grid">
        {s.divisions.map((d) => (
          <Section
            key={d._id}
            title={`${d.name} · ${d.code === "ouro" ? "Gold" : d.code === "prata" ? "Silver" : "Bronze"} Belt`}
            right={<Crown size={19} className="gold" />}
          >
            <div className="stack">
              {s.champions
                .filter((c) => c.divisionId === d._id)
                .sort((a, b) => b.since.localeCompare(a.since))
                .map((c) => {
                  const p = s.players.find((p) => p._id === c.playerId);
                  const members =
                    c.teamSnapshot ??
                    (!c.until && p
                      ? teamMembers(s.players, p._id).map((m) => ({
                          playerId: m._id,
                          name: m.name,
                        }))
                      : p
                        ? [{ playerId: p._id, name: p.name }]
                        : []);
                  return (
                    <div className="inset" key={c._id}>
                      <div className="row">
                        {members.map((m) => (
                          <Avatar
                            key={m.playerId}
                            p={s.players.find((p) => p._id === m.playerId)}
                          />
                        ))}
                        <div>
                          <strong style={{ fontSize: 12 }}>
                            {members.map((m) => m.name).join(" + ")}
                          </strong>
                          <div>
                            <small>
                              {c.defenses} defesas{" "}
                              {c.until ? "" : "· Campeão atual"}
                            </small>
                          </div>
                        </div>
                      </div>
                      <small style={{ display: "block", marginTop: 10 }}>
                        {fmtDate(c.since)} →{" "}
                        {c.until ? fmtDate(c.until) : "Presente"}
                      </small>
                    </div>
                  );
                })}
              {!s.champions.some((c) => c.divisionId === d._id) && (
                <Empty text="A história deste cinturão ainda está por escrever." />
              )}
            </div>
          </Section>
        ))}
      </div>
    </>
  );
}

export function Seasons({ s, run, busy }: Actions) {
  const admin = s.actor.role === "admin",
    [creating, setCreating] = useState(false),
    [editing, setEditing] = useState<string | null>(null),
    [archive, setArchive] = useState<string | null>(null);
  const editingSeason = s.seasons.find((season) => season._id === editing);
  const selected = s.seasons.find((x) => x._id === archive);
  return (
    <>
      <Heading
        eyebrow="CADA ÉPOCA, UMA NOVA CONQUISTA"
        title="Épocas da liga"
        description="O ranking muda. A história permanece."
        right={
          admin ? (
            <button className="primary" onClick={() => setCreating(true)}>
              <Plus size={14} />
              Nova época
            </button>
          ) : undefined
        }
      />
      <div className="stack">
        {s.seasons
          .slice()
          .reverse()
          .map((season) => (
            <Section
              key={season._id}
              title={season.name}
              right={
                <div
                  className="row wrap"
                  style={{ justifyContent: "flex-end" }}
                >
                  {season.leagueType && (
                    <span className="badge">
                      {season.leagueType === "men" ? "Masculina" : "Feminina"}
                    </span>
                  )}
                  <span className="badge gold">
                    {
                      {
                        draft: "Preparação",
                        active: "Em competição",
                        paused: "Pausa",
                        completed: "Arquivada",
                      }[season.status]
                    }
                  </span>
                </div>
              }
            >
              <div className="row between wrap">
                <div>
                  <p>
                    {fmtDate(season.start)} → {fmtDate(season.end)}
                  </p>
                  {season.pauseStart && (
                    <small>
                      Pausa: {fmtDate(season.pauseStart)} →{" "}
                      {fmtDate(season.pauseEnd)}
                    </small>
                  )}
                </div>
                <div className="row wrap">
                  {season.archivedRankings && (
                    <button onClick={() => setArchive(season._id)}>
                      <History size={14} />
                      Ranking final
                    </button>
                  )}
                  {admin && season.status !== "completed" && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() => setEditing(season._id)}
                      >
                        <Settings2 size={14} /> Editar época
                      </button>
                      {season.status !== "active" && (
                        <button
                          className="primary"
                          disabled={busy}
                          onClick={() =>
                            run(
                              {
                                type: "admin.season.status",
                                seasonId: season._id,
                                status: "active",
                              },
                              "Época iniciada.",
                            )
                          }
                        >
                          {season.startAnnouncedAt
                            ? "Retomar época"
                            : "Iniciar época e notificar jogadores"}
                        </button>
                      )}
                      {season.status === "active" && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            run(
                              {
                                type: "admin.season.status",
                                seasonId: season._id,
                                status: "paused",
                              },
                              "Época em pausa.",
                            )
                          }
                        >
                          Pausar
                        </button>
                      )}
                      <button
                        className="danger"
                        disabled={busy}
                        onClick={() => {
                          if (
                            !confirm(
                              "Arquivar esta época? O ranking final ficará guardado.",
                            )
                          )
                            return;
                          const promote = confirm(
                            `Aplicar subidas (${s.settings[0].promotionCount}) e descidas (${s.settings[0].relegationCount})? Cancelar guarda a época sem transferências.`,
                          );
                          void run(
                            {
                              type: "admin.season.status",
                              seasonId: season._id,
                              status: "completed",
                              promote,
                            },
                            "Época arquivada.",
                          );
                        }}
                      >
                        Terminar época
                      </button>
                    </>
                  )}
                </div>
              </div>
              <SeasonOverview state={s} season={season} />
            </Section>
          ))}
      </div>
      {editingSeason && admin && (
        <Modal title="Editar época" close={() => setEditing(null)}>
          <SeasonEditor
            key={editingSeason._id}
            season={editingSeason}
            busy={busy}
            run={run}
            close={() => setEditing(null)}
          />
        </Modal>
      )}
      {creating && (
        <Modal title="Criar nova época" close={() => setCreating(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await run(
                  {
                    type: "admin.season.create",
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                  },
                  "Época criada.",
                )
              )
                setCreating(false);
            }}
          >
            <label>
              Nome
              <input name="name" placeholder="Season 2" required />
            </label>
            <label>
              Liga desta época
              <select name="leagueType" defaultValue="both">
                <option value="both">Mista · masculina e feminina</option>
                <option value="men">Masculina</option>
                <option value="women">Feminina</option>
              </select>
              <small>
                Define a apresentação da arena (cartaz, cores e divisões) para
                esta época.
              </small>
            </label>
            <div className="form-grid">
              <label>
                Início
                <input type="date" name="start" required />
              </label>
              <label>
                Fim
                <input type="date" name="end" required />
              </label>
              <label>
                Pausa · início opcional
                <input type="date" name="pauseStart" />
              </label>
              <label>
                Pausa · fim opcional
                <input type="date" name="pauseEnd" />
              </label>
            </div>
            <p style={{ fontSize: 12 }}>
              Os jogadores e posições atuais transitam para a nova época. As
              épocas antigas conservam os rankings e resultados.
            </p>
            <button className="primary" disabled={busy}>
              Criar época
            </button>
          </form>
        </Modal>
      )}
      {selected?.archivedRankings && (
        <Modal
          title={`${selected.name} · Ranking final`}
          close={() => setArchive(null)}
        >
          <div className="stack">
            {s.divisions.map((d) => (
              <div key={d._id}>
                <h3 className="gold">{d.name}</h3>
                {rankingEntries(selected.archivedRankings!, d._id).map(
                  (entry) => (
                    <div className="slot" key={entry.id}>
                      <div className="stack">
                        {entry.members.length > 1 && (
                          <span className="badge">Equipa</span>
                        )}
                        {entry.members.map((member) => (
                          <div className="row between wrap" key={member._id}>
                            <span>
                              #
                              {teamPosition(
                                selected.archivedRankings!,
                                member._id,
                              )}{" "}
                              · {member.name}
                            </span>
                            <small>
                              {member.wins} V / {member.losses} D
                            </small>
                          </div>
                        ))}
                      </div>
                    </div>
                  ),
                )}
              </div>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

export function Statistics({ s }: Actions) {
  const p = teamPlayerStats(
      s,
      s.players.find((p) => p._id === s.actor.playerId)!,
    ),
    [opponent, setOpponent] = useState(""),
    results = s.results.filter((r) =>
      s.challenges.some(
        (c) => c._id === r.challengeId && !!challengeSide(c, p._id, s.players),
      ),
    ),
    opponents = s.divisions
      .flatMap((d) => rankingEntries(s.players, d._id))
      .filter((t) => !t.members.some((m) => m._id === p._id)),
    head = results.filter((r) =>
      s.challenges.some(
        (c) =>
          c._id === r.challengeId && !!challengeSide(c, opponent, s.players),
      ),
    ),
    won = (r: View["results"][number]) =>
      s.challenges.some(
        (c) =>
          c._id === r.challengeId &&
          challengeSide(c, p._id, s.players) ===
            challengeSide(c, r.winnerId, s.players),
      ),
    leaders = s.divisions
      .flatMap((d) => rankingEntries(s.players, d._id))
      .map((t) => ({ ...t, ...teamRecord(s.challenges, t.members) }))
      .sort((a, b) => b.wins - a.wins || a.id.localeCompare(b.id))
      .slice(0, 8);
  return (
    <>
      <Heading
        eyebrow="CONHECE O TEU JOGO"
        title="Estatísticas"
        description={
          s.actor.role === "spectator"
            ? "As equipas e as conquistas da liga."
            : "O teu percurso, os teus adversários e as conquistas da liga."
        }
      />
      <div className="home-grid">
        {s.actor.role !== "spectator" && (
          <>
            <Section title="O teu desempenho">
              <div className="stack">
                <div className="row between">
                  <strong>Taxa de vitórias</strong>
                  <strong className="gold">
                    {p.wins + p.losses
                      ? Math.round((p.wins / (p.wins + p.losses)) * 100)
                      : 0}
                    %
                  </strong>
                </div>
                <div className="metrics-bar">
                  <span
                    style={{
                      width: `${p.wins + p.losses ? (p.wins / (p.wins + p.losses)) * 100 : 0}%`,
                    }}
                  />
                </div>
                <div className="row between">
                  <span className="muted">Vitórias</span>
                  <strong>{p.wins}</strong>
                </div>
                <div className="row between">
                  <span className="muted">Derrotas</span>
                  <strong>{p.losses}</strong>
                </div>
                <div className="row between">
                  <span className="muted">Jogos realizados</span>
                  <strong>{p.wins + p.losses}</strong>
                </div>
                <div className="row between">
                  <span className="muted">Desafios ativos</span>
                  <strong>
                    {activeChallenges(s, p._id, Date.now()).length}
                  </strong>
                </div>
              </div>
            </Section>
            <Section title="Confronto direto">
              <div className="stack">
                <label>
                  Adversário
                  <select
                    value={opponent}
                    onChange={(e) => setOpponent(e.target.value)}
                  >
                    <option value="">Escolhe uma dupla</option>
                    {opponents.map((t) => (
                      <option value={t.members[0]._id} key={t.id}>
                        {t.members.map((m) => m.name).join(" + ")}
                      </option>
                    ))}
                  </select>
                </label>
                {opponent ? (
                  <>
                    <div className="row between">
                      <span>Tu</span>
                      <strong className="display gold" style={{ fontSize: 35 }}>
                        {head.filter(won).length} –{" "}
                        {head.filter((r) => !won(r)).length}
                      </strong>
                      <span>Adversário</span>
                    </div>
                    <small>{head.length} jogos confirmados</small>
                  </>
                ) : (
                  <p>Seleciona um adversário para ver o histórico.</p>
                )}
              </div>
            </Section>
          </>
        )}
        <Section title="Mais vitórias na liga" className="full">
          <div className="stack">
            {leaders.map((team, i) => {
              const p = team.members[0];
              return (
                <div className="row between" key={team.id}>
                  <div className="row">
                    <span
                      className="display gold"
                      style={{ fontSize: 24, minWidth: 22 }}
                    >
                      {i + 1}
                    </span>
                    <Avatar p={p} />
                    <strong style={{ fontSize: 12 }}>
                      {team.members.map((m) => m.name).join(" + ")}
                    </strong>
                  </div>
                  <div className="row">
                    <DivisionBadge s={s} id={p.divisionId} />
                    <strong>{team.wins} V</strong>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      </div>
    </>
  );
}

export function LeagueInformation(a: Actions & { page: "regras" | "premios" }) {
  const { s, page, run, busy } = a,
    admin = s.actor.role === "admin",
    rules = s.settings[0];
  const [text, setText] = useState(rules.rulesText),
    [prizes, setPrizes] = useState(rules.prizes),
    [contentVersion, setContentVersion] = useState(rules.contentVersion ?? 0),
    [editing, setEditing] = useState(false);
  const isRules = page === "regras";
  async function save() {
    if (
      await run(
        {
          type: "admin.content.save",
          expectedContentVersion: contentVersion,
          ...(isRules ? { rulesText: text } : { prizes }),
        },
        "Informação da liga publicada.",
      )
    )
      setEditing(false);
  }
  const rulesItems = [
    ...(rules.weeklyCompetition
      ? [
          [
            "Competição semanal",
            "Semana de segunda a domingo, com um jogo por jogador. O administrador publica os papéis de ataque e defesa antes dos desafios. Em férias, a posição fica congelada e os desafios podem ser jogados após o regresso.",
          ],
        ]
      : []),
    [
      "Confirmação da marcação",
      rules.requireClubConfirmation
        ? "Atacante e defensor aceitam o horário. Depois, o clube confirma a disponibilidade do campo. Só então o jogo fica marcado."
        : "Os dois jogadores aceitam o horário. A confirmação do clube está dispensada nas regras atuais.",
    ],
    [
      "Quem podes desafiar",
      `Até ${challengeDistance(s, s.players.find((p) => p._id === s.actor.playerId)!.divisionId)} posições acima, na mesma divisão, com ambas as duplas ativas. As distâncias podem variar por divisão.`,
    ],
    [
      "Desafios em simultâneo",
      rules.weeklyCompetition
        ? "Um jogo por dupla em cada jornada. Jogos por concluir de semanas anteriores não impedem criar ou receber o desafio da nova semana."
        : `No máximo ${rules.maxActiveChallenges} por jogador. Intervalo mínimo entre novos desafios: ${rules.minDaysBetween} dias.`,
    ],
    [
      "Prazos",
      rules.weeklyCompetition && rules.weeklyMandatoryChallenges
        ? "Não é necessário aceitar o adversário. Não há prazo para combinar e jogar."
        : `${rules.acceptHours} horas para aceitar. Depois de aceite, não há prazo para marcar nem para jogar.`,
    ],
    [
      "Marcação",
      `Propõe ${rules.initialSuggestionCount} opções de calendário ou combina depois. O jogo dura ${rules.matchMinutes} minutos; as opções compatíveis têm intervalos de ${rules.slotStepMinutes} minutos.`,
    ],
    [
      "Ranking",
      rules.rankingModel === "swap"
        ? "Se o desafiante vencer um adversário acima, trocam de posição. As posições intermédias mantêm-se."
        : "Se o desafiante vencer um adversário acima, ocupa a posição dele e os jogadores intermédios descem um lugar.",
    ],
    [
      "Recusas",
      rules.weeklyCompetition && rules.weeklyMandatoryChallenges
        ? "Os desafios válidos são obrigatórios. Apenas a organização pode cancelar um confronto; as duplas combinam o horário."
        : rules.refusalRule === "busy_only"
          ? "Só podes recusar quando já tens outro desafio aceite ou ativo."
          : rules.refusalRule === "forfeit"
            ? "A recusa dá derrota, exceto por lesão."
            : "Podes recusar indicando um motivo. O administrador é notificado.",
    ],
    [
      "Cancelamentos",
      rules.cancellationRule === "admin_only"
        ? "Só o administrador pode cancelar um desafio."
        : "Os participantes podem cancelar um desafio, indicando o motivo.",
    ],
    [
      "Resultados",
      "Só o administrador regista resultados. Indica o vencedor e os jogos de cada set na ordem ataque / defesa. Ao guardar, o sistema atualiza automaticamente vitórias, derrotas e ranking segundo o modelo configurado.",
    ],
    [
      "Title Fight",
      `Podem desafiar a dupla campeã as duplas até à posição ${rules.titleMaxPosition}. ${rules.titleChangesOnWin ? "O vencedor fica com o título." : "O título é gerido pelo administrador."}`,
    ],
    [
      "Promoções e despromoções",
      `No fecho da época, o administrador pode aplicar ${rules.promotionCount} subidas e ${rules.relegationCount} descidas entre divisões.`,
    ],
  ];
  return (
    <>
      <Heading
        eyebrow="INFORMAÇÃO DA LIGA"
        title={isRules ? "Regras da arena" : "Prémios da liga"}
        description={
          isRules
            ? "Consulta as regras em vigor antes de entrares em campo."
            : "As conquistas e os prémios anunciados pelo Neiva Padel Club."
        }
        right={
          admin ? (
            <button
              onClick={() => {
                setText(rules.rulesText);
                setPrizes(rules.prizes);
                setContentVersion(rules.contentVersion ?? 0);
                setEditing(true);
              }}
            >
              <Settings2 size={15} />
              Editar {isRules ? "regulamento" : "prémios"}
            </button>
          ) : undefined
        }
      />
      {isRules && <ClubRegulation />}
      {isRules ? (
        <div className="detail-grid" style={{ marginTop: 22 }}>
          <Section
            title="Regras em vigor"
            right={<BookOpen size={19} className="gold" />}
          >
            <div className="stack">
              {rulesItems.map(([title, description], i) => (
                <div className="inset" key={title}>
                  <div className="row">
                    <span className="badge gold">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3>{title}</h3>
                  </div>
                  <p style={{ fontSize: 12, marginTop: 12 }}>{description}</p>
                </div>
              ))}
            </div>
          </Section>
          <div className="stack" style={{ alignContent: "start" }}>
            <Section title="Regulamento complementar">
              {rules.rulesText ? (
                <p style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>
                  {rules.rulesText}
                </p>
              ) : (
                <p>O clube ainda não publicou informação complementar.</p>
              )}
            </Section>
            <Link href="/premios" className="button">
              <Gift size={16} />
              Consultar prémios
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      ) : rules.prizes.length ? (
        <div className="three-grid">
          {rules.prizes.map((p, i) => (
            <Section
              key={i}
              title={p.title}
              right={<Gift className="gold" size={22} />}
            >
              <div className="stack">
                <span className="badge gold">
                  {p.divisionId
                    ? s.divisions.find((d) => d._id === p.divisionId)?.name
                    : "Todas as divisões"}
                  {p.placement ? " · " + p.placement : ""}
                </span>
                <p style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>
                  {p.description}
                </p>
                <PrizeSponsor state={s} sponsorId={p.sponsorId} />
              </div>
            </Section>
          ))}
        </div>
      ) : (
        <Section title="Prémios a anunciar">
          <Empty text="O clube ainda não publicou os prémios desta competição. Assim que forem definidos, podes consultá-los aqui." />
        </Section>
      )}
      {editing && (
        <Modal
          title={isRules ? "Publicar regulamento" : "Gerir prémios"}
          close={() => setEditing(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await save();
            }}
          >
            {isRules ? (
              <label>
                Regulamento complementar
                <textarea
                  rows={12}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={12000}
                />
                <small>
                  As regras numéricas são alteradas em Administração → Regras.
                </small>
              </label>
            ) : (
              <div className="stack">
                {prizes.map((p, i) => (
                  <div className="inset stack" key={i}>
                    <div className="row between">
                      <h3>Prémio {i + 1}</h3>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Remover prémio ${i + 1}`}
                        onClick={() =>
                          setPrizes(prizes.filter((_, j) => j !== i))
                        }
                      >
                        <X size={15} />
                      </button>
                    </div>
                    <label>
                      Nome do prémio
                      <input
                        required
                        minLength={2}
                        maxLength={150}
                        value={p.title}
                        onChange={(e) =>
                          setPrizes(
                            prizes.map((x, j) =>
                              j === i ? { ...x, title: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Descrição
                      <textarea
                        maxLength={2000}
                        value={p.description}
                        onChange={(e) =>
                          setPrizes(
                            prizes.map((x, j) =>
                              j === i
                                ? { ...x, description: e.target.value }
                                : x,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Divisão
                      <select
                        value={p.divisionId}
                        onChange={(e) =>
                          setPrizes(
                            prizes.map((x, j) =>
                              j === i
                                ? { ...x, divisionId: e.target.value }
                                : x,
                            ),
                          )
                        }
                      >
                        <option value="">Todas as divisões</option>
                        {s.divisions.map((d) => (
                          <option key={d._id} value={d._id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Patrocinador do prémio
                      <select
                        aria-label="Patrocinador do prémio"
                        value={p.sponsorId ?? ""}
                        onChange={(e) =>
                          setPrizes(
                            prizes.map((x, j) =>
                              j === i
                                ? {
                                    ...x,
                                    sponsorId: e.target.value || undefined,
                                  }
                                : x,
                            ),
                          )
                        }
                      >
                        <option value="">Sem patrocinador associado</option>
                        {(s.sponsors ?? []).map((sponsor) => (
                          <option key={sponsor._id} value={sponsor._id}>
                            {sponsor.name}
                            {sponsor.published ? "" : " · por publicar"}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Classificação ou condição
                      <input
                        maxLength={150}
                        value={p.placement}
                        placeholder="Ex.: Campeão da divisão"
                        onChange={(e) =>
                          setPrizes(
                            prizes.map((x, j) =>
                              j === i ? { ...x, placement: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </label>
                  </div>
                ))}
                <button
                  type="button"
                  disabled={prizes.length >= 30}
                  onClick={() =>
                    setPrizes([
                      ...prizes,
                      {
                        title: "",
                        description: "",
                        divisionId: "",
                        placement: "",
                      },
                    ])
                  }
                >
                  <Plus size={14} />
                  Adicionar prémio
                </button>
              </div>
            )}
            <button className="primary" disabled={busy}>
              Publicar
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
