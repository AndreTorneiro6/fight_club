"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import type {
  StickerAlbumView,
  StickerPack,
  StickerRewardMetric,
} from "@/lib/sticker-types";
import { engagementCommand } from "./engagement-client";
import styles from "./sticker-album.module.css";
import { PlayerStickerArtwork } from "./player-sticker-artwork";
import StickerGrantPanel from "./sticker-grant-panel";
import StickerReveal from "./sticker-reveal";
import {
  cromoBadgeIds,
  cromoBadges,
  historyDivisions,
  playerTypes,
} from "@/lib/cromo-extras";
import { StickerCommunity, type StickerQuery } from "./sticker-community";

type Draft = {
  enabled: boolean;
  communityEnabled: boolean;
  tradesEnabled: boolean;
  maxTradeCopies: number;
  maxPendingTrades: number;
  tradeHours: number;
  dailyPacks: number;
  packSize: number;
  rewardEnabled: boolean;
  rewardTitle: string;
  rewardMetric: StickerRewardMetric;
  rewardTarget: number;
  version: number;
};
const defaults: Draft = {
  enabled: false,
  communityEnabled: false,
  tradesEnabled: false,
  maxTradeCopies: 10,
  maxPendingTrades: 5,
  tradeHours: 72,
  dailyPacks: 1,
  packSize: 3,
  rewardEnabled: false,
  rewardTitle: "Uma bebida no clube",
  rewardMetric: "visits",
  rewardTarget: 5,
  version: 0,
};
const metricNames = {
  visits: "Dias com saquetas abertas",
  matches: "Jogos oficiais confirmados",
  collection: "Coleção completa (%)",
};
const expandedAttributeLabels = [
  ["speed", "Velocidade"],
  ["smash", "Smash"],
  ["lob", "Lob"],
  ["volley", "Voleio"],
  ["defense", "Defesa"],
  ["physic", "Físico"],
] as const;
function ExpandedPlayerSticker({
  player,
  socialLabels,
  season,
  face,
}: {
  season?: string;
  player: StickerAlbumView["roster"][number];
  socialLabels?: StickerAlbumView["backSettings"];
  face: "front" | "back";
}) {
  const theme =
    player.divisionCode === "ouro" || player.divisionCode === "prata"
      ? player.divisionCode
      : "bronze";
  const concealed = player.count < 1;
  const attributes = player.assessment?.attributes;
  const stats = player.stats;
  const losses = Math.max(0, (stats?.played ?? 0) - (stats?.won ?? 0));
  const winRate = stats?.played
    ? Math.round(((stats?.won ?? 0) / stats.played) * 100)
    : 0;
  const social = player.back?.social;
  const socialRows = [
    ["fairplay", socialLabels?.labels.fairplay ?? "Fair play"],
    ["partner", socialLabels?.labels.partner ?? "Parceiro de jogo"],
    ["bar", socialLabels?.labels.bar ?? "Vida de bar"],
    ["banter", socialLabels?.labels.banter ?? "Espírito social"],
  ] as const;
  const reputation = social
    ? Math.round(
        (social.bar + social.banter + social.partner + social.fairplay) / 4,
      )
    : null;
  const initials = player.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
  const art = (side: "front" | "back") => (
    // Decorative template art; every value on it is real text above.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={styles.detailArt}
      src={`/cromos/detail/${theme}-${side}.webp`}
      alt=""
    />
  );
  const portrait = (label: string) => (
    <div className={styles.detailPortrait} aria-label={label}>
      {!concealed && player.photo ? (
        <Image
          src={player.photo}
          alt={`Fotografia de ${player.name}`}
          width={520}
          height={520}
          unoptimized
        />
      ) : (
        <strong>{concealed ? "?" : initials}</strong>
      )}
    </div>
  );
  const shown = (value: number | string) => (concealed ? "—" : value);
  const name = concealed ? "CROMO POR DESCOBRIR" : player.name;
  const extras = concealed ? undefined : player.extras;
  const automatic: Partial<Record<(typeof cromoBadgeIds)[number], boolean>> = {
    champion: !!stats?.champion,
    "vale-tudo": !!stats?.teamOfWeek,
    trade: (player.count ?? 0) > 1,
  };
  const history = historyDivisions.filter((d) => extras?.history?.[d]);
  const backTitle = socialLabels?.backTitle || "VALE TUDO";
  const signature = player.back?.signature;
  return (
    <article
      className={styles.expandedCromo}
      data-cromo-detail
      data-theme={theme}
      data-face={face}
      aria-label={`Cromo detalhado de ${player.name}`}
    >
      <section className={styles.detailFace} aria-label="Frente do cromo">
        {art("front")}
        <div className={styles.detailRating}>
          <strong>{shown(player.assessment?.overall ?? "—")}</strong>
          <b>{concealed ? "" : initials}</b>
          <span>
            RATING
            <br />
            {player.assessment?.manual ? "DO CLUBE" : "COMPETITIVO"}
          </span>
        </div>
        {portrait(`Frente de ${player.name}`)}
        <div className={styles.detailSeason}>
          <small>HISTÓRICO DE DIVISÕES</small>
          {history.length ? (
            history.map((division) => (
              <span data-division={division} key={division}>
                <b>{division.toUpperCase()}</b>
                {extras!.history![division]}
              </span>
            ))
          ) : (
            <span data-division={theme}>
              <b>{player.division.toUpperCase()}</b>
              {season}
            </span>
          )}
        </div>
        <h3
          className={styles.detailName}
          style={{
            fontSize: `min(10.4cqw, ${Math.floor(130 / name.length)}cqw)`,
          }}
        >
          {name}
        </h3>
        <section aria-label="Atributos de padel">
          <h4 className={styles.srOnly}>ATRIBUTOS PADEL</h4>
          <dl className={styles.detailAttributes}>
            {expandedAttributeLabels.map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{shown(attributes?.[key] ?? "—")}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section aria-label="Estatísticas">
          <h4 className={styles.srOnly}>VITÓRIAS E DERROTAS</h4>
          <dl className={styles.detailResults}>
            {(
              [
                ["Jogos", stats?.played ?? 0],
                ["Vitórias", stats?.won ?? 0],
                ["Derrotas", losses],
                ["Win rate", `${winRate}%`],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt className={styles.srOnly}>{label}</dt>
                <dd>{shown(value)}</dd>
              </div>
            ))}
          </dl>
          <dl className={styles.detailClub}>
            {(
              [
                ["Ataques", stats?.attacks ?? 0],
                ["Defesas", stats?.defenses ?? 0],
                ["Fair play", social?.fairplay ?? "—"],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{shown(value)}</dd>
              </div>
            ))}
          </dl>
          <h4 className={styles.srOnly}>ÚLTIMAS JORNADAS</h4>
          <div className={styles.detailForm}>
            {concealed || !stats?.recent.length
              ? "—"
              : stats.recent.slice(-5).map((result, index) => (
                  <span data-result={result} key={`${result}-${index}`}>
                    {result}
                  </span>
                ))}
          </div>
        </section>
        {historyDivisions.map(
          (division) =>
            division !== theme &&
            !extras?.history?.[division] && (
              <i
                className={styles.detailUnplayed}
                data-division={division}
                key={division}
                aria-hidden="true"
              />
            ),
        )}
      </section>
      <section className={styles.detailFace} aria-label="Verso do cromo">
        {art("back")}
        <strong
          className={styles.detailBackTitle}
          style={{
            fontSize: `min(3.6cqw, ${Math.floor(440 / (backTitle.length + 3)) / 10}cqw)`,
          }}
        >
          <span aria-hidden="true">{socialLabels?.backIcon ?? "⚡"}</span>
          {backTitle}
        </strong>
        {portrait(`Verso de ${player.name}`)}
        <blockquote className={styles.detailQuote}>
          “
          {player.back?.slogan || "MAIS JOGOS, MELHORES AMIGOS, MAIS HISTÓRIAS"}
          ”
        </blockquote>
        <span className={styles.detailSignature}>
          {player.back?.nickname || player.name}
          {!concealed && !!signature?.length && (
            <svg viewBox="0 0 360 42" role="img" aria-label="Assinatura">
              {signature.map((stroke, i) => (
                <polyline
                  key={i}
                  points={stroke
                    .map((p) => `${p.x * 360},${p.y * 42}`)
                    .join(" ")}
                />
              ))}
            </svg>
          )}
        </span>
        <section className={styles.detailBadges} aria-label="Distintivos">
          <h4 className={styles.srOnly}>DISTINTIVOS</h4>
          {cromoBadgeIds.map((key) => {
            const active =
              !concealed && (extras?.badges?.[key] ?? automatic[key] ?? false);
            const custom = socialLabels?.badges?.[key];
            return (
              <figure
                key={key}
                data-active={active}
                data-custom={!!custom?.image}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    custom?.image
                      ? `/api/badges/${custom.image}`
                      : `/cromos/detail/badge-${key}.webp`
                  }
                  alt={custom?.name ?? cromoBadges[key]}
                />
                {custom?.name && (
                  // Drawn over the ribbon, which has the old name baked in.
                  <span aria-hidden="true">{custom.name}</span>
                )}
                <figcaption className={styles.srOnly}>
                  {active ? "Conquistado" : "Por conquistar"}
                </figcaption>
              </figure>
            );
          })}
        </section>
        <section aria-label="Atributos Vale Tudo">
          <h4 className={styles.srOnly}>ATRIBUTOS VALE TUDO</h4>
          <dl className={styles.detailSocial}>
            {socialRows.map(([key, label]) => {
              const value = concealed ? null : social?.[key];
              return (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>
                    <span>
                      <i style={{ width: `${value ?? 0}%` }} />
                    </span>
                    <strong>{value ?? "—"}</strong>
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
        <span className={styles.detailRank}>
          {reputation === null || concealed
            ? "POR DESCOBRIR"
            : `${reputation >= 85 ? "LENDÁRIO" : reputation >= 65 ? "GUERREIRO" : "COMPETIDOR"} ${reputation}`}
        </span>
        <div className={styles.detailTypes}>
          <small className={styles.srOnly}>TIPO DE JOGADOR</small>
          {/* Only the chosen types: all four are unreadable on a phone. */}
          {playerTypes
            .filter((type) => extras?.types?.includes(type))
            .map((type) => (
              <span key={type}>{type}</span>
            ))}
          {!extras?.types?.length && <b>—</b>}
        </div>
      </section>
    </article>
  );
}
export function StickerAlbum({
  revision,
  queryKey = "",
  settingsView = false,
}: {
  revision?: unknown;
  queryKey?: string;
  /** The admin's settings, grants and voucher checks, without the album. */
  settingsView?: boolean;
}) {
  const [albumTab, setAlbumTab] = useState<
    "collection" | "duplicates" | "community" | "negotiations" | "history"
  >("collection");
  const queryRef = useRef<StickerQuery>({});
  const lastQuery = useRef<string | null>(null);
  const reportId = new URLSearchParams(queryKey).get("report") ?? undefined;
  const [data, setData] = useState<StickerAlbumView | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>(defaults),
    [dirty, setDirty] = useState(false),
    [query, setQuery] = useState(""),
    [missingOnly, setMissingOnly] = useState(false),
    [revealed, setRevealed] = useState<StickerPack | null>(null),
    [motion, setMotion] = useState(false),
    [code, setCode] = useState(""),
    [reducedMotion, setReducedMotion] = useState(false),
    [page, setPage] = useState("");
  const previewRef = useRef<HTMLDialogElement>(null);
  const [focused, setFocused] = useState("");
  const [focusedBack, setFocusedBack] = useState(false);
  const [focusedInstitution, setFocusedInstitution] = useState<
    { kind: "club" } | { kind: "court"; name: string; number: number } | null
  >(null);
  const focusedPlayer = data?.roster.find(
    (player) => player.playerId === focused,
  );
  const dirtyRef = useRef(false),
    editedSeason = useRef<string | null>(null),
    sequence = useRef(0),
    requestId = useRef<string | null>(null),
    busyRef = useRef(false),
    lastShake = useRef(0),
    albumRef = useRef<HTMLElement>(null);
  dirtyRef.current = dirty;
  const refresh = useCallback(async () => {
    const n = ++sequence.current;
    try {
      const params = new URLSearchParams();
      if (queryRef.current.seasonId)
        params.set("epoca", queryRef.current.seasonId);
      if (queryRef.current.tradeId)
        params.set("negociacao", queryRef.current.tradeId);
      if (queryRef.current.beforeMessageId)
        params.set("antes", queryRef.current.beforeMessageId);
      if (queryRef.current.messageId)
        params.set("mensagem", queryRef.current.messageId);
      const response = await fetch(`/api/album?${params}`, {
        cache: "no-store",
      });
      const value = await response.json();
      if (
        !response.ok &&
        sequence.current === n &&
        [401, 403].includes(response.status)
      )
        setData(null);
      if (!response.ok)
        throw new Error(
          value.error ?? "Não foi possível carregar a caderneta.",
        );
      if (sequence.current !== n) return;
      const album = value as StickerAlbumView;
      setData(album);
      if (!dirtyRef.current)
        setDraft(
          album.settings ? { ...defaults, ...album.settings } : defaults,
        );
    } catch (e) {
      if (sequence.current === n)
        setError(e instanceof Error ? e.message : "Erro de ligação.");
    }
  }, []);
  useEffect(() => {
    if (lastQuery.current !== queryKey) {
      const params = new URLSearchParams(queryKey);
      const hash = window.location.hash.slice(1);
      queryRef.current = {
        seasonId: params.get("epoca") ?? "",
        tradeId: params.get("negociacao") ?? "",
        messageId: hash.startsWith("mensagem-") ? hash.slice(9) : "",
      };
      if (params.has("negociacao") || params.has("negociacoes"))
        setAlbumTab("negotiations");
      else if (params.has("report")) setAlbumTab("history");
      lastQuery.current = queryKey;
    }
    void refresh();
    return () => {
      sequence.current++;
    };
  }, [refresh, revision, queryKey]);
  const selectTrade = useCallback(
    async (query: StickerQuery) => {
      setRevealed(null);
      if (query.seasonId !== queryRef.current.seasonId)
        requestId.current = null;
      previewRef.current?.close();
      queryRef.current = {
        seasonId: query.seasonId,
        tradeId: query.tradeId,
        beforeMessageId: query.beforeMessageId ?? "",
        messageId: query.messageId ?? "",
      };
      setData((previous) =>
        previous && previous.trading
          ? {
              ...previous,
              trading: {
                ...previous.trading,
                selectedTrade: null,
                messages: [],
              },
            }
          : previous,
      );
      if (query.tradeId) setAlbumTab("negotiations");
      const params = new URLSearchParams(window.location.search);
      if (query.seasonId) params.set("epoca", query.seasonId);
      else params.delete("epoca");
      if (query.tradeId) params.set("negociacao", query.tradeId);
      else params.delete("negociacao");
      params.delete("report");
      const next = params.toString();
      // Next's native-history integration updates the parent useSearchParams as well.
      lastQuery.current = next;
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${next ? `?${next}` : ""}`,
      );
      await refresh();
    },
    [refresh],
  );
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setReducedMotion(preference.matches);
      if (preference.matches) setMotion(false);
    };
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  const act = useCallback(
    async (command: unknown, success: string) => {
      if (busyRef.current) return null;
      busyRef.current = true;
      setBusy(true);
      setError("");
      setMessage("");
      try {
        const result = await engagementCommand(command);
        queryRef.current.beforeMessageId = "";
        queryRef.current.messageId = "";
        if (result?.unavailable) {
          await refresh();
          throw new Error(
            result.reason ?? "A negociação já não está disponível.",
          );
        }
        setMessage(success);
        await refresh();
        return result;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Não foi possível concluir.");
        return null;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [refresh],
  );
  const openPack = useCallback(async () => {
    if (
      !data?.season ||
      !data.settings?.enabled ||
      data.remainingPacks < 1 ||
      revealed ||
      busyRef.current
    )
      return;
    requestId.current ??= crypto.randomUUID();
    const result = await act(
      {
        type: data.isAdmin ? "admin.stickers.open" : "stickers.open",
        seasonId: data.season._id,
        requestId: requestId.current,
      },
      "Saqueta aberta. Os cromos foram guardados na tua coleção.",
    );
    if (result?.pack) {
      lastShake.current = Date.now();
      setRevealed(result.pack);
      requestId.current = null;
    }
  }, [data, act, revealed]);
  useEffect(() => {
    if (!motion) return;
    const shake = (event: DeviceMotionEvent) => {
      const a = event.acceleration;
      if (!a) return;
      const strength =
        Math.abs(a.x ?? 0) + Math.abs(a.y ?? 0) + Math.abs(a.z ?? 0);
      if (strength > 24 && Date.now() - lastShake.current > 3000) {
        lastShake.current = Date.now();
        void openPack();
      }
    };
    window.addEventListener("devicemotion", shake);
    return () => window.removeEventListener("devicemotion", shake);
  }, [motion, openPack]);
  async function enableMotion() {
    try {
      const api = window.DeviceMotionEvent as typeof DeviceMotionEvent & {
        requestPermission?: () => Promise<string>;
      };
      if (!api)
        throw new Error(
          "Este dispositivo não suporta o movimento. Usa o botão Abrir saqueta.",
        );
      if (
        api.requestPermission &&
        (await api.requestPermission()) !== "granted"
      )
        throw new Error(
          "Movimento não autorizado. Podes abrir a saqueta pelo botão.",
        );
      setMotion(true);
      setMessage(
        "Movimento ativo. Abana o telemóvel para abrir uma saqueta; o botão continua disponível.",
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Usa o botão para abrir a saqueta.",
      );
    }
  }
  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    if (!dirtyRef.current) editedSeason.current = data?.season?._id ?? null;
    setDirty(true);
    setDraft((d) => ({ ...d, [key]: value }));
  }
  async function save() {
    if (!data?.season) return;
    if (editedSeason.current && editedSeason.current !== data.season._id) {
      setError(
        "Este rascunho pertence a outra época. Carrega a configuração atual antes de guardar.",
      );
      return;
    }
    const result = await act(
      {
        type: "admin.stickers.settings",
        seasonId: data.season._id,
        expectedVersion: draft.version,
        enabled: draft.enabled,
        communityEnabled: draft.communityEnabled,
        tradesEnabled: draft.tradesEnabled,
        maxTradeCopies: draft.maxTradeCopies,
        maxPendingTrades: draft.maxPendingTrades,
        tradeHours: draft.tradeHours,
        dailyPacks: draft.dailyPacks,
        packSize: draft.packSize,
        rewardEnabled: draft.rewardEnabled,
        rewardTitle: draft.rewardTitle,
        rewardMetric: draft.rewardMetric,
        rewardTarget: draft.rewardTarget,
      },
      "Configuração da caderneta guardada.",
    );
    if (result) {
      editedSeason.current = null;
      dirtyRef.current = false;
      setDirty(false);
      await refresh();
    }
  }
  const settings = data?.settings;
  const isAdmin = data?.isAdmin ?? data?.trading?.isAdmin ?? false;
  const adminSettings = settingsView && isAdmin;
  const roster = data?.roster ?? [];
  const divisions = Array.from(
    new Map(roster.map((p) => [p.divisionCode, p.division])).entries(),
  ).map(([code, name]) => ({ code, name }));
  // Numbers follow the names, so a cromo keeps its place when rankings move.
  const slots = [...roster].sort(
    (a, b) =>
      divisions.findIndex((d) => d.code === a.divisionCode) -
        divisions.findIndex((d) => d.code === b.divisionCode) ||
      a.name.localeCompare(b.name, "pt-PT"),
  );
  const hasClub = !!data?.courts;
  const activePage =
    page === "club" && hasClub
      ? "club"
      : (divisions.find((d) => d.code === page) ?? divisions[0])?.code;
  const search = query.trim().toLocaleLowerCase("pt-PT");
  // A search looks through every division.
  const shown = slots.filter(
    (p) =>
      (search
        ? p.name.toLocaleLowerCase("pt-PT").includes(search)
        : p.divisionCode === activePage) &&
      (!missingOnly || !p.count),
  );
  const duplicates = slots.filter((p) => p.count > 1);
  const trading = ["negotiations", "duplicates", "history"].includes(albumTab);
  const waiting =
    data?.trading?.trades.filter(
      (trade) => trade.status === "PENDING" && trade.canRespond,
    ).length ?? 0;
  const conflict =
    dirty &&
    ((settings?.version ?? 0) !== draft.version ||
      (!!editedSeason.current && editedSeason.current !== data?.season?._id));
  const progress = settings && data ? data.progress[settings.rewardMetric] : 0;
  const ownReward = data?.ownRewards.find(
    (r) => r.campaignId === settings?.campaignId,
  );
  const redemption = data?.redemptions.find(
    (r) => r.code.toUpperCase() === code.trim().toUpperCase(),
  );
  /** Turns to the page of the first new cromo and brings it on screen. */
  function showInAlbum() {
    const ids = revealed?.stickerPlayerIds ?? [];
    const fresh =
      ids.find(
        (id) =>
          (roster.find((p) => p.playerId === id)?.count ?? 0) <=
          ids.filter((other) => other === id).length,
      ) ?? ids[0];
    setPage(roster.find((p) => p.playerId === fresh)?.divisionCode ?? "");
    setQuery("");
    setMissingOnly(false);
    setMessage("");
    setAlbumTab("collection");
    setRevealed(null);
    // After the dialog has closed and the page has turned.
    setTimeout(
      () =>
        albumRef.current
          ?.querySelector(`[data-player="${fresh}"]`)
          ?.scrollIntoView({ block: "center" }),
      0,
    );
  }
  function sticker(playerId: string, index: number, reveal = false) {
    const p = roster.find((p) => p.playerId === playerId);
    if (!p) return null;
    const repeats =
      reveal && revealed
        ? revealed.stickerPlayerIds.slice(0, index).includes(playerId) ||
          p.count >
            revealed.stickerPlayerIds.filter((id) => id === playerId).length
        : false;
    const number = String(slots.indexOf(p) + 1).padStart(3, "0");
    const missing = !reveal && p.count < 1;
    const art = (
      <div className={styles.cardArtwork}>
        <PlayerStickerArtwork
          name={p.name}
          photo={p.photo}
          theme={
            p.divisionCode === "ouro" || p.divisionCode === "prata"
              ? p.divisionCode
              : "bronze"
          }
          assessment={p.assessment}
          concealed={false}
          competitive
        />
      </div>
    );
    return (
      <article
        className={styles.sticker}
        data-division={p.divisionCode.toUpperCase()}
        data-owned={!missing}
        data-player={playerId}
        key={`${playerId}-${index}`}
      >
        {missing ? (
          <div className={styles.emptySlot}>
            <strong>{number}</strong>
            <span>Em falta</span>
          </div>
        ) : reveal ? (
          art
        ) : (
          <button
            type="button"
            className={styles.cromoButton}
            aria-label={`Ampliar cromo de ${p.name}`}
            onClick={() => {
              setFocusedInstitution(null);
              setFocusedBack(false);
              setFocused(p.playerId);
              previewRef.current?.showModal();
            }}
          >
            {art}
            {p.count > 1 && <span className={styles.copies}>×{p.count}</span>}
          </button>
        )}
        <span className={styles.cardName}>{p.name}</span>
        {reveal && (
          <span className={styles.quantity} data-new={!repeats}>
            {repeats ? "Repetido" : "Novo!"}
          </span>
        )}
      </article>
    );
  }
  return (
    <section className={styles.layout} aria-label="Caderneta de cromos">
      <header className={styles.header}>
        <div>
          {isAdmin && data?.preview && (
            <span className={styles.badge}>Fechada aos jogadores</span>
          )}
          <h2>Caderneta Neivini</h2>
          <p className={styles.hint}>
            {adminSettings
              ? "O que os jogadores podem fazer na caderneta."
              : "Um cromo por jogador. Junta-os todos."}
          </p>
        </div>
        {(data?.seasons?.length ?? 0) > 1 ? (
          <label>
            Época da caderneta
            <select
              value={data!.season?._id ?? ""}
              onChange={(event) =>
                void selectTrade({ seasonId: event.target.value, tradeId: "" })
              }
            >
              {data!.seasons!.map((season) => (
                <option key={season.id} value={season.id}>
                  {season.name}
                  {season.active ? "" : " · Encerrada"}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span>{data?.season?.name}</span>
        )}
      </header>
      {data?.season && !adminSettings && (
        <nav className={styles.tabs} aria-label="Secções da caderneta">
          {(
            [
              ["collection", "Álbum", albumTab === "collection"],
              ["negotiations", "Trocas", trading],
              ["community", "Comunidade", albumTab === "community"],
            ] as const
          ).map(([id, label, active]) => (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setMessage("");
                setAlbumTab(id);
              }}
            >
              {label}
              {id === "negotiations" && !!waiting && (
                <span className={styles.tabCount}>{waiting}</span>
              )}
            </button>
          ))}
        </nav>
      )}
      {data?.season && !adminSettings && trading && (
        <nav className={styles.subTabs} aria-label="Trocas">
          {(
            [
              ["negotiations", "Propostas"],
              ["duplicates", `Repetidos (${duplicates.length})`],
              ["history", "Histórico"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={albumTab === id}
              onClick={() => {
                setMessage("");
                setAlbumTab(id);
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      {error && (
        <div role="alert" className={`${styles.notice} ${styles.error}`}>
          {error}
        </div>
      )}
      {message && (
        <div role="status" className={styles.notice}>
          {message}
        </div>
      )}
      {!data ? (
        <p>A carregar a caderneta…</p>
      ) : !data.season ? (
        <div className={styles.notice}>
          É necessária uma época ativa para iniciar a coleção.
        </div>
      ) : (
        <>
          {!adminSettings && albumTab === "collection" && (
            <>
              <div className={styles.hero}>
                <div className={styles.score}>
                  <strong>
                    {data.progress.collected}
                    <small> de {data.progress.total}</small>
                  </strong>
                  <span>cromos diferentes</span>
                </div>
                <progress
                  className={styles.progress}
                  value={data.progress.collected}
                  max={Math.max(1, data.progress.total)}
                  aria-label="Progresso da coleção"
                />
                <button
                  className={styles.openPack}
                  disabled={
                    busy ||
                    !settings?.enabled ||
                    !data.remainingPacks ||
                    !data.roster.length
                  }
                  onClick={() => void openPack()}
                >
                  {busy ? "A abrir…" : "Abrir saqueta"}
                </button>
                <p className={styles.hint}>
                  {!settings?.enabled
                    ? isAdmin
                      ? "As saquetas estão desligadas. Liga-as em Definições da caderneta."
                      : "As saquetas estão em pausa."
                    : data.remainingPacks
                      ? `${data.remainingPacks} ${data.remainingPacks === 1 ? "saqueta" : "saquetas"} por abrir hoje · ${settings.packSize} cromos cada`
                      : data.season.active
                        ? "Já abriste as de hoje. Há mais depois da meia-noite."
                        : "Esta época já terminou."}
                </p>
                {!!data.remainingPacks &&
                  settings?.enabled &&
                  !reducedMotion && (
                    <button
                      type="button"
                      className={styles.plain}
                      onClick={() =>
                        motion ? setMotion(false) : void enableMotion()
                      }
                    >
                      {motion
                        ? "Desativar movimento"
                        : "Abrir a abanar o telemóvel"}
                    </button>
                  )}
              </div>
              {settings?.rewardEnabled && (
                <section className={styles.panel}>
                  <h3>Prémio: {settings.rewardTitle}</h3>
                  <p>
                    {metricNames[settings.rewardMetric]}:{" "}
                    <strong>
                      {Math.min(progress, settings.rewardTarget)} de{" "}
                      {settings.rewardTarget}
                    </strong>
                  </p>
                  <progress
                    className={styles.progress}
                    value={Math.min(progress, settings.rewardTarget)}
                    max={settings.rewardTarget}
                    aria-label="Progresso da recompensa"
                  />
                  {ownReward ? (
                    <div className={styles.voucher}>
                      <code>{ownReward.code}</code>
                      <span>
                        {ownReward.status === "REDEEMED"
                          ? "Recompensa entregue"
                          : "Vale disponível — apresenta este código no clube"}
                      </span>
                    </div>
                  ) : (
                    progress >= settings.rewardTarget && (
                      <div className={styles.actions}>
                        <button
                          disabled={busy || !settings.enabled}
                          onClick={() =>
                            void act(
                              {
                                type: isAdmin
                                  ? "admin.stickers.claim"
                                  : "stickers.claim",
                                seasonId: data.season!._id,
                              },
                              "Vale criado. Apresenta o código no clube.",
                            )
                          }
                        >
                          Obter vale
                        </button>
                      </div>
                    )
                  )}
                </section>
              )}
              <section
                ref={albumRef}
                className={styles.albumSection}
                aria-label="Álbum Neivini"
              >
                <div className={styles.pages} role="group" aria-label="Páginas">
                  {divisions.map((d) => {
                    const cards = roster.filter(
                      (p) => p.divisionCode === d.code,
                    );
                    return (
                      <button
                        type="button"
                        key={d.code}
                        aria-pressed={!search && activePage === d.code}
                        onClick={() => {
                          setQuery("");
                          setPage(d.code);
                        }}
                      >
                        {d.name}
                        <small>
                          {cards.filter((p) => p.count > 0).length}/
                          {cards.length}
                        </small>
                      </button>
                    );
                  })}
                  {hasClub && (
                    <button
                      type="button"
                      aria-pressed={!search && activePage === "club"}
                      onClick={() => {
                        setQuery("");
                        setPage("club");
                      }}
                    >
                      Clube
                    </button>
                  )}
                </div>
                <div className={styles.tools}>
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Procurar jogador"
                    aria-label="Procurar jogador"
                  />
                  <label>
                    <input
                      type="checkbox"
                      checked={missingOnly}
                      onChange={(e) => setMissingOnly(e.target.checked)}
                    />
                    Só em falta
                  </label>
                </div>
                {!search && activePage === "club" ? (
                  <div className={styles.institutionPage}>
                    <div className={styles.institutionGrid}>
                      <article className={styles.clubSticker}>
                        <button
                          type="button"
                          className={styles.institutionCromoButton}
                          aria-label="Ampliar cromo do Neiva Padel Club"
                          onClick={() => {
                            setFocused("");
                            setFocusedInstitution({ kind: "club" });
                            previewRef.current?.showModal();
                          }}
                        />
                        <span className={styles.specialNumber}>NPC · 001</span>
                        <Image
                          src="/neiva-club-transparent.png"
                          alt="Símbolo do Neiva Padel Club"
                          width={320}
                          height={320}
                        />
                        <small>CASA OFICIAL DA FIGHT CLUB</small>
                        <strong>NEIVA PADEL CLUB</strong>
                        <p>Competição, comunidade e paixão pelo padel.</p>
                      </article>
                      {(data.courts ?? []).map((court, index) => (
                        <article
                          className={styles.courtSticker}
                          data-court-sticker
                          key={court.id}
                        >
                          <button
                            type="button"
                            className={styles.institutionCromoButton}
                            aria-label={`Ampliar cromo de ${court.name}`}
                            onClick={() => {
                              setFocused("");
                              setFocusedInstitution({
                                kind: "court",
                                name: court.name,
                                number: index + 1,
                              });
                              previewRef.current?.showModal();
                            }}
                          />
                          <span className={styles.specialNumber}>
                            CAMPO · {String(index + 1).padStart(3, "0")}
                          </span>
                          <div
                            className={styles.courtIllustration}
                            aria-hidden="true"
                          >
                            <span />
                          </div>
                          <small>NEIVA PADEL CLUB</small>
                          <strong>{court.name}</strong>
                          <p>Palco oficial dos jogos Fight Club.</p>
                        </article>
                      ))}
                    </div>
                  </div>
                ) : !roster.length ? (
                  <p>Ainda não há jogadores nesta época.</p>
                ) : !shown.length ? (
                  <p>
                    {search
                      ? "Nenhum jogador com esse nome."
                      : "Tens esta página completa."}
                  </p>
                ) : (
                  <div className={styles.albumGrid}>
                    {shown.map((p, i) => sticker(p.playerId, i))}
                  </div>
                )}
              </section>
              <details className={styles.panel}>
                <summary>Como funciona</summary>
                <p className={styles.hint}>
                  Há {settings?.dailyPacks ?? 1}{" "}
                  {(settings?.dailyPacks ?? 1) === 1 ? "saqueta" : "saquetas"}{" "}
                  por dia; renovam à meia-noite de Lisboa. Podem sair repetidos,
                  que podes trocar. Os valores dos cromos mudam com os
                  resultados confirmados. A coleção é da tua conta. Para o
                  prémio, cada dia conta uma só visita e os jogos contam depois
                  de confirmados.
                </p>
              </details>
            </>
          )}
          {revealed && (
            <StickerReveal
              ids={revealed.stickerPlayerIds}
              card={(id, i) => sticker(id, i, true)}
              onClose={() => setRevealed(null)}
              onShowAlbum={showInAlbum}
            />
          )}
          {!adminSettings && albumTab === "duplicates" && (
            <section className={styles.panel}>
              <h3>Repetidos</h3>
              {!duplicates.length ? (
                <p>Ainda não tens cromos repetidos.</p>
              ) : (
                <div className={styles.albumGrid}>
                  {duplicates.map((p, i) => sticker(p.playerId, i))}
                </div>
              )}
            </section>
          )}
          {adminSettings && (
            <section className={styles.panel}>
              <h3>Configuração da caderneta</h3>
              <p className={styles.hint}>
                Enquanto estiver fechada, só os administradores veem a
                caderneta. Ao abrir, os jogadores são avisados.
              </p>
              {conflict && (
                <div role="alert" className={styles.notice}>
                  Outro administrador alterou a configuração. O teu rascunho foi
                  preservado.{" "}
                  <button
                    className={styles.button}
                    onClick={() => {
                      dirtyRef.current = false;
                      editedSeason.current = null;
                      setDirty(false);
                      void refresh();
                    }}
                  >
                    Carregar versão atual
                  </button>
                </div>
              )}
              {draft.communityEnabled && !draft.enabled && (
                <p role="alert" className={styles.notice}>
                  Os jogadores serão avisados para abrir uma saqueta, mas as
                  saquetas estão desligadas.
                </p>
              )}
              <div className={styles.form}>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={draft.communityEnabled}
                    onChange={(event) =>
                      change("communityEnabled", event.target.checked)
                    }
                  />
                  Abrir a caderneta aos jogadores
                </label>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={draft.enabled}
                    onChange={(e) => change("enabled", e.target.checked)}
                  />
                  Permitir abrir saquetas
                </label>
                <label>
                  Saquetas por dia
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={draft.dailyPacks}
                    onChange={(e) =>
                      change("dailyPacks", Number(e.target.value))
                    }
                  />
                </label>
                <label>
                  Cromos por saqueta
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={draft.packSize}
                    onChange={(e) => change("packSize", Number(e.target.value))}
                  />
                </label>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={draft.rewardEnabled}
                    onChange={(e) => change("rewardEnabled", e.target.checked)}
                  />
                  Ativar o prémio
                </label>
                <label>
                  Nome do prémio
                  <input
                    maxLength={120}
                    value={draft.rewardTitle}
                    onChange={(e) => change("rewardTitle", e.target.value)}
                  />
                </label>
                <label>
                  O prémio conta
                  <select
                    value={draft.rewardMetric}
                    onChange={(e) =>
                      change(
                        "rewardMetric",
                        e.target.value as StickerRewardMetric,
                      )
                    }
                  >
                    {Object.entries(metricNames).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Quantidade para ganhar
                  <input
                    type="number"
                    min="1"
                    max={draft.rewardMetric === "collection" ? 100 : 10000}
                    value={draft.rewardTarget}
                    onChange={(e) =>
                      change("rewardTarget", Number(e.target.value))
                    }
                  />
                </label>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={draft.tradesEnabled}
                    onChange={(event) =>
                      change("tradesEnabled", event.target.checked)
                    }
                  />
                  Permitir trocas de cromos
                </label>
                <label>
                  Exemplares máximos por lado
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={draft.maxTradeCopies}
                    onChange={(event) =>
                      change("maxTradeCopies", Number(event.target.value))
                    }
                  />
                </label>
                <label>
                  Negociações pendentes por conta
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={draft.maxPendingTrades}
                    onChange={(event) =>
                      change("maxPendingTrades", Number(event.target.value))
                    }
                  />
                </label>
                <label>
                  Validade das propostas (horas)
                  <input
                    type="number"
                    min={1}
                    max={168}
                    value={draft.tradeHours}
                    onChange={(event) =>
                      change("tradeHours", Number(event.target.value))
                    }
                  />
                </label>
              </div>
              <p className={styles.hint}>
                Alterar a campanha de recompensa inicia um novo objetivo; os
                vales já emitidos são preservados.
              </p>
              <div className={styles.actions}>
                <button disabled={busy || conflict} onClick={() => void save()}>
                  Guardar configuração da caderneta
                </button>
                {dirty && <small>Alterações por guardar</small>}
              </div>
            </section>
          )}
          {data.trading &&
            !adminSettings &&
            (albumTab === "community" ||
              albumTab === "negotiations" ||
              albumTab === "history") && (
              <StickerCommunity
                key={`${data.currentPlayerId}:${data.isAdmin}:${data.season?._id}:${albumTab}:${data.trading.selectedTrade?.id ?? "none"}`}
                data={data}
                mode={albumTab}
                busy={busy}
                act={act}
                select={selectTrade}
                reportId={reportId}
              />
            )}
        </>
      )}
      {data &&
        data.ownRewards.some(
          (r) =>
            r.campaignId !== settings?.campaignId || !settings?.rewardEnabled,
        ) && (
          <section className={styles.panel}>
            <h3>Os teus vales anteriores</h3>
            {data.ownRewards
              .filter(
                (r) =>
                  r.campaignId !== settings?.campaignId ||
                  !settings?.rewardEnabled,
              )
              .map((reward) => (
                <div className={styles.voucher} key={reward._id}>
                  <strong>{reward.title}</strong>
                  <code>{reward.code}</code>
                  <span>
                    {reward.status === "REDEEMED"
                      ? "Recompensa entregue"
                      : "Vale por utilizar"}
                  </span>
                </div>
              ))}
          </section>
        )}
      {data?.season?.active && adminSettings && (
        <StickerGrantPanel
          roster={data.roster}
          seasonId={data.season._id}
          busy={busy}
          act={act}
        />
      )}
      {data && adminSettings && (
        <section className={styles.panel}>
          <h3>Validar entrega no clube</h3>
          <p className={styles.hint}>
            Consulta o código apresentado. A entrega fica registada com o
            administrador e só pode acontecer uma vez.
          </p>
          <div className={styles.form}>
            <label>
              Código do vale
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Código apresentado no clube"
              />
            </label>
          </div>
          {code && !redemption && <p>Vale não encontrado nesta época.</p>}
          {redemption && (
            <div className={styles.voucher}>
              <strong>{redemption.title}</strong>
              <span>
                {data.roster.find(
                  (player) => player.playerId === redemption.playerId,
                )?.name ?? "Colecionador"}
              </span>
              <code>{redemption.code}</code>
              {redemption.status === "REDEEMED" ? (
                <span>Este vale já foi entregue.</span>
              ) : (
                <button
                  className={styles.button}
                  disabled={busy}
                  onClick={() =>
                    void act(
                      {
                        type: "admin.stickers.redeem",
                        rewardId: redemption._id,
                        code: redemption.code,
                        expectedVersion: redemption.version,
                      },
                      "Entrega registada. O vale foi utilizado.",
                    )
                  }
                >
                  Confirmar entrega da recompensa
                </button>
              )}
            </div>
          )}
        </section>
      )}
      <dialog
        ref={previewRef}
        className={`${styles.cromoDialog} ${focusedPlayer ? styles.playerCromoDialog : ""}`}
        aria-label="Cromo ampliado"
        onClose={() => {
          setFocused("");
          setFocusedBack(false);
          setFocusedInstitution(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) previewRef.current?.close();
        }}
      >
        <button
          type="button"
          autoFocus
          className={styles.closePreview}
          onClick={() => previewRef.current?.close()}
        >
          Fechar
        </button>
        {focusedPlayer && (
          <div
            className={styles.faceTabs}
            role="group"
            aria-label="Faces do cromo"
          >
            <button
              type="button"
              aria-pressed={!focusedBack}
              onClick={() => setFocusedBack(false)}
            >
              Frente
            </button>
            <button
              type="button"
              aria-pressed={focusedBack}
              disabled={focusedPlayer.count < 1}
              onClick={() => setFocusedBack(true)}
            >
              Verso
            </button>
          </div>
        )}
        {focusedPlayer && (
          <div className={styles.expandedArtwork}>
            <ExpandedPlayerSticker
              player={focusedPlayer}
              socialLabels={data?.backSettings}
              season={data?.season?.name}
              face={focusedBack ? "back" : "front"}
            />
          </div>
        )}
        {focusedInstitution?.kind === "club" && (
          <article className={styles.clubSticker}>
            <span className={styles.specialNumber}>NPC · 001</span>
            <Image
              src="/neiva-club-transparent.png"
              alt="Símbolo do Neiva Padel Club"
              width={320}
              height={320}
            />
            <small>CASA OFICIAL DA FIGHT CLUB</small>
            <strong>NEIVA PADEL CLUB</strong>
            <p>Competição, comunidade e paixão pelo padel.</p>
          </article>
        )}
        {focusedInstitution?.kind === "court" && (
          <article className={styles.courtSticker}>
            <span className={styles.specialNumber}>
              CAMPO · {String(focusedInstitution.number).padStart(3, "0")}
            </span>
            <div className={styles.courtIllustration} aria-hidden="true">
              <span />
            </div>
            <small>NEIVA PADEL CLUB</small>
            <strong>{focusedInstitution.name}</strong>
            <p>Palco oficial dos jogos Fight Club.</p>
          </article>
        )}
      </dialog>
    </section>
  );
}
