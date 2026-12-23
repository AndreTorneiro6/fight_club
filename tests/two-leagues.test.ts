import { test } from "node:test";
import assert from "node:assert/strict";
import { execute, processDeadlines } from "../lib/engine";
import { scopeToLeague } from "../lib/league";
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
