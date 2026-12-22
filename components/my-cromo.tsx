"use client";
import { useState } from "react";
import type { View } from "@/lib/types";
import {
  defaultGamificationSettings,
  defaultSocial,
  socialKeys,
  type GamificationProfile,
} from "@/lib/gamification-types";
import CromoExtrasFields, {
  savableExtras,
  type CardOverrides,
} from "./cromo-extras-fields";
import CardSignature from "./card-signature";
import styles from "./my-cromo.module.css";

type Draft = CardOverrides & {
  signature: NonNullable<GamificationProfile["signature"]>;
  social: GamificationProfile["social"];
  version: number;
};

/** The player's own cromo, edited from Perfil. */
export default function MyCromo({
  state,
  run,
  busy,
}: {
  state: View;
  run: (command: unknown, message?: string) => Promise<unknown>;
  busy: boolean;
}) {
  const settings =
    state.gamificationSettings?.[0] ?? defaultGamificationSettings;
  const saved = state.gamificationProfiles?.find(
    (p) => p.playerId === state.actor.playerId,
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const value: Draft = draft ?? {
    signature: saved?.signature ?? [],
    social: saved?.social ?? defaultSocial,
    overall: saved?.overall,
    attributes: saved?.attributes,
    extras: saved?.extras ?? {},
    version: saved?.version ?? 0,
  };
  const conflict = !!draft && (saved?.version ?? 0) !== draft.version;
  const change = (patch: Partial<Draft>) => setDraft({ ...value, ...patch });
  async function save() {
    const result = await run(
      {
        type: "gamification.profile.save",
        expectedVersion: value.version,
        expectedSettingsVersion: settings.version,
        signature: value.signature,
        social: value.social,
        extras: savableExtras(value.extras),
        overall: value.overall ?? null,
        attributes: value.attributes ?? null,
      },
      "Cromo guardado.",
    );
    if (result) setDraft(null);
  }
  return (
    <form
      className={`stack ${styles.form}`}
      onSubmit={(e) => {
        e.preventDefault();
        void save().catch(() => {});
      }}
    >
      {conflict && (
        <p role="alert">
          O teu cromo mudou noutra sessão.{" "}
          <button type="button" onClick={() => setDraft(null)}>
            Carregar a versão atual
          </button>
        </p>
      )}
      <CardSignature
        value={value.signature}
        disabled={busy}
        onChange={(signature) => change({ signature })}
      />
      <fieldset disabled={busy} className="stack">
        <legend>{settings.backTitle}</legend>
        {socialKeys.map((key) => (
          <label key={key}>
            {settings.labels[key]}
            <input
              type="number"
              min={0}
              max={99}
              value={value.social[key]}
              onChange={(e) =>
                change({
                  social: {
                    ...value.social,
                    [key]: Number(e.target.value),
                  },
                })
              }
            />
          </label>
        ))}
      </fieldset>
      <CromoExtrasFields
        player
        names={settings.badges}
        value={value}
        disabled={busy}
        onChange={change}
      />
      <button className="primary" disabled={busy || !draft || conflict}>
        Guardar o meu cromo
      </button>
    </form>
  );
}
