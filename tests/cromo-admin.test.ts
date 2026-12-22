import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { executeGamification } from "../lib/gamification";
import { executeStickerAlbum, stickerAlbumView } from "../lib/sticker-album";
import { defaultAvatar, defaultSocial } from "../lib/gamification-types";
import { filterFeatureView } from "../lib/feature-view";
import { collections, type Actor, type State, type Player } from "../lib/types";

const admin: Actor = { userId: "u1", playerId: "p1", role: "admin" };
const now = Date.parse("2026-12-22T12:00:00Z");
function fixture() {
  const s = Object.fromEntries(
    collections.map((c) => [c, []]),
  ) as unknown as State;
  s.seasons = [
    {
      _id: "season",
      name: "2026",
      status: "active",
      start: "",
      end: "",
      pauseStart: "",
      pauseEnd: "",
    },
  ];
  s.divisions = [
    { _id: "gold", code: "ouro", name: "Ouro", tier: 1, capacity: 12 },
  ];
  s.players = [1, 2].map(
    (n) =>
      ({
        _id: `p${n}`,
        userId: `u${n}`,
        name: `Name ${n}`,
        photo: "",
        partner: "",
        status: "active",
        divisionId: "gold",
        position: n,
      }) as Player,
  );
  // A removed player keeps the division with position 0.
  s.players.push({
    _id: "gone",
    name: "Gone",
    partner: "",
    status: "removed",
    divisionId: "gold",
    position: 0,
  } as Player);
  return s;
}
const save = (s: State, extra: object) =>
  executeGamification(
    s,
    admin,
    {
      type: "admin.gamification.profile",
      playerId: "p2",
      expectedVersion: s.gamificationProfiles?.[0]?.version ?? 0,
      expectedSettingsVersion: 0,
      avatar: defaultAvatar,
      social: defaultSocial,
      ...extra,
    },
    now,
  );
const card = (s: State, id: string) =>
  stickerAlbumView(s, admin, now).roster.find((c) => c.playerId === id)!;

test("admins override the cromo front and badges, and can return to automatic", () => {
  const s = fixture();
  assert.equal(card(s, "p1").stats!.champion, true);
  assert.equal(card(s, "p2").assessment!.overall, 80);
  save(s, {
    overall: 91,
    extras: { badges: { bar: true }, history: { prata: 2025 } },
  });
  assert.equal(card(s, "p2").assessment!.overall, 91);
  assert.equal(card(s, "p2").assessment!.manual, true);
  assert.deepEqual(card(s, "p2").extras!.badges, { bar: true });
  assert.equal(s.players[1].position, 2);
  // A save without the new fields keeps them.
  save(s, {});
  assert.equal(card(s, "p2").assessment!.overall, 91);
  assert.deepEqual(card(s, "p2").extras!.history, { prata: 2025 });
  save(s, { overall: null });
  assert.equal(card(s, "p2").assessment!.overall, 80);
});

test("an admin hands out a cromo once, without using a daily pack or a visit", () => {
  const s = fixture(),
    requestId = randomUUID();
  const grant = () =>
    executeStickerAlbum(
      s,
      admin,
      {
        type: "admin.stickers.grant",
        seasonId: "season",
        requestId,
        recipientPlayerId: "p1",
        stickerPlayerId: "p2",
        quantity: 2,
      },
      now,
    );
  grant();
  grant();
  const view = stickerAlbumView(s, admin, now);
  assert.equal(card(s, "p2").count, 2);
  assert.equal(view.progress.visits, 0);
  assert.equal(s.stickerPacks!.filter((p) => p.day).length, 0);
  assert.throws(
    () =>
      executeStickerAlbum(
        s,
        { ...admin, role: "player" },
        {
          type: "admin.stickers.grant",
        },
      ),
    /administrador/,
  );
});

const player: Actor = { userId: "u2", playerId: "p2", role: "player" };
const own = (s: State, extra: object = {}, actor = player) =>
  executeGamification(
    s,
    actor,
    {
      type: "gamification.profile.save",
      expectedVersion: s.gamificationProfiles?.[0]?.version ?? 0,
      expectedSettingsVersion: 0,
      social: { ...defaultSocial, bar: 7 },
      ...extra,
    },
    now,
  );

test("only admins award the Vale Tudo badge", () => {
  const s = fixture();
  own(s, { extras: { badges: { "vale-tudo": true, bar: true } } });
  assert.deepEqual(s.gamificationProfiles![0].extras!.badges, { bar: true });
  save(s, { extras: { badges: { "vale-tudo": true } } });
  own(s, { extras: { badges: { "vale-tudo": false } } });
  assert.deepEqual(s.gamificationProfiles![0].extras!.badges, {
    "vale-tudo": true,
  });
});

test("admins rename and re-image badges; other settings saves keep them", () => {
  const s = fixture(),
    image = randomUUID();
  const badge = (fields: object, actor = admin) =>
    executeGamification(
      s,
      actor,
      {
        type: "admin.gamification.badge",
        expectedVersion: s.gamificationSettings?.[0]?.version ?? 0,
        badge: "vale-tudo",
        ...fields,
      },
      now,
    );
  assert.throws(() => badge({ name: "X" }, player), /teste privado/);
  badge({ name: "Tudo", image });
  badge({ name: "Tudo ou nada" });
  const { labels, frontTitle, backTitle } = s.gamificationSettings![0];
  executeGamification(s, admin, {
    type: "admin.gamification.settings",
    expectedVersion: 2,
    frontTitle,
    backTitle,
    labels,
  });
  assert.deepEqual(stickerAlbumView(s, admin, now).backSettings!.badges, {
    "vale-tudo": { name: "Tudo ou nada", image },
  });
  executeGamification(s, admin, {
    type: "admin.gamification.badge",
    expectedVersion: 3,
    badge: "vale-tudo",
    name: "",
    image: null,
  });
  assert.deepEqual(s.gamificationSettings![0].badges, {});
});

test("players edit only their own cromo, and others see it", () => {
  const s = fixture();
  own(s, { overall: 90, extras: { badges: { bar: true } } });
  own(s, { overall: 91 });
  s.stickerSettings = [
    { seasonId: "season", communityEnabled: true },
  ] as State["stickerSettings"];
  assert.deepEqual(
    s.gamificationProfiles!.map((p) => [p.playerId, p.version, p.overall]),
    [["p2", 2, 91]],
  );
  const seen = stickerAlbumView(
    s,
    { userId: "u1", playerId: "p1", role: "player" },
    now,
  ).roster.find((c) => c.playerId === "p2")!;
  assert.equal(seen.back!.social!.bar, 7);
  assert.equal(seen.assessment!.overall, 91);

  const other = structuredClone(s);
  filterFeatureView(other, { userId: "u1", playerId: "p1", role: "player" });
  assert.deepEqual(other.gamificationProfiles, []);
  filterFeatureView(s, player);
  assert.equal(s.gamificationProfiles!.length, 1);

  assert.throws(() => own(s, { playerId: "p1" }), /playerId|[Uu]nrecognized/);
  assert.throws(
    () =>
      executeGamification(s, player, { type: "admin.gamification.profile" }),
    /teste privado/,
  );
  s.players[1].status = "removed";
  assert.throws(() => own(s), /sem acesso/);
  s.players[1].status = "active";
  s.players[1].spectator = true;
  assert.throws(() => own(s), /sem acesso/);
});
