"use client";
import { LEAGUE_COOKIE, hasWomenDivisions } from "@/lib/league";
import { matchdayWeekLabel } from "@/lib/matchday";
import {
  isDraftMatchup,
  isWaitingMatchup,
  playerMandatoryMatchups,
} from "@/lib/mandatory-matchups";
import { canBeChallenged, canChallenge } from "@/lib/weekly-role-rules";
import {
  adminMatchmakingEnabled,
  ADMIN_MATCHMAKING_MESSAGE,
} from "@/lib/weekly-matchmaking-mode";
import {
  manualMatchmakingWeeks,
  manualPairingReason,
} from "@/lib/manual-week-matchups";
import { notificationTarget } from "@/lib/notification-link";
import { matchFrozenUntil } from "@/lib/match-freeze";
import { OriginalTitleArt } from "./original-title-art";
import { FrozenMatchNotice } from "./frozen-match";
import frozenStyles from "./frozen-match.module.css";
import { TeamWorkspace, AdminEntrySongs } from "./team-space";
import { LiveMatchScore, LiveMatchScoreEditor } from "./live-match-score";
import { matchOrder, matchStart } from "@/lib/match-order";
import { canRecordOfficialResult } from "@/lib/result-readiness";
import ChallengeChat from "./challenge-chat";
import MatchCalendarActions from "./match-calendar-actions";
import { weeklyPublishedAt } from "@/lib/weekly-publication";
import AdminRoundTransition from "./admin-round-transition";
import {
  teamPosition,
  challengeSide,
  challengeRepresentative,
  challengeMemberIds,
  challengeParticipants,
  challengeTeamName,
} from "@/lib/team-competition";
import NotificationEventIcon from "./notification-event-icon";
import MatchCardExport from "./match-card-export";
import AdminChangelog from "./admin-changelog";
import { applicationVersion } from "@/lib/release-notes";
import TitleFights from "./title-fights";
import { isTitleMatch } from "@/lib/title-matches";
import { divisionLeague, leagueLabel, matchesLeague } from "@/lib/league";
import ChallengeOriginLabel from "./challenge-origin";
import { challengeOrigin, challengeOriginLabels } from "@/lib/challenge-origin";
import AdminOverview from "./admin-overview";
import AdminWeekWorkspace from "./admin-week-workspace";
import ChallengeOpeningCountdown from "./challenge-opening-countdown";
import { challengeDistance } from "@/lib/challenge-distance";
import { initialAgendaWeek } from "@/lib/game-agenda";
import { firstCompetitionWeek, seasonWeek } from "@/lib/competition-calendar";
import {
  SetScoreFields,
  SetScoreDisplay,
  setScoresFromForm,
} from "./set-score-fields";
import AdminPlacement from "./admin-placement";
import AdminSimulation from "./admin-simulation";
import {
  adminOnlyRoutes,
  managementLinks,
  playerLinks,
  isManagementRoute,
  spectatorLinks,
  spectatorRoutes,
} from "@/lib/workspace-routes";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { rankingEntries, teamMembers, teamName } from "@/lib/ranking-groups";
import { usesManagedCompetition } from "@/lib/competition-mode";
import DataRows from "./data-rows";
import { teamRecord } from "@/lib/ranking-groups";
import { useLeagueUpdates } from "./use-league-updates";
import AdminTeamRanking from "./admin-team-ranking";
import MatchdayGenerator from "./matchday-generator";
import AppGuide, { FirstVisitWalkthrough } from "./app-guide";
import MobileApp, { PlayerAppRegistration } from "./mobile-app";
import { ThemeButton } from "./theme-selector";
import {
  DeliveryStatus,
  NotificationSettings,
  PushNotificationSettings,
  restorePush,
  signOut,
} from "./notification-settings";
import CourtAvailability from "./court-availability";
import { StickerAlbum } from "./sticker-album";
import { SeasonOverview, SeasonEditor } from "./season-overview";
import AdminNavigation from "./admin-navigation";
import AdminNotes from "./admin-notes";
import AdminCoins from "./admin-coins";
import AdminClubPhotos from "./admin-club-photos";
import AdminCoinShortcut from "./admin-coin-shortcut";
import AdminMatchVoting from "./admin-match-voting";
import AdminGamification from "./admin-gamification";
import MyCromo from "./my-cromo";
import { AdminSponsors, SponsorPage, PrizeSponsor } from "./sponsors";
import { AdminPlayerCards } from "./player-attributes";
import WorkspaceChoice, { WorkspaceSwitcher } from "./workspace-choice";
import { PlayerCards } from "./player-cards";
import { EngagementAdmin } from "./prediction-center";
import {
  CompetitionMatchmaking,
  PlayerCompetition,
} from "./competition-matchmaking";
import AdminPayments, {
  MembershipPaymentControl,
  CourtPaymentDetails,
} from "./admin-payments";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { adminTabs, adminTabTitle } from "@/lib/admin-sections";
import GlobalSearch from "./global-search";
import {
  ClipboardList,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  CalendarDays,
  Check,
  ChevronRight,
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
  Trash2,
  Clock3,
  Crown,
  Download,
  Eye,
  EyeOff,
  Flame,
  History,
  Home,
  LogOut,
  Menu,
  Medal,
  MessageCircle,
  Plus,
  Search,
  Settings2,
  Shield,
  Star,
  Swords,
  Sword,
  Gift,
  BookOpen,
  Target,
  Trophy,
  Users,
  UserRound,
  X,
  Zap,
} from "lucide-react";
import {
  activeChallenges,
  limitChallenges,
  canRefuse,
  challengeReason,
  compatibleStarts,
  effectiveStatus,
  fmtDate,
  fmtTime,
  involves,
  terminal,
  playLimit,
} from "@/lib/rules";
import {
  defaultSettings,
  statusLabels,
  type Challenge,
  type LeagueType,
  type Slot,
  type Player,
  type Settings,
  type View,
} from "@/lib/types";
import {
  WeeklyRoles,
  WeeklyBadge,
  WeekNavigation,
  WeeklyQueueNotice,
} from "./weekly-controls";
import { ClubRegulation } from "./club-regulation";
import { weeklyRoleName } from "@/lib/weekly-role-rules";
import {
  challengeChats,
  challengeOptions,
  unreadChat,
} from "@/lib/challenge-options";
import {
  weeklyWindow,
  weeklyRole,
  weeklyPriority,
  weeklyChallengePriority,
  weeklyTeamCommitment,
  weeklyTeamCommitmentMessage,
  weeklyPendingReceived,
  weeklyChallengeWeek,
  weeklyOpeningAt,
  frozenRanking,
} from "@/lib/weekly";
import {
  clubDateTime,
  clubDay,
  initialProposals,
  clubWeek,
  addClubDays,
} from "@/lib/calendar";

async function request(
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
function Logo({ leagueType }: { leagueType?: "men" | "women" | null }) {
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
function Avatar({ p, large = false }: { p?: Player; large?: boolean }) {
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
function DivisionBadge({ s, id }: { s: View; id: string }) {
  const d = s.divisions.find((d) => d._id === id);
  if (!d) return <span className="badge">Sem divisão</span>;
  return (
    <span className={`badge ${d.code === "ouro" ? "gold" : d.code}`}>
      <Medal size={12} />
      {d.name.toUpperCase()}
    </span>
  );
}
function Status({ c }: { c: Challenge }) {
  const status = effectiveStatus(c);
  return (
    <span className={`badge status-${status}`}>
      <span className="dot" style={{ background: "currentColor" }} />
      {statusLabels[status]}
    </span>
  );
}
function Empty({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Swords size={30} />
      <p>{text}</p>
      {children}
    </div>
  );
}
function Section({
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
function Heading({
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
function teamPlayerStats(s: View, p: Player) {
  const record = teamRecord(s.challenges, teamMembers(s.players, p._id));
  return {
    ...p,
    wins: record.wins,
    losses: record.losses,
    challengesWon: record.wins,
    challengesLost: record.losses,
  };
}
function Trend({ p }: { p: Pick<Player, "position" | "previousPosition"> }) {
  const diff = p.previousPosition - p.position;
  return (
    <span
      className={diff > 0 ? "positive" : diff < 0 ? "negative" : "muted"}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 3,
        fontSize: 12,
      }}
    >
      {diff > 0 ? (
        <ArrowUp size={12} />
      ) : diff < 0 ? (
        <ArrowDown size={12} />
      ) : (
        "—"
      )}
      {diff ? Math.abs(diff) : ""}
    </span>
  );
}
function Modal({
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
const nav = [
  { path: "inicio", label: "Início", icon: Home },
  { path: "ranking", label: "Ranking", icon: Medal },
  { path: "desafios", label: "Desafios", icon: Swords },
  { path: "jogos", label: "Jogos", icon: CalendarDays },
  { path: "apostas", label: "Apostas", icon: Target },
  { path: "perfil", label: "Perfil", icon: UserRound },
];
const menuLabel = (n: { path: string; label: string }, chats: number) =>
  n.path === "desafios" && chats
    ? `${n.label}, ${unreadLabel(chats)}`
    : undefined;
function MenuCount({ path, count }: { path: string; count: number }) {
  return path === "desafios" && count > 0 ? (
    <span className="notification-count" aria-hidden="true">
      {count}
    </span>
  ) : null;
}
type Actions = {
  chatConnection?: "connecting" | "live" | "reconnecting";
  s: View;
  run: (cmd: unknown, message?: string) => Promise<any>;
  busy: boolean;
  notify: (text: string, bad?: boolean) => void;
  refresh: () => Promise<void>;
};

export function Application({
  route,
  googleEnabled,
  demo,
}: {
  route: string;
  googleEnabled: boolean;
  demo: boolean;
}) {
  const router = useRouter(),
    [s, setS] = useState<View | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false),
    [previewDivision, setPreviewDivision] = useState(""),
    [toast, setToast] = useState<{ text: string; bad: boolean } | null>(null);
  const notify = useCallback(
    (text: string, bad = false) => setToast({ text, bad }),
    [],
  );
  const searchParams = useSearchParams();
  const includeAudit =
    route === "admin" &&
    ["audit", "matchmaking"].includes(searchParams.get("tab") ?? "");
  const refreshSequence = useRef(0);
  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    try {
      const next = await request("/api/league", undefined, {
        "X-League-View": includeAudit ? "full" : "compact",
      });
      if (sequence !== refreshSequence.current) return;
      setS(next);
      setError("");
    } catch (e) {
      if (sequence !== refreshSequence.current) return;
      if ((e as { status: number }).status === 401) {
        const path =
          window.location.pathname +
          window.location.search +
          window.location.hash;
        router.replace(
          ["/apostas", "/caderneta"].includes(window.location.pathname)
            ? `/auth?next=${encodeURIComponent(path)}`
            : "/auth",
        );
        return;
      }
      setError((e as Error).message);
    }
  }, [router, includeAudit]);
  const previewPlayerId =
    s?.demo && s.actor.role === "player" ? s.actor.playerId : "";
  const previewKey = previewPlayerId
    ? `fightclub:demo:division:${previewPlayerId}`
    : "";
  const previewCookie = previewPlayerId
    ? `fc_demo_division_${previewPlayerId}`
    : "";
  useEffect(() => {
    if (!s?.demo || !previewKey || !previewCookie) {
      setPreviewDivision("");
      return;
    }
    let stored = "";
    try {
      for (const part of document.cookie.split(";")) {
        const separator = part.indexOf("=");
        if (separator < 0) continue;
        if (part.slice(0, separator).trim() !== previewCookie) continue;
        stored = decodeURIComponent(part.slice(separator + 1).trim());
        break;
      }
      const legacy = localStorage.getItem(previewKey) ?? "";
      if (!stored && legacy) {
        stored = legacy;
        document.cookie = `${previewCookie}=${encodeURIComponent(legacy)}; path=/; max-age=31536000; SameSite=Lax`;
      }
      if (stored) localStorage.setItem(previewKey, stored);
    } catch {
      stored = "";
    }
    if (!s.divisions.some((d) => d._id === stored)) stored = "";
    setPreviewDivision(stored);
    const current = s.players.find((p) => p._id === s.actor.playerId);
    if (stored && current && current.divisionId !== stored) void refresh();
  }, [
    previewKey,
    previewCookie,
    s?.demo,
    s?.divisions,
    s?.actor.playerId,
    s?.players,
    refresh,
  ]);
  useEffect(() => {
    if (s?.actor.userId) void restorePush(s.actor.userId);
  }, [s?.actor.userId]);
  const { connection: chatConnection, updateAvailable } = useLeagueUpdates(
    !!route && !["auth", "inscricao"].includes(route),
    refresh,
  );
  useEffect(() => {
    if (!route || ["auth", "inscricao"].includes(route)) return;
    void refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, [route, refresh]);
  useEffect(() => {
    if (!s || s.actor.workspaceSelectionRequired) return;
    const adminArea = s.actor.role === "admin";
    if (adminArea && !isManagementRoute(route)) router.replace("/admin");
    if (s.actor.role === "spectator" && !spectatorRoutes.has(route))
      router.replace("/ranking");
    else if (!adminArea && adminOnlyRoutes.has(route))
      router.replace("/inicio");
  }, [s, route, router]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 6000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  async function run(cmd: unknown, message = "Guardado com sucesso.") {
    // Marking a chat as read happens while the player types: never block them.
    const { type, challengeId } = cmd as {
      type?: string;
      challengeId?: string;
    };
    const quiet = type === "notifications.read" && !!challengeId;
    if (!quiet) setBusy(true);
    try {
      const result = await request("/api/league", cmd);
      await refresh();
      if (message) notify(message);
      if (result?.roundTransition) {
        const flow = result.roundTransition;
        router.push(
          `/admin?tab=turnover&division=${encodeURIComponent(flow.divisionId)}&week=${encodeURIComponent(flow.weekStart)}&season=${encodeURIComponent(flow.seasonId)}`,
        );
      }
      return result;
    } catch (e) {
      if (!quiet) notify((e as Error).message, true);
      throw e;
    } finally {
      if (!quiet) setBusy(false);
    }
  }
  // Event handlers explicitly consume rejected commands; the error is already presented by run().
  const safeRun: Actions["run"] = async (cmd, message) => {
    try {
      return await run(cmd, message);
    } catch {
      return null;
    }
  };
  if (!route) return <Landing />;
  if (["auth", "inscricao"].includes(route))
    return <Auth googleEnabled={googleEnabled} demo={demo} />;
  if (!s)
    return (
      <main className="center-screen">
        {error ? (
          <div className="panel stack">
            <h2>Vamos preparar a liga</h2>
            <p className="error">{error}</p>
            <p>
              Configura a ligação MongoDB em <code>.env.local</code> e executa{" "}
              <code>npm run seed</code>, ou usa <code>npm run dev:demo</code>{" "}
              para experimentar.
            </p>
            <button onClick={refresh}>Tentar novamente</button>
          </div>
        ) : (
          <div className="loading">
            <div className="spinner" />
            <p>A entrar na arena…</p>
          </div>
        )}
      </main>
    );
  async function chooseWorkspace(workspace: "admin" | "player" | "spectator") {
    await request("/api/auth/workspace", { workspace });
    setMenu(false);
    await refresh();
    router.replace(
      workspace === "admin"
        ? "/admin"
        : workspace === "spectator"
          ? "/ranking"
          : "/inicio",
    );
  }
  if (s.actor.workspaceSelectionRequired)
    return (
      <WorkspaceChoice
        onSelect={chooseWorkspace}
        available={s.actor.availableWorkspaces}
      />
    );
  const p = s.players.find((p) => p._id === s.actor.playerId)!,
    admin = s.actor.role === "admin",
    spectator = s.actor.role === "spectator",
    unread = s.notifications.filter((n) => !n.read).length;
  if ((p.awaitingApproval || p.registrationRejectedAt) && !admin)
    return (
      <main className="center-screen">
        <div className="panel stack">
          <Logo />
          {s.actor.accountRole === "admin" && (
            <WorkspaceSwitcher workspace="player" onSelect={chooseWorkspace} />
          )}
          <h1>
            {p.registrationRejectedAt
              ? "Inscrição recusada"
              : "Inscrição recebida"}
          </h1>
          <p>
            {p.registrationRejectedAt
              ? "O clube não aprovou a tua inscrição. Contacta o clube se precisares de esclarecimentos. Esta conta será eliminada automaticamente 2 dias após a recusa."
              : "A tua inscrição aguarda a decisão do clube. Receberás um aviso quando a tua entrada na liga for aprovada."}
          </p>
          <p>Nome: {p.name}</p>
          <button onClick={() => void refresh()}>
            {p.registrationRejectedAt
              ? "Verificar estado"
              : "Verificar aprovação"}
          </button>
          <button
            onClick={async () => {
              await signOut();
              router.replace("/auth");
            }}
          >
            Terminar sessão
          </button>
        </div>
      </main>
    );
  if (
    (admin && !isManagementRoute(route)) ||
    (!admin && adminOnlyRoutes.has(route)) ||
    (spectator && !spectatorRoutes.has(route))
  )
    return (
      <main className="center-screen">
        <p role="status">A abrir o teu espaço…</p>
      </main>
    );
  const chats = admin || spectator ? [] : challengeChats(s, p._id),
    unreadChats = chats.reduce((n, x) => n + x.unread.length, 0),
    chat = chats[0];
  const actions: Actions = {
    s,
    run: safeRun,
    busy,
    notify,
    refresh,
    chatConnection,
  };
  const title =
    nav.find((n) => route.startsWith(n.path))?.label ??
    {
      admin: "Administração",
      ajuda: "Como usar a app",
      "ajuda/admin": "Manual do administrador",
      "title-fight": "Title Fight",
      campeoes: "Hall of Champions",
      epocas: "Épocas",
      estatisticas: "Estatísticas",
      notificacoes: "Notificações",
      regras: "Regras",
      premios: "Prémios",
      patrocinios: "Patrocínios",
      jornadas: "Jornadas oficiais",
      cartoes: "Cartões de jogador",
      caderneta: "Caderneta",
      palpites: "Palpites",
      apostas: "Central de Apostas",
    }[route] ??
    "Desafio";
  const activeLeague =
    s.viewLeague ??
    s.seasons.find((x) => x.status === "active")?.leagueType ??
    null;
  const requestedTool = searchParams.get("tab") ?? "summary";
  const adminTool =
    admin && route === "admin"
      ? adminTabs.has(requestedTool)
        ? requestedTool
        : "summary"
      : "";
  // Courts awaiting confirmation are part of "Jogos".
  const navTool = adminTool === "approvals" ? "games" : adminTool;
  const leaguePages = managementLinks.filter(
    ([path]) => !["admin", "apostas", "caderneta"].includes(path),
  );
  return (
    <div
      className={
        activeLeague === "women"
          ? "league-women"
          : activeLeague === "men"
            ? "league-men"
            : undefined
      }
    >
      {!spectator &&
        !route.startsWith("ajuda") &&
        (!admin || route === "admin") && (
          <FirstVisitWalkthrough
            key={`${p._id}:${admin}`}
            playerId={p._id}
            admin={admin}
          />
        )}
      <aside className="sidebar">
        <Link href={admin ? "/admin" : spectator ? "/ranking" : "/inicio"}>
          <Logo leagueType={activeLeague} />
        </Link>
        {admin ? (
          <>
            <AdminNavigation tab={navTool} />
            <details
              className="sidebar-group"
              open={leaguePages.some(([path]) => path === route)}
            >
              <summary>Informação da liga</summary>
              {leaguePages.map(([path, label]) => (
                <Link
                  key={path}
                  href={`/${path}`}
                  className={`nav-link ${route === path ? "active" : ""}`}
                >
                  {path === "ajuda/admin" ? (
                    <BookOpen size={17} />
                  ) : (
                    <CalendarDays size={17} />
                  )}
                  {label}
                </Link>
              ))}
            </details>
          </>
        ) : (
          <>
            <div className="nav-label">
              {spectator ? "ACOMPANHAR A LIGA" : "A TUA ARENA"}
            </div>
            {nav
              .filter((n) => !spectator || spectatorRoutes.has(n.path))
              .map((n) => (
                <Link
                  key={n.path}
                  href={"/" + n.path}
                  className={`nav-link ${route.startsWith(n.path) ? "active" : ""}`}
                  aria-label={menuLabel(n, unreadChats)}
                >
                  <n.icon size={17} />
                  {n.label}
                  <MenuCount path={n.path} count={unreadChats} />
                </Link>
              ))}
            <div className="nav-label">INFORMAÇÃO DA LIGA</div>
            {(spectator ? spectatorLinks : playerLinks)
              .filter(
                ([path]) =>
                  (path !== "caderneta" || s.stickerAccess?.enabled) &&
                  (path !== "jornadas" || hasOfficialRounds(s)),
              )
              .map(([path, label]) => ({
                path,
                label,
                icon:
                  path === "cartoes"
                    ? UserRound
                    : path === "ajuda"
                      ? BookOpen
                      : CalendarDays,
              }))
              .map((n) => (
                <Link
                  key={n.path}
                  href={"/" + n.path}
                  className={`nav-link ${route === n.path ? "active" : ""}`}
                >
                  <n.icon size={17} />
                  {n.label}
                </Link>
              ))}
          </>
        )}
        <div className="sidebar-bottom">
          <div className="row">
            <span className="dot" />
            <span className="club-label">NEIVA PADEL CLUB</span>
          </div>
          <small>Uma vitória é uma vitória.</small>
          <ThemeButton className="ghost small wide space-top" />
          <button
            className="ghost small wide space-top"
            onClick={async () => {
              await signOut();
              router.push("/auth");
            }}
          >
            <LogOut size={14} />
            Terminar sessão
          </button>
          <div className="sidebar-credit">
            v{applicationVersion} · Desenvolvido por <strong>WBGLabs</strong>
          </div>
        </div>
      </aside>
      <div className="app-main">
        {s.demo && (
          <div className="demo-note">
            DEMONSTRAÇÃO · Jogadores e dados fictícios
          </div>
        )}
        <header className={`topbar ${admin ? "titled" : ""}`}>
          {admin ? (
            <strong className="page-title">
              {adminTool ? adminTabTitle(adminTool) : title}
            </strong>
          ) : (
            <div className="breadcrumb">
              Fight Club <span>/</span>
              <strong>{title}</strong>
            </div>
          )}
          <div className="row">
            <span
              className="live-status"
              data-live-connection={chatConnection}
              title={
                chatConnection === "live"
                  ? "Atualizações em direto"
                  : "A restabelecer atualizações"
              }
            >
              <span className="dot" />
              <span className="hide-mobile">
                {chatConnection === "live"
                  ? "Atualizado em direto"
                  : chatConnection === "connecting"
                    ? "A ligar…"
                    : "A restabelecer…"}
              </span>
            </span>
            {!admin && (
              <button
                className="icon-button mobile-only"
                aria-label="Menu do jogador"
                onClick={() => setMenu(true)}
              >
                <Menu size={20} />
              </button>
            )}
            <GlobalSearch state={s} />
            <span className="badge gold desktop-meta">
              <span className="dot" />
              {s.seasons.find((x) => x.status === "active")?.name ??
                "Época em pausa"}
            </span>
            {s.actor.accountRole === "admin" && (
              <WorkspaceSwitcher
                workspace={s.actor.role}
                available={s.actor.availableWorkspaces}
                onSelect={chooseWorkspace}
              />
            )}
            {chat && (
              <Link
                href={`/desafios/${chat.challenge._id}#conversa`}
                className="icon-button header-chat"
                aria-label={`Conversa do desafio #${chat.challenge.number}${unreadChats ? `: ${unreadLabel(unreadChats)}` : ""}`}
              >
                <MessageCircle size={19} />
                {unreadChats > 0 && (
                  <span className="notification-count">{unreadChats}</span>
                )}
              </Link>
            )}
            <Link
              href="/notificacoes"
              className="icon-button"
              aria-label={`Notificações: ${unread} por ler`}
            >
              <Bell size={19} />
              {unread > 0 && (
                <span className="notification-count">{unread}</span>
              )}
            </Link>
            <span className="desktop-meta">
              <AdminCoinShortcut state={s} />
            </span>
            <Link href="/perfil" className="row" aria-label="O meu perfil">
              <Avatar p={p} />
              <div className="desktop-meta">
                <div style={{ fontSize: 12, fontWeight: 800 }}>{p.name}</div>
                <small>
                  {admin
                    ? "Administrador"
                    : spectator
                      ? "Espetador"
                      : activeLeague === "women"
                        ? "Jogadora"
                        : "Jogador"}
                  {!spectator && ` · #${p.number}`}
                </small>
              </div>
            </Link>
          </div>
        </header>
        {!admin && !spectator && (s.demo || s.viewLeague) && (
          <div className="preview-bar">
            {!admin &&
              !spectator &&
              s.viewLeague &&
              s.actor.accountRole === "admin" && (
                <label
                  className="preview-division"
                  title="Ver a aplicação como um jogador desta liga"
                >
                  <span className="hide-mobile">VER LIGA</span>
                  <select
                    aria-label="Ver como liga"
                    value={s.viewLeague}
                    disabled={busy}
                    onChange={(e) => {
                      document.cookie = `${LEAGUE_COOKIE}=${e.target.value}; path=/; max-age=31536000; SameSite=Lax`;
                      try {
                        localStorage.setItem(
                          "fightclub:admin:monitored-league",
                          e.target.value,
                        );
                      } catch {}
                      void refresh();
                    }}
                  >
                    <option value="men">Masculina</option>
                    <option value="women">Feminina</option>
                  </select>
                </label>
              )}
            {s.demo && !admin && !spectator && (
              <label
                className="preview-division"
                title="Mudar divisão (demonstração)"
              >
                <span className="hide-mobile">DIVISÃO</span>
                <select
                  aria-label="Mudar divisão"
                  value={previewDivision || p.divisionId}
                  disabled={busy}
                  onChange={(e) => {
                    const divisionId = e.target.value;
                    const current = previewDivision || p.divisionId;
                    if (divisionId === current) return;
                    setPreviewDivision(divisionId);
                    try {
                      document.cookie = `${previewCookie}=${encodeURIComponent(divisionId)}; path=/; max-age=31536000; SameSite=Lax`;
                      localStorage.setItem(previewKey, divisionId);
                    } catch {}
                    notify(
                      `Pré-visualização: ${s.divisions.find((d) => d._id === divisionId)?.name ?? divisionId}.`,
                    );
                    void refresh();
                  }}
                >
                  {s.divisions.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
        <main className="content">
          <PlayerAppRegistration />
          {!admin && !spectator && s.settings[0]?.weeklyCompetition && (
            <ChallengeOpeningCountdown
              round={s.weeklyRounds.find(
                (r) =>
                  r.weekStart ===
                  weeklyChallengeWeek(s, Date.now(), p.divisionId),
              )}
              divisionId={p.divisionId}
              divisionName={
                s.divisions.find((d) => d._id === p.divisionId)?.name ?? "Liga"
              }
              onOpen={() => void refresh()}
            />
          )}

          {updateAvailable && (
            <div
              className="inset row between wrap app-update-banner"
              role="status"
            >
              <span>Nova versão disponível.</span>
              <button onClick={() => window.location.reload()}>
                Recarregar aplicação
              </button>
            </div>
          )}
          {error && <div className="error">{error}</div>}
          {!admin && s.stickerAccess?.enabled && route !== "caderneta" && (
            <Link
              href={
                s.stickerAccess.pendingProposals
                  ? "/caderneta?negociacoes=1"
                  : "/caderneta"
              }
              className="album-entry"
            >
              <BookOpen size={20} />
              <span>
                <strong>Caderneta</strong>
                <small>
                  {s.stickerAccess.pendingProposals
                    ? `${s.stickerAccess.pendingProposals} propostas para responder`
                    : s.stickerAccess.remainingPacks
                      ? `${s.stickerAccess.remainingPacks} ${s.stickerAccess.remainingPacks === 1 ? "saqueta disponível" : "saquetas disponíveis"}`
                      : "Coleção, repetidos e negociações"}
                </small>
              </span>
            </Link>
          )}
          {route === "inicio" ? (
            <Dashboard {...actions} />
          ) : route === "ranking" ? (
            <Rankings {...actions} />
          ) : route === "desafios" ? (
            <Challenges {...actions} />
          ) : route.startsWith("desafios/") ? (
            <ChallengeDetail {...actions} id={route.split("/")[1]} />
          ) : route === "jogos" ? (
            <Games {...actions} />
          ) : route === "perfil" ? (
            spectator ? (
              <SpectatorProfile {...actions} />
            ) : (
              <Profile {...actions} />
            )
          ) : route === "caderneta" ? (
            s.stickerAccess?.enabled ? (
              <StickerAlbum revision={s} queryKey={searchParams.toString()} />
            ) : (
              <Section title="Caderneta">
                <p>A caderneta ainda não está disponível para esta conta.</p>
              </Section>
            )
          ) : route === "cartoes" ? (
            <PlayerCards revision={s} />
          ) : route === "jornadas" ? (
            <PlayerCompetition s={s} run={safeRun} busy={busy} />
          ) : ["apostas", "palpites"].includes(route) ? (
            <AdminMatchVoting
              state={s}
              run={safeRun}
              busy={busy}
              connection={chatConnection}
            />
          ) : route === "notificacoes" ? (
            <Notifications {...actions} />
          ) : route === "ajuda" ? (
            <AppGuide playerId={p._id} />
          ) : route === "ajuda/admin" ? (
            admin ? (
              <AppGuide admin playerId={p._id} />
            ) : (
              <Empty text="Esta área é exclusiva dos administradores." />
            )
          ) : route === "admin" ? (
            admin ? (
              <Suspense fallback={<p role="status">A abrir administração…</p>}>
                <Admin {...actions} />
              </Suspense>
            ) : (
              <Empty text="Esta área é exclusiva dos administradores." />
            )
          ) : route === "title-fight" ? (
            <TitleFights state={s} />
          ) : route === "campeoes" ? (
            <Champions {...actions} />
          ) : route === "epocas" ? (
            <Seasons {...actions} />
          ) : route === "patrocinios" ? (
            <SponsorPage state={s} />
          ) : route === "regras" || route === "premios" ? (
            <LeagueInformation {...actions} page={route} />
          ) : (
            <Statistics {...actions} />
          )}
          <div className="footer-note">
            NEIVA PADEL CLUB · FIGHT CLUB PADEL LEAGUE
          </div>
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Menu principal">
        {admin ? (
          <>
            {(
              [
                ["summary", "Resumo", Home],
                ["week", "Jornada", ClipboardList],
                ["games", "Jogos", CalendarDays],
                ["players", "Jogadores", Users],
              ] as const
            ).map(([id, label, Icon]) => (
              <Link
                key={id}
                href={`/admin?tab=${id}`}
                className={navTool === id ? "active" : ""}
              >
                <Icon size={19} />
                {label}
              </Link>
            ))}
            <button
              type="button"
              className={
                navTool &&
                !["summary", "week", "games", "players"].includes(navTool)
                  ? "active"
                  : ""
              }
              onClick={() => setMenu(true)}
            >
              <Menu size={19} />
              Ferramentas
            </button>
          </>
        ) : (
          nav
            .filter((n) =>
              spectator ? spectatorRoutes.has(n.path) : n.path !== "perfil",
            )
            .map((n) => (
              <Link
                key={n.path}
                href={"/" + n.path}
                className={`${route.startsWith(n.path) ? "active" : ""} ${n.path === "apostas" ? "betting-nav" : ""}`}
                aria-label={menuLabel(n, unreadChats)}
              >
                <n.icon size={19} />
                {n.label}
                <MenuCount path={n.path} count={unreadChats} />
              </Link>
            ))
        )}
      </nav>
      {menu && (
        <Modal
          title={admin ? "Ferramentas" : "Informação da liga"}
          close={() => setMenu(false)}
        >
          {admin && (
            <AdminNavigation
              tab={navTool}
              allOpen
              onNavigate={() => setMenu(false)}
            />
          )}
          <div className="stack">
            {(admin ? leaguePages : spectator ? spectatorLinks : playerLinks)
              .filter(
                ([path]) => path !== "caderneta" || s.stickerAccess?.enabled,
              )
              .map(([path, label]) => (
                <Link
                  className="button"
                  key={path}
                  href={"/" + path}
                  onClick={() => setMenu(false)}
                >
                  {label}
                  <ArrowRight size={14} />
                </Link>
              ))}
          </div>
        </Modal>
      )}
      {toast && (
        <div
          role={toast.bad ? "alert" : "status"}
          className={`toast ${toast.bad ? "bad" : ""}`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

function Landing() {
  const [leagueType, setLeagueType] = useState<"men" | "women" | null>(null);
  useEffect(() => {
    let cancelled = false;
    request("/api/auth/landing")
      .then((data: { leagueType?: "men" | "women" | null }) => {
        if (!cancelled)
          setLeagueType(
            data.leagueType === "men" || data.leagueType === "women"
              ? data.leagueType
              : null,
          );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const copy =
    leagueType === "men"
      ? {
          hero: "/landing/hero-men.webp",
          sub: "MEN'S LEAGUE",
          badge: "A ARENA É TUA",
          alt: "Jogador de padel em ação na arena do Neiva Padel Club",
        }
      : leagueType === "women"
        ? {
            hero: "/landing/hero-women.jpg",
            sub: "WOMEN'S LEAGUE",
            badge: "A ARENA É TUA",
            alt: "Jogadora de padel em ação na arena do Neiva Padel Club",
          }
        : {
            hero: "/landing/hero-combined.jpg",
            sub: "MEN'S & WOMEN'S LEAGUE",
            badge: "A ARENA É TUA",
            alt: "Jogadores de padel em ação na arena do Neiva Padel Club",
          };

  return (
    <div className={`landing landing-${leagueType ?? "combined"}`}>
      <div className="landing-art">
        <img src={copy.hero} alt={copy.alt} fetchPriority="high" />
      </div>
      <header>
        <Link href="/" className="landing-brand" aria-label="Fight Club">
          <img
            src="/landing/neiva-mark-white.png"
            alt=""
            width={52}
            height={52}
          />
          <span>
            <strong>FIGHT CLUB</strong>
            <small>NEIVA PADEL CLUB</small>
          </span>
        </Link>
        <Link href="/auth" className="button landing-enter">
          Entrar <ArrowRight size={15} />
        </Link>
      </header>
      <main className="landing-hero">
        <span className="badge gold landing-badge">
          <span className="dot" /> {copy.badge}
        </span>
        <h1 className="landing-wordmark">
          <span className="landing-wordmark-fight">FIGHT</span>
          <span className="landing-wordmark-club">CLUB</span>
        </h1>
        <div className="landing-sub">PADEL LEAGUE</div>
        <div className="landing-league">{copy.sub}</div>
        <p>
          Desafia. Marca. Vence.
          <br />
          Sobe no ranking do Neiva Padel Club.
        </p>
        <div className="landing-divisions">
          <span className="landing-crown gold">
            <Crown size={18} /> OURO
          </span>
          <span className="muted">|</span>
          <span className="landing-crown silver">
            <Crown size={18} /> PRATA
          </span>
          <span className="muted">|</span>
          <span className="landing-crown bronze">
            <Crown size={18} /> BRONZE
          </span>
        </div>
        <Link className="button primary landing-cta" href="/auth">
          ENTRAR NA ARENA <ArrowRight size={17} />
        </Link>
        <small className="landing-motto">Uma vitória é uma vitória.</small>
      </main>
      <footer>
        <span>TRÊS DIVISÕES. UM OBJETIVO. CONQUISTA O TEU LUGAR.</span>
        <span className="landing-credit">
          Desenvolvido por <strong>WBGLabs</strong>
        </span>
      </footer>
    </div>
  );
}

function Auth({
  googleEnabled,
  demo,
}: {
  googleEnabled: boolean;
  demo: boolean;
}) {
  const router = useRouter(),
    [mode, setMode] = useState("login"),
    [showPassword, setShowPassword] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [token, setToken] = useState(""),
    [invitation, setInvitation] = useState(""),
    [invitationSetup, setInvitationSetup] = useState(false),
    [leagueType, setLeagueType] = useState<"men" | "women" | null>(null);
  useEffect(() => {
    setReady(true);
    const q = new URLSearchParams(location.search),
      t = q.get("token"),
      invite = q.get("invite") ?? "";
    if (invite) {
      setInvitation(invite);
      setMode("register");
    }
    if (q.get("error") === "invite_required")
      setError(
        "Cria primeiro uma conta com email e palavra-passe. Sem convite, a entrada na liga precisa da aprovação do clube.",
      );
    if (q.get("purpose") === "invite") setInvitationSetup(true);
    if (q.has("password") || q.has("email")) {
      q.delete("password");
      q.delete("email");
      history.replaceState(
        history.state,
        "",
        location.pathname + (q.size ? "?" + q.toString() : ""),
      );
    }
    if (t) {
      if (q.get("purpose") === "verify") {
        void request("/api/auth/verify", { token: t })
          .then((res) => setMessage(res.message))
          .catch((e) => setError(e.message));
      } else {
        setToken(t);
        setMode("reset");
      }
    }
    // The running season decides the men's, women's or combined look. It is
    // also kept on this device so the app opens with the same arena next time.
    const remembered = (() => {
      try {
        return localStorage.getItem("fightclub-leaguetype");
      } catch {
        return null;
      }
    })();
    if (remembered === "men" || remembered === "women")
      setLeagueType(remembered);
    request(
      `/api/auth/landing${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`,
    )
      .then((data: { leagueType?: "men" | "women" | null }) => {
        const type =
          data.leagueType === "men" || data.leagueType === "women"
            ? data.leagueType
            : null;
        setLeagueType(type);
        try {
          if (type) localStorage.setItem("fightclub-leaguetype", type);
          else localStorage.removeItem("fightclub-leaguetype");
        } catch {}
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    setShowPassword(false);
  }, [mode]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await request(`/api/auth/${mode}`, {
        ...data,
        token,
        ...(mode === "register" || invitationSetup
          ? {
              invite: invitation || undefined,
              privacyAccepted: data.privacyAccepted === "on",
            }
          : {}),
      });
      if (mode === "forgot" || res.pending) {
        setMessage(res.message);
        if (res.pending) setMode("login");
      } else {
        const next = new URLSearchParams(window.location.search).get("next");
        router.replace(
          next && /^\/(?:apostas|caderneta)(?:[?#]|$)/.test(next)
            ? next
            : "/inicio",
        );
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main
      className={`center-screen auth-main ${leagueType ? `auth-${leagueType}` : ""}`}
    >
      <div className="panel auth-panel stack">
        <Link href="/">
          <Logo />
        </Link>
        <div className="divider" />
        <div>
          <div className="eyebrow gold">
            {leagueType === "men"
              ? "BEM-VINDO À ARENA MASCULINA"
              : leagueType === "women"
                ? "BEM-VINDO À ARENA FEMININA"
                : "BEM-VINDO À ARENA"}
          </div>
          <h1 style={{ fontSize: 37, marginTop: 10 }}>
            {mode === "register"
              ? "Conquista o teu lugar"
              : mode === "forgot"
                ? "Recuperar acesso"
                : mode === "reset"
                  ? "Define o teu acesso"
                  : "O próximo desafio espera."}
          </h1>
          <p style={{ fontSize: 12, marginTop: 10 }}>
            A tua liga. Os teus desafios. O teu ranking.
          </p>
        </div>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        {message && <div className="success">{message}</div>}
        <noscript>
          <p className="error">
            Ativa o JavaScript para iniciar sessão de forma segura.
          </p>
        </noscript>
        <form method="post" action={`/api/auth/${mode}`} onSubmit={submit}>
          {["register", "reset"].includes(mode) && (
            <label>
              Nome
              <input name="name" autoComplete="name" required minLength={2} />
            </label>
          )}
          {mode !== "reset" && (
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
          )}
          {mode !== "forgot" && (
            <div className="password-field">
              <label htmlFor="auth-password">Palavra-passe</label>
              <div className="password-input">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  required
                  minLength={mode === "login" ? 1 : 10}
                  maxLength={72}
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={
                    showPassword
                      ? "Ocultar palavra-passe"
                      : "Mostrar palavra-passe"
                  }
                  aria-controls="auth-password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? (
                    <EyeOff size={20} aria-hidden="true" />
                  ) : (
                    <Eye size={20} aria-hidden="true" />
                  )}
                </button>
              </div>
              {mode !== "login" && <small>Mínimo de 10 caracteres.</small>}
            </div>
          )}
          {(mode === "register" || invitationSetup) && (
            <>
              <p>
                {mode === "register"
                  ? invitation
                    ? "O convite do clube valida a tua inscrição para a liga indicada. O clube atribui a tua categoria e confirma a entrada."
                    : "Depois de confirmares o email, o clube aprova a tua inscrição e atribui a tua categoria."
                  : "O clube atribui a tua categoria e confirma a entrada na liga."}
              </p>
              <label className="check">
                <input type="checkbox" name="privacyAccepted" required />
                Li a{" "}
                <a
                  href="/privacidade"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  informação de privacidade
                </a>{" "}
                e compreendo como os meus dados são usados na liga.
              </label>
            </>
          )}
          <button disabled={busy || !ready} className="primary wide">
            {busy
              ? "Aguarda…"
              : mode === "login"
                ? "Entrar na arena"
                : mode === "register"
                  ? "Criar conta"
                  : mode === "forgot"
                    ? "Enviar instruções"
                    : "Guardar e entrar"}
            <ArrowRight size={15} />
          </button>
        </form>
        {mode === "login" && (
          <>
            {googleEnabled && (
              <a className="button wide" href="/api/auth/google">
                Continuar com Google
              </a>
            )}
            <button
              className="ghost small"
              onClick={() => {
                setMode("forgot");
                setError("");
              }}
            >
              Esqueci-me da palavra-passe
            </button>
          </>
        )}
        <div className="center">
          <small>{mode === "login" ? "Ainda não tens conta? " : ""}</small>
          <button
            className="ghost small"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
              setMessage("");
            }}
          >
            {mode === "login" ? "Criar conta" : "Voltar à entrada"}
          </button>
        </div>
        {demo && (
          <div className="inset">
            <div className="eyebrow gold">CONTAS DE DEMONSTRAÇÃO</div>
            <p style={{ fontSize: 12, marginTop: 8 }}>
              Admin: admin@fightclub.local
              <br />
              Jogador: jogador@fightclub.local
              <br />
              Adversário: adversario@fightclub.local
              <br />
              Palavra-passe: <strong>FightClub2026!</strong>
            </p>
          </div>
        )}
        <small className="center">Neiva Padel Club · Portugal</small>
      </div>
    </main>
  );
}

function Dashboard(a: Actions) {
  const { s } = a,
    p = teamPlayerStats(
      s,
      s.players.find((p) => p._id === s.actor.playerId)!,
    ),
    mine = s.challenges.filter((c) => !!challengeSide(c, p._id, s.players)),
    next = mine
      .filter((c) => !terminal.has(effectiveStatus(c)))
      .sort(matchOrder())[0],
    div = s.divisions.find((d) => d._id === p.divisionId),
    season = s.seasons.find((x) => x.status === "active"),
    chats = challengeChats(s, p._id),
    nextChat = next ? unreadChat(s, p._id, next._id) : [],
    league = s.viewLeague ?? season?.leagueType,
    women = league === "women",
    standing = [
      `${women ? "JOGADORA" : "JOGADOR"} #${p.number}`,
      div ? `#${teamPosition(s.players, p._id)} no ${div.name}` : "Sem divisão",
      ...(p.status === "active"
        ? []
        : [p.status === "suspended" ? "Suspenso" : "Inativo"]),
    ].join(" · ");
  return (
    <>
      {league ? (
        <>
          <header className={`league-hero hero-${league}`}>
            <Crown aria-hidden="true" />
            <div className="league-wordmark" aria-hidden="true">
              FIGHT<span>CLUB</span>
            </div>
            <div className="league-sub">
              {women ? "WOMEN'S LEAGUE" : "MEN'S LEAGUE"}
            </div>
            <h1>{`Vamos a jogo, ${p.name.split(" ")[0]}.`}</h1>
            <p>{standing}</p>
          </header>
          {season?.news && (
            <aside className="league-news">
              <strong>NOVIDADES</strong>
              <p>{season.news}</p>
              <Crown aria-hidden="true" />
            </aside>
          )}
        </>
      ) : (
        <Heading
          eyebrow="A TUA ARENA"
          title={`Vamos a jogo, ${p.name.split(" ")[0]}.`}
          description={standing}
          right={
            <span className="badge">
              <CalendarDays size={12} />
              {fmtDate(new Date().toISOString())}
            </span>
          }
        />
      )}
      {chats
        .filter((x) => x.unread.length && x.challenge._id !== next?._id)
        .map((x) => (
          <Link
            className="chat-alert"
            href={`/desafios/${x.challenge._id}#conversa`}
            key={x.challenge._id}
          >
            <MessageCircle size={20} aria-hidden="true" />
            {unreadLabel(x.unread.length)} no desafio #{x.challenge.number}
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ))}
      {next && (
        <div className="home-grid">
          <Section
            title="Próximo desafio"
            right={<Swords className="gold" size={20} />}
            className="next-card full"
          >
            <div className="row between">
              <small>DESAFIO #{next.number}</small>
              <Status c={next} />
            </div>
            <Versus s={s} c={next} />
            <div className="row between inset">
              <span style={{ fontSize: 12 }}>
                <CalendarDays size={12} />{" "}
                {next.scheduledAt
                  ? fmtDate(next.scheduledAt)
                  : "À espera de marcação"}
              </span>
              <strong className="gold">
                {next.scheduledAt ? fmtTime(next.scheduledAt) : "—"}
              </strong>
            </div>
            <Link
              className={`button wide space-top ${nextChat.length ? "primary" : ""}`}
              href={`/desafios/${next._id}#conversa`}
            >
              <MessageCircle size={15} />
              {nextChat.length
                ? `Conversa · ${unreadLabel(nextChat.length)}`
                : "Conversa do desafio"}
            </Link>
            <Link
              className={`button wide space-top ${nextChat.length ? "" : "primary"}`}
              href={"/desafios/" + next._id}
            >
              Ver desafio <ArrowRight size={15} />
            </Link>
          </Section>
        </div>
      )}
      <WhoToChallenge s={s} player={p} />
      <nav className="league-tiles" aria-label="Atalhos da liga">
        {[
          hasOfficialRounds(s)
            ? { href: "/jornadas", icon: Crown, label: "Jornadas" }
            : { href: "/regras", icon: BookOpen, label: "Regras" },
          { href: "/cartoes", icon: UserRound, label: "Cartões" },
          { href: "/premios", icon: Gift, label: "Prémios" },
          ...(s.stickerAccess?.enabled
            ? [{ href: "/caderneta", icon: BookOpen, label: "Caderneta" }]
            : []),
        ].map((tile) => (
          <Link href={tile.href} key={tile.label}>
            <tile.icon size={24} aria-hidden="true" />
            {tile.label}
          </Link>
        ))}
      </nav>
      <div className="stats-grid home-stats">
        {[
          { label: "VITÓRIAS", value: p.wins },
          { label: "DERROTAS", value: p.losses },
          {
            label: "EFICÁCIA",
            value: `${p.wins + p.losses ? Math.round((p.wins / (p.wins + p.losses)) * 100) : 0}%`,
          },
        ].map((x) => (
          <div className="stat-card" key={x.label}>
            <div>
              <div className="eyebrow muted">{x.label}</div>
              <div className="value">{x.value}</div>
            </div>
          </div>
        ))}
      </div>
      {div && (
        <div className="home-grid">
          <Section
            className="full"
            title={`À tua volta · ${div.name}`}
            right={
              <Link className="link" href="/ranking">
                Ver ranking <ArrowRight size={12} />
              </Link>
            }
          >
            <RankingTable
              {...a}
              divisionId={p.divisionId}
              limit={5}
              around={p._id}
            />
          </Section>
        </div>
      )}
      <Link href="/apostas" className="panel betting-highlight">
        <Target size={28} aria-hidden="true" />
        <div>
          {Date.now() >= Date.parse("2026-10-27T00:00:00+00:00") &&
            Date.now() < Date.parse("2026-10-30T00:00:00+00:00") && (
              <span className="badge">NOVO</span>
            )}
          <h2>Central de Apostas</h2>
          <p>
            Prevê os sets, acompanha os teus palpites e entra na conversa de
            cada jogo.
          </p>
        </div>
        <ChevronRight aria-hidden="true" />
      </Link>
    </>
  );
}
/** The official jornadas page is empty until a competition has rounds. */
const hasOfficialRounds = (s: View) => !!s.competitionRounds?.length;
const unreadLabel = (n: number) =>
  n === 1 ? "1 mensagem nova" : `${n} mensagens novas`;
/** The home answer to "who can I challenge?". */
function WhoToChallenge({ s, player: p }: { s: View; player: Player }) {
  if (p.spectator) return null;
  const { managed, role, teams, blocked, mandatory, commitment } =
    challengeOptions(s, p);
  // With a game still on, the next-challenge card above says it all.
  if (commitment && !terminal.has(effectiveStatus(commitment))) return null;
  const assigned = mandatory.map(({ pair }) => {
    const other = teamMembers(s.players, p._id).some(
      (x) => x._id === pair.challengerId,
    )
      ? pair.defenderId
      : pair.challengerId;
    return teamName(s.players, other);
  });
  const reason = managed || assigned.length ? "" : blocked;
  return (
    <div className="home-grid">
      <Section
        className="full who-card"
        title="Quem podes desafiar"
        right={
          role ? (
            <span className="badge gold">{weeklyRoleName(role)}</span>
          ) : (
            <Sword className="gold" size={20} />
          )
        }
      >
        {managed ? (
          <p>Os adversários desta jornada estão em Jornadas.</p>
        ) : assigned.length ? (
          <p>
            Jogo obrigatório contra <strong>{assigned.join(", ")}</strong>.
          </p>
        ) : reason ? (
          <p>{reason}</p>
        ) : (
          <ul className="who-list">
            {teams.map((entry) => (
              <li key={entry.id}>
                <span className="rank-number">#{entry.rank}</span>
                {entry.members.map((member) => member.name).join(" + ")}
              </li>
            ))}
          </ul>
        )}
        <Link
          className={`button wide space-top ${reason ? "" : "primary"}`}
          href={
            managed
              ? "/jornadas"
              : reason && role !== "defense"
                ? "/ranking"
                : "/desafios"
          }
        >
          {!reason
            ? "Escolher adversário"
            : role === "defense"
              ? "Ver desafios recebidos"
              : "Ver ranking"}
          <Swords size={14} />
        </Link>
      </Section>
    </div>
  );
}
function Versus({ s, c }: { s: View; c: Challenge }) {
  return (
    <div className="versus">
      {[c.challengerId, "vs", c.defenderId].map((id) => {
        if (id === "vs")
          return (
            <span className="vs" key={id}>
              VS
            </span>
          );
        const p = s.players.find((p) => p._id === id);
        return (
          <div key={id}>
            <Avatar p={p} />
            <h3>{challengeTeamName(c, id, s.players)}</h3>
            <small>
              #{p ? teamPosition(s.players, p._id) : "—"} ·{" "}
              <span className="role-label">
                {id === c.challengerId ? (
                  <Sword size={12} />
                ) : (
                  <Shield size={12} />
                )}{" "}
                {id === c.challengerId ? "Ataque" : "Defesa"}
              </span>
            </small>
          </div>
        );
      })}
    </div>
  );
}
/** The first `limit` teams, or the `limit` teams around one player. */
function rankingWindow(
  s: View,
  divisionId: string,
  limit?: number,
  around?: string,
): [number, number?] {
  if (!limit) return [0];
  const at = around ? teamPosition(s.players, around) - 1 : -1;
  const teams = rankingEntries(s.players, divisionId).length;
  const start = Math.max(0, Math.min(at - 2, teams - limit));
  return [start, start + limit];
}
function RankingTable({
  s,
  run,
  busy,
  notify,
  refresh,
  divisionId,
  limit,
  around,
}: Actions & { divisionId: string; limit?: number; around?: string }) {
  const p = s.players.find((p) => p._id === s.actor.playerId)!,
    [target, setTarget] = useState<Player | null>(null),
    router = useRouter();
  const managed = usesManagedCompetition(s, p.divisionId);
  // Why a team cannot be challenged only matters to who can attack this jornada.
  const myRole = weeklyRole(s, p._id);
  const showReasons = !s.settings[0].weeklyCompetition || canChallenge(myRole);
  const roleMessage =
    around ||
    !s.settings[0].weeklyCompetition ||
    managed ||
    p.spectator ||
    divisionId !== p.divisionId
      ? null
      : myRole === "attack"
        ? "Estás em Ataque nesta jornada: podes desafiar as duplas disponíveis."
        : myRole === "defense"
          ? "Estás em Defesa nesta jornada: aguarda um desafio."
          : myRole === "super_attack"
            ? "Estás em Combo nesta jornada: podes desafiar e ser desafiado."
            : "O teu papel desta jornada ainda não foi publicado.";
  // A reason that is about me is said once, not repeated on every team.
  const myBlock =
    managed || p.spectator || divisionId !== p.divisionId
      ? ""
      : challengeOptions(s, p).blocked;
  const previousPositions = new Map(
    rankingEntries(
      s.players.map((member) => ({
        ...member,
        position: member.previousPosition,
      })),
      divisionId,
    ).map((entry, index) => [entry.id, index + 1]),
  );
  return (
    <>
      {(roleMessage || (myBlock && !around)) && (
        <p className="inset" role="status">
          {/* An attacker's block overrides "you can challenge". */}
          {myRole === "attack" || myRole === "super_attack"
            ? myBlock || roleMessage
            : roleMessage || myBlock}
        </p>
      )}
      <div className="ranking-row ranking-header">
        <span>#</span>
        <span>Equipa / Jogador</span>
        <span>V / D</span>
        <span className="hide-mobile">Tendência</span>
        <span className="hide-mobile">Estado</span>
        <span className="right">{myBlock ? "" : "Desafio"}</span>
      </div>
      {rankingEntries(s.players, divisionId)
        .map((entry, index) => ({ ...entry, teamPosition: index + 1 }))
        .slice(...rankingWindow(s, divisionId, limit, around))
        .map((entry) => {
          const record = teamRecord(s.challenges, entry.members);
          const ownTeam = entry.members.some((member) => member._id === p._id);
          const options = entry.members.map((member) => ({
            member,
            reason: challengeReason(s, p, member),
          }));
          const targetMember = ownTeam
            ? undefined
            : options.find((option) => !option.reason)?.member;
          const messages = [
            ...new Set(options.map((option) => option.reason).filter(Boolean)),
          ];
          const teamMessage =
            ownTeam && entry.members.length > 1
              ? "A tua equipa"
              : messages.length === 1
                ? messages[0]
                : "Equipa indisponível para este desafio.";
          const activeTeam = entry.members.every(
            (member) => member.status === "active",
          );
          return (
            <div
              className={`ranking-row ${ownTeam ? "me" : ""} ${targetMember && !managed ? "can-challenge" : ""} ${entry.members.length > 1 ? "ranking-team" : ""}`}
              key={entry.id}
              data-ranking-entry={entry.id}
            >
              <span
                className={`rank-number ${entry.teamPosition <= 3 ? "top" : ""}`}
                aria-label={`Posição da equipa: ${entry.teamPosition}`}
              >
                {String(entry.teamPosition).padStart(2, "0")}
              </span>
              <div className="ranking-member-list">
                {entry.members.length > 1 && (
                  <span className="ranking-team-label">Equipa</span>
                )}
                {entry.members.map((member) => (
                  <div className="row ranking-member" key={member._id}>
                    <Avatar p={member} />
                    <div className="player-name">
                      {member.name}{" "}
                      {member._id === p._id && (
                        <span className="gold">· Tu</span>
                      )}
                      {entry.members.length === 1 && member.partner && (
                        <small>Parceiro por confirmar: {member.partner}</small>
                      )}
                    </div>
                  </div>
                ))}
                <WeeklyBadge
                  s={s}
                  player={entry.members[0]}
                  team={entry.members}
                  showPreviousWeek={false}
                />
                {targetMember &&
                  s.settings[0].weeklyCompetition &&
                  weeklyPendingReceived(s, targetMember._id).length > 0 && (
                    <small>
                      Já recebeu um desafio. Podes enviar o teu; fica pendente e
                      sujeito à prioridade regulamentar.
                    </small>
                  )}
              </div>
              <div
                className="ranking-member-list ranking-member-values"
                title="Vitórias / derrotas da equipa"
              >
                <span>
                  {record.wins}
                  <span className="muted"> / {record.losses}</span>
                </span>
              </div>
              <div
                className="hide-mobile ranking-team-trend"
                aria-label="Tendência da equipa"
              >
                <Trend
                  p={{
                    position: entry.teamPosition,
                    previousPosition:
                      previousPositions.get(entry.id) ?? entry.teamPosition,
                  }}
                />
              </div>
              <div className="hide-mobile ranking-team-status">
                <span
                  className="dot"
                  style={{
                    background: activeTeam ? "var(--green)" : "var(--muted)",
                  }}
                />{" "}
                <small>
                  {entry.members.length > 1
                    ? activeTeam
                      ? "Ativa"
                      : "Indisponível"
                    : activeTeam
                      ? "Ativo"
                      : "Inativo"}
                </small>
              </div>
              <div
                className="right ranking-team-action"
                data-team-message={entry.id}
              >
                {managed && !ownTeam && divisionId === p.divisionId ? (
                  <Link className="button small" href="/jornadas">
                    Ver desafios
                  </Link>
                ) : targetMember ? (
                  <button
                    className="small"
                    style={{
                      color: "var(--gold)",
                      borderColor: "#e7b85b33",
                    }}
                    aria-label={
                      entry.members.length > 1
                        ? `Desafiar ${entry.members.map((member) => member.name).join(" + ")}`
                        : undefined
                    }
                    onClick={() => setTarget(targetMember)}
                  >
                    <Swords size={12} />
                    Desafiar
                  </button>
                ) : (
                  (ownTeam
                    ? entry.members.length > 1
                    : showReasons && !myBlock) && (
                    <small className="muted">{teamMessage}</small>
                  )
                )}
              </div>
            </div>
          );
        })}
      {target && (
        <ChallengeComposer
          s={s}
          run={run}
          busy={busy}
          notify={notify}
          refresh={refresh}
          target={target}
          close={() => setTarget(null)}
        />
      )}
    </>
  );
}
function Rankings(a: Actions) {
  const { s } = a,
    p = s.players.find((p) => p._id === s.actor.playerId)!,
    [division, setDivision] = useState(
      p.divisionId || s.divisions[0]?._id || "",
    );
  useEffect(() => {
    setDivision(p.divisionId || s.divisions[0]?._id || "");
  }, [p.divisionId, s.divisions]);
  return (
    <>
      <Heading
        eyebrow="CONQUISTA O TEU LUGAR"
        title="Ranking da liga"
        description="Três divisões. Um objetivo: chegar ao topo."
      />
      <Section
        title="Classificação"
        right={
          <span className="badge">
            {s.settings[0].rankingModel === "swap"
              ? "Troca de posições"
              : "Subida com deslocação"}
          </span>
        }
      >
        <div className="toolbar">
          <div className="tabs">
            {s.divisions.map((d) => (
              <button
                key={d._id}
                className={division === d._id ? "active" : ""}
                onClick={() => setDivision(d._id)}
              >
                <Medal size={13} />
                {d.name.toUpperCase()}
              </button>
            ))}
          </div>
          <small>
            Alcance dos desafios nesta divisão: até{" "}
            {challengeDistance(s, division)} posições acima.
          </small>
        </div>
        <RankingTable {...a} divisionId={division} />
      </Section>
    </>
  );
}
function ChallengeCard({ s, c }: { s: View; c: Challenge }) {
  const unread = unreadChat(s, s.actor.playerId, c._id).length;
  const name = (id: string) => challengeTeamName(c, id, s.players);
  const when = matchStart(c);
  return (
    <div className="stack">
      <Link
        href={
          s.actor.role === "spectator"
            ? `/apostas?jogo=${encodeURIComponent(c._id)}`
            : `/desafios/${c._id}${unread ? "#conversa" : ""}`
        }
        className={`challenge-card ${matchFrozenUntil(s, c) ? frozenStyles.surface : ""}`}
      >
        {matchFrozenUntil(s, c) && (
          <OriginalTitleArt
            variant="frozen"
            id={`${c._id}-list`}
            className={frozenStyles.art}
          />
        )}
        <div className="row between">
          <small>
            #{String(c.number).padStart(3, "0")}{" "}
            {isTitleMatch(c, s) ? "· TITLE FIGHT" : ""}
          </small>
          {!matchFrozenUntil(s, c) && <Status c={c} />}
        </div>
        <div className="row wrap" style={{ marginTop: 12 }}>
          <span className="badge gold">
            <Sword size={12} />
            Ataque · {name(c.challengerId)}
          </span>
          <span className="badge">
            <Shield size={12} />
            Defesa · {name(c.defenderId)}
          </span>
        </div>
        <h3>
          {name(c.challengerId)} <span className="gold">vs</span>{" "}
          {name(c.defenderId)}
        </h3>
        {unread > 0 && (
          <span className="badge chat-new">
            <MessageCircle size={12} />
            {unreadLabel(unread)}
          </span>
        )}
        <FrozenMatchNotice s={s} c={c} />
        <LiveMatchScore c={c} />
        <ChallengeOriginLabel s={s} c={c} />
        <WeeklyQueueNotice s={s} challenge={c} />
        {c.queueClosureReason && <small>{c.queueClosureReason}</small>}
        <div className="row between wrap">
          <DivisionBadge s={s} id={c.divisionId} />
          <small>
            <CalendarDays size={11} />{" "}
            {when ? `${fmtDate(when)} · ${fmtTime(when)}` : "Por marcar"}
          </small>
        </div>
      </Link>
      <MatchCalendarActions s={s} c={c} />
      {s.actor.role === "admin" && <MatchCardExport s={s} c={c} />}
    </div>
  );
}
function Challenges(a: Actions) {
  const { s } = a,
    [filter, setFilter] = useState(s.actor.role === "admin" ? "all" : "active"),
    [scope, setScope] = useState(s.actor.role === "admin" ? "league" : "mine"),
    [target, setTarget] = useState<Player | null>(null),
    [targetWeek, setTargetWeek] = useState<string>(),
    [assign, setAssign] = useState(false),
    [division, setDivision] = useState("all"),
    [state, setState] = useState("all");
  const admin = s.actor.role === "admin",
    p = s.players.find((p) => p._id === s.actor.playerId)!;
  const managed = usesManagedCompetition(s, p.divisionId);
  const pool = s.challenges.filter(
    (c) => (admin && scope === "league") || involves(c, p._id, s.players),
  );
  const list = pool
    .filter(
      (c) =>
        (division === "all" || c.divisionId === division) &&
        (state === "all" || effectiveStatus(c) === state) &&
        (filter === "all" ||
          (filter === "received" &&
            challengeSide(c, p._id, s.players) === "defense" &&
            !terminal.has(effectiveStatus(c))) ||
          (filter === "sent" &&
            challengeSide(c, p._id, s.players) === "attack" &&
            !terminal.has(effectiveStatus(c))) ||
          (filter === "active" && !terminal.has(effectiveStatus(c))) ||
          (filter === "completed" && terminal.has(effectiveStatus(c)))),
    )
    .sort(matchOrder());
  const options = challengeOptions(s, p);
  const eligibleTeams = options.teams,
    openingBlock = options.openingBlock,
    ownTeamCommitment = options.commitment,
    active = options.active,
    blockedReason = options.blocked;
  const hasMandatoryAssignment = options.mandatory.length > 0;
  return (
    <>
      <Heading
        eyebrow="CENTRAL DE DESAFIOS"
        title="Ataque e defesa"
        description="Recebe desafios, escolhe adversários e gere os teus jogos num só lugar."
        right={
          managed ? (
            <Link className="button primary" href="/jornadas">
              Desafios da jornada
            </Link>
          ) : admin && s.settings[0].weeklyCompetition ? (
            <a className="button primary" href="#weekly-role-assignment">
              <Sword size={15} />
              <Shield size={15} />
              Definir papéis da semana
            </a>
          ) : admin ? (
            <button className="primary" onClick={() => setAssign(true)}>
              <Swords size={15} />
              Atribuir ataque / defesa
            </button>
          ) : hasMandatoryAssignment ||
            adminMatchmakingEnabled(s, p.divisionId) ||
            ownTeamCommitment ||
            (s.settings[0].weeklyCompetition &&
              (!canChallenge(weeklyRole(s, p._id)) ||
                !!openingBlock)) ? null : (
            <a
              className="button primary"
              href={
                s.settings[0].weeklyCompetition
                  ? "#weekly-role-assignment"
                  : "#fazer-desafio"
              }
            >
              <Plus size={15} />
              Novo desafio
            </a>
          )
        }
      />
      {managed ? (
        <section className="panel stack">
          <h2>Desafios da jornada oficial</h2>
          <p>
            Consulta os adversários elegíveis e acompanha os desafios em
            Jornadas. Os jogos só são oficiais depois da aprovação e publicação
            do administrador.
          </p>
          <Link className="button" href="/jornadas">
            Abrir jornada oficial
          </Link>
        </section>
      ) : (
        <WeeklyRoles
          s={s}
          run={a.run}
          busy={a.busy}
          onChallenge={(player, weekStart) => {
            setTargetWeek(weekStart);
            setTarget(player);
          }}
        />
      )}
      {admin && !managed && !s.settings[0].weeklyCompetition ? (
        <div className="inset space-top" style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 12 }}>
            Para criar um confronto entre quaisquer jogadores, usa{" "}
            <strong className="gold">Atribuir ataque / defesa</strong>. Para
            marcar um desafio existente, abre-o e entra no{" "}
            <strong className="gold">Calendário do desafio</strong>.
          </p>
        </div>
      ) : (
        !managed &&
        !hasMandatoryAssignment &&
        !openingBlock &&
        blockedReason && (
          <div
            className="inset stack"
            role="status"
            style={{ marginBottom: 20 }}
          >
            <p>{blockedReason}</p>
            <div className="row wrap">
              {[
                ...active,
                ...(ownTeamCommitment &&
                !active.some((c) => c._id === ownTeamCommitment._id)
                  ? [ownTeamCommitment]
                  : []),
              ].map((c) => (
                <Link
                  className="button small"
                  key={c._id}
                  href={"/desafios/" + c._id}
                >
                  Continuar desafio #{c.number} ·{" "}
                  {statusLabels[effectiveStatus(c)]}
                  <ArrowRight size={12} />
                </Link>
              ))}
            </div>
          </div>
        )
      )}
      {admin && (
        <div className="tabs toolbar">
          <button
            className={scope === "mine" ? "active" : ""}
            onClick={() => {
              setScope("mine");
              setFilter("received");
            }}
          >
            Os meus desafios
          </button>
          <button
            className={scope === "league" ? "active" : ""}
            onClick={() => {
              setScope("league");
              setFilter("all");
            }}
          >
            Gestão de toda a liga
          </button>
        </div>
      )}
      {admin && (
        <div className="stats-grid challenge-summary">
          {[
            {
              label: "A RECEBER",
              icon: Shield,
              count: pool.filter(
                (c) =>
                  challengeSide(c, p._id, s.players) === "defense" &&
                  !terminal.has(effectiveStatus(c)),
              ).length,
              filter: "received",
            },
            {
              label: "EM ATAQUE",
              icon: Sword,
              count: pool.filter(
                (c) =>
                  challengeSide(c, p._id, s.players) === "attack" &&
                  !terminal.has(effectiveStatus(c)),
              ).length,
              filter: "sent",
            },
            {
              label: "JOGOS MARCADOS",
              icon: CalendarDays,
              count: pool.filter((c) =>
                ["scheduled", "live"].includes(effectiveStatus(c)),
              ).length,
              filter: "active",
            },
            {
              label: "POR CONFIRMAR",
              icon: Trophy,
              count: pool.filter((c) => c.status === "result_pending").length,
              filter: "active",
            },
          ].map((x) => (
            <button
              className="stat-card"
              key={x.label}
              onClick={() => {
                setFilter(x.filter);
                setState(
                  x.label === "JOGOS MARCADOS"
                    ? "scheduled"
                    : x.label === "POR CONFIRMAR"
                      ? "result_pending"
                      : "all",
                );
              }}
            >
              <div style={{ textAlign: "left" }}>
                <div className="eyebrow muted">{x.label}</div>
                <div className="value">{x.count}</div>
              </div>
              <x.icon size={22} className="gold" />
            </button>
          ))}
        </div>
      )}
      <div className="toolbar">
        <div className="tabs">
          {[
            ...(scope === "mine"
              ? [
                  ["received", "Recebidos"],
                  ["sent", "Enviados"],
                ]
              : []),
            ["active", "Em curso"],
            ["completed", "Histórico"],
            ["all", "Todos"],
          ].map(([v, l]) => (
            <button
              key={v}
              className={filter === v ? "active" : ""}
              onClick={() => {
                setFilter(v);
                setState("all");
              }}
            >
              {v === "received" ? (
                <Shield size={13} />
              ) : v === "sent" ? (
                <Sword size={13} />
              ) : null}
              {l}
            </button>
          ))}
        </div>
        {admin && (
          <div className="row">
            <select
              aria-label="Divisão dos desafios"
              value={division}
              onChange={(e) => setDivision(e.target.value)}
            >
              <option value="all">Todas as divisões</option>
              {s.divisions.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Estado dos desafios"
              value={state}
              onChange={(e) => setState(e.target.value)}
            >
              <option value="all">Todos os estados</option>
              {Object.entries(statusLabels).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {list.length ? (
        <div className="challenge-grid">
          {list.map((c) => (
            <ChallengeCard key={c._id} s={s} c={c} />
          ))}
        </div>
      ) : (
        <Section title="Gestão dos teus desafios">
          <Empty
            text={
              ownTeamCommitment
                ? "Não existem desafios neste filtro. Consulta o desafio da tua dupla em Enviados, Recebidos ou Em curso."
                : "Não existem desafios nesta lista."
            }
          />
        </Section>
      )}
      {scope === "mine" && !managed && !s.settings[0].weeklyCompetition && (
        <div id="fazer-desafio" className="space-top">
          <Section
            title="Fazer um desafio"
            right={<Sword size={19} className="gold" />}
          >
            <p style={{ fontSize: 12, marginBottom: 18 }}>
              Escolhe um adversário elegível e propõe logo três ou quatro opções
              de calendário.
            </p>
            {eligibleTeams.length ? (
              <div className="challenge-grid">
                {eligibleTeams.map((entry) => (
                  <div className="inset row between wrap" key={entry.id}>
                    <div>
                      <strong>
                        {entry.members.map((member) => member.name).join(" + ")}
                      </strong>
                      <small style={{ display: "block" }}>
                        {entry.members.length > 1
                          ? "Equipa"
                          : "Jogador sem parceiro"}{" "}
                        ·{" "}
                        {
                          s.divisions.find(
                            (category) =>
                              category._id === entry.members[0].divisionId,
                          )?.name
                        }
                      </small>
                    </div>
                    <button
                      className="small"
                      onClick={() => entry.target && setTarget(entry.target)}
                    >
                      <Sword size={13} />
                      Desafiar
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                text={
                  blockedReason ||
                  "Não existem adversários elegíveis neste momento."
                }
              />
            )}
          </Section>
        </div>
      )}
      {target && (
        <ChallengeComposer
          {...a}
          target={target}
          weekStart={targetWeek}
          close={() => {
            setTarget(null);
            setTargetWeek(undefined);
          }}
        />
      )}
      {assign && <AssignmentDialog {...a} close={() => setAssign(false)} />}
    </>
  );
}

function ChallengeDetail(a: Actions & { id: string }) {
  const { s, run, busy, id } = a,
    c = s.challenges.find((c) => c._id === id),
    [refuse, setRefuse] = useState(false);
  if (!c) return <Empty text="Desafio não encontrado." />;
  const mine = involves(c, s.actor.playerId, s.players),
    admin = s.actor.role === "admin",
    status = effectiveStatus(c),
    opponentId =
      challengeSide(c, s.actor.playerId, s.players) === "attack"
        ? c.defenderId
        : c.challengerId;
  const weeklyResponsePriority = s.settings[0].weeklyCompetition
    ? weeklyChallengePriority(s, c, Date.now())
    : undefined;
  const canRespondByRole =
    !s.settings[0].weeklyCompetition ||
    ((c.mandatoryAssignment ||
      s.weeklyRounds.find(
        (r) =>
          r.weekStart ===
          (c.weekStart ??
            weeklyWindow(s, [c.challengerId, c.defenderId]).weekStart),
      )?.weekType === "OPEN_ATTACK" ||
      canBeChallenged(weeklyRole(s, c.defenderId, Date.now(), c.weekStart))) &&
      weeklyResponsePriority?.eligible);
  const mySlots = s.slots.filter(
      (x) =>
        x.challengeId === id &&
        x.playerId === challengeRepresentative(c, s.actor.playerId, s.players),
    ),
    theirSlots = s.slots.filter(
      (x) => x.challengeId === id && x.playerId === opponentId,
    );
  const compatible = compatibleStarts(
    s.slots.filter(
      (x) => x.challengeId === id && x.playerId === c.challengerId,
    ),
    s.slots.filter((x) => x.challengeId === id && x.playerId === c.defenderId),
    c.durationMinutes,
    s.settings[0].slotStepMinutes,
    Date.now(),
    playLimit(s, c),
  );
  const name = (id: string) => challengeTeamName(c, id, s.players);
  return (
    <>
      <Link
        href={admin ? "/admin" : "/desafios"}
        className="link row"
        style={{ marginBottom: 20 }}
      >
        <ArrowLeft size={14} />
        {admin ? "Voltar ao resumo" : "Voltar aos desafios"}
      </Link>
      <Heading
        eyebrow={isTitleMatch(c, s) ? "COMBATE PELO CINTURÃO" : "A TUA ARENA"}
        title={`Desafio #${String(c.number).padStart(3, "0")}`}
        description={`${name(c.challengerId)} vs ${name(c.defenderId)}`}
        right={!matchFrozenUntil(s, c) ? <Status c={c} /> : undefined}
      />
      <MatchCalendarActions s={s} c={c} />
      {admin && <MatchCardExport s={s} c={c} />}
      <div className="detail-grid">
        <div className="stack">
          <IncomingTimeOffers {...a} c={c} />
          <TimeConfirmation {...a} c={c} />

          <Section
            title={isTitleMatch(c, s) ? "Title Fight" : "O confronto"}
            className={matchFrozenUntil(s, c) ? frozenStyles.surface : ""}
            right={<DivisionBadge s={s} id={c.divisionId} />}
          >
            {matchFrozenUntil(s, c) && (
              <OriginalTitleArt
                variant="frozen"
                id={`${c._id}-detail`}
                className={frozenStyles.art}
              />
            )}
            {matchFrozenUntil(s, c) ? (
              <FrozenMatchNotice s={s} c={c} />
            ) : (
              <Status c={c} />
            )}
            <WeeklyQueueNotice s={s} challenge={c} />
            {c.queueClosureReason && (
              <p className="inset" role="status">
                {c.queueClosureReason}
              </p>
            )}
            <ChallengeOriginLabel s={s} c={c} detailed />
            <Versus s={s} c={c} />
            <AdminEntrySongs s={s} c={c} />
            <LiveMatchScore c={c} />
            <div className="inset row between wrap">
              <span>
                <CalendarDays size={14} />{" "}
                {c.scheduledAt
                  ? `${fmtDate(c.scheduledAt)} · ${fmtTime(c.scheduledAt)}`
                  : "Horário por definir"}
              </span>
              <span className="gold">
                {s.courts.find((x) => x._id === c.courtId)?.name ??
                  "Campo por definir"}
              </span>
            </div>
            {c.refusalReason && (
              <p className="space-top">
                Motivo da recusa: {c.refusalReason} {c.refusalNote}
              </p>
            )}
            {c.disputeNote && (
              <p className="error space-top">Disputa: {c.disputeNote}</p>
            )}
            {c.status === "completed" && (
              <div className="success space-top">
                <Trophy size={17} /> Vitória de{" "}
                <strong>{name(c.winnerId!)}</strong>
                {c.score && <div>{c.score}</div>}
              </div>
            )}
            {status === "pending" &&
              (challengeSide(c, s.actor.playerId, s.players) === "defense" ||
                c.defenderTeam?.some(
                  (m) => m.playerId === s.actor.playerId,
                )) && (
                <div className="stack space-top">
                  <p>
                    Foste desafiado. Responde até{" "}
                    {new Date(c.respondBy).toLocaleString("pt-PT")}.{" "}
                    {canRespondByRole
                      ? "Aceita para encontrar um horário em comum."
                      : "Outro desafio tem prioridade regulamentar. Aguarda decisão administrativa."}
                  </p>
                  <div className="row">
                    <button
                      className="primary flex-1"
                      disabled={busy || !canRespondByRole}
                      onClick={() =>
                        run(
                          {
                            type: "challenge.respond",
                            challengeId: id,
                            accept: true,
                          },
                          "Desafio aceite.",
                        )
                      }
                    >
                      <Check size={15} />
                      Aceitar
                    </button>
                    <button
                      disabled={!canRefuse(s, c) || busy || !canRespondByRole}
                      onClick={() => setRefuse(true)}
                    >
                      Recusar
                    </button>
                  </div>
                  {!canRefuse(s, c) && (
                    <small>
                      A recusa só é permitida quando já tens outro desafio
                      aceite ou ativo.
                    </small>
                  )}
                </div>
              )}
            {!terminal.has(c.status) &&
              (admin ||
                (mine &&
                  !c.mandatoryAssignment &&
                  s.settings[0].cancellationRule === "participants")) && (
                <button
                  className="ghost small space-top"
                  onClick={() => {
                    const note = prompt("Motivo do cancelamento:");
                    if (note)
                      void run(
                        { type: "challenge.cancel", challengeId: id, note },
                        "Desafio cancelado.",
                      );
                  }}
                >
                  Cancelar desafio
                </button>
              )}
          </Section>
          {["scheduled", "result_pending", "disputed", "completed"].includes(
            c.status,
          ) && (
            <Section title="Resultado do jogo">
              {c.status === "completed" ? (
                <div className="stack">
                  <strong className="gold">
                    Vitória de {name(c.winnerId!)}
                  </strong>
                  <SetScoreDisplay challenge={c} />
                  <small>
                    Resultado registado. Estatísticas e ranking atualizados.
                  </small>
                </div>
              ) : (
                <p>
                  O resultado é registado pelo administrador após o jogo. O
                  sistema atualiza automaticamente as estatísticas e o ranking.
                </p>
              )}
              {admin && <AdminResultButton {...a} c={c} />}
            </Section>
          )}
          <ChallengeCalendar {...a} c={c} />
          {mine && status === "accepted" && (
            <Section
              title="Vamos encontrar um horário"
              right={<Clock3 size={18} className="gold" />}
            >
              <div className="stack">
                <p style={{ fontSize: 12 }}>
                  Cada dupla propõe uma janela. Qualquer parceiro pode gerir os
                  horários. O jogo dura {c.durationMinutes} minutos e não tem
                  prazo para ser jogado.
                </p>
                <div>
                  <h3 style={{ marginBottom: 12 }}>A tua disponibilidade</h3>
                  {mySlots.map((x) => (
                    <div key={x._id} className="slot">
                      <span>
                        {fmtDate(x.start)} · {fmtTime(x.start)}–{fmtTime(x.end)}
                      </span>
                      <button
                        className="icon-button"
                        aria-label="Remover horário"
                        onClick={() =>
                          run(
                            { type: "slot.delete", slotId: x._id },
                            "Horário removido.",
                          )
                        }
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget,
                      data = new FormData(form);
                    const result = await run(
                      {
                        type: "slot.add",
                        challengeId: id,
                        start: new Date(
                          String(data.get("start")),
                        ).toISOString(),
                        end: new Date(String(data.get("end"))).toISOString(),
                      },
                      "Disponibilidade adicionada.",
                    );
                    if (result) form.reset();
                  }}
                >
                  <div className="form-grid">
                    <label>
                      Início
                      <input name="start" type="datetime-local" required />
                    </label>
                    <label>
                      Fim
                      <input name="end" type="datetime-local" required />
                    </label>
                  </div>
                  <button disabled={busy}>
                    <Plus size={14} />
                    Adicionar horário
                  </button>
                </form>
                <WeeklySuggestions {...a} c={c} />
                <div>
                  <h3 style={{ marginBottom: 12 }}>
                    Disponibilidade do adversário
                  </h3>
                  {theirSlots.length ? (
                    theirSlots.map((x) => (
                      <div className="slot" key={x._id}>
                        {fmtDate(x.start)} · {fmtTime(x.start)}–{fmtTime(x.end)}
                      </div>
                    ))
                  ) : (
                    <p style={{ fontSize: 12 }}>
                      O adversário ainda não propôs horários.
                    </p>
                  )}
                </div>
                <div className="inset stack">
                  <h3 className="gold">Horários compatíveis</h3>
                  {compatible.length ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const data = new FormData(e.currentTarget);
                        await run(
                          {
                            type: "match.schedule",
                            challengeId: id,
                            start: data.get("start"),
                            courtId: data.get("courtId") || undefined,
                          },
                          "Horário proposto. Falta a confirmação do adversário e do clube.",
                        );
                      }}
                    >
                      <label>
                        Horário
                        <select name="start">
                          {compatible.map((t) => (
                            <option value={t} key={t}>
                              {fmtDate(t)} · {fmtTime(t)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Campo
                        <select name="courtId">
                          <option value="">Definir campo mais tarde</option>
                          {s.courts
                            .filter((x) => x.active)
                            .map((x) => (
                              <option key={x._id} value={x._id}>
                                {x.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <button disabled={busy} className="primary">
                        <Check size={14} />
                        Propor este horário
                      </button>
                    </form>
                  ) : (
                    <p style={{ fontSize: 12 }}>
                      Quando os dois propuserem janelas em comum, as opções
                      aparecem aqui.
                    </p>
                  )}
                </div>
              </div>
            </Section>
          )}
          {(mine || admin) && (
            <ChallengeChat
              s={s}
              c={c}
              run={run}
              busy={busy}
              connection={a.chatConnection}
            />
          )}
        </div>
        <div className="stack" style={{ alignContent: "start" }}>
          <Section title="Datas do desafio">
            <div className="stack">
              {[
                ["Criado em", c.createdAt],
                ...(c.status === "pending"
                  ? [["Aceitar até", c.respondBy]]
                  : []),
              ].map(([label, value]) => (
                <div className="row between" key={label}>
                  <small>{label}</small>
                  <strong style={{ fontSize: 12 }}>{fmtDate(value)}</strong>
                </div>
              ))}
            </div>
          </Section>
          <Section title="Como funciona">
            <div className="stack">
              {[
                "Confronto atribuído: combina o horário com a outra dupla",
                "Ambos propõem disponibilidade",
                "Atacante e defensor aceitam o horário",
                "Clube confirma o campo",
                "Joga e comunica o resultado ao clube",
                "O administrador regista o resultado por sets",
                "O ranking atualiza automaticamente",
              ].map((t, i) => (
                <div className="row" key={t}>
                  <span className="badge gold">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <small>{t}</small>
                </div>
              ))}
            </div>
          </Section>
          {admin && <AdminChallenge {...a} c={c} />}
        </div>
      </div>
      {refuse && (
        <Modal title="Recusar desafio" close={() => setRefuse(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              if (
                await run(
                  {
                    type: "challenge.respond",
                    challengeId: id,
                    accept: false,
                    ...data,
                  },
                  "Recusa registada e administrador notificado.",
                )
              )
                setRefuse(false);
            }}
          >
            <label>
              Motivo
              <select name="reason">
                {[
                  "Outro desafio ativo",
                  "Lesão",
                  "Indisponibilidade",
                  "Viagem",
                  "Outro",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Explicação
              <textarea name="note" maxLength={2000} />
            </label>
            <button className="danger" disabled={busy}>
              Confirmar recusa
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
function WeeklySuggestions({ s, run, c, busy }: Actions & { c: Challenge }) {
  const windows = s.availability.filter((x) => x.playerId === s.actor.playerId),
    suggestions: { start: string; end: string }[] = [];
  // datetime-local values are interpreted in the browser's local timezone. Show that timezone explicitly.
  for (let i = 1; i <= 14; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    for (const w of windows.filter((w) => w.weekday === d.getDay())) {
      const start = new Date(d),
        end = new Date(d);
      const [h, m] = w.start.split(":").map(Number),
        [eh, em] = w.end.split(":").map(Number);
      start.setHours(h, m, 0, 0);
      end.setHours(eh, em, 0, 0);
      if (
        end.getTime() <= playLimit(s, c) &&
        !s.exceptions.some(
          (x) =>
            x.playerId === s.actor.playerId &&
            x.from <= end.toLocaleDateString("en-CA") &&
            x.to >= start.toLocaleDateString("en-CA"),
        )
      )
        suggestions.push({
          start: start.toISOString(),
          end: end.toISOString(),
        });
    }
  }
  return suggestions.length ? (
    <details>
      <summary className="link" style={{ cursor: "pointer" }}>
        Usar a disponibilidade semanal
      </summary>
      <small>
        Fuso do dispositivo: {Intl.DateTimeFormat().resolvedOptions().timeZone}
      </small>
      <div className="compatible space-top">
        {suggestions.slice(0, 8).map((x) => (
          <button
            className="small"
            key={x.start}
            disabled={busy}
            onClick={() =>
              run(
                { type: "slot.add", challengeId: c._id, ...x },
                "Horário proposto.",
              )
            }
          >
            {fmtDate(x.start)} · {fmtTime(x.start)}
          </button>
        ))}
      </div>
    </details>
  ) : null;
}
function AdminChallenge(a: Actions & { c: Challenge }) {
  const { s, run, c, busy } = a;
  const [assign, setAssign] = useState(false);
  const context = useSearchParams();
  const returnWeek = context.get("week");
  const backQuery = new URLSearchParams({
    tab: "week",
    week: returnWeek ?? "",
    division: context.get("division") ?? c.divisionId,
    task: context.get("task") === "schedule" ? "schedule" : "manage",
  });
  return (
    <div
      id="admin-match-management"
      className="stack"
      style={{ scrollMarginTop: 90 }}
    >
      {returnWeek && (
        <Link className="button" href={`/admin?${backQuery}`}>
          ← Voltar à gestão da semana
        </Link>
      )}
      <Section title="Intervenção administrativa">
        <AdminMatchActions {...a} c={c} />
        {["pending", "accepted"].includes(c.status) && !c.titleFight && (
          <button className="wide space-top" onClick={() => setAssign(true)}>
            <Sword size={14} />
            <Shield size={14} />
            Atribuir ataque / defesa
          </button>
        )}
        <div className="stack">
          <p style={{ fontSize: 12 }}>
            Cada intervenção fica registada no histórico.
          </p>
          {c.status === "completed" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await run(
                  {
                    type: "admin.result.correct",
                    challengeId: c._id,
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                    setScores: setScoresFromForm(e.currentTarget),
                  },
                  "Resultado corrigido. O ranking é reconciliado quando não existem alterações posteriores. Revê os avisos de classificação.",
                );
              }}
            >
              <label>
                Corrigir vencedor
                <select name="winnerId" defaultValue={c.winnerId}>
                  {[c.challengerId, c.defenderId].map((pid) => (
                    <option value={pid} key={pid}>
                      {challengeTeamName(c, pid, s.players)}
                    </option>
                  ))}
                </select>
              </label>
              <SetScoreFields challenge={c} />
              <label>
                Motivo da correção
                <textarea name="note" required minLength={3} />
              </label>
              <p style={{ fontSize: 12 }}>
                As estatísticas e a troca de posições são corrigidas quando é
                seguro. Se existirem alterações posteriores, o ranking fica
                assinalado para revisão administrativa.
              </p>
              <button disabled={busy}>Guardar correção</button>
            </form>
          )}
          {c.status !== "completed" && (
            <>
              <form
                aria-label="Registar resultado com sets"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await run(
                    {
                      type: "admin.resolve",
                      challengeId: c._id,
                      action: "winner",
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                      setScores: setScoresFromForm(e.currentTarget),
                    },
                    "Resultado registado com sets.",
                  );
                }}
              >
                <h3>Registar resultado com sets</h3>
                <label>
                  Vencedor pelo resultado
                  <select name="winnerId" required defaultValue="">
                    <option value="" disabled>
                      Escolher vencedor
                    </option>
                    {[c.challengerId, c.defenderId].map((pid) => (
                      <option value={pid} key={pid}>
                        {challengeTeamName(c, pid, s.players)}
                      </option>
                    ))}
                  </select>
                </label>
                <SetScoreFields challenge={c} />
                <p>O vencedor deve corresponder aos sets introduzidos.</p>
                <button
                  disabled={busy || terminal.has(c.status)}
                  className="primary"
                >
                  Guardar resultado com sets
                </button>
              </form>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await run(
                    {
                      type: "admin.result.setWinner",
                      challengeId: c._id,
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    },
                    "Resultado resolvido.",
                  );
                }}
              >
                <h3>Definir vencedor sem resultado</h3>
                <label>
                  Declarar vencedor
                  <select
                    id={"winner-" + c._id}
                    aria-label="Declarar vencedor"
                    name="winnerId"
                    required
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Escolher vencedor
                    </option>
                    {[c.challengerId, c.defenderId].map((pid) => (
                      <option value={pid} key={pid}>
                        {challengeTeamName(c, pid, s.players)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Motivo da definição do vencedor
                  <textarea
                    name="reason"
                    required
                    minLength={3}
                    maxLength={2000}
                  />
                </label>
                <p>
                  Define o vencedor sem introduzir sets, mesmo que o jogo ainda
                  não esteja marcado.
                </p>
                <button
                  disabled={busy || terminal.has(c.status)}
                  className="primary"
                >
                  Confirmar vencedor
                </button>
              </form>
              <div className="row wrap">
                {[
                  ["extend", "Prolongar prazo"],
                  ["replay", "Repetir jogo"],
                  ["void", "Anular jogo"],
                ].map(([action, label]) => (
                  <button
                    key={action}
                    className="small"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(`${label}?`))
                        void run(
                          { type: "admin.resolve", challengeId: c._id, action },
                          "Desafio atualizado.",
                        );
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
          {c.status === "pending" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                await run(
                  {
                    type: "admin.schedule",
                    challengeId: c._id,
                    start: new Date(String(f.get("start"))).toISOString(),
                    courtId: f.get("courtId"),
                    minutes: Number(f.get("minutes")),
                  },
                  "Horário proposto pelo clube. A aguardar confirmações.",
                );
              }}
            >
              <h3>Reserva manual</h3>
              <label>
                Data e hora
                <input type="datetime-local" name="start" required />
              </label>
              <label>
                Campo
                <select name="courtId">
                  {s.courts
                    .filter((c) => c.active)
                    .map((x) => (
                      <option key={x._id} value={x._id}>
                        {x.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Duração · minutos
                <input
                  name="minutes"
                  type="number"
                  min={15}
                  max={240}
                  defaultValue={c.durationMinutes}
                />
              </label>
              <button disabled={busy}>Propor horário pelo clube</button>
            </form>
          )}
        </div>
      </Section>
      {assign && <AssignmentDialog {...a} close={() => setAssign(false)} />}
    </div>
  );
}
function Games(a: Actions) {
  const { s } = a;
  const [all, setAll] = useState(true);
  const [division, setDivision] = useState("all");
  const myDivision = s.players.find(
    (p) => p._id === s.actor.playerId,
  )?.divisionId;
  const previousMyDivision = useRef(myDivision);
  useEffect(() => {
    const previous = previousMyDivision.current;
    previousMyDivision.current = myDivision;
    if (previous === myDivision) return;
    setDivision((current) =>
      current === previous && myDivision ? myDivision : current,
    );
  }, [myDivision]);
  const [selectedWeek, setWeek] = useState(() =>
    initialAgendaWeek(s.challenges),
  );
  const week = seasonWeek(s, selectedWeek);
  const games = s.challenges
    .filter(
      (c) =>
        (c.scheduledAt || c.scheduleProposal) &&
        clubWeek(matchStart(c) ?? c.createdAt).start === week &&
        (all || involves(c, s.actor.playerId, s.players)) &&
        (division === "all" || c.divisionId === division) &&
        !["cancelled", "refused", "expired"].includes(c.status),
    )
    .sort(matchOrder());
  return (
    <>
      <Heading
        eyebrow="DENTRO DO CAMPO"
        title="Agenda de jogos"
        description="Todos os detalhes para chegares preparado ao próximo jogo."
        right={
          <a className="button" href={`/api/calendar?week=${week}`}>
            <Download size={14} />
            Calendário
          </a>
        }
      />
      {s.actor.role === "admin" && (
        <Section title="Disponibilidade dos campos">
          <CourtAvailability
            isAdmin={s.actor.role === "admin"}
            revision={JSON.stringify([s.courts, s.matches])}
          />
        </Section>
      )}
      <WeekNavigation
        week={week}
        onChange={setWeek}
        minWeek={firstCompetitionWeek(s)}
      />
      <div className="games-controls">
        <div
          className="tabs games-scopes"
          role="group"
          aria-label="Mostrar jogos"
        >
          {s.actor.role !== "spectator" && (
            <button
              className={!all ? "active" : ""}
              aria-pressed={!all}
              onClick={() => {
                setAll(false);
                setDivision("all");
              }}
            >
              Meus jogos
            </button>
          )}
          {myDivision && s.actor.role !== "spectator" && (
            <button
              className={all && division === myDivision ? "active" : ""}
              aria-pressed={all && division === myDivision}
              onClick={() => {
                setAll(true);
                setDivision(myDivision);
              }}
            >
              Minha liga
            </button>
          )}
          <button
            className={all && division !== myDivision ? "active" : ""}
            aria-pressed={all && division !== myDivision}
            onClick={() => {
              setAll(true);
              setDivision("all");
            }}
          >
            Jogos da liga
          </button>
        </div>
        <div
          className="tabs games-divisions"
          role="group"
          aria-label="Liga dos jogos"
        >
          {s.divisions.map((d) => (
            <button
              key={d._id}
              className={division === d._id ? "active" : ""}
              aria-pressed={division === d._id}
              onClick={() => {
                setDivision(d._id);
                setAll(true);
              }}
            >
              {d.name}
            </button>
          ))}
        </div>
      </div>
      {games.length ? (
        <div className="challenge-grid">
          {games.map((c) => (
            <div key={c._id}>
              <ChallengeCard s={s} c={c} />
              <AdminEntrySongs s={s} c={c} />
              <AdminMatchActions {...a} c={c} />
              {s.actor.role === "admin" && <AdminResultButton {...a} c={c} />}
            </div>
          ))}
        </div>
      ) : (
        <Section title="Próximos jogos">
          <Empty
            text={
              all
                ? division !== "all"
                  ? "Não existem jogos desta liga marcados para esta semana. Consulta outra liga ou semana."
                  : "Não existem jogos marcados para esta semana. Consulta as outras semanas na agenda."
                : "A tua dupla não tem jogos marcados nesta semana. Consulta Jogos da liga para ver os outros confrontos."
            }
          />
        </Section>
      )}
    </>
  );
}
function Notifications({ s, run, busy }: Actions) {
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

async function uploadPhoto(file: File) {
  const form = new FormData();
  form.set("photo", file);
  return (await request("/api/photos/upload", form)).url as string;
}
const weekdays = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];
function SpectatorProfile({ s, run, busy, notify }: Actions) {
  const p = s.players.find((p) => p._id === s.actor.playerId)!;
  const [photo, setPhoto] = useState(p.photo);
  return (
    <>
      <Heading
        eyebrow="O TEU PERFIL"
        title="Espetador"
        description="Acompanha a liga e participa nas apostas."
      />
      <Section title="Dados pessoais">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await run(
              {
                type: "profile.save",
                ...Object.fromEntries(new FormData(e.currentTarget)),
                partner: p.partner,
                photo,
              },
              "Perfil atualizado.",
            );
          }}
        >
          <Avatar p={{ ...p, photo }} large />
          <label>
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
          <label>
            Nome
            <input name="name" defaultValue={p.name} minLength={2} required />
          </label>
          <label>
            Email
            <input value={p.email} readOnly />
          </label>
          <label>
            Telefone
            <input name="phone" defaultValue={p.phone} maxLength={40} />
          </label>
          <button className="primary" disabled={busy}>
            Guardar perfil
          </button>
        </form>
      </Section>
      <Section title="Notificações no telemóvel">
        <PushNotificationSettings userId={s.actor.userId} />
      </Section>
      <Section title="Email e WhatsApp">
        <NotificationSettings
          key={JSON.stringify([p.phone, p.notificationPreferences])}
          player={p}
          leagueEmailsEnabled={s.settings[0]?.leagueEmailsEnabled === true}
          busy={busy}
          save={(input) => run(input, "Preferências de alertas guardadas.")}
        />
      </Section>
      <ThemeButton />
    </>
  );
}

const profileTabs = [
  ["dados", "Dados"],
  ["cromo", "Cromo"],
  ["alertas", "Alertas"],
  ["horarios", "Horários"],
  ["conta", "Conta"],
] as const;
function Profile(a: Actions) {
  const { s, run, busy, notify } = a,
    p = s.players.find((p) => p._id === s.actor.playerId)!,
    [photo, setPhoto] = useState(p.photo),
    [windows, setWindows] = useState(
      s.availability
        .filter((w) => w.playerId === p._id)
        .map(({ weekday, start, end }) => ({ weekday, start, end })),
    );
  const [tab, setTab] = useState("dados");
  useEffect(() => {
    const id = location.hash.slice(1);
    if (profileTabs.some(([name]) => name === id)) setTab(id);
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
        {profileTabs.map(([id, label]) => (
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
          {(s.actor.role === "admin" ||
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
function PlayerHistory({ s, p }: { s: View; p: Player }) {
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

function Admin(a: Actions) {
  const { s } = a;
  const searchParams = useSearchParams(),
    router = useRouter();
  const requestedTab = searchParams.get("tab") ?? "summary";
  const tab = adminTabs.has(requestedTab) ? requestedTab : "summary";
  const [playersStatus, setPlayersStatus] = useState("approved");
  const [monitoredLeague, setMonitoredLeague] = useState<LeagueType>(() => {
    const active = s.seasons.find(
      (season) => season.status === "active",
    )?.leagueType;
    return active === "women" ? "women" : "men";
  });
  useEffect(() => {
    try {
      const stored = localStorage.getItem("fightclub:admin:monitored-league");
      if (stored === "men" || stored === "women") {
        setMonitoredLeague(stored);
        if (!document.cookie.includes(`${LEAGUE_COOKIE}=${stored}`))
          chooseMonitoredLeague(stored);
      }
    } catch {}
  }, []);
  function chooseMonitoredLeague(value: LeagueType) {
    setMonitoredLeague(value);
    try {
      localStorage.setItem("fightclub:admin:monitored-league", value);
    } catch {}
    document.cookie = `${LEAGUE_COOKIE}=${value}; path=/; max-age=31536000; SameSite=Lax`;
    void a.refresh();
  }
  useEffect(() => {
    if (tab !== "players") setPlayersStatus("approved");
  }, [tab]);
  const setTab = (value: string) =>
    router.replace(`/admin?tab=${encodeURIComponent(value)}`, {
      scroll: false,
    });
  const clubPending = s.challenges.filter(
    (c) =>
      c.status === "schedule_pending" &&
      c.scheduleProposal?.challengerConfirmed &&
      c.scheduleProposal?.defenderConfirmed,
  );
  return (
    <>
      <h1 className="sr-only">Painel do administrador</h1>
      <div
        className="league-monitor"
        role="group"
        aria-label="Liga a monitorizar"
      >
        {(["men", "women"] as const).map((value) => (
          <button
            type="button"
            key={value}
            className={monitoredLeague === value ? "primary" : ""}
            aria-pressed={monitoredLeague === value}
            onClick={() => chooseMonitoredLeague(value)}
          >
            {value === "men" ? "Masculina" : "Feminina"}
          </button>
        ))}
      </div>
      {monitoredLeague === "women" && !hasWomenDivisions(s) && (
        <div className="panel stack">
          <p>
            A liga feminina ainda não tem divisões. Cria Ouro, Prata e Bronze
            femininas e depois uma época da liga feminina em Épocas.
          </p>
          <button
            className="primary"
            disabled={a.busy}
            onClick={() =>
              void a.run(
                { type: "admin.division.women.create" },
                "Divisões femininas criadas.",
              )
            }
          >
            Criar divisões femininas
          </button>
        </div>
      )}
      {tab === "turnover" ? (
        <AdminRoundTransition
          key={`${searchParams.get("division")}:${searchParams.get("week")}`}
          s={s}
          run={a.run}
          busy={a.busy}
          divisionId={searchParams.get("division") ?? ""}
          weekStart={searchParams.get("week") ?? ""}
          seasonId={searchParams.get("season") ?? ""}
        />
      ) : tab === "summary" ? (
        <AdminOverview
          state={s}
          league={monitoredLeague}
          onSelect={setTab}
          onRegistrations={() => {
            setPlayersStatus("pending");
            setTab("players");
          }}
        />
      ) : tab === "changelog" ? (
        <AdminChangelog />
      ) : tab === "approvals" ? (
        <Section title="Campos por confirmar">
          <p>
            Abre o jogo para consultar a disponibilidade diária e confirmar o
            campo.
          </p>
          <div className="challenge-grid">
            {clubPending.map((c) => (
              <ChallengeCard s={s} c={c} key={c._id} />
            ))}
          </div>
          {!clubPending.length && <Empty text="Não há campos por confirmar." />}
        </Section>
      ) : tab === "album" ? (
        <StickerAlbum revision={s} queryKey={searchParams.toString()} />
      ) : tab === "sponsors" ? (
        <AdminSponsors state={s} run={a.run} busy={a.busy} />
      ) : tab === "gamification" ? (
        <AdminGamification
          state={s}
          run={a.run}
          busy={a.busy}
          refresh={a.refresh}
          onOpenAlbum={() => setTab("album")}
        />
      ) : tab === "voting" ? (
        <AdminMatchVoting
          state={s}
          run={a.run}
          busy={a.busy}
          connection={a.chatConnection}
        />
      ) : tab === "photos" ? (
        <AdminClubPhotos
          state={s}
          run={a.run}
          busy={a.busy}
          refresh={a.refresh}
        />
      ) : tab === "coins" ? (
        <AdminCoins state={s} run={a.run} busy={a.busy} />
      ) : tab === "notes" ? (
        <AdminNotes state={s} run={a.run} busy={a.busy} />
      ) : tab === "engagement" ? (
        <div className="stack">
          <AdminPlayerCards revision={s} />
          <EngagementAdmin revision={s} />
        </div>
      ) : tab === "placement" ? (
        <AdminPlacement state={s} run={a.run} busy={a.busy} />
      ) : tab === "simulation" ? (
        <AdminSimulation state={s} run={a.run} busy={a.busy} />
      ) : tab === "matchmaking" ? (
        <CompetitionMatchmaking s={s} run={a.run} busy={a.busy} />
      ) : tab === "payments" ? (
        <AdminPayments s={s} run={a.run} busy={a.busy} />
      ) : tab === "partners" ? (
        <AdminPartners {...a} />
      ) : tab === "week" ? (
        <AdminWeekWorkspace
          s={s}
          busy={a.busy}
          renderRoles={(week, division) => (
            <WeeklyRoles
              key={`${week}:${division}`}
              s={s}
              run={a.run}
              busy={a.busy}
              initialWeek={week}
              initialDivision={division}
              lockedContext
            />
          )}
          renderMatchmaking={(week, division) => (
            <AdminDivisionMatchmaking
              {...a}
              key={`${week}:${division}`}
              context={{ week, division }}
            />
          )}
        />
      ) : tab === "weekly" ? (
        <div className="stack">
          {searchParams.get("returnDivision") && (
            <Link
              className="button"
              href={`/admin?tab=week&task=roles&week=${encodeURIComponent(searchParams.get("week") ?? "")}&division=${encodeURIComponent(searchParams.get("returnDivision") ?? "")}`}
            >
              ← Voltar à gestão da semana
            </Link>
          )}
          <WeeklyRoles
            key={`${searchParams.get("week")}:${searchParams.get("division")}`}
            s={s}
            run={a.run}
            busy={a.busy}
            initialWeek={searchParams.get("week") ?? undefined}
            initialDivision={searchParams.get("division") ?? undefined}
          />
        </div>
      ) : tab === "registration" ? (
        <AdminRegistration {...a} league={monitoredLeague} />
      ) : tab === "players" ? (
        <AdminPlayers
          {...a}
          league={monitoredLeague}
          initialRegistrationFilter={
            searchParams.get("registration") ?? playersStatus
          }
          initialSearch={searchParams.get("q") ?? ""}
        />
      ) : tab === "rankings" ? (
        <AdminTeamRanking s={s} run={a.run} busy={a.busy} />
      ) : tab === "challenges" ? (
        <AdminChallenges {...a} />
      ) : tab === "games" ? (
        <Games {...a} />
      ) : tab === "results" ? (
        <AdminResults {...a} />
      ) : tab === "posters" ? (
        <MatchdayGenerator
          key={`${searchParams.get("mode")}:${searchParams.get("division")}`}
          s={s}
          initialMode={
            searchParams.get("mode") === "title_results"
              ? "title_results"
              : searchParams.get("mode") === "title"
                ? "title"
                : "fixtures"
          }
          initialDivision={searchParams.get("division") ?? "all"}
        />
      ) : tab === "rules" ? (
        <Rules {...a} />
      ) : tab === "courts" ? (
        <Courts {...a} />
      ) : (
        <Section title="Registo de atividade">
          <DataRows
            data={s.audit
              .slice()
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))}
            searchText={(x) =>
              `${x.action} ${x.details} ${s.players.find((p) => p.userId === x.userId)?.name ?? x.userId} ${fmtDate(x.createdAt)}`
            }
            label="atividade"
          >
            {(rows) => (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Ação</th>
                      <th>Autor</th>
                      <th>Detalhes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((x) => (
                      <tr key={x._id}>
                        <td>
                          {fmtDate(x.createdAt)} {fmtTime(x.createdAt)}
                        </td>
                        <td>{x.action}</td>
                        <td>
                          {s.players.find((p) => p.userId === x.userId)?.name ??
                            x.userId.slice(0, 12)}
                        </td>
                        <td
                          style={{
                            whiteSpace: "normal",
                            minWidth: 250,
                            maxWidth: 450,
                            overflowWrap: "anywhere",
                          }}
                        >
                          {x.details}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DataRows>
          {!s.audit.length && (
            <Empty text="As ações administrativas vão aparecer aqui." />
          )}
        </Section>
      )}
    </>
  );
}
function AdminMatchActions(a: Actions & { c: Challenge }) {
  const { s, c, run, busy, notify } = a;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [postponing, setPostponing] = useState(false);
  const [leaveUnscheduled, setLeaveUnscheduled] = useState(false);
  const [expectedScheduleState, setExpectedScheduleState] = useState("");
  const [deleting, setDeleting] = useState(false);
  if (s.actor.role !== "admin") return null;
  const direct = c.status === "accepted" || c.status === "schedule_pending";
  const editable = [
    "accepted",
    "scheduled",
    "schedule_pending",
    "completed",
  ].includes(c.status);
  const start = c.scheduleProposal?.start ?? c.scheduledAt;
  const localStart = start
    ? new Date(Date.parse(start) - new Date(start).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
  return (
    <div className="stack space-top">
      <CourtPaymentDetails s={s} c={c} run={run} busy={busy} />
      {editable && (
        <button
          className={direct ? "primary" : undefined}
          disabled={busy}
          onClick={() => {
            setExpectedScheduleState(
              JSON.stringify([
                c.status,
                c.scheduledAt ?? null,
                c.scheduleProposal?._id ?? null,
              ]),
            );
            setEditing(true);
          }}
        >
          {direct ? "Marcar e confirmar jogo" : "Editar jogo"}
        </button>
      )}
      {c.status === "scheduled" && (
        <button
          className="secondary"
          disabled={busy}
          onClick={() => {
            setExpectedScheduleState(
              JSON.stringify([
                c.status,
                c.scheduledAt ?? null,
                c.scheduleProposal?._id ?? null,
              ]),
            );
            setLeaveUnscheduled(false);
            setPostponing(true);
          }}
        >
          Adiar jogo
        </button>
      )}
      <button
        className="danger"
        disabled={busy}
        onClick={() => setDeleting(true)}
      >
        Eliminar jogo
      </button>
      {deleting && (
        <Modal
          title={`Eliminar jogo #${c.number}`}
          close={() => setDeleting(false)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const result = await run(
                {
                  type: "admin.match.delete",
                  challengeId: c._id,
                  note: data.get("note"),
                },
                "",
              );
              if (!result) return;
              setDeleting(false);
              notify(
                result.rankingReview || result.championReview
                  ? "Jogo eliminado e estatísticas corrigidas. Revê o ranking e o campeão: a reposição automática não foi possível."
                  : "Jogo e dados associados eliminados. Estatísticas e classificação atualizadas.",
              );
              if (location.pathname === `/desafios/${c._id}`)
                router.replace("/jogos");
            }}
          >
            <p>
              <strong>
                {challengeTeamName(c, c.challengerId, s.players)} vs{" "}
                {challengeTeamName(c, c.defenderId, s.players)}
              </strong>
            </p>
            <p>
              Esta ação elimina o desafio, a reserva, o resultado, as
              disponibilidades do desafio, as mensagens e as notificações
              associadas. Fica apenas o registo administrativo da eliminação.
            </p>
            {c.status === "completed" && (
              <p>
                As vitórias e derrotas são corrigidas. O ranking e o campeão são
                repostos quando não existem alterações posteriores; caso
                contrário, precisas de os rever.
              </p>
            )}
            <label>
              Motivo da eliminação
              <textarea name="note" minLength={3} maxLength={2000} required />
            </label>
            <label className="check">
              <input type="checkbox" required />
              Confirmo a eliminação definitiva deste jogo e dos dados
              associados.
            </label>
            <button className="danger" disabled={busy}>
              Eliminar definitivamente
            </button>
          </form>
        </Modal>
      )}
      {editing && (
        <Modal
          title={direct ? "Marcar e confirmar jogo" : "Editar jogo"}
          close={() => setEditing(false)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const result = await run(
                {
                  type: "admin.match.update",
                  challengeId: c._id,
                  expectedScheduleState,
                  start: new Date(String(data.get("start"))).toISOString(),
                  courtId: data.get("courtId"),
                  minutes: Number(data.get("minutes")),
                  note: data.get("note"),
                },
                direct
                  ? "Jogo marcado e confirmado pelo clube. As duas duplas foram notificadas."
                  : "Jogo atualizado. As duas duplas foram notificadas.",
              );
              if (result) setEditing(false);
            }}
          >
            <p>
              {direct
                ? "Define o dia, a hora e o campo. O clube marca e confirma o jogo diretamente, mesmo sem propostas ou confirmações dos jogadores. Todos os membros das duas duplas são notificados."
                : "O clube confirma a alteração diretamente e avisa os membros das duas duplas."}
            </p>
            <label>
              Data e hora
              <input
                name="start"
                type="datetime-local"
                defaultValue={localStart}
                required
              />
            </label>
            <small>
              Fuso horário: {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </small>
            <label>
              Campo
              <select
                name="courtId"
                defaultValue={c.scheduleProposal?.courtId ?? c.courtId}
                required
              >
                {s.courts
                  .filter((court) => court.active)
                  .map((court) => (
                    <option key={court._id} value={court._id}>
                      {court.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Duração · minutos
              <input
                name="minutes"
                type="number"
                min={15}
                max={240}
                defaultValue={c.scheduleProposal?.minutes ?? c.durationMinutes}
                required
              />
            </label>
            <label>
              {direct ? "Nota da marcação" : "Motivo da alteração"}
              <textarea
                name="note"
                defaultValue={direct ? "Marcação direta pelo clube." : ""}
                minLength={3}
                maxLength={2000}
                required
              />
            </label>
            <button className="primary" disabled={busy}>
              {direct
                ? "Confirmar marcação e notificar duplas"
                : "Guardar alterações"}
            </button>
          </form>
        </Modal>
      )}
      {postponing && (
        <Modal
          title={`Adiar jogo #${c.number}`}
          close={() => setPostponing(false)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const result = await run(
                {
                  type: "admin.match.update",
                  challengeId: c._id,
                  expectedScheduleState,
                  postpone: true,
                  ...(leaveUnscheduled
                    ? { unschedule: true }
                    : {
                        start: new Date(
                          String(data.get("start")),
                        ).toISOString(),
                        courtId: data.get("courtId"),
                        minutes: Number(data.get("minutes")),
                      }),
                  note: data.get("note"),
                },
                leaveUnscheduled
                  ? "Jogo adiado e deixado por marcar. As duas duplas foram notificadas."
                  : "Jogo adiado para um novo horário. As duas duplas foram notificadas.",
              );
              if (result) setPostponing(false);
            }}
          >
            <p>
              O jogo mantém a jornada original. Escolhe se queres adicionar um
              novo horário ou deixá-lo por marcar.
            </p>
            <label className="check">
              <input
                type="radio"
                name="postponeMode"
                value="reschedule"
                checked={!leaveUnscheduled}
                onChange={() => setLeaveUnscheduled(false)}
              />
              Adicionar novo horário
            </label>
            <label className="check">
              <input
                type="radio"
                name="postponeMode"
                value="unscheduled"
                checked={leaveUnscheduled}
                onChange={() => setLeaveUnscheduled(true)}
              />
              Deixar por marcar
            </label>
            {leaveUnscheduled ? (
              <p className="inset">
                O jogo fica sem dia, hora ou campo e volta para Jogos por marcar
                no Resumo. As duas duplas são notificadas.
              </p>
            ) : (
              <>
                <label>
                  Data e hora
                  <input
                    name="start"
                    type="datetime-local"
                    defaultValue={localStart}
                    required
                  />
                </label>
                <small>
                  Fuso horário:{" "}
                  {Intl.DateTimeFormat().resolvedOptions().timeZone}
                </small>
                <label>
                  Campo
                  <select
                    name="courtId"
                    defaultValue={c.scheduleProposal?.courtId ?? c.courtId}
                    required
                  >
                    {s.courts
                      .filter((court) => court.active)
                      .map((court) => (
                        <option key={court._id} value={court._id}>
                          {court.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Duração · minutos
                  <input
                    name="minutes"
                    type="number"
                    min={15}
                    max={240}
                    defaultValue={
                      c.scheduleProposal?.minutes ?? c.durationMinutes
                    }
                    required
                  />
                </label>
              </>
            )}
            <label>
              Motivo do adiamento
              <textarea name="note" minLength={3} maxLength={2000} required />
            </label>
            <button className="primary" disabled={busy}>
              {leaveUnscheduled
                ? "Adiar e deixar por marcar"
                : "Adiar e marcar novo horário"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
function AdminResultButton(a: Actions & { c: Challenge }) {
  const { s, c, busy, run } = a;
  const [open, setOpen] = useState(false);
  const [winnerOpen, setWinnerOpen] = useState(false);
  if (s.actor.role !== "admin") return null;
  const completed = c.status === "completed";
  const rankingReview = s.results.find(
    (r) => r.challengeId === c._id,
  )?.rankingReviewRequired;
  const ready = canRecordOfficialResult(c);
  return (
    <div className="stack space-top">
      <LiveMatchScoreEditor s={s} c={c} run={run} busy={busy} />
      {rankingReview && (
        <p className="error" role="alert">
          O resultado foi corrigido. O ranking precisa de revisão administrativa
          porque existem alterações posteriores ou não é possível reconstruir a
          troca em segurança.
        </p>
      )}
      <button
        className="primary"
        disabled={busy || (!completed && !ready)}
        onClick={() => setOpen(true)}
      >
        <Trophy size={15} />
        {completed ? "Corrigir resultado" : "Registar resultado"}
      </button>
      {!completed && (
        <button
          className="secondary"
          disabled={busy || completed}
          onClick={() => setWinnerOpen(true)}
        >
          <Trophy size={15} />
          Definir vencedor sem resultado
        </button>
      )}
      {!completed && !ready && (
        <small>
          O registo de resultado por sets fica disponível a partir do início do
          jogo
          {c.scheduledAt
            ? ` · ${fmtDate(c.scheduledAt)} às ${fmtTime(c.scheduledAt)}`
            : ""}
          .
        </small>
      )}
      {open && (
        <Modal
          title={completed ? "Corrigir resultado" : "Registar resultado"}
          close={() => setOpen(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              if (
                await run(
                  {
                    type: completed
                      ? "admin.result.correct"
                      : "admin.result.record",
                    challengeId: c._id,
                    ...fields,
                    setScores: setScoresFromForm(e.currentTarget),
                  },
                  completed
                    ? "Resultado corrigido. O ranking é reconciliado quando não existem alterações posteriores. Revê os avisos de classificação."
                    : "Resultado registado. Estatísticas e ranking atualizados.",
                )
              )
                setOpen(false);
            }}
          >
            <p>
              {challengeTeamName(c, c.challengerId, s.players)} vs{" "}
              {challengeTeamName(c, c.defenderId, s.players)}
            </p>
            <label>
              Quem venceu?
              <select
                name="winnerId"
                required
                defaultValue={completed ? c.winnerId : (c.winnerId ?? "")}
              >
                <option value="" disabled>
                  Escolher vencedor
                </option>
                {[c.challengerId, c.defenderId].map((pid) => (
                  <option key={pid} value={pid}>
                    {challengeTeamName(c, pid, s.players)}
                  </option>
                ))}
              </select>
            </label>
            <SetScoreFields challenge={c} />
            {completed ? (
              <>
                <label>
                  Motivo da correção
                  <textarea
                    name="note"
                    required
                    minLength={3}
                    maxLength={2000}
                  />
                </label>
                <p>
                  As estatísticas e a troca de posições são corrigidas quando é
                  seguro. Alterações posteriores são preservadas e ficam
                  assinaladas para revisão.
                </p>
              </>
            ) : (
              <p>
                Uma vitória é uma vitória. Ao guardar, o ranking, as
                estatísticas e o histórico são atualizados automaticamente. Os
                sets não atribuem pontos.
              </p>
            )}
            <button className="primary" disabled={busy}>
              {completed
                ? "Guardar correção"
                : "Guardar resultado e atualizar ranking"}
            </button>
          </form>
        </Modal>
      )}
      {winnerOpen && (
        <Modal
          title="Definir vencedor sem resultado"
          close={() => setWinnerOpen(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              if (
                await run(
                  {
                    type: "admin.result.setWinner",
                    challengeId: c._id,
                    ...fields,
                  },
                  "Vencedor definido sem resultado. Estatísticas e ranking atualizados.",
                )
              )
                setWinnerOpen(false);
            }}
          >
            <p>
              {challengeTeamName(c, c.challengerId, s.players)} vs{" "}
              {challengeTeamName(c, c.defenderId, s.players)}
            </p>
            <label>
              Quem venceu?
              <select name="winnerId" required>
                <option value="" disabled>
                  Escolher vencedor
                </option>
                {[c.challengerId, c.defenderId].map((pid) => (
                  <option key={pid} value={pid}>
                    {challengeTeamName(c, pid, s.players)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Motivo (obrigatório, mínimo 3 caracteres)
              <textarea
                name="reason"
                required
                minLength={3}
                maxLength={2000}
                placeholder="Ex: W.O. por não comparência, desistência declarada, etc."
              />
            </label>
            <p className="muted" style={{ fontSize: 12 }}>
              O vencedor será registado sem sets nem pontuação. O ranking,
              estatísticas e histórico são atualizados automaticamente.
            </p>
            <button className="primary" disabled={busy}>
              Definir vencedor e atualizar ranking
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
function AdminRegistration(a: Actions & { league: LeagueType }) {
  const { s, run, busy, notify, league } = a;
  const [link, setLink] = useState("");
  const [inviteLeague, setInviteLeague] = useState<LeagueType>(league);
  useEffect(() => setInviteLeague(league), [league]);
  return (
    <Section title="Inscrições pelo grupo de WhatsApp">
      <div className="stack">
        <p>
          Cria um link para a liga que estás a monitorizar e partilha-o com quem
          queres inscrever. O convite identifica a liga e valida a inscrição,
          mas a divisão e a aprovação continuam a ser atribuídas pelo clube.
          Quem se inscreve diretamente no site fica também à espera de
          aprovação.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const result = await run(
              {
                type: "admin.registration.create",
                label: f.get("label"),
                expiryDays: Number(f.get("days")),
                maxUses: Number(f.get("uses")),
                leagueType: f.get("leagueType") ?? inviteLeague,
              },
              "Link de inscrição criado.",
            );
            if (result?.token)
              setLink(`${location.origin}/inscricao?invite=${result.token}`);
          }}
        >
          <label>
            Nome do convite
            <input
              name="label"
              required
              minLength={2}
              maxLength={150}
              defaultValue="Grupo Fight Club"
            />
          </label>
          <label>
            Liga do convite
            <select
              name="leagueType"
              value={inviteLeague}
              onChange={(event) =>
                setInviteLeague(event.target.value as LeagueType)
              }
            >
              <option value="men">Masculina</option>
              <option value="women">Feminina</option>
            </select>
            <small>
              O link abre a arena desta liga e associa as novas inscrições à
              mesma liga.
            </small>
          </label>
          <div className="form-grid">
            <label>
              Validade · dias
              <input
                name="days"
                type="number"
                min={1}
                max={90}
                defaultValue={7}
                required
              />
            </label>
            <label>
              Máximo de inscrições
              <input
                name="uses"
                type="number"
                min={1}
                max={500}
                defaultValue={50}
                required
              />
            </label>
          </div>
          <button className="primary" disabled={busy}>
            Criar link de inscrição
          </button>
        </form>
        {link && (
          <div className="inset stack">
            <label>
              Link para partilhar
              <input
                readOnly
                value={link}
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
            <a
              className="button"
              href={`https://wa.me/?text=${encodeURIComponent(`Inscreve-te na Fight Club Padel League do Neiva Padel Club: ${link}`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir WhatsApp para partilhar
            </a>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    `Inscreve-te na Fight Club Padel League do Neiva Padel Club: ${link}`,
                  );
                  notify("Mensagem copiada. Cola-a no grupo de WhatsApp.");
                } catch {
                  notify("Seleciona e copia o link apresentado.");
                }
              }}
            >
              Copiar mensagem para WhatsApp
            </button>
            <small>
              Copia o link agora. O segredo é guardado apenas como hash e não
              pode ser recuperado mais tarde.
            </small>
          </div>
        )}
        <h3>Convites criados</h3>
        {s.registrationLinks.map((x) => (
          <div className="inset row between wrap" key={x._id}>
            <div>
              <strong>{x.label}</strong>
              <p>
                {leagueLabel(x.leagueType)} · {x.uses}/{x.maxUses} inscrições ·
                até {fmtDate(x.expiresAt)} ·{" "}
                {x.active && Date.parse(x.expiresAt) > Date.now()
                  ? "Ativo"
                  : "Encerrado"}
              </p>
            </div>
            <button
              disabled={busy || !x.active}
              onClick={() =>
                run(
                  { type: "admin.registration.revoke", linkId: x._id },
                  "Link desativado.",
                )
              }
            >
              Desativar link
            </button>
          </div>
        ))}
        <p>
          As novas inscrições aparecem em Administração → Jogadores → Pendentes.
          Escolhe a divisão do jogador e aprova ou recusa cada pedido. A
          aprovação só fica disponível depois de a divisão estar atribuída.
        </p>
      </div>
    </Section>
  );
}

function AdminResults(a: Actions) {
  const { s } = a;
  const [filter, setFilter] = useState("pending"),
    [division, setDivision] = useState("all");
  const ready = canRecordOfficialResult;
  const games = s.challenges
    .filter(
      (c) =>
        (division === "all" || c.divisionId === division) &&
        (filter === "pending"
          ? ready(c)
          : filter === "completed"
            ? c.status === "completed"
            : ["scheduled", "result_pending", "disputed", "completed"].includes(
                c.status,
              )),
    )
    .sort(matchOrder());
  return (
    <Section title="Registo de resultados">
      <div className="stack">
        <p>
          Escolhe o jogo e indica o vencedor. Só os administradores podem
          registar ou corrigir resultados; os jogadores consultam o resultado
          final.
        </p>
        <div className="toolbar">
          <div className="tabs">
            {[
              ["pending", "Por registar"],
              ["completed", "Concluídos"],
              ["all", "Todos os jogos"],
            ].map(([v, label]) => (
              <button
                key={v}
                className={filter === v ? "active" : ""}
                onClick={() => setFilter(v)}
              >
                {label}
              </button>
            ))}
          </div>
          <label>
            Divisão dos resultados
            <select
              value={division}
              onChange={(e) => setDivision(e.target.value)}
            >
              <option value="all">Todas as divisões</option>
              {s.divisions.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!games.length && (
          <Empty
            text={
              filter === "pending"
                ? "Não há jogos terminados com resultado por registar."
                : "Não existem jogos com estes filtros."
            }
          />
        )}
        <div className="challenge-grid">
          {games.map((c) => (
            <div className="inset stack" key={c._id}>
              <ChallengeCard s={s} c={c} />
              {c.status === "completed" && (
                <p>
                  <strong>
                    Vencedor:{" "}
                    {s.players.find((p) => p._id === c.winnerId)?.name}
                  </strong>
                  {c.score ? ` · ${c.score}` : ""}
                </p>
              )}
              <AdminResultButton {...a} c={c} />
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

function AdminDivisionMatchmaking(
  a: Actions & { context?: { week: string; division: string } },
) {
  const { s, run, busy } = a;
  const divisions = s.divisions.filter(
    (d) => !usesManagedCompetition(s, d._id),
  );
  const [division, setDivision] = useState(
    a.context?.division ?? divisions[0]?._id ?? "",
  );
  const weeks = manualMatchmakingWeeks(s, Date.now(), division);
  const [week, setWeek] = useState(
    a.context?.week ?? weeks[1] ?? weeks[0] ?? "",
  );
  const [assigning, setAssigning] = useState(false);
  if (
    a.context &&
    (!weeks.includes(week) || !divisions.some((d) => d._id === division))
  )
    return (
      <p className="panel">
        O planeamento manual está disponível para semanas atuais ou futuras das
        divisões semanais.
      </p>
    );
  if (!s.settings[0].weeklyCompetition || !divisions.length || !weeks.length)
    return null;
  const plan = s.weeklyRounds.find((r) => r.weekStart === week)
    ?.manualMatchups?.[division] ?? { version: 0, pairs: [] };
  const draft = plan.pairs.filter(isDraftMatchup);
  const waiting = plan.pairs.filter(isWaitingMatchup);
  const games = s.challenges.filter(
    (c) =>
      c.divisionId === division &&
      !c.competitionRoundId &&
      c.weekStart === week &&
      !["cancelled", "refused", "expired"].includes(c.status),
  );
  const teams = rankingEntries(s.players, division).filter((t) =>
    t.members.every(
      (p) =>
        p.status === "active" &&
        !p.awaitingApproval &&
        !p.registrationRejectedAt,
    ),
  );
  const free = teams.filter(
    (t) =>
      !games.some((c) => involves(c, t.members[0]._id, s.players)) &&
      ![...draft, ...waiting].some((p) =>
        t.members.some(
          (m) => m._id === p.challengerId || m._id === p.defenderId,
        ),
      ),
  );
  const name = (id: string) => teamName(s.players, id);
  return (
    <Section title="Definir jogos por divisão">
      <div className="stack">
        {!a.context && (
          <>
            <label>
              Jornada a definir
              <select
                value={week}
                disabled={busy}
                onChange={(e) => {
                  setWeek(e.target.value);
                  setAssigning(false);
                }}
              >
                {weeks.map((w) => (
                  <option key={w} value={w}>
                    {matchdayWeekLabel(s, w, division)}
                    {w === weeks[0] ? " · atual" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Divisão dos jogos
              <select
                value={division}
                disabled={busy}
                onChange={(e) => {
                  setDivision(e.target.value);
                  setAssigning(false);
                }}
              >
                {divisions.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <p>
          Define apenas os jogos obrigatórios necessários. Ao guardar, o
          adversário fica atribuído e a dupla atacante tem 12 horas para enviar
          o desafio; depois, o jogo é criado automaticamente. As restantes
          duplas continuam a desafiar normalmente.
        </p>
        <small>
          {matchdayWeekLabel(s, week, division)} · {games.length} jogos criados
          · {draft.length} pares por atribuir · {waiting.length} a aguardar
          desafio · {free.length} duplas sem jogo.
        </small>
        <>
          <p>
            O administrador pode escolher quaisquer duas duplas disponíveis,
            independentemente da posição, alcance, título ou papel semanal.
            Mantêm-se as verificações de repetição, composição e jogos já
            atribuídos. Podes lançar o desafio imediatamente e avisar as duas
            duplas, sem esperar as 12 horas. O horário é combinado depois.
          </p>
          <button
            className="primary"
            disabled={busy || free.length < 2}
            onClick={() => setAssigning(true)}
          >
            Definir jogo obrigatório
          </button>
          {!!draft.length && (
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                void run(
                  {
                    type: "admin.week.matchups.publish",
                    weekStart: week,
                    divisionId: division,
                    expectedVersion: plan.version,
                  },
                  "Jogos obrigatórios atribuídos. As duplas atacantes têm 12 horas para enviar o desafio.",
                )
              }
            >
              Publicar jogos obrigatórios
            </button>
          )}
          <small>
            Os jogos por agendar não impedem atribuir jogos às restantes duplas
            sem desafio.
          </small>
          {draft.map((pair) => (
            <div key={pair.id} className="inset row between wrap">
              <span>
                {name(pair.challengerId)} × {name(pair.defenderId)} · Por
                atribuir
              </span>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  void run(
                    {
                      type: "admin.week.matchup.assign",
                      weekStart: week,
                      divisionId: division,
                      pairId: pair.id,
                      challengerId: pair.challengerId,
                      defenderId: pair.defenderId,
                      expectedVersion: plan.version,
                    },
                    "Jogo atribuído. A dupla atacante tem 12 horas para enviar o desafio.",
                  )
                }
              >
                Atribuir jogo
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  void run(
                    {
                      type: "admin.week.matchup.remove",
                      weekStart: week,
                      divisionId: division,
                      pairId: pair.id,
                      expectedVersion: plan.version,
                    },
                    "Par removido do rascunho.",
                  )
                }
              >
                Remover par
              </button>
            </div>
          ))}
          {waiting.map((pair) => (
            <div key={pair.id} className="inset row between wrap">
              <span>
                {name(pair.challengerId)} × {name(pair.defenderId)} · Aguarda
                desafio até{" "}
                {new Date(pair.mandatoryPendingUntil!).toLocaleString("pt-PT", {
                  timeZone: "Europe/Lisbon",
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </span>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  void run(
                    {
                      type: "admin.week.matchup.launch",
                      weekStart: week,
                      divisionId: division,
                      pairId: pair.id,
                      expectedVersion: plan.version,
                    },
                    "Desafio lançado. As duas duplas foram notificadas para combinar o horário.",
                  )
                }
              >
                Lançar desafio agora
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  void run(
                    {
                      type: "admin.week.matchup.remove",
                      weekStart: week,
                      divisionId: division,
                      pairId: pair.id,
                      expectedVersion: plan.version,
                    },
                    "Jogo retirado. As duplas foram notificadas.",
                  )
                }
              >
                Retirar jogo
              </button>
            </div>
          ))}
          {free.length > 0 && (
            <details>
              <summary>Duplas sem jogo nesta jornada</summary>
              <ul>
                {free.map((t) => (
                  <li key={t.id}>{t.members.map((p) => p.name).join(" + ")}</li>
                ))}
              </ul>
            </details>
          )}
        </>
        {games.map((c) => (
          <Link key={c._id} href={"/desafios/" + c._id}>
            #{c.number} · {challengeTeamName(c, c.challengerId, s.players)} ×{" "}
            {challengeTeamName(c, c.defenderId, s.players)}
          </Link>
        ))}
        {assigning && (
          <AssignmentDialog
            {...a}
            initialDivision={division}
            draftWeekStart={week}
            close={() => setAssigning(false)}
          />
        )}
      </div>
    </Section>
  );
}

function AdminChallenges(a: Actions) {
  const { s } = a,
    [division, setDivision] = useState("all"),
    [status, setStatus] = useState("all"),
    [origin, setOrigin] = useState("all"),
    [week, setWeek] = useState("all"),
    [query, setQuery] = useState("");
  const matchesStatus = (c: Challenge, value: string) => {
    const current = effectiveStatus(c);
    if (value === "all") return true;
    if (value === "club")
      return (
        current === "schedule_pending" &&
        !!c.scheduleProposal?.challengerConfirmed &&
        !!c.scheduleProposal?.defenderConfirmed
      );
    if (value === "teams")
      return (
        current === "schedule_pending" &&
        !(
          c.scheduleProposal?.challengerConfirmed &&
          c.scheduleProposal?.defenderConfirmed
        )
      );
    if (value === "active")
      return [
        "pending",
        "accepted",
        "schedule_pending",
        "scheduled",
        "result_pending",
        "disputed",
      ].includes(current);
    return current === value;
  };
  const base = s.challenges.filter(
    (c) =>
      (origin === "all" || challengeOrigin(s, c).kind === origin) &&
      (division === "all" || c.divisionId === division) &&
      (week === "all" || c.weekStart === week) &&
      `${c.number} ${challengeTeamName(c, c.challengerId, s.players)} ${challengeTeamName(c, c.defenderId, s.players)}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .includes(
          query
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim(),
        ),
  );
  const list = base.filter((c) => matchesStatus(c, status)).sort(matchOrder());
  const groups = [
    {
      label: "Acompanhar",
      items: [
        ["active", "Todos os desafios em curso"],
        ["accepted", "Confronto atribuído · por marcar"],
        ["teams", "Horário por acordar entre duplas"],
        ["club", "Horário por confirmar pelo clube"],
        ["pending", "Pendentes / em fila"],
      ],
    },
    {
      label: "Jogos e resultados",
      items: [
        ["scheduled", "Jogo marcado"],
        ["result_pending", "Resultado por validar"],
        ["disputed", "Disputa por resolver"],
        ["completed", "Jogo concluído"],
      ],
    },
    {
      label: "Arquivo",
      items: [
        ["expired", "Prazo ultrapassado"],
        ["cancelled", "Cancelado"],
        ["refused", "Recusado · histórico"],
      ],
    },
  ];
  return (
    <section
      className="stack"
      aria-label="Filtros dos desafios administrativos"
    >
      <div className="panel stack admin-challenge-filters">
        <div className="form-grid">
          <label>
            Divisão
            <select
              aria-label="Filtrar divisão"
              value={division}
              onChange={(e) => setDivision(e.target.value)}
            >
              <option value="all">Todas as divisões</option>
              {s.divisions.map((d) => (
                <option value={d._id} key={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Estado do confronto
            <select
              aria-label="Filtrar estado"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">Todos os desafios ({base.length})</option>
              {groups.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.items.map(([id, label]) => (
                    <option value={id} key={id}>
                      {label} ({base.filter((c) => matchesStatus(c, id)).length}
                      )
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label>
            Jornada dos jogos
            <select
              aria-label="Filtrar jornada dos desafios"
              value={week}
              onChange={(e) => setWeek(e.target.value)}
            >
              <option value="all">Todas as jornadas</option>
              {[
                ...new Set(
                  s.challenges
                    .map((c) => c.weekStart)
                    .filter((w): w is string => !!w),
                ),
              ]
                .sort()
                .reverse()
                .map((w) => (
                  <option key={w} value={w}>
                    {matchdayWeekLabel(s, w)}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Origem
            <select
              aria-label="Filtrar origem do desafio"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
            >
              <option value="all">Todas as origens</option>
              {Object.entries(challengeOriginLabels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Pesquisar dupla ou número
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nome de um jogador ou nº do desafio"
            />
          </label>
        </div>
        <div className="row between wrap">
          <small role="status">
            {list.length} de {s.challenges.length} desafios
          </small>
          <button
            className="ghost small"
            onClick={() => {
              setDivision("all");
              setStatus("all");
              setOrigin("all");
              setWeek("all");
              setQuery("");
            }}
          >
            Limpar filtros
          </button>
        </div>
      </div>
      <div className="challenge-grid">
        {list.map((c) => (
          <ChallengeCard key={c._id} s={s} c={c} />
        ))}
      </div>
      {!list.length && <Empty text="Não existem desafios com estes filtros." />}
    </section>
  );
}

function AdminPlayers(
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
    [search, setSearch] = useState(a.initialSearch ?? ""),
    [editing, setEditing] = useState<Player | "new" | null>(null),
    [history, setHistory] = useState<Player | null>(null),
    [vacationPlayer, setVacationPlayer] = useState<Player | null>(null),
    [deleting, setDeleting] = useState<Player | null>(null),
    [link, setLink] = useState("");
  useEffect(() => {
    setSearch(a.initialSearch ?? "");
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
    .filter(
      (p) =>
        matchesPlayerFilter(p, filter) &&
        (p.name + " " + p.email).toLowerCase().includes(search.toLowerCase()),
    )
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
      <div className="tabs toolbar" aria-label="Estado das inscrições">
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
        <div className="tabs">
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
      <div className="toolbar">
        <label className="row" style={{ flexDirection: "row" }}>
          <Search size={16} />
          <input
            placeholder="Pesquisar nome ou email…"
            aria-label="Pesquisar jogadores"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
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
      </div>
      <p style={{ fontSize: 12, marginBottom: 15 }}>
        Colunas: Nome, Email, Telefone, Divisão, Posição, Parceiro, Estado.
        Emails existentes atualizam o jogador sem duplicar o histórico.
      </p>
      <Section
        title={`${registrationFilter === "pending" ? "Inscrições pendentes" : registrationFilter === "rejected" ? "Inscrições recusadas" : "Jogadores aprovados"} · ${list.length}`}
      >
        <DataRows
          data={list}
          searchText={(p) => `${p.name} ${p.email} ${p.number}`}
          label="jogadores"
        >
          {(rows) => (
            <div className="table-scroll">
              <table>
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
                    <tr key={p._id}>
                      <td>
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
                      <td>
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
                      <td>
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
                        <td>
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
                        <td>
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
                      <td>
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
function AdminVacationDialog(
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
function AdminPartners(a: Actions) {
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
function PlayerDeleteDialog({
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

function playerData(p: Player) {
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
function PlayerEditor({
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

const settingLabels: Record<
  keyof Omit<
    Settings,
    | "_id"
    | "rulesText"
    | "prizes"
    | "contentVersion"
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
function Rules({ s, run, busy }: Actions) {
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
function Courts({ s, run, busy }: Actions) {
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

function Champions({ s }: Actions) {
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
function Seasons({ s, run, busy }: Actions) {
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
function Statistics({ s }: Actions) {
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

function ChallengeComposer(
  a: Actions & {
    target: Player;
    close: () => void;
    titleFight?: boolean;
    weekStart?: string;
  },
) {
  const { s, target, close, run, busy, notify } = a,
    p = s.players.find((p) => p._id === s.actor.playerId)!,
    router = useRouter();
  const weeklyWindowValue = s.settings[0].weeklyCompetition
    ? weeklyWindow(s, [p._id, target._id], Date.now(), a.weekStart)
    : undefined;
  const [proposals, setProposals] = useState(() =>
      initialProposals(s, p, Date.now(), weeklyWindowValue),
    ),
    [include, setInclude] = useState(false);
  const selected = proposals.filter((p) => p.selected);
  return (
    <Modal
      title={a.titleFight ? "Propor Title Fight" : "Enviar desafio"}
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const initialSlots = include
              ? selected.map((p) => ({
                  start: clubDateTime(p.day, p.start),
                  end: clubDateTime(p.day, p.end),
                }))
              : undefined;
            const res = await run(
              {
                type: "challenge.create",
                weekStart: weeklyWindowValue?.weekStart,
                defenderId: target._id,
                titleFight: a.titleFight ?? false,
                initialSlots,
              },
              include
                ? "Desafio enviado com as tuas propostas."
                : s.settings[0].weeklyCompetition &&
                    s.settings[0].weeklyMandatoryChallenges
                  ? "Adversário definido. Combinem o horário."
                  : "Desafio enviado. Os horários são combinados após a aceitação.",
            );
            if (res?.id) {
              close();
              router.push("/desafios/" + res.id);
            }
          } catch (e) {
            notify((e as Error).message, true);
          }
        }}
      >
        <div className="inset row between wrap">
          <span className="role-label gold">
            <Sword size={16} />
            {teamName(s.players, p._id)}
          </span>
          <span className="role-label">
            <Shield size={16} />
            {teamName(s.players, target._id)}
          </span>
        </div>
        <p style={{ fontSize: 12 }}>
          {s.settings[0].weeklyCompetition &&
          s.settings[0].weeklyMandatoryChallenges ? (
            "O desafio válido define logo o adversário: não há aceitação nem recusa. As duas duplas combinam o horário e o clube confirma o jogo. Podes propor horários já."
          ) : (
            <>
              Envia o desafio primeiro. O adversário tem{" "}
              {s.settings[0].acceptHours} horas para aceitar. Depois da
              aceitação, as duas duplas combinam o horário e o clube confirma o
              jogo. Se preferires, podes propor horários já.
            </>
          )}
        </p>
        {weeklyWindowValue && (
          <p className="inset">
            {weeklyWindowValue.deferredUntil
              ? `Desafio adiado por férias: o jogo pode realizar-se a partir de ${weeklyWindowValue.deferredUntil}.`
              : a.weekStart
                ? "Jogo obrigatório: o teu adversário já está definido. Envia o desafio e propõe horários como nos restantes jogos."
                : "Um jogo por dupla nesta semana. Os adversários apresentados respeitam o tipo de semana e a distância configurada."}
          </p>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={include}
            onChange={(e) => setInclude(e.target.checked)}
          />
          Propor horários já (opcional)
        </label>
        {include && (
          <div className="stack proposal-grid">
            <small>
              Horários de Portugal (Europe/Lisbon). Revê as sugestões antes de
              enviar; cada janela deve permitir {s.settings[0].matchMinutes}{" "}
              minutos de jogo.
            </small>
            {proposals.map((p, i) => (
              <div key={i} className="inset stack gap-sm">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={p.selected}
                    onChange={(e) =>
                      setProposals(
                        proposals.map((x, j) =>
                          j === i ? { ...x, selected: e.target.checked } : x,
                        ),
                      )
                    }
                  />
                  <CalendarDays size={14} />
                  <strong>Opção {i + 1}</strong>
                </label>
                {p.selected && (
                  <>
                    <label>
                      Data da opção {i + 1}
                      <input
                        type="date"
                        required
                        value={p.day}
                        onChange={(e) =>
                          setProposals(
                            proposals.map((x, j) =>
                              j === i ? { ...x, day: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </label>
                    <div className="form-grid">
                      <label>
                        Início da opção {i + 1}
                        <input
                          type="time"
                          required
                          value={p.start}
                          onChange={(e) =>
                            setProposals(
                              proposals.map((x, j) =>
                                j === i ? { ...x, start: e.target.value } : x,
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        Fim da opção {i + 1}
                        <input
                          type="time"
                          required
                          value={p.end}
                          onChange={(e) =>
                            setProposals(
                              proposals.map((x, j) =>
                                j === i ? { ...x, end: e.target.value } : x,
                              ),
                            )
                          }
                        />
                      </label>
                    </div>
                  </>
                )}
              </div>
            ))}
            {selected.length < 3 && (
              <p className="error">
                Seleciona pelo menos três opções ou combina os horários depois.
              </p>
            )}
          </div>
        )}
        {!include && (
          <p style={{ fontSize: 12 }}>
            Os dois jogadores propõem disponibilidade depois da aceitação, como
            habitualmente.
          </p>
        )}
        <button
          className="primary wide"
          disabled={busy || (include && selected.length < 3)}
        >
          <Sword size={15} />
          Enviar desafio
        </button>
      </form>
    </Modal>
  );
}

function AssignmentDialog(
  a: Actions & {
    close: () => void;
    c?: Challenge;
    initialDivision?: string;
    draftWeekStart?: string;
  },
) {
  const { s, run, busy, close, c } = a,
    router = useRouter(),
    [division, setDivision] = useState(
      c?.divisionId ?? a.initialDivision ?? s.divisions[0]._id,
    ),
    [attacker, setAttacker] = useState(c?.challengerId ?? ""),
    [defender, setDefender] = useState(c?.defenderId ?? "");
  const teams = rankingEntries(s.players, division).filter((entry) =>
    entry.members.some((member) => member.status === "active"),
  );
  const representative = (members: Player[], selected: string) =>
    members.find(
      (member) => member._id === selected && member.status === "active",
    ) ?? members.find((member) => member.status === "active")!;
  const attackerIds = teamMembers(s.players, attacker).map(
    (member) => member._id,
  );
  const manual = !!a.draftWeekStart;
  const reason =
    !c && attacker && defender
      ? a.draftWeekStart
        ? manualPairingReason(s, division, a.draftWeekStart, attacker, defender)
        : challengeReason(
            s,
            s.players.find((p) => p._id === attacker)!,
            s.players.find((p) => p._id === defender)!,
            Date.now(),
            false,
            true,
          )
      : null;
  return (
    <Modal
      title={manual ? "Definir jogo da divisão" : "Atribuir ataque e defesa"}
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await run(
            {
              type: a.draftWeekStart
                ? "admin.week.matchup.assign"
                : c
                  ? "admin.challenge.assign"
                  : "admin.challenge.create",
              weekStart: a.draftWeekStart,
              divisionId: division,
              expectedVersion: a.draftWeekStart
                ? (s.weeklyRounds.find((r) => r.weekStart === a.draftWeekStart)
                    ?.manualMatchups?.[division]?.version ?? 0)
                : undefined,
              challengeId: c?._id,
              challengerId: attacker,
              defenderId: defender,
            },
            a.draftWeekStart
              ? "Jogo obrigatório atribuído. A dupla atacante tem 12 horas para enviar o desafio."
              : c
                ? "Papéis atualizados. O defensor recebe um novo pedido de aceitação."
                : "Desafio atribuído. Jogadores notificados.",
          );
          if (result) {
            close();
            if (result.id) router.push("/desafios/" + result.id);
          }
        }}
      >
        <p style={{ fontSize: 12 }}>
          {a.draftWeekStart
            ? `Escolhe quaisquer duas duplas disponíveis para a ${matchdayWeekLabel(s, a.draftWeekStart, division)}, sem limite de posições. Ao guardar, a dupla atacante usa Desafiar em Desafios. Podes lançar o desafio imediatamente em Jogos obrigatórios, sem definir horários nem esperar as 12 horas.`
            : manual
              ? "Escolhe as duas duplas. O jogo fica atribuído e ambas são notificadas para combinar o horário. Os papéis semanais e o algoritmo não escolhem o adversário."
              : "Define quem ataca e quem defende neste desafio. A intervenção fica no histórico. Os dois jogadores recebem uma notificação."}
        </p>
        <label>
          Divisão do confronto
          <select
            value={division}
            disabled={!!c}
            onChange={(e) => {
              setDivision(e.target.value);
              setAttacker("");
              setDefender("");
            }}
          >
            {s.divisions.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="role-label gold">
            <Sword size={15} />
            Ataque · desafiante
          </span>
          <select
            aria-label="Jogador em ataque"
            required
            value={attacker}
            onChange={(e) => {
              setAttacker(e.target.value);
              if (
                teamMembers(s.players, e.target.value).some(
                  (member) => member._id === defender,
                )
              )
                setDefender("");
            }}
          >
            <option value="">Escolher atacante</option>
            {teams.map((entry) => (
              <option
                key={entry.id}
                value={representative(entry.members, attacker)._id}
              >
                {entry.members.map((member) => member.name).join(" + ")}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="role-label">
            <Shield size={15} />
            Defesa · defensor
          </span>
          <select
            aria-label="Jogador em defesa"
            required
            value={defender}
            onChange={(e) => setDefender(e.target.value)}
          >
            <option value="">Escolher defensor</option>
            {teams
              .filter(
                (entry) =>
                  !entry.members.some((member) =>
                    attackerIds.includes(member._id),
                  ),
              )
              .map((entry) => (
                <option
                  key={entry.id}
                  value={representative(entry.members, defender)._id}
                >
                  {entry.members.map((member) => member.name).join(" + ")}
                </option>
              ))}
          </select>
        </label>
        {c && (
          <p className="inset" style={{ fontSize: 12 }}>
            A alteração volta a pedir aceitação e retira as propostas de horário
            anteriores. O histórico é preservado.
          </p>
        )}
        <button
          className="primary"
          disabled={
            busy ||
            !attacker ||
            !defender ||
            !!reason ||
            (c?.challengerId === attacker && c?.defenderId === defender)
          }
        >
          <Sword size={15} />
          <Shield size={15} />
          {a.draftWeekStart
            ? "Atribuir jogo obrigatório"
            : manual
              ? "Definir jogo e notificar duplas"
              : "Guardar atribuição"}
        </button>
        {reason && (
          <p className="error" role="status">
            {reason}
          </p>
        )}
      </form>
    </Modal>
  );
}

function LeagueInformation(a: Actions & { page: "regras" | "premios" }) {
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

/** Admin-only, read-only: what each team offered before the game was
 * scheduled and approved, and how the final time was chosen. */
function AdminScheduleRecord({
  s,
  c,
  slots,
  scheduledStart,
}: {
  s: View;
  c: Challenge;
  slots: Slot[];
  scheduledStart: string;
}) {
  const name = (id: string) => challengeTeamName(c, id, s.players);
  const person = (id?: string) =>
    s.players.find((p) => p._id === id)?.name ?? "Administração";
  const sides = [
    { id: c.challengerId, label: "Ataque", icon: <Sword size={13} /> },
    { id: c.defenderId, label: "Defesa", icon: <Shield size={13} /> },
  ];
  const common = compatibleStarts(
    slots.filter((x) => x.playerId === c.challengerId),
    slots.filter((x) => x.playerId === c.defenderId),
    c.durationMinutes,
    s.settings[0].slotStepMinutes,
    0,
    playLimit(s, c),
  );
  const proposal = c.scheduleProposal;
  const chosen = (x: Slot) =>
    Date.parse(x.start) <= Date.parse(scheduledStart) &&
    Date.parse(scheduledStart) + c.durationMinutes * 60000 <= Date.parse(x.end);
  return (
    <details
      open
      className="inset stack"
      aria-label="Disponibilidade e sugestões das equipas"
    >
      <summary>
        Disponibilidade e sugestões das equipas · só administração
      </summary>
      {sides.map((side) => {
        const offered = slots
          .filter((x) => x.playerId === side.id)
          .sort((a, b) => a.start.localeCompare(b.start));
        return (
          <div className="stack" key={side.id} style={{ gap: 4 }}>
            <strong className="row" style={{ gap: 6 }}>
              {side.icon} {side.label} · {name(side.id)}
            </strong>
            {offered.length ? (
              offered.map((x) => (
                <small key={x._id}>
                  {fmtDate(x.start)} · {fmtTime(x.start)}–{fmtTime(x.end)}
                  {x.offeredBy && x.offeredBy !== x.playerId
                    ? ` · indicada por ${person(x.offeredBy)}`
                    : ""}
                  {chosen(x) ? " · inclui o horário marcado" : ""}
                </small>
              ))
            ) : (
              <small className="muted">Sem disponibilidade indicada.</small>
            )}
          </div>
        );
      })}
      <div className="stack" style={{ gap: 4 }}>
        <strong>Horários em comum</strong>
        <small>
          {common.length
            ? common
                .slice(0, 12)
                .map((t) => `${fmtDate(t)} ${fmtTime(t)}`)
                .join(" · ") +
              (common.length > 12 ? ` · +${common.length - 12}` : "")
            : "Nenhum horário em comum entre as propostas."}
        </small>
      </div>
      {proposal && (
        <small>
          Horário escolhido: {fmtDate(proposal.start)} ·{" "}
          {fmtTime(proposal.start)}, proposto por {person(proposal.proposedBy)}.
          Ataque {proposal.challengerConfirmed ? "confirmou" : "não confirmou"},
          defesa {proposal.defenderConfirmed ? "confirmou" : "não confirmou"},
          clube {proposal.clubConfirmed ? "confirmou" : "não confirmou"}.
        </small>
      )}
    </details>
  );
}
function ChallengeCalendar(a: Actions & { c: Challenge }) {
  const { s, c, run, busy, notify } = a,
    admin = s.actor.role === "admin",
    mine = involves(c, s.actor.playerId),
    status = effectiveStatus(c);
  const slots = s.slots.filter((x) => x.challengeId === c._id),
    anchor =
      c.scheduleProposal?.start ??
      c.scheduledAt ??
      (c.deferredUntil ? c.deferredUntil + "T12:00:00Z" : undefined) ??
      slots.slice().sort((a, b) => a.start.localeCompare(b.start))[0]?.start ??
      new Date().toISOString();
  const [week, setWeek] = useState(() => seasonWeek(s, anchor)),
    [selected, setSelected] = useState(() => clubDay(anchor)),
    [adding, setAdding] = useState(false);
  const canPropose =
    (mine || admin) &&
    (status === "accepted" ||
      (status === "pending" &&
        (admin || challengeSide(c, s.actor.playerId, s.players) === "attack")));
  const selectedSlots = slots.filter((x) => clubDay(x.start) === selected),
    scheduledDay = c.scheduledAt ? clubDay(c.scheduledAt) : null;
  const compatible = compatibleStarts(
    slots.filter((x) => x.playerId === c.challengerId),
    slots.filter((x) => x.playerId === c.defenderId),
    c.durationMinutes,
    s.settings[0].slotStepMinutes,
    Date.now(),
    playLimit(s, c),
  );
  const proposal = c.scheduleProposal,
    myConfirmed =
      proposal &&
      (challengeSide(c, s.actor.playerId, s.players) === "attack"
        ? proposal.challengerConfirmed
        : proposal.defenderConfirmed);
  const name = (id: string) => challengeTeamName(c, id, s.players);
  if (
    c.scheduledAt &&
    ["scheduled", "result_pending", "disputed", "completed"].includes(c.status)
  ) {
    const match = s.matches.find((m) => m.challengeId === c._id),
      start = match?.start ?? c.scheduledAt,
      end =
        match?.end ??
        new Date(Date.parse(start) + c.durationMinutes * 60000).toISOString(),
      court = s.courts.find((q) => q._id === (match?.courtId ?? c.courtId));
    return (
      <Section
        title="Calendário do jogo"
        right={<CalendarDays size={20} className="gold" />}
      >
        <div className="three-grid" aria-label="Horário confirmado do jogo">
          <div className="inset stack">
            <small>Dia</small>
            <strong>
              {new Date(start).toLocaleDateString("pt-PT", {
                weekday: "long",
                day: "2-digit",
                month: "long",
                year: "numeric",
                timeZone: "Europe/Lisbon",
              })}
            </strong>
          </div>
          <div className="inset stack">
            <small>Campo</small>
            <strong>{court?.name ?? "Campo por confirmar"}</strong>
          </div>
          <div className="inset stack">
            <small>Hora · Portugal</small>
            <strong>
              {fmtTime(start)}–{fmtTime(end)}
            </strong>
          </div>
        </div>
        {admin && (
          <AdminScheduleRecord
            s={s}
            c={c}
            slots={slots}
            scheduledStart={start}
          />
        )}
      </Section>
    );
  }
  return (
    <>
      <Section
        title="Calendário do desafio"
        right={<CalendarDays size={20} className="gold" />}
      >
        <div className="stack">
          <p style={{ fontSize: 12 }}>
            {status === "pending"
              ? "O desafio aguarda aceitação. Consulta as propostas no calendário."
              : status === "accepted"
                ? "Escolhe um dia e aceita uma proposta do adversário, ou escolhe um horário em comum. O jogo só fica marcado após as confirmações necessárias."
                : c.scheduledAt
                  ? "O jogo está assinalado no calendário. Seleciona o dia para consultar os detalhes."
                  : status === "expired"
                    ? "O prazo expirou. O administrador pode prolongá-lo para voltar a marcar."
                    : "Consulta as datas e propostas deste desafio."}
          </p>
          {status === "pending" && admin && (
            <button
              disabled={busy}
              onClick={() =>
                run(
                  {
                    type: "challenge.respond",
                    challengeId: c._id,
                    accept: true,
                  },
                  "Desafio aceite pelo administrador em nome do defensor.",
                )
              }
            >
              <Check size={14} />
              Aceitar desafio pelo defensor
            </button>
          )}
          {status === "schedule_pending" && proposal && (
            <div className="inset stack" role="status">
              <h3>
                Horário escolhido · {fmtDate(proposal.start)} ·{" "}
                {fmtTime(proposal.start)}
              </h3>
              {mine && !myConfirmed ? (
                <>
                  <p>Falta confirmares a tua presença neste horário.</p>
                  <button
                    className="primary wide"
                    disabled={busy}
                    onClick={() =>
                      run(
                        {
                          type: "match.confirm_time",
                          challengeId: c._id,
                          proposalId: proposal._id,
                        },
                        "Presença confirmada. A aguardar as restantes confirmações.",
                      )
                    }
                  >
                    <Check size={16} /> Confirmar a minha presença
                  </button>
                </>
              ) : (
                <p className="success">
                  {mine ? "A tua presença já está confirmada. " : ""}
                  {proposal.challengerConfirmed && proposal.defenderConfirmed
                    ? "A aguardar confirmação do campo pelo clube."
                    : "A aguardar confirmação do adversário."}
                </p>
              )}
              <small>
                Atacante:{" "}
                {proposal.challengerConfirmed ? "confirmado" : "por confirmar"}{" "}
                · Defensor:{" "}
                {proposal.defenderConfirmed ? "confirmado" : "por confirmar"} ·
                Clube: {proposal.clubConfirmed ? "confirmado" : "por confirmar"}
              </small>
            </div>
          )}
          {(mine || admin) && !terminal.has(c.status) && (
            <CourtAvailability
              isAdmin={s.actor.role === "admin"}
              c={c}
              revision={JSON.stringify([s.courts, s.matches])}
            />
          )}
          <div className="calendar-month">
            <WeekNavigation
              minWeek={firstCompetitionWeek(s)}
              week={week}
              onChange={(value) => {
                setWeek(value);
                setSelected(value);
              }}
            />
            <div
              className="calendar-days"
              aria-label="Calendário semanal do desafio"
            >
              {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((w) => (
                <span className="calendar-weekday" key={w}>
                  {w}
                </span>
              ))}
              {Array.from({ length: 7 }, (_, i) => {
                const day = addClubDays(week, i),
                  hasAttack = slots.some(
                    (x) =>
                      x.playerId === c.challengerId && clubDay(x.start) === day,
                  ),
                  hasDefense = slots.some(
                    (x) =>
                      x.playerId === c.defenderId && clubDay(x.start) === day,
                  ),
                  isMatch = scheduledDay === day;
                return (
                  <button
                    key={day}
                    aria-label={
                      new Date(day + "T12:00:00Z").toLocaleDateString("pt-PT", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                        timeZone: "UTC",
                      }) + (isMatch ? " · Jogo marcado" : "")
                    }
                    aria-pressed={selected === day}
                    className={`calendar-day ${selected === day ? "selected" : ""} ${isMatch ? "match" : ""} ${day === clubDay(Date.now()) ? "today" : ""}`}
                    onClick={() => setSelected(day)}
                  >
                    <span>{Number(day.slice(-2))}</span>
                    <span className="calendar-markers">
                      {hasAttack && <span className="attack-dot" />}
                      {hasDefense && <span className="defense-dot" />}
                      {isMatch && <Check size={10} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="row wrap" style={{ fontSize: 12 }}>
            <span className="role-label gold">
              <Sword size={12} />
              Proposta de ataque
            </span>
            <span className="role-label positive">
              <Shield size={12} />
              Proposta de defesa
            </span>
            <span className="role-label">
              <Check size={12} />
              Jogo marcado
            </span>
          </div>
          <div className="inset stack">
            <h3>{fmtDate(selected + "T12:00:00Z")}</h3>
            {scheduledDay === selected && c.scheduledAt && (
              <div className="success">
                <strong>Jogo marcado · {fmtTime(c.scheduledAt)}</strong>
                <div>
                  {s.courts.find((x) => x._id === c.courtId)?.name ??
                    "Campo por definir"}{" "}
                  · {c.durationMinutes} minutos
                </div>
              </div>
            )}
            {selectedSlots.map((x) => (
              <div className="slot wrap" key={x._id}>
                <div>
                  <span
                    className={`role-label ${x.playerId === c.challengerId ? "gold" : "positive"}`}
                  >
                    {x.playerId === c.challengerId ? (
                      <Sword size={13} />
                    ) : (
                      <Shield size={13} />
                    )}{" "}
                    {name(x.playerId)}
                  </span>
                  <div>
                    {fmtTime(x.start)}–{fmtTime(x.end)}
                  </div>
                </div>
                {mine &&
                  x.playerId !==
                    challengeRepresentative(c, s.actor.playerId, s.players) &&
                  (status === "accepted" ||
                    (status === "pending" &&
                      challengeSide(c, s.actor.playerId, s.players) ===
                        "defense")) &&
                  Date.parse(x.start) > Date.now() && (
                    <button
                      className="primary"
                      disabled={
                        busy ||
                        (s.settings[0].weeklyCompetition &&
                          status === "pending" &&
                          !weeklyChallengePriority(s, c, Date.now()).eligible)
                      }
                      onClick={() =>
                        run(
                          {
                            type: "match.accept_slot",
                            challengeId: c._id,
                            slotId: x._id,
                          },
                          "Horário aceite. Consulta as confirmações dos jogadores e do clube.",
                        )
                      }
                    >
                      <Check size={14} />{" "}
                      {status === "pending"
                        ? "Aceitar desafio e horário"
                        : "Escolher e aceitar este horário"}
                    </button>
                  )}
                {["pending", "accepted"].includes(status) &&
                  (admin ||
                    x.playerId ===
                      challengeRepresentative(
                        c,
                        s.actor.playerId,
                        s.players,
                      )) && (
                    <button
                      className="icon-button"
                      aria-label={`Remover proposta de ${name(x.playerId)}`}
                      onClick={() =>
                        run(
                          { type: "slot.delete", slotId: x._id },
                          "Proposta removida.",
                        )
                      }
                    >
                      <X size={14} />
                    </button>
                  )}
              </div>
            ))}
            {!selectedSlots.length && scheduledDay !== selected && (
              <p style={{ fontSize: 12 }}>Não há propostas para este dia.</p>
            )}
            {canPropose && (
              <button
                className="primary"
                disabled={
                  busy ||
                  selected < clubDay(Date.now()) ||
                  selected > clubDay(playLimit(s, c))
                }
                onClick={() => setAdding(true)}
              >
                <Plus size={14} />
                Propor horário neste dia
              </button>
            )}
            {status === "pending" &&
              !admin &&
              challengeSide(c, s.actor.playerId, s.players) === "defense" && (
                <small>
                  Aceita o desafio para propor a tua disponibilidade.
                </small>
              )}
          </div>
          {(admin || mine) && status === "accepted" && (
            <div className="inset stack">
              <h3>Horários em comum</h3>
              {compatible.length ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    await run(
                      {
                        type: "match.schedule",
                        challengeId: c._id,
                        start: f.get("start"),
                        courtId: f.get("courtId") || undefined,
                      },
                      "Horário proposto. A aguardar as confirmações.",
                    );
                  }}
                >
                  <label>
                    Horário compatível
                    <select name="start">
                      {compatible.map((t) => (
                        <option value={t} key={t}>
                          {fmtDate(t)} · {fmtTime(t)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Campo para o jogo
                    <select name="courtId">
                      <option value="">Definir depois</option>
                      {s.courts
                        .filter((c) => c.active)
                        .map((c) => (
                          <option value={c._id} key={c._id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <button className="primary" disabled={busy}>
                    Propor horário em comum
                  </button>
                </form>
              ) : (
                <p style={{ fontSize: 12 }}>
                  Ainda não há horários compatíveis. Indica a tua
                  disponibilidade no calendário ou aceita uma proposta do
                  adversário.
                </p>
              )}
            </div>
          )}
        </div>
      </Section>
      {adding && (
        <Modal
          title="Propor horário no calendário"
          close={() => setAdding(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              try {
                if (
                  await run(
                    {
                      type: "slot.add",
                      challengeId: c._id,
                      playerId: admin ? data.get("playerId") : undefined,
                      start: clubDateTime(
                        String(data.get("day")),
                        String(data.get("start")),
                      ),
                      end: clubDateTime(
                        String(data.get("day")),
                        String(data.get("end")),
                      ),
                    },
                    "Horário adicionado ao calendário.",
                  )
                )
                  setAdding(false);
              } catch (e) {
                notify((e as Error).message, true);
              }
            }}
          >
            <p style={{ fontSize: 12 }}>
              Horários de Portugal · a janela deve permitir {c.durationMinutes}{" "}
              minutos de jogo.
            </p>
            {admin && (
              <label>
                Disponibilidade de
                <select
                  aria-label="Jogador da proposta"
                  name="playerId"
                  defaultValue={c.challengerId}
                >
                  {[
                    c.challengerId,
                    ...(status === "accepted" ? [c.defenderId] : []),
                  ].map((pid) => (
                    <option value={pid} key={pid}>
                      {name(pid)} ·{" "}
                      {pid === c.challengerId ? "Ataque" : "Defesa"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Dia do horário
              <input type="date" name="day" defaultValue={selected} required />
            </label>
            <div className="form-grid">
              <label>
                Hora inicial
                <input type="time" name="start" defaultValue="19:00" required />
              </label>
              <label>
                Hora final
                <input type="time" name="end" defaultValue="22:00" required />
              </label>
            </div>
            <button disabled={busy} className="primary">
              Guardar horário no calendário
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

function IncomingTimeOffers({ s, c, run, busy }: Actions & { c: Challenge }) {
  const mine = involves(c, s.actor.playerId),
    status = effectiveStatus(c);
  if (
    !mine ||
    !["pending", "accepted"].includes(status) ||
    (status === "pending" &&
      challengeSide(c, s.actor.playerId, s.players) !== "defense")
  )
    return null;
  const offers = s.slots
    .filter(
      (x) =>
        x.challengeId === c._id &&
        x.playerId !==
          challengeRepresentative(c, s.actor.playerId, s.players) &&
        Date.parse(x.start) > Date.now(),
    )
    .sort((a, b) => a.start.localeCompare(b.start));
  if (!offers.length) return null;
  const priorityBlocked =
    s.settings[0].weeklyCompetition &&
    status === "pending" &&
    weeklyChallengePriority(s, c, Date.now())?.id !== c._id;
  return (
    <Section
      title="Horários propostos pelo adversário"
      right={<CalendarDays className="gold" size={20} />}
    >
      <div className="stack">
        <p style={{ fontSize: 12 }}>
          Escolhe uma proposta e toca em{" "}
          <strong className="gold">
            {status === "pending"
              ? "Aceitar desafio e horário"
              : "Aceitar este horário"}
          </strong>
          . Depois dos jogadores, o clube confirma o campo.
        </p>
        {offers.map((offer, i) => (
          <div key={offer._id} className="inset stack gap-sm">
            <span className="eyebrow gold">OPÇÃO {i + 1}</span>
            <strong>
              {fmtDate(offer.start)} · {fmtTime(offer.start)}
            </strong>
            <small>
              Janela disponível: {fmtTime(offer.start)}–{fmtTime(offer.end)} ·
              jogo de {c.durationMinutes} minutos
            </small>
            <button
              className="primary"
              disabled={busy || priorityBlocked}
              onClick={() =>
                run(
                  {
                    type: "match.accept_slot",
                    challengeId: c._id,
                    slotId: offer._id,
                  },
                  status === "pending"
                    ? "Desafio e horário aceites. Aguarda a confirmação do clube."
                    : "Horário aceite. Consulta as confirmações dos jogadores e do clube.",
                )
              }
            >
              <Check size={15} />
              {status === "pending"
                ? "Aceitar desafio e horário"
                : "Aceitar este horário"}
            </button>
          </div>
        ))}
      </div>
    </Section>
  );
}

function TimeConfirmation({ s, c, run, busy }: Actions & { c: Challenge }) {
  const [rejecting, setRejecting] = useState(false),
    proposal = c.scheduleProposal;
  if (!proposal || !["schedule_pending", "scheduled"].includes(c.status))
    return null;
  const mine = involves(c, s.actor.playerId),
    admin = s.actor.role === "admin",
    both = proposal.challengerConfirmed && proposal.defenderConfirmed,
    isFinal = c.status === "scheduled",
    myConfirmed =
      challengeSide(c, s.actor.playerId, s.players) === "attack"
        ? proposal.challengerConfirmed
        : proposal.defenderConfirmed;
  const label = (id: string) => challengeTeamName(c, id, s.players);
  return (
    <>
      <Section
        title={isFinal ? "Jogo confirmado" : "Confirmar o horário proposto"}
        right={
          <span className={`badge ${isFinal ? "positive" : "gold"}`}>
            {isFinal
              ? "Três partes confirmadas"
              : both
                ? "A aguardar o clube"
                : "A aguardar jogadores"}
          </span>
        }
        className="time-confirmation"
      >
        <div className="stack">
          <div className="inset">
            <h3 className="gold">
              {fmtDate(proposal.start)} · {fmtTime(proposal.start)}
            </h3>
            <p style={{ fontSize: 12, marginTop: 7 }}>
              {proposal.minutes} minutos ·{" "}
              {s.courts.find((x) => x._id === proposal.courtId)?.name ??
                "Campo a confirmar pelo clube"}
            </p>
          </div>
          <div className="confirmation-parties">
            {[
              {
                name: "Atacante",
                person: label(c.challengerId),
                ok: proposal.challengerConfirmed,
                icon: Sword,
              },
              {
                name: "Defensor",
                person: label(c.defenderId),
                ok: proposal.defenderConfirmed,
                icon: Shield,
              },
              {
                name: "Clube",
                person: "Neiva Padel Club",
                ok:
                  proposal.clubConfirmed ||
                  (isFinal && !s.settings[0].requireClubConfirmation),
                icon: Home,
              },
            ].map((p) => (
              <div
                key={p.name}
                className={`inset party ${p.ok ? "confirmed" : ""}`}
              >
                <p.icon size={20} />
                <strong>{p.name}</strong>
                <small>{p.person}</small>
                <span className={`badge ${p.ok ? "positive" : "gold"}`}>
                  {p.ok ? <Check size={12} /> : <Clock3 size={12} />}{" "}
                  {p.ok ? "Confirmado" : "Por confirmar"}
                </span>
              </div>
            ))}
          </div>
          {!isFinal && mine && !myConfirmed && (
            <button
              className="primary wide"
              disabled={busy}
              onClick={() =>
                run(
                  {
                    type: "match.confirm_time",
                    challengeId: c._id,
                    proposalId: proposal._id,
                  },
                  "Confirmaste o horário. Falta a confirmação das restantes partes.",
                )
              }
            >
              <Check size={16} />
              {proposal.previousStatus === "pending" &&
              challengeSide(c, s.actor.playerId, s.players) === "defense"
                ? "Aceitar desafio e horário"
                : "Aceitar horário proposto"}
            </button>
          )}
          {!isFinal && mine && myConfirmed && (
            <p className="success">
              Já aceitaste este horário.{" "}
              {both
                ? "Falta o clube confirmar o campo."
                : "Falta o adversário aceitar."}
            </p>
          )}
          {!isFinal && admin && (
            <form
              key={proposal._id}
              onSubmit={async (e) => {
                e.preventDefault();
                await run(
                  {
                    type: "admin.match.approve",
                    challengeId: c._id,
                    proposalId: proposal._id,
                    courtId: new FormData(e.currentTarget).get("courtId"),
                  },
                  "Clube confirmou o campo. Jogo marcado!",
                );
              }}
            >
              <label>
                Campo confirmado pelo clube
                <select
                  name="courtId"
                  required
                  defaultValue={proposal.courtId ?? ""}
                >
                  <option value="">Escolher campo disponível</option>
                  {s.courts
                    .filter((x) => x.active)
                    .map((x) => (
                      <option value={x._id} key={x._id}>
                        {x.name}
                      </option>
                    ))}
                </select>
              </label>
              {!both && (
                <p style={{ fontSize: 12 }}>
                  O clube só pode confirmar depois de o atacante e o defensor
                  aceitarem este horário.
                </p>
              )}
              <button className="primary" disabled={busy || !both}>
                <Check size={15} />
                Confirmar campo e marcar jogo
              </button>
            </form>
          )}
          {!isFinal && (mine || admin) && (
            <button
              className="danger"
              disabled={busy}
              onClick={() => setRejecting(true)}
            >
              {admin
                ? "Clube sem disponibilidade / recusar horário"
                : "Recusar este horário"}
            </button>
          )}
        </div>
      </Section>
      {rejecting && (
        <Modal
          title="Recusar proposta de horário"
          close={() => setRejecting(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await run(
                  {
                    type: admin ? "admin.match.reject" : "match.reject_time",
                    challengeId: c._id,
                    proposalId: proposal._id,
                    note: new FormData(e.currentTarget).get("note"),
                  },
                  "Horário recusado. Os jogadores podem combinar outra data.",
                )
              )
                setRejecting(false);
            }}
          >
            <label>
              Motivo
              <textarea name="note" required minLength={3} />
            </label>
            <button className="danger" disabled={busy}>
              Confirmar recusa do horário
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
