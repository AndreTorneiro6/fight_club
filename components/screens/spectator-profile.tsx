"use client";
import { useState } from "react";
import { ThemeButton } from "@/components/theme-selector";
import {
  NotificationSettings,
  PushNotificationSettings,
} from "@/components/notification-settings";
import {
  Avatar,
  Section,
  Heading,
  Actions,
  uploadPhoto,
} from "@/components/screens/shared";

export function SpectatorProfile({ s, run, busy, notify }: Actions) {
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
