import { test } from "node:test";
import assert from "node:assert/strict";
import { execute, processDeadlines } from "../lib/engine";
import { scopeToLeague } from "../lib/league";
import { catalogCards } from "../lib/sticker-inventory";
import {
  collections,
  defaultSettings,
  type Actor,
  type Player,
  type State,
} from "../lib/types";

const now = Date.parse("2026-10-22T12:00:00Z");
const admin: Actor = { userId: "u1", playerId: "none", role: "admin" };
const season = (
  _id: string,
  leagueType: "men" | "women",
  status: "active" | "draft",
) => ({
  _id,
  name: _id,
  leagueType,
  status,
  start: "2026-10-01",
  end: "2026-12-31",
  pauseStart: "",
  pauseEnd: "",
});
function fixture() {
  const s = Object.fromEntries(
    collections.map((key) => [key, []]),
  ) as unknown as State;
  s.settings = [{ ...defaultSettings, promotionCount: 1, relegationCount: 1 }];
  s.divisions = [
    { _id: "gold", name: "Ouro", code: "ouro", tier: 1, capacity: 24 },
    { _id: "silver", name: "Prata", code: "prata", tier: 2, capacity: 24 },
  ];
  s.players = ["gold", "gold", "silver", "silver"].map(
    (divisionId, i) =>
      ({
        _id: `p${i}`,
        userId: `u${i}`,
        name: `Player ${i}`,
        email: "",
        number: i + 1,
        divisionId,
        position: (i % 2) + 1,
        previousPosition: (i % 2) + 1,
        status: "active",
        partner: "",
        wins: 0,
        losses: 0,
      }) as Player,
  );
  s.seasons = [season("men", "men", "active")];
  return s;
}

function twoLeagues() {
  const s = fixture();
  execute(s, admin, { type: "admin.division.women.create" }, now);
  const [gold, silver] = s.divisions.filter((d) => d.leagueType === "women");
  s.players.push(
    ...[gold, gold, silver, silver].map(
      (d, i) =>
        ({
          ...s.players[0],
          _id: `w${i}`,
          userId: `uw${i}`,
          divisionId: d._id,
          leagueType: "women",
          position: (i % 2) + 1,
        }) as Player,
    ),
  );
  s.seasons.push(season("women", "women", "draft"));
  execute(
    s,
    admin,
    { type: "admin.season.status", seasonId: "women", status: "active" },
    now,
  );
  return { s, gold, silver };
}

test("women get their own divisions and season beside the men's", () => {
  const { s } = twoLeagues();
  assert.equal(s.divisions.length, 4);
  assert.deepEqual(
    s.seasons.map((x) => x.status),
    ["active", "active"],
  );
  assert.throws(() =>
    execute(s, admin, { type: "admin.division.women.create" }, now),
  );
  s.seasons.push(season("men2", "men", "draft"));
  assert.throws(() =>
    execute(
      s,
      admin,
      { type: "admin.season.status", seasonId: "men2", status: "active" },
      now,
    ),
  );
  processDeadlines(s, now);
  assert.equal(s.divisions.length, 4, "jobs keep both leagues' data");
});

test("ending the men's season never moves anyone across leagues", () => {
  const { s, gold, silver } = twoLeagues();
  const women = () =>
    s.players
      .filter((p) => p._id.startsWith("w"))
      .map((p) => [p._id, p.divisionId, p.position]);
  const before = women();
  execute(
    s,
    admin,
    {
      type: "admin.season.status",
      seasonId: "men",
      status: "completed",
      promote: true,
    },
    now,
  );
  assert.deepEqual(women(), before);
  assert.equal(s.seasons.find((x) => x._id === "women")!.status, "active");
  assert.ok(
    s.players
      .filter((p) => p._id.startsWith("p"))
      .every((p) => ![gold._id, silver._id].includes(p.divisionId)),
  );
});

test("each viewer only receives their own league", () => {
  const man = twoLeagues().s;
  assert.equal(
    scopeToLeague(man, { playerId: "p0", role: "player" }, "women"),
    "men",
  );
  assert.ok(man.players.every((p) => p._id.startsWith("p")));
  assert.deepEqual(
    man.seasons.map((x) => x._id),
    ["men"],
  );
  const chosen = twoLeagues().s;
  assert.equal(scopeToLeague(chosen, admin, "women"), "women");
  assert.ok(chosen.players.every((p) => p._id.startsWith("w")));
  assert.equal(chosen.divisions.length, 2);
  const single = fixture();
  assert.equal(scopeToLeague(single, admin, "men"), undefined);
  assert.equal(single.players.length, 4);
});

test("commands naming no division act on the league the admin is viewing", () => {
  const { s } = twoLeagues();
  s.seasons = s.seasons.filter((x) => x.leagueType !== "women");
  s.seasons.push(season("women", "women", "draft"));
  const viewing: Actor = { ...admin, league: "women" };
  execute(
    s,
    viewing,
    { type: "admin.season.status", seasonId: "women", status: "active" },
    now,
  );
  assert.equal(s.seasons.length, 2);
  assert.equal(s.divisions.length, 4);
});

test("an admin edit cannot put two seasons on the same league", () => {
  const { s } = twoLeagues();
  for (const leagueType of ["women", "both"])
    assert.throws(() =>
      execute(
        s,
        { ...admin, league: "men" },
        {
          type: "admin.season.update",
          seasonId: "men",
          expectedVersion: 0,
          name: "men",
          start: "2026-10-01",
          end: "2026-12-31",
          pauseStart: "",
          pauseEnd: "",
          leagueType,
        },
        now,
      ),
    );
});

test("both leagues publish their own roles in the same week", () => {
  const { s, gold } = twoLeagues();
  s.settings[0].weeklyCompetition = true;
  processDeadlines(s, now);
  const week = "2026-10-19";
  for (const divisionId of ["gold", gold._id])
    execute(
      s,
      admin,
      {
        type: "admin.week.generate",
        divisionId,
        weekStart: week,
        expectedVersion:
          s.weeklyRounds.find((r) => r.weekStart === week)?.version ?? 0,
      },
      now,
    );
  const round = s.weeklyRounds.find((r) => r.weekStart === week)!;
  assert.equal(s.weeklyRounds.filter((r) => r.weekStart === week).length, 1);
  const holders = new Set(round.assignments.map((a) => a.playerId));
  assert.ok(holders.has("p0") && holders.has("w0"), "both leagues have roles");
});

test("each league's Caderneta holds only its own players", () => {
  const { s } = twoLeagues();
  for (const seasonId of ["men", "women"])
    execute(s, admin, { type: "admin.stickers.migrate", seasonId }, now);
  const catalog = (seasonId: string) =>
    catalogCards(s, seasonId)
      .map((c) => c.playerId)
      .sort();
  assert.deepEqual(catalog("men"), ["p0", "p1", "p2", "p3"]);
  assert.deepEqual(catalog("women"), ["w0", "w1", "w2", "w3"]);
});

test("the open album follows players joining and leaving", () => {
  const { s } = twoLeagues();
  execute(s, admin, { type: "admin.stickers.migrate", seasonId: "men" }, now);
  const ids = () => catalogCards(s, "men").map((c) => c.playerId).sort();
  s.players.push({ ...s.players[0], _id: "p9", userId: "u9" });
  s.players[1].status = "removed";
  assert.deepEqual(ids(), ["p0", "p2", "p3", "p9"]);
  s.players[1].status = "active";
  assert.ok(ids().includes("p1"));
  s.seasons.find((x) => x._id === "men")!.status = "completed";
  assert.deepEqual(ids(), ["p0", "p1", "p2", "p3"]);
});

test("an admin in the player view previews the other league without moving", () => {
  const asPlayer = { playerId: "p0", role: "player", accountRole: "admin" };
  const view = twoLeagues().s;
  assert.equal(scopeToLeague(view, asPlayer, "women"), "women");
  const me = view.players.find((p) => p._id === "p0")!;
  assert.ok(view.divisions.some((d) => d._id === me.divisionId));
  const player = twoLeagues().s;
  const plain = { playerId: "p0", role: "player" };
  assert.equal(scopeToLeague(player, plain, "women"), "men");
});
