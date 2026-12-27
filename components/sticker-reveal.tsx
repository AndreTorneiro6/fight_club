"use client";
import { useCallback, useState, type ReactNode } from "react";
import styles from "./sticker-album.module.css";

/** A just-opened pack: one cromo at a time, then all of them together. */
export default function StickerReveal({
  ids,
  card,
  onClose,
  onShowAlbum,
}: {
  ids: string[];
  card: (playerId: string, index: number) => ReactNode;
  onClose: () => void;
  onShowAlbum: () => void;
}) {
  const [index, setIndex] = useState(0);
  const all = index >= ids.length;
  const open = useCallback((dialog: HTMLDialogElement | null) => {
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={open} className={styles.revealDialog} onClose={onClose}>
      <section aria-label="Cromos da saqueta">
        <h3>{all ? "A tua saqueta" : `Cromo ${index + 1} de ${ids.length}`}</h3>
        <div
          className={all ? styles.grid : styles.revealOne}
          aria-live="polite"
        >
          {all
            ? ids.map((id, i) => card(id, i))
            : // A new key replays the entrance for each card.
              card(ids[index], index)}
        </div>
        <div className={styles.revealActions}>
          {all ? (
            <button type="button" autoFocus onClick={onShowAlbum}>
              Ver no álbum
            </button>
          ) : (
            <>
              <button
                type="button"
                autoFocus
                onClick={() => setIndex(index + 1)}
              >
                {index + 1 === ids.length ? "Ver todos" : "Seguinte"}
              </button>
              {index + 1 < ids.length && (
                <button
                  type="button"
                  className={styles.plain}
                  onClick={() => setIndex(ids.length)}
                >
                  Saltar
                </button>
              )}
            </>
          )}
        </div>
      </section>
    </dialog>
  );
}
