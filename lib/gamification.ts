import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { State, Actor } from "./types";
import { ensure } from "./rules";
import {
  defaultAvatar,
  defaultGamificationSettings,
} from "./gamification-types";
import { cromoBadgeIds, playerTypes } from "./cromo-extras";
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/, "Cor inválida.");
const score = z.number().int().min(0).max(99);
const label = z.string().trim().min(1).max(40);
const year = z.number().int().min(2000).max(2100);
const extras = z
  .object({
    badges: z.partialRecord(z.enum(cromoBadgeIds), z.boolean()).optional(),
    types: z.array(z.enum(playerTypes)).max(playerTypes.length).optional(),
    history: z
      .object({
        ouro: year.optional(),
        prata: year.optional(),
        bronze: year.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const avatar = z
  .object({
    skin: color,
    hairColor: color,
    shirt: color,
    background: color,
    hair: z.enum(["short", "wave", "long", "bald"]),
    expression: z.enum(["smile", "focused"]),
    glasses: z.boolean(),
    beard: z.boolean(),
  })
  .strict();
const cardFields = {
  expectedVersion: z.number().int().min(0),
  expectedSettingsVersion: z.number().int().min(0),
  signature: z
    .array(
      z
        .array(
          z
            .object({
              x: z.number().min(0).max(1),
              y: z.number().min(0).max(1),
            })
            .strict(),
        )
        .min(1)
        .max(160),
    )
    .max(40)
    .optional(),
  social: z
    .object({ bar: score, banter: score, partner: score, fairplay: score })
    .strict(),
  // Omitted keeps the saved value; null returns it to automatic.
  overall: score.nullable().optional(),
  attributes: z
    .object({
      speed: score,
      smash: score,
      lob: score,
      volley: score,
      defense: score,
      physic: score,
    })
    .strict()
    .nullable()
    .optional(),
  extras: extras.optional(),
};
const schema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("admin.gamification.settings"),
      expectedVersion: z.number().int().min(0),
      frontTitle: label,
      backTitle: label,
      backIcon: z.string().trim().min(1).max(8).optional(),
      labels: z
        .object({ bar: label, banter: label, partner: label, fairplay: label })
        .strict(),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.gamification.badge"),
      expectedVersion: z.number().int().min(0),
      badge: z.enum(cromoBadgeIds),
      // Empty returns to the name drawn on the template.
      name: z.string().trim().max(24),
      // Omitted keeps the image; null returns to the template art.
      image: z.string().uuid().nullable().optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.gamification.profile"),
      playerId: z.string().min(1).max(100),
      ...cardFields,
      avatar,
    })
    .strict(),
  // The player's own card: no playerId, the target is always the actor.
  z
    .object({ type: z.literal("gamification.profile.save"), ...cardFields })
    .strict(),
]);
export function executeGamification(
  state: State,
  actor: Actor,
  raw: unknown,
  timestamp = Date.now(),
) {
  const own =
    !!raw &&
    typeof raw === "object" &&
    "type" in raw &&
    raw.type === "gamification.profile.save";
  ensure(
    own || actor.role === "admin",
    "A gamificação está em teste privado para administradores.",
    403,
  );
  const cmd = schema.parse(raw),
    settings = state.gamificationSettings?.[0] ?? defaultGamificationSettings;
  const now = new Date(timestamp).toISOString();
  let previous: unknown, next: unknown;
  let version: number;
  if (cmd.type === "admin.gamification.settings") {
    ensure(
      cmd.expectedVersion === settings.version,
      "As definições foram alteradas por outro administrador. O rascunho foi mantido.",
      409,
    );
    const { type: _, expectedVersion: __, ...fields } = cmd;
    previous = settings;
    version = settings.version + 1;
    const updated = {
      ...fields,
      ...(settings.badges ? { badges: settings.badges } : {}),
      backIcon:
        fields.backIcon ??
        settings.backIcon ??
        defaultGamificationSettings.backIcon,
      _id: "gamification",
      version,
      updatedAt: now,
      updatedBy: actor.userId,
    };
    next = updated;
    state.gamificationSettings = [updated];
  } else if (cmd.type === "admin.gamification.badge") {
    ensure(
      cmd.expectedVersion === settings.version,
      "As definições foram alteradas por outro administrador. O rascunho foi mantido.",
      409,
    );
    const image =
      cmd.image === undefined
        ? settings.badges?.[cmd.badge]?.image
        : (cmd.image ?? undefined);
    const badges = { ...settings.badges };
    if (cmd.name || image)
      badges[cmd.badge] = {
        ...(cmd.name ? { name: cmd.name } : {}),
        ...(image ? { image } : {}),
      };
    else delete badges[cmd.badge];
    previous = settings;
    version = settings.version + 1;
    const updated = {
      ...settings,
      badges,
      version,
      updatedAt: now,
      updatedBy: actor.userId,
    };
    next = updated;
    state.gamificationSettings = [updated];
  } else {
    ensure(
      cmd.expectedSettingsVersion === settings.version,
      "Os nomes dos atributos foram alterados. Revê as definições antes de guardar o cartão.",
      409,
    );
    const playerId =
      cmd.type === "admin.gamification.profile" ? cmd.playerId : actor.playerId;
    ensure(
      state.players.some(
        (p) =>
          p._id === playerId &&
          (actor.role === "admin" || (p.status === "active" && !p.spectator)) &&
          p.status !== "removed" &&
          !p.awaitingApproval &&
          !p.registrationRejectedAt,
      ),
      "Jogador sem acesso ao cartão.",
      403,
    );
    state.gamificationProfiles ??= [];
    const existing = state.gamificationProfiles.find(
      (p) => p.playerId === playerId,
    );
    ensure(
      (existing?.version ?? 0) === cmd.expectedVersion,
      "Este cartão foi alterado noutra sessão. O rascunho foi mantido.",
      409,
    );
    previous = existing ?? null;
    version = (existing?.version ?? 0) + 1;
    // Vale Tudo is awarded by admins: a player's save keeps the saved value.
    let savedExtras = cmd.extras ?? existing?.extras;
    if (cmd.type === "gamification.profile.save" && cmd.extras) {
      const badges = { ...cmd.extras.badges };
      delete badges["vale-tudo"];
      const awarded = existing?.extras?.badges?.["vale-tudo"];
      if (awarded !== undefined) badges["vale-tudo"] = awarded;
      savedExtras = { ...cmd.extras, badges };
    }
    const updated = {
      _id: existing?._id ?? randomUUID(),
      playerId,
      version,
      // Written by the player now (profile.save); old values are only kept.
      nickname: existing?.nickname ?? "",
      slogan: existing?.slogan ?? "",
      signature: cmd.signature ?? existing?.signature ?? [],
      avatar:
        cmd.type === "admin.gamification.profile"
          ? cmd.avatar
          : (existing?.avatar ?? defaultAvatar),
      social: cmd.social,
      overall:
        cmd.overall === undefined
          ? existing?.overall
          : (cmd.overall ?? undefined),
      attributes:
        cmd.attributes === undefined
          ? existing?.attributes
          : (cmd.attributes ?? undefined),
      extras: savedExtras,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      updatedBy: actor.userId,
    };
    next = updated;
    state.gamificationProfiles = [
      ...state.gamificationProfiles.filter((p) => p.playerId !== playerId),
      updated,
    ];
  }
  state.audit.push({
    _id: randomUUID(),
    userId: actor.userId,
    action: cmd.type,
    details: JSON.stringify({ before: previous, after: next }),
    createdAt: now,
  });
  return { version };
}
