"use client";
import {
  cromoBadgeIds,
  cromoBadges,
  historyDivisions,
  playerTypes,
  type CromoExtras,
} from "@/lib/cromo-extras";
import type { GamificationSettings } from "@/lib/gamification-types";
import { attributeKeys } from "@/lib/padel-attributes";
import type { PadelAttributes } from "@/lib/padel-attributes";

export type CardOverrides = {
  overall?: number;
  attributes?: PadelAttributes;
  extras: CromoExtras;
};
const attributeLabels = {
  speed: "Velocidade",
  smash: "Smash",
  lob: "Lob",
  volley: "Voleio",
  defense: "Defesa",
  physic: "Físico",
};
/** The server only accepts years in range; drop half-typed ones. */
export const savableExtras = (extras: CromoExtras): CromoExtras => ({
  ...extras,
  history: Object.fromEntries(
    Object.entries(extras.history ?? {}).filter(
      ([, year]) => year >= 2000 && year <= 2100,
    ),
  ),
});
const clamp = (value: string) => Math.max(0, Math.min(99, Number(value) || 0));

/** Front rating, attributes, badges, player type and division history. */
export default function CromoExtrasFields({
  value,
  disabled,
  onChange,
  player,
  names,
}: {
  value: CardOverrides;
  disabled: boolean;
  onChange: (patch: Partial<CardOverrides>) => void;
  /** The player's own form: admin-only badges are not offered. */
  player?: boolean;
  /** Admin-chosen badge names. */
  names?: GamificationSettings["badges"];
}) {
  const extras = value.extras;
  const patch = (next: Partial<CromoExtras>) =>
    onChange({ extras: { ...extras, ...next } });
  return (
    <>
      <fieldset disabled={disabled} className="stack">
        <legend>Frente do cromo</legend>
        <label>
          Rating (vazio = calculado pelos resultados)
          <input
            type="number"
            min={0}
            max={99}
            value={value.overall ?? ""}
            onChange={(e) =>
              onChange({
                overall:
                  e.target.value === "" ? undefined : clamp(e.target.value),
              })
            }
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={!!value.attributes}
            onChange={(e) =>
              onChange({
                attributes: e.target.checked
                  ? (Object.fromEntries(
                      attributeKeys.map((key) => [key, 50]),
                    ) as PadelAttributes)
                  : undefined,
              })
            }
          />{" "}
          Definir atributos à mão
        </label>
        {value.attributes &&
          attributeKeys.map((key) => (
            <label key={key}>
              {attributeLabels[key]}
              <input
                type="number"
                min={0}
                max={99}
                value={value.attributes![key]}
                onChange={(e) =>
                  onChange({
                    attributes: {
                      ...value.attributes!,
                      [key]: clamp(e.target.value),
                    },
                  })
                }
              />
            </label>
          ))}
      </fieldset>
      <fieldset disabled={disabled} className="stack">
        <legend>Distintivos</legend>
        {cromoBadgeIds
          .filter((id) => !player || id !== "vale-tudo")
          .map((id) => (
            <label key={id}>
              {names?.[id]?.name ?? cromoBadges[id]}
              <select
                value={
                  extras.badges?.[id] === undefined
                    ? ""
                    : String(extras.badges[id])
                }
                onChange={(e) => {
                  const badges = { ...extras.badges };
                  if (e.target.value === "") delete badges[id];
                  else badges[id] = e.target.value === "true";
                  patch({ badges });
                }}
              >
                <option value="">Automático</option>
                <option value="true">Atribuído</option>
                <option value="false">Retirado</option>
              </select>
            </label>
          ))}
      </fieldset>
      <fieldset disabled={disabled} className="stack">
        <legend>Tipo de jogador</legend>
        {playerTypes.map((type) => (
          <label key={type}>
            <input
              type="checkbox"
              checked={!!extras.types?.includes(type)}
              onChange={(e) =>
                patch({
                  types: playerTypes.filter((item) =>
                    item === type
                      ? e.target.checked
                      : extras.types?.includes(item),
                  ),
                })
              }
            />{" "}
            {type}
          </label>
        ))}
      </fieldset>
      <fieldset disabled={disabled} className="stack">
        <legend>Histórico de divisões (ano)</legend>
        {historyDivisions.map((division) => (
          <label key={division}>
            {division.toUpperCase()}
            <input
              type="number"
              min={2000}
              max={2100}
              placeholder="Não jogou"
              value={extras.history?.[division] ?? ""}
              onChange={(e) => {
                const history = { ...extras.history };
                if (e.target.value === "") delete history[division];
                else history[division] = Number(e.target.value);
                patch({ history });
              }}
            />
          </label>
        ))}
      </fieldset>
    </>
  );
}
