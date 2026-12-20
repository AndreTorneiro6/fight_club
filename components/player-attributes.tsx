"use client";
import { useRef, useState } from "react";
import { PlayerStickerArtwork } from "./player-sticker-artwork";
import { rasterizeCardSvg } from "./gamification-export";
import {
  attributeKeys,
  normalizePlayerAttributes,
  personalRating,
  type PadelAttributes,
  type PlayerAttributes,
} from "@/lib/padel-attributes";
import type { PlayerCard } from "@/lib/player-cards";
import { engagementCommand, useEngagement } from "./engagement-client";
import styles from "./player-attributes.module.css";

const labels = {
  speed: "Velocidade",
  smash: "Smash",
  lob: "Lob",
  volley: "Voleio",
  defense: "Defesa",
  physic: "Físico",
};
const initial: PadelAttributes = {
  speed: 50,
  smash: 50,
  lob: 50,
  volley: 50,
  defense: 50,
  physic: 50,
};
export function PlayerAttributesEditor({
  card,
  saved,
  refresh,
  adminTarget = false,
}: {
  card: PlayerCard;
  saved: PlayerAttributes | null;
  refresh: () => Promise<void>;
  adminTarget?: boolean;
}) {
  const cardRef = useRef<HTMLElement>(null);
  const [draft, setDraft] = useState<{
    attributes: PadelAttributes;
    overall?: number;
    version: number;
  } | null>(null);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const normalized = saved ? normalizePlayerAttributes(saved) : null,
    attributes = adminTarget
      ? (saved?.attributes ?? initial)
      : (draft?.attributes ?? normalized?.attributes ?? initial),
    rating = adminTarget
      ? (saved?.overall ??
        (card.theme === "ouro" ? 80 : card.theme === "prata" ? 70 : 60))
      : (draft?.overall ?? normalized?.overall ?? personalRating(attributes));
  const badges = [
    saved ? "Perfil criado" : "Cria o teu cartão",
    ...(card.played ? ["Primeiro jogo"] : []),
    ...(card.won >= 1 ? ["Primeira vitória"] : []),
    ...(card.played >= 10 ? ["10 jogos oficiais"] : []),
    ...(card.champion ? ["Campeão"] : []),
  ];
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      await engagementCommand({
        type: "player.attributes.save",
        expectedVersion: draft?.version ?? saved?.version ?? 0,
        attributes,
        overall: rating,
      });
      await refresh();
      setDraft(null);
      setMessage("Atributos guardados no teu cartão.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível guardar.");
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    setBusy(true);
    setMessage("");
    try {
      const svg = cardRef.current?.querySelector("svg");
      if (!svg) throw new Error("Cartão indisponível.");
      const blob = await rasterizeCardSvg(svg, 1024, 1536);
      const file = new File(
        [blob],
        adminTarget ? "neivini-cromo.png" : "fight-club-cartao-pessoal.png",
        {
          type: "image/png",
        },
      );
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `${adminTarget ? "Cromo Neivini" : "Cartão"} de ${card.name}`,
          });
          return;
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") return;
        }
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setMessage("Cartão pessoal guardado como imagem.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erro ao partilhar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.editor} aria-labelledby="personal-card-title">
      <div className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>
            {adminTarget
              ? "NEIVINI · O TEU JOGO EM EVOLUÇÃO"
              : "O TEU JOGO, O TEU ESTILO"}
          </span>
          <h2 id="personal-card-title">
            {adminTarget
              ? "Cromo competitivo do jogador"
              : "O meu cartão de padel"}
          </h2>
          <p>
            {adminTarget
              ? "Os atributos começam em 50 e evoluem com os resultados oficiais da época. O rating começa em 80 na Ouro, 70 na Prata e 60 na Bronze."
              : "Personaliza os teus atributos de 0 a 99 e partilha o teu estilo em campo."}
          </p>
        </div>
        <span className={styles.tag}>
          {adminTarget ? "RESULTADOS OFICIAIS" : "AUTOAVALIAÇÃO"}
        </span>
      </div>
      <div className={styles.columns}>
        <article
          className={styles.templateCard}
          ref={cardRef}
          aria-label="Pré-visualização do cartão pessoal"
        >
          <PlayerStickerArtwork
            name={card.name}
            photo={card.photo}
            theme={card.theme}
            assessment={{ overall: rating, attributes }}
            competitive={adminTarget}
          />
        </article>
        {adminTarget ? (
          <div className={styles.form}>
            <h3>Como é calculado?</h3>
            <p>
              Cada vitória acrescenta um ponto ao rating e aumenta dois
              atributos entre 1 e 3 pontos. Cada derrota faz o inverso. A
              seleção é variada por jogo, mas determinística: recalcular o
              histórico produz sempre os mesmos valores.
            </p>
            <div className={styles.sliders}>
              <div>
                <span>
                  Overall <strong>{rating}</strong>
                </span>
              </div>
              {attributeKeys.map((key) => (
                <div key={key}>
                  <span>
                    {labels[key]} <strong>{attributes[key]}</strong>
                  </span>
                </div>
              ))}
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void share()}
              >
                {busy ? "A preparar…" : "Partilhar cromo"}
              </button>
            </div>
            {message && <p role="status">{message}</p>}
            <Achievements card={card} badges={badges} />
          </div>
        ) : (
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <h3>Como avalias o teu jogo?</h3>
            <p>
              O geral pode ser definido por ti. Sem um valor definido, usa-se a
              média dos seis atributos, arredondada. As estatísticas oficiais
              dos jogos aparecem nos cartões de competição abaixo.
            </p>
            <div className={styles.sliders}>
              <label>
                <span>
                  Overall <strong>{rating}</strong>
                </span>
                <input
                  aria-label="Overall"
                  type="range"
                  min="0"
                  max="99"
                  value={rating}
                  disabled={busy}
                  onChange={(event) =>
                    setDraft({
                      attributes,
                      overall: Number(event.target.value),
                      version: draft?.version ?? saved?.version ?? 0,
                    })
                  }
                />
              </label>
              {attributeKeys.map((key) => (
                <label key={key}>
                  <span>
                    {labels[key]} <strong>{attributes[key]}</strong>
                  </span>
                  <input
                    aria-label={labels[key]}
                    disabled={busy}
                    type="range"
                    min="0"
                    max="99"
                    value={attributes[key]}
                    onChange={(event) =>
                      setDraft({
                        attributes: {
                          ...attributes,
                          [key]: Number(event.target.value),
                        },
                        overall: rating,
                        version: draft?.version ?? saved?.version ?? 0,
                      })
                    }
                  />
                </label>
              ))}
            </div>
            {draft && saved && draft.version !== saved.version && (
              <p role="alert">
                O cartão foi atualizado noutra sessão. Recarrega os atributos
                antes de guardar.
              </p>
            )}
            <div className={styles.actions}>
              <button type="submit" disabled={busy}>
                {busy ? "A guardar…" : "Guardar atributos"}
              </button>
              <button
                type="button"
                disabled={busy || !!draft || !saved}
                onClick={() => void share()}
              >
                Partilhar cartão pessoal
              </button>
              {draft && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setDraft(null);
                    setMessage("");
                  }}
                >
                  Recarregar atributos
                </button>
              )}
            </div>
            {!!draft && (
              <small>
                Guarda os atributos para partilhar o cartão atualizado.
              </small>
            )}
            {message && <p role="status">{message}</p>}
            <Achievements card={card} badges={badges} />
          </form>
        )}
      </div>
    </section>
  );
}

function Achievements({
  card,
  badges,
}: {
  card: PlayerCard;
  badges: string[];
}) {
  return (
    <div className={styles.progress}>
      <h3>Conquistas em campo</h3>
      <p>
        {card.played} jogos oficiais · {card.won} vitórias
      </p>
      <div className={styles.badges}>
        {badges.map((badge) => (
          <span key={badge}>{badge}</span>
        ))}
      </div>
    </div>
  );
}

export function AdminPlayerCards({ revision }: { revision?: unknown }) {
  const { data, error, refresh } = useEngagement(revision);
  const [selectedId, setSelectedId] = useState("");
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p>A carregar cartões pessoais…</p>;
  if (!data.isAdmin) return null;
  const selected =
    data.cards.find((card) => card.playerId === selectedId) ?? data.cards[0];
  return (
    <section className={styles.editor}>
      <h2>Cromos Neivini dos jogadores</h2>
      <label>
        Jogador do cartão
        <select
          aria-label="Jogador do cartão"
          value={selected?.playerId ?? ""}
          onChange={(event) => setSelectedId(event.target.value)}
        >
          {data.cards.map((card) => (
            <option key={card.playerId} value={card.playerId}>
              {card.name}
            </option>
          ))}
        </select>
      </label>
      {selected ? (
        <PlayerAttributesEditor
          key={selected.playerId}
          card={selected}
          saved={
            data.personalCards.find(
              (entry) => entry.playerId === selected.playerId,
            ) ?? null
          }
          refresh={refresh}
          adminTarget
        />
      ) : (
        <p>Não existem jogadores elegíveis.</p>
      )}
    </section>
  );
}
