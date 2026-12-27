"use client";
import { matchOrder } from "@/lib/match-order";
import { challengeSide } from "@/lib/team-competition";
import { useEffect, useRef, type ReactNode } from "react";
import { teamMembers } from "@/lib/ranking-groups";
import { teamRecord } from "@/lib/ranking-groups";
import Link from "next/link";
import { History, Medal, Swords, X } from "lucide-react";
import { effectiveStatus, fmtDate } from "@/lib/rules";
import {
  statusLabels,
  type Challenge,
  type Player,
  type View,
} from "@/lib/types";

export async function request(
  url: string,
  body?: unknown,
  headers?: Record<string, string>,
) {
  const res = await fetch(
    url,
    body instanceof FormData
      ? { method: "POST", body }
      : body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : { cache: "no-store", headers },
  );
  const data = await res.json();
  if (!res.ok)
    throw Object.assign(
      new Error(data.error ?? "Não foi possível concluir a operação."),
      { status: res.status },
    );
  return data;
}

export function Avatar({ p, large = false }: { p?: Player; large?: boolean }) {
  return p?.photo ? (
    <img
      className={`avatar ${large ? "large" : ""}`}
      src={p.photo}
      alt={p.name}
    />
  ) : (
    <span className={`avatar ${large ? "large" : ""}`}>
      {p?.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("") ?? "FC"}
    </span>
  );
}

export function DivisionBadge({ s, id }: { s: View; id: string }) {
  const d = s.divisions.find((d) => d._id === id);
  if (!d) return <span className="badge">Sem divisão</span>;
  return (
    <span className={`badge ${d.code === "ouro" ? "gold" : d.code}`}>
      <Medal size={12} />
      {d.name.toUpperCase()}
    </span>
  );
}

export function Status({ c }: { c: Challenge }) {
  const status = effectiveStatus(c);
  return (
    <span className={`badge status-${status}`}>
      <span className="dot" style={{ background: "currentColor" }} />
      {statusLabels[status]}
    </span>
  );
}

export function Empty({
  text,
  children,
}: {
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Swords size={30} />
      <p>{text}</p>
      {children}
    </div>
  );
}

export function Section({
  title,
  right,
  children,
  className = "",
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="section-head">
        <h2>{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Heading({
  eyebrow,
  title,
  description,
  right,
}: {
  eyebrow: string;
  title: string;
  description: string;
  right?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow gold">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {right}
    </div>
  );
}

export function teamPlayerStats(s: View, p: Player) {
  const record = teamRecord(s.challenges, teamMembers(s.players, p._id));
  return {
    ...p,
    wins: record.wins,
    losses: record.losses,
    challengesWon: record.wins,
    challengesLost: record.losses,
  };
}

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  }, [close]);
  // Focus and keyboard trapping belong to this dialog's lifetime, not form edits.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current
      ?.querySelector<HTMLElement>("button,input,select,textarea")
      ?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab") {
        const els = ref.current?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input,select,textarea,a[href]",
        );
        if (!els?.length) return;
        const first = els[0],
          last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={ref}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="section-head">
          <h2>{title}</h2>
          <button className="icon-button" onClick={close} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export type Actions = {
  chatConnection?: "connecting" | "live" | "reconnecting";
  s: View;
  run: (cmd: unknown, message?: string) => Promise<any>;
  busy: boolean;
  notify: (text: string, bad?: boolean) => void;
  refresh: () => Promise<void>;
};

export async function uploadPhoto(file: File) {
  const form = new FormData();
  form.set("photo", file);
  return (await request("/api/photos/upload", form)).url as string;
}

export function PlayerHistory({ s, p }: { s: View; p: Player }) {
  const record = teamRecord(s.challenges, teamMembers(s.players, p._id));
  const history = s.history
      .filter((x) => x.playerId === p._id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    challenges = s.challenges
      .filter((c) => !!challengeSide(c, p._id, s.players))
      .sort(matchOrder());
  return (
    <Section
      title="Histórico da dupla"
      right={<History size={18} className="gold" />}
    >
      <div className="stack">
        <div className="row between">
          <small>Vitórias / Derrotas</small>
          <strong>
            {record.wins} / {record.losses}
          </strong>
        </div>
        <div className="row between">
          <small>Desafios ganhos / perdidos</small>
          <strong>
            {record.wins} / {record.losses}
          </strong>
        </div>
        <div className="divider" />
        <h3>Evolução no ranking</h3>
        {history.length ? (
          history.map((h) => (
            <div className="inset" key={h._id}>
              <div className="row between">
                <strong className="gold">
                  {h.oldTeamPosition !== undefined &&
                  h.newTeamPosition !== undefined
                    ? `#${h.oldTeamPosition} → #${h.newTeamPosition}`
                    : "Registo de classificação anterior"}
                </strong>
                <small>{fmtDate(h.createdAt)}</small>
              </div>
              <small>
                {h.reason} ·{" "}
                {s.divisions.find((d) => d._id === h.divisionId)?.name}
              </small>
            </div>
          ))
        ) : (
          <p style={{ fontSize: 12 }}>
            Ainda não existem alterações de posição.
          </p>
        )}
        <h3>Jogos e desafios</h3>
        {challenges.length ? (
          challenges.map((c) => (
            <Link href={"/desafios/" + c._id} className="inset" key={c._id}>
              <div className="row between">
                <strong style={{ fontSize: 12 }}>Desafio #{c.number}</strong>
                <Status c={c} />
              </div>
              <small>
                {
                  s.players.find(
                    (x) =>
                      x._id ===
                      (challengeSide(c, p._id, s.players) === "attack"
                        ? c.defenderId
                        : c.challengerId),
                  )?.name
                }{" "}
                · {fmtDate(c.createdAt)}
              </small>
            </Link>
          ))
        ) : (
          <p style={{ fontSize: 12 }}>Ainda não existem desafios.</p>
        )}
      </div>
    </Section>
  );
}

export function playerData(p: Player) {
  return {
    name: p.name,
    email: p.email,
    phone: p.phone,
    photo: p.photo,
    divisionId: p.divisionId,
    position: p.position,
    status: p.status,
    partner: p.partner,
  };
}

export function Logo({ leagueType }: { leagueType?: "men" | "women" | null }) {
  return (
    <div className="logo">
      <div className="logo-mark">
        <Swords size={23} />
      </div>
      <div>
        <div className="wordmark">FIGHT CLUB</div>
        <div className="submark">
          {leagueType === "women"
            ? "WOMEN'S LEAGUE"
            : leagueType === "men"
              ? "MEN'S LEAGUE"
              : "PADEL LEAGUE"}
        </div>
      </div>
    </div>
  );
}
