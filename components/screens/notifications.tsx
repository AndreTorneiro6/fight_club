"use client";
import { notificationTarget } from "@/lib/notification-link";
import NotificationEventIcon from "@/components/notification-event-icon";
import { DeliveryStatus } from "@/components/notification-settings";
import Link from "next/link";
import { Check } from "lucide-react";
import { fmtDate, fmtTime } from "@/lib/rules";
import { Empty, Section, Heading, Actions } from "@/components/screens/shared";

export function Notifications({ s, run, busy }: Actions) {
  return (
    <>
      <Heading
        eyebrow="MANTÉM-TE NO JOGO"
        title="Notificações"
        description="Desafios, marcações e resultados. Tudo num só lugar."
        right={
          <button
            disabled={busy}
            onClick={() =>
              run({ type: "notifications.read" }, "Notificações lidas.")
            }
          >
            <Check size={14} />
            Marcar todas como lidas
          </button>
        }
      />
      {s.actor.role === "admin" && (
        <Section title="Entregas externas">
          <DeliveryStatus s={s} />
        </Section>
      )}
      <Section title="A tua atividade">
        {s.notifications.length ? (
          s.notifications
            .slice()
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((n) =>
              n.bettingNotice || n.stickerTradeId || n.stickerReportId ? (
                <Link
                  key={n._id}
                  className={`notification betting-notification ${!n.read ? "unread" : ""}`}
                  href={notificationTarget(n)}
                  onClick={() => {
                    void run(
                      { type: "notifications.read", notificationId: n._id },
                      "",
                    );
                  }}
                >
                  <NotificationEventIcon notice={n} />
                  <div className="flex-1">
                    <strong>{n.title}</strong>
                    <p>{n.body}</p>
                    <small>
                      {fmtDate(n.createdAt)} · {fmtTime(n.createdAt)}
                    </small>
                  </div>
                </Link>
              ) : (
                <div
                  className={`notification ${!n.read ? "unread" : ""}`}
                  key={n._id}
                >
                  <NotificationEventIcon notice={n} />
                  <div className="flex-1">
                    <strong>{n.title}</strong>
                    <p>{n.body}</p>
                    <small>
                      {fmtDate(n.createdAt)} · {fmtTime(n.createdAt)}
                    </small>
                    {n.weeklyChallengeOpening && (
                      <Link className="link" href="/desafios">
                        Ver desafios →
                      </Link>
                    )}
                    {n.rankingNotice && (
                      <Link className="link" href="/ranking">
                        Ver ranking →
                      </Link>
                    )}
                    {n.seasonId && (
                      <Link
                        className="link"
                        href="/epocas"
                        style={{ marginLeft: 12 }}
                        onClick={() =>
                          void run(
                            {
                              type: "notifications.read",
                              notificationId: n._id,
                            },
                            "",
                          )
                        }
                      >
                        Ver época →
                      </Link>
                    )}
                    {n.adminTestId && (
                      <Link
                        className="link"
                        href={`/admin?tab=simulation&test=${encodeURIComponent(n.adminTestId)}`}
                        style={{ marginLeft: 12 }}
                      >
                        Abrir teste
                      </Link>
                    )}
                    {n.competitionNotice && !n.challengeId && (
                      <Link
                        className="link"
                        href={
                          s.actor.role === "admin" &&
                          n.playerId === "__admins__"
                            ? "/admin?tab=matchmaking"
                            : "/jornadas"
                        }
                        style={{ marginLeft: 12 }}
                        onClick={() => {
                          void run(
                            {
                              type: "notifications.read",
                              notificationId: n._id,
                            },
                            "",
                          );
                        }}
                      >
                        Abrir jornada →
                      </Link>
                    )}
                    {n.challengeId && (
                      <Link
                        className="link"
                        href={
                          "/desafios/" +
                          n.challengeId +
                          (n.chatMessageId
                            ? `#mensagem-${encodeURIComponent(n.chatMessageId)}`
                            : "")
                        }
                        style={{ marginLeft: 12 }}
                        onClick={() => {
                          void run(
                            {
                              type: "notifications.read",
                              notificationId: n._id,
                            },
                            "",
                          );
                        }}
                      >
                        Ver desafio →
                      </Link>
                    )}
                  </div>
                  {!n.read && (
                    <button
                      className="icon-button"
                      aria-label="Marcar como lida"
                      onClick={() =>
                        run(
                          { type: "notifications.read", notificationId: n._id },
                          "",
                        )
                      }
                    >
                      <Check size={14} />
                    </button>
                  )}
                </div>
              ),
            )
        ) : (
          <Empty text="Estás a par de tudo." />
        )}
      </Section>
    </>
  );
}
