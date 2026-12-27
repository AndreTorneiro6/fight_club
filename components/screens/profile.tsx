"use client";
import { TeamWorkspace } from "@/components/team-space";
import {
useEffect,useState
} from "react";
import MobileApp from "@/components/mobile-app";
import { ThemeButton } from "@/components/theme-selector";
import {
NotificationSettings,
PushNotificationSettings,signOut
} from "@/components/notification-settings";
import MyCromo from "@/components/my-cromo";
import Link from "next/link";
import {
LogOut,Plus,BookOpen,X
} from "lucide-react";
import {
fmtDate
} from "@/lib/rules";
import { Avatar,DivisionBadge,Section,Heading,Actions,uploadPhoto,PlayerHistory } from "@/components/screens/shared";

export const weekdays = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export const profileTabs = [
  ["dados", "Dados"],
  ["cromo", "Cromo"],
  ["alertas", "Alertas"],
  ["horarios", "Horários"],
  ["conta", "Conta"],
] as const;

export function Profile(a: Actions) {
  const { s, run, busy, notify } = a,
    p = s.players.find((p) => p._id === s.actor.playerId)!,
    [photo, setPhoto] = useState(p.photo),
    [windows, setWindows] = useState(
      s.availability
        .filter((w) => w.playerId === p._id)
        .map(({ weekday, start, end }) => ({ weekday, start, end })),
    );
  // Cromos stay hidden until the admin opens the Caderneta.
  const released = !!s.stickerAccess?.enabled;
  const tabs = profileTabs.filter(([id]) => id !== "cromo" || released);
  const [tab, setTab] = useState("dados");
  useEffect(() => {
    const id = location.hash.slice(1);
    if (tabs.some(([name]) => name === id)) setTab(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <Heading
        eyebrow="O TEU PERFIL"
        title="Pronto para competir"
        description="Mantém o perfil atualizado e facilita a marcação dos teus jogos."
      />
      <Link className="button" href="/ajuda">
        <BookOpen size={17} /> Como usar a app · Guia passo a passo
      </Link>
      <div className="tabs profile-tabs" role="tablist" aria-label="Perfil">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "active" : ""}
            onClick={() => {
              setTab(id);
              history.replaceState(null, "", "#" + id);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div hidden={tab !== "dados"}>
        <TeamWorkspace s={s} run={run} busy={busy} />
      </div>
      <div className="stack">
        <div className="stack" hidden={tab !== "dados"}>
          <Section
            title="Dados do jogador"
            right={<DivisionBadge s={s} id={p.divisionId} />}
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await run(
                  {
                    type: "profile.save",
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                    photo,
                  },
                  "Perfil atualizado.",
                );
              }}
            >
              <div className="row">
                <Avatar p={{ ...p, photo }} large />
                <label className="flex-1">
                  Fotografia · JPG, PNG ou WebP até 2 MB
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
              </div>
              <label>
                Nome
                <input
                  name="name"
                  defaultValue={p.name}
                  required
                  minLength={2}
                />
              </label>
              <div className="form-grid">
                <label>
                  Email
                  <input value={p.email} readOnly />
                </label>
                <label>
                  Telefone
                  <input
                    key={p.phone}
                    name="phone"
                    defaultValue={p.phone}
                    maxLength={40}
                  />
                </label>
                <label>
                  Parceiro atual
                  <input name="partner" value={p.partner} readOnly />
                </label>
                <label>
                  Número de jogador
                  <input value={"#" + p.number} readOnly />
                </label>
              </div>
              <label>
                Alcunha no cromo
                <input
                  name="cardNickname"
                  defaultValue={p.cardNickname}
                  maxLength={40}
                />
              </label>
              <label>
                Slogan no cromo
                <input
                  name="cardSlogan"
                  defaultValue={p.cardSlogan}
                  maxLength={100}
                />
              </label>
              <button className="primary" disabled={busy}>
                Guardar perfil
              </button>
            </form>
          </Section>
        </div>
        <div className="stack" hidden={tab !== "cromo"}>
          {released &&
            (s.actor.role === "admin" ||
              (p.status === "active" &&
                !p.spectator &&
                !p.awaitingApproval &&
                !p.registrationRejectedAt)) && (
            <Section title="O meu cromo">
              <MyCromo state={s} run={run} busy={busy} />
            </Section>
          )}
        </div>
        <div className="stack" hidden={tab !== "alertas"}>
          <Section title="App dos jogadores">
            <MobileApp />
          </Section>
          <Section title="Notificações no telemóvel">
            <PushNotificationSettings userId={s.actor.userId} />
          </Section>
          <Section title="Email e WhatsApp">
            <NotificationSettings
              key={JSON.stringify([p.phone, p.notificationPreferences])}
              player={p}
              leagueEmailsEnabled={s.settings[0].leagueEmailsEnabled === true}
              busy={busy}
              save={(input) => run(input, "Preferências de alertas guardadas.")}
            />
          </Section>
        </div>
        <div className="stack" hidden={tab !== "horarios"}>
          <Section title="Disponibilidade semanal">
            <div className="stack">
              <p style={{ fontSize: 12 }}>
                Estes horários ajudam a propor janelas para os desafios. Usa o
                fuso horário do teu dispositivo.
              </p>
              {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                <div key={day} className="stack gap-sm">
                  <div className="row between">
                    <strong style={{ fontSize: 12 }}>{weekdays[day]}</strong>
                    <button
                      className="small"
                      onClick={() =>
                        setWindows([
                          ...windows,
                          { weekday: day, start: "18:00", end: "22:00" },
                        ])
                      }
                    >
                      <Plus size={12} />
                      Janela
                    </button>
                  </div>
                  {windows.map((w, i) =>
                    w.weekday === day ? (
                      <div className="availability-row" key={i}>
                        <small>Disponível</small>
                        <input
                          aria-label={`Início ${weekdays[day]}`}
                          type="time"
                          value={w.start}
                          onChange={(e) =>
                            setWindows(
                              windows.map((x, j) =>
                                i === j ? { ...x, start: e.target.value } : x,
                              ),
                            )
                          }
                        />
                        <input
                          aria-label={`Fim ${weekdays[day]}`}
                          type="time"
                          value={w.end}
                          onChange={(e) =>
                            setWindows(
                              windows.map((x, j) =>
                                i === j ? { ...x, end: e.target.value } : x,
                              ),
                            )
                          }
                        />
                        <button
                          className="icon-button"
                          aria-label="Remover janela"
                          onClick={() =>
                            setWindows(windows.filter((_, j) => i !== j))
                          }
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ) : null,
                  )}
                  {!windows.some((w) => w.weekday === day) && (
                    <small>Indisponível</small>
                  )}
                </div>
              ))}
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  run(
                    { type: "availability.save", windows },
                    "Disponibilidade guardada.",
                  )
                }
              >
                Guardar disponibilidade
              </button>
            </div>
          </Section>
          <Section title="Férias e indisponibilidade">
            <div className="stack">
              {s.exceptions
                .filter((x) => x.playerId === p._id)
                .map((x) => (
                  <div className="slot" key={x._id}>
                    <div>
                      {fmtDate(x.from)} → {fmtDate(x.to)}
                      <p>
                        {x.vacation ? "Férias · ranking congelado · " : ""}
                        {x.note}
                      </p>
                    </div>
                    <button
                      className="icon-button"
                      aria-label="Remover exceção"
                      onClick={() =>
                        run(
                          { type: "exception.delete", exceptionId: x._id },
                          "Exceção removida.",
                        )
                      }
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  if (
                    await run(
                      {
                        type: "exception.add",
                        ...Object.fromEntries(new FormData(form)),
                        vacation: new FormData(form).get("vacation") === "on",
                      },
                      "Exceção adicionada.",
                    )
                  )
                    form.reset();
                }}
              >
                <div className="form-grid">
                  <label>
                    De
                    <input type="date" name="from" required />
                  </label>
                  <label>
                    Até
                    <input type="date" name="to" required />
                  </label>
                </div>
                <label className="check">
                  <input name="vacation" type="checkbox" />
                  Férias · congelar a posição no ranking
                </label>
                <small>
                  Em férias podes receber desafios. Os jogos ficam para depois
                  do regresso e a tua posição mantém-se congelada durante a
                  ausência.
                </small>
                <label>
                  Motivo
                  <input
                    name="note"
                    placeholder="Férias, viagem…"
                    maxLength={2000}
                  />
                </label>
                <button disabled={busy}>
                  <Plus size={14} />
                  Adicionar exceção
                </button>
              </form>
            </div>
          </Section>
        </div>
        <div className="stack" hidden={tab !== "conta"}>
          <PlayerHistory s={s} p={p} />
          <Section title="A tua conta">
            <div className="stack">
              <p style={{ fontSize: 12 }}>
                Para alterar o email ou recuperar o acesso, contacta o
                administrador do clube.
              </p>
              <ThemeButton />
              <button
                className="danger"
                onClick={async () => {
                  await signOut();
                  location.href = "/auth";
                }}
              >
                <LogOut size={14} />
                Terminar sessão
              </button>
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}
