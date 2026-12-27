"use client";
import { useState } from "react";
import type { EngagementSettings } from "@/lib/predictions";
import {
  engagementCommand,
  useEngagement,
  type EngagementData,
} from "./engagement-client";
import styles from "./engagement.module.css";
export function EngagementAdmin({ revision }: { revision?: unknown }) {
  const { data, error, refresh } = useEngagement(revision),
    [draft, setDraft] = useState<EngagementSettings | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const settings = draft ?? data?.settings;
  async function save() {
    if (!settings) return;
    setBusy(true);
    setMessage("");
    try {
      await engagementCommand({
        type: "admin.engagement.settings",
        expectedVersion: settings.version,
        winnerPoints: settings.winnerPoints,
        exactScorePoints: settings.exactScorePoints,
        lockMinutes: settings.lockMinutes,
        ratingWeights: settings.ratingWeights,
      });
      setDraft(null);
      await refresh();
      setMessage("Definições guardadas e registadas no histórico.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erro ao guardar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.layout}>
      <h2>Cartões e rating</h2>
      <p>
        Estas funcionalidades são independentes do ranking, dos desafios e dos
        papéis de ataque e defesa.
      </p>
      {error && <p role="alert">{error}</p>}
      {settings && (
        <form
          className={styles.panel}
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <h3>Pesos do rating (0–100)</h3>
          <div className={styles.settings}>
            {(
              Object.keys(
                settings.ratingWeights,
              ) as (keyof EngagementSettings["ratingWeights"])[]
            ).map((key) => (
              <label key={key}>
                {
                  {
                    attack: "Ataque",
                    defense: "Defesa",
                    wins: "Vitórias",
                    consistency: "Consistência",
                    form: "Forma",
                  }[key]
                }
                <input
                  required
                  type="number"
                  min="0"
                  max="100"
                  value={settings.ratingWeights[key]}
                  onChange={(e) =>
                    setDraft({
                      ...settings,
                      ratingWeights: {
                        ...settings.ratingWeights,
                        [key]: Number(e.target.value),
                      },
                    })
                  }
                />
              </label>
            ))}
          </div>
          <p>
            Rating = soma de cada métrica × peso ÷ soma dos pesos disponíveis.
            Métricas sem dados são excluídas. A alteração recalcula os cartões
            com estatísticas reais, sem alterar resultados.
          </p>
          <div className={styles.actions}>
            <button disabled={busy} type="submit">
              {busy ? "A guardar…" : "Guardar definições"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                void refresh();
              }}
            >
              Recarregar definições
            </button>
          </div>
          {message && <p role="status">{message}</p>}
        </form>
      )}
    </section>
  );
}
