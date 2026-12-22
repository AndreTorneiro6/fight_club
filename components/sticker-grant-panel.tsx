"use client";
import { useState } from "react";
import type { StickerAlbumView } from "@/lib/sticker-types";
import styles from "./sticker-album.module.css";

/** Hands a specific cromo to a collector, outside packs and daily limits. */
export default function StickerGrantPanel({
  roster,
  seasonId,
  busy,
  act,
}: {
  roster: StickerAlbumView["roster"];
  seasonId: string;
  busy: boolean;
  act: (command: Record<string, unknown>, message: string) => Promise<unknown>;
}) {
  const [recipient, setRecipient] = useState(""),
    [sticker, setSticker] = useState(""),
    [quantity, setQuantity] = useState(1);
  const select = (
    label: string,
    value: string,
    change: (value: string) => void,
  ) => (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">Escolher</option>
        {roster.map((player) => (
          <option value={player.playerId} key={player.playerId}>
            {player.name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section className={styles.panel}>
      <h3>Oferecer um cromo</h3>
      <p className={styles.hint}>
        Para editar rating, atributos, distintivos ou o verso de um cromo, usa{" "}
        <a href="/admin?tab=gamification">Gamificação</a>.
      </p>
      <div className={styles.form}>
        {select("Quem recebe", recipient, setRecipient)}
        {select("Cromo", sticker, setSticker)}
        <label>
          Quantidade
          <input
            type="number"
            min={1}
            max={10}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
          />
        </label>
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          disabled={busy || !recipient || !sticker}
          onClick={() =>
            void act(
              {
                type: "admin.stickers.grant",
                seasonId,
                requestId: crypto.randomUUID(),
                recipientPlayerId: recipient,
                stickerPlayerId: sticker,
                quantity,
              },
              "Cromo oferecido.",
            )
          }
        >
          Oferecer cromo
        </button>
      </div>
    </section>
  );
}
