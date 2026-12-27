"use client";
import CopyImageButton from "./copy-image-button";
import { useEffect, useState } from "react";
import { Download, Share2 } from "lucide-react";
import {
  renderPublicationPoster,
  POSTER_WIDTH,
  POSTER_HEIGHT,
  type PosterKind,
} from "@/lib/ranking-poster";
import type { View } from "@/lib/types";

export default function RankingExport({
  s,
  kind = "ranking",
  week,
  roles,
  status,
  initialDivision = "all",
}: {
  s: View;
  kind?: PosterKind;
  week?: string;
  roles?: Record<string, "attack" | "defense" | "super_attack">;
  status?: string;
  initialDivision?: string;
}) {
  const [selection, setSelection] = useState(initialDivision);
  const [preview, setPreview] = useState<{
    url: string;
    file: File;
    canShare: boolean;
  } | null>(null);
  const [error, setError] = useState(""),
    [shareError, setShareError] = useState("");
  const label = kind === "ranking" ? "ranking" : "papéis semanais";
  const division = s.divisions.find((d) => d._id === selection);
  // Live refreshes recreate arrays/role maps even when the poster content is unchanged.
  // Keep the same PNG and clipboard feedback until an actual export input changes.
  const renderKey = JSON.stringify({
    players: s.players,
    divisions: s.divisions,
    challenges: s.challenges,
    kind,
    selection,
    week,
    roles,
    status,
  });
  useEffect(() => {
    let cancelled = false,
      url = "";
    setPreview(null);
    setError("");
    setShareError("");
    void renderPublicationPoster(s, {
      kind,
      selection,
      week,
      roles,
      status,
    })
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        const file = new File(
          [blob],
          `${kind === "ranking" ? "ranking" : "papeis-semanais"}-${division?.code ?? "todas"}${week ? `-${week}` : ""}.png`,
          { type: "image/png" },
        );
        setPreview({
          url,
          file,
          canShare: !!navigator.canShare?.({ files: [file] }),
        });
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [renderKey]);
  async function share() {
    if (!preview) return;
    try {
      await navigator.share({
        files: [preview.file],
        title: `Fight Club · ${label}`,
      });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setShareError(
          "Não foi possível partilhar. Descarrega o PNG e envia-o no WhatsApp.",
        );
    }
  }
  return (
    <section
      className="inset stack ranking-export"
      aria-label={`Exportar ${label}`}
    >
      <div>
        <h3>
          {kind === "ranking"
            ? "Ranking para partilhar"
            : "Papéis semanais para partilhar"}
        </h3>
        <p>Uma só imagem com todas as equipas.</p>
      </div>
      <fieldset className="poster-selections">
        <legend>Divisões a publicar</legend>
        {[
          { _id: "all", name: "Todas as divisões" },
          ...s.divisions.slice().sort((a, b) => a.tier - b.tier),
        ].map((d) => (
          <label
            className={`poster-choice ${selection === d._id ? "selected" : ""}`}
            key={d._id}
          >
            <input
              type="radio"
              name={`poster-division-${kind}`}
              value={d._id}
              checked={selection === d._id}
              onChange={() => {
                setSelection(d._id);
              }}
            />
            <span>{d.name}</span>
          </label>
        ))}
      </fieldset>
      {kind === "weekly" && (
        <p className="muted">
          {status} · O círculo assinala o papel escolhido para cada equipa.
          Equipas sem papel atribuído ficam sem círculo.
        </p>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !preview ? (
        <p role="status">A gerar imagem…</p>
      ) : (
        <div className="poster-workspace">
          <div className="poster-preview">
            <img
              src={preview.url}
              alt={`${kind === "ranking" ? "Ranking" : "Papéis semanais"} · ${division?.name ?? "Todas as divisões"}`}
              width={POSTER_WIDTH}
              height={POSTER_HEIGHT}
            />
          </div>
          <div className="stack poster-actions">
            <strong>{division?.name ?? "Ouro, Prata e Bronze"}</strong>
            <span className="muted">
              PNG de alta resolução · {POSTER_WIDTH} × {POSTER_HEIGHT}
            </span>
            <a
              className="button primary"
              href={preview.url}
              download={preview.file.name}
            >
              <Download size={16} />
              Descarregar PNG
            </a>
            <CopyImageButton blob={preview.file} />
            {preview.canShare && (
              <button onClick={share}>
                <Share2 size={16} />
                {kind === "ranking"
                  ? "Partilhar ranking"
                  : "Partilhar papéis semanais"}
              </button>
            )}
          </div>
        </div>
      )}
      {shareError && <p role="alert">{shareError}</p>}
    </section>
  );
}
