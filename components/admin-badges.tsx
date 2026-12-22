"use client";
import { useState } from "react";
import type { View } from "@/lib/types";
import {
  cromoBadgeIds,
  cromoBadges,
  type CromoBadge,
} from "@/lib/cromo-extras";
import { defaultGamificationSettings } from "@/lib/gamification-types";

/** Name and image of each card badge. */
export default function AdminBadges({
  state,
  busy,
  refresh,
}: {
  state: View;
  busy: boolean;
  refresh: () => Promise<void>;
}) {
  const settings =
    state.gamificationSettings?.[0] ?? defaultGamificationSettings;
  const [badge, setBadge] = useState<CromoBadge>("vale-tudo");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const current = settings.badges?.[badge];
  async function save(form: HTMLFormElement) {
    setSaving(true);
    setMessage("");
    const body = new FormData(form);
    body.set("badge", badge);
    body.set("expectedVersion", String(settings.version));
    try {
      const response = await fetch("/api/badges", { method: "POST", body });
      if (!response.ok)
        throw new Error(
          (await response.json().catch(() => ({}))).error ??
            "Não foi possível guardar o distintivo.",
        );
      await refresh();
      form.reset();
      setMessage("Distintivo guardado.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }
  return (
    <form
      className="panel stack"
      aria-label="Distintivos"
      onSubmit={(e) => {
        e.preventDefault();
        void save(e.currentTarget);
      }}
    >
      <h3>Distintivos</h3>
      <label>
        Distintivo
        <select
          value={badge}
          onChange={(e) => {
            setBadge(e.target.value as CromoBadge);
            setMessage("");
          }}
        >
          {cromoBadgeIds.map((id) => (
            <option key={id} value={id}>
              {settings.badges?.[id]?.name ?? cromoBadges[id]}
            </option>
          ))}
        </select>
      </label>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={
          current?.image
            ? `/api/badges/${current.image}`
            : `/cromos/detail/badge-${badge}.webp`
        }
        alt="Imagem atual"
        width={96}
        height={84}
        style={{ objectFit: "contain" }}
      />
      <label>
        Nome (vazio = nome original)
        <input
          key={`${badge}:${settings.version}`}
          name="name"
          maxLength={24}
          defaultValue={current?.name ?? ""}
          placeholder={cromoBadges[badge]}
        />
      </label>
      <label>
        Imagem nova (PNG, JPG ou WebP, até 512 KB)
        <input
          key={badge}
          type="file"
          name="image"
          accept="image/png,image/jpeg,image/webp"
        />
      </label>
      {current?.image && (
        <label>
          <input type="checkbox" name="removeImage" value="1" /> Voltar à imagem
          original
        </label>
      )}
      <button className="primary" disabled={busy || saving}>
        Guardar distintivo
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
