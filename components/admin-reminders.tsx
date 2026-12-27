"use client";
import { useState, type FormEvent } from "react";
import type { View } from "@/lib/types";
import { reminderSettings } from "@/lib/reminder-settings";
import type { Actions } from "@/components/screens/shared";

export default function AdminReminders({
  s,
  run,
  busy,
}: {
  s: View;
  run: Actions["run"];
  busy: boolean;
}) {
  const [draft, setDraft] = useState(() => reminderSettings(s));
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Lisbon",
  }).format(Date.now());
  const log = s.settings[0]?.remindedToday;
  const names = s.players
    .filter((p) => log?.day === today && log.playerIds.includes(p._id))
    .map((p) => p.name);
  return (
    <div className="stack">
      <form
        className="panel stack"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void run(
            { type: "admin.notifications.reminders", ...draft },
            "Avisos guardados.",
          );
        }}
      >
        <h2>Lembrete de desafio por enviar</h2>
        <p>
          Avisa, no telemóvel e na aplicação, quem está ao ataque e ainda não
          desafiou. Começa no dia seguinte à abertura e pára quando a dupla
          enviar o desafio.
        </p>
        <label className="check">
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
          />
          Enviar o lembrete automaticamente
        </label>
        <label>
          Hora de envio (Portugal)
          <select
            value={draft.hour}
            onChange={(e) =>
              setDraft({ ...draft, hour: Number(e.target.value) })
            }
          >
            {Array.from({ length: 13 }, (_, i) => i + 8).map((hour) => (
              <option key={hour} value={hour}>
                {hour}:00
              </option>
            ))}
          </select>
        </label>
        <label>
          Repetir
          <select
            value={draft.everyDays}
            onChange={(e) =>
              setDraft({ ...draft, everyDays: Number(e.target.value) })
            }
          >
            {[1, 2, 3, 4, 5, 6, 7].map((days) => (
              <option key={days} value={days}>
                {days === 1 ? "Todos os dias" : `De ${days} em ${days} dias`}
              </option>
            ))}
          </select>
        </label>
        <h2>Caderneta</h2>
        <label className="check">
          <input
            type="checkbox"
            checked={draft.albumNotice}
            onChange={(e) =>
              setDraft({ ...draft, albumNotice: e.target.checked })
            }
          />
          Avisar os jogadores quando abrires a caderneta
        </label>
        <button className="primary" disabled={busy}>
          Guardar avisos
        </button>
      </form>
      <div className="panel stack">
        <h2>Lembrar agora</h2>
        <p>
          Envia já a quem falta na liga que estás a ver. Ninguém recebe duas
          vezes no mesmo dia.
        </p>
        <button
          disabled={busy}
          onClick={() =>
            void run(
              { type: "admin.notifications.remind-now" },
              "Pedido feito. Vê abaixo quem foi lembrado hoje.",
            )
          }
        >
          Lembrar quem falta
        </button>
        <p role="status">
          {names.length
            ? `Lembrados hoje: ${names.join(", ")}.`
            : "Hoje ainda ninguém foi lembrado."}
        </p>
      </div>
    </div>
  );
}
