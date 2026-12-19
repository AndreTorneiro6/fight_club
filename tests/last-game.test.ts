import { test } from "node:test";
import assert from "node:assert/strict";
import { execute, processDeadlines } from "../lib/engine";
import { lastRemainingGame } from "../lib/last-game";
import { waitingMandatoryMatchups } from "../lib/mandatory-matchups";
import {
  collections,
  defaultSettings,
  type Actor,
  type Challenge,
  type DivisionCode,
  type Player,
  type State,
} from "../lib/types";

const week = "2026-11-23",
  now = Date.parse("2026-11-24T12:00:00Z"),
  hour = 3600000;
const admin: Actor = { userId: "admin", playerId: "p1", role: "admin" };

/** Four teams: p3 v p1 is booked, so only p4 v p2 can still be played. */
function fixture(
  code: DivisionCode,
  roles = ["defense", "defense", "attack", "attack"],
) {
  const s = Object.fromEntries(
    collections.map((c) => [c, []]),
  ) as unknown as State;
  s.settings = [
    {
      ...structuredClone(defaultSettings),
      weeklyCompetition: true,
      autoWeeklyRoles: false,
      autoWeeklyTurnover: false,
      autoWeeklyRanking: false,
    },
  ];
  s.seasons = [
    {
      _id: "season",
      name: "Época",
      status: "active",
      start: "2026-11-02",
      end: "2027-01-31",
      pauseStart: "",
      pauseEnd: "",
    },
  ];
  s.divisions = [{ _id: code, code, name: code, tier: 1, capacity: 8 }];
  s.players = roles.map(
    (_, i) =>
      ({
        _id: `p${i + 1}`,
        userId: `u${i + 1}`,
        name: `Jogador ${i + 1}`,
        divisionId: code,
        position: i + 1,
        previousPosition: i + 1,
        status: "active",
        partner: "",
        email: "",
        phone: "",
        photo: "",
        number: i + 1,
        wins: 0,
        losses: 0,
        createdAt: "2026-10-01T00:00:00Z",
      }) as Player,
  );
  s.weeklyRounds = [
    {
      _id: week,
      weekStart: week,
      seasonId: "season",
      version: 1,
      assignments: roles.map((role, i) => ({
        playerId: `p${i + 1}`,
        role: role as "attack" | "defense",
      })),
      publishedAt: "2026-11-22T10:00:00Z",
      divisionChallengeOpenings: { [code]: "2026-11-23T10:00:00Z" },
    },
  ];
  s.challenges = [game(code, 1, "p3", "p1", "accepted")];
  return s;
}
const game = (
  code: string,
  n: number,
  challengerId: string,
  defenderId: string,
  status: Challenge["status"],
) =>
  ({
    _id: `g${n}`,
    number: n,
    seasonId: "season",
    divisionId: code,
    weekStart: week,
    challengerId,
    defenderId,
    status,
    createdAt: "2026-11-23T11:00:00Z",
    respondBy: "2026-12-30T00:00:00Z",
    scheduleBy: "2027-01-31T00:00:00Z",
    playBy: "2027-01-31T00:00:00Z",
    durationMinutes: 90,
  }) as Challenge;
const waiting = (s: State, code: string) =>
  waitingMandatoryMatchups(s, week, code);

for (const code of ["ouro", "prata", "bronze"] as const) {
  test(`${code}: the last game is assigned once and created after twelve hours`, () => {
    const s = fixture(code);
    processDeadlines(s, now);
    processDeadlines(s, now + 60000);
    const [pair] = waiting(s, code);
    assert.equal(waiting(s, code).length, 1);
    assert.deepEqual([pair.challengerId, pair.defenderId], ["p4", "p2"]);
    assert.equal(Date.parse(pair.mandatoryPendingUntil!), now + 12 * hour);
    assert.equal(s.challenges.length, 1);
    assert.ok(
      s.notifications.some(
        (n) => n.playerId === "p4" && /único jogo que falta/.test(n.body),
      ),
    );
    processDeadlines(s, now + 12 * hour);
    assert.equal(s.challenges.length, 2);
    assert.equal(s.challenges[1].status, "accepted");
    assert.equal(s.challenges[1].scheduledAt, undefined);
  });

  test(`${code}: the administrator can launch the last game immediately`, () => {
    const s = fixture(code);
    processDeadlines(s, now);
    const plan = s.weeklyRounds[0].manualMatchups![code];
    execute(
      s,
      admin,
      {
        type: "admin.week.matchup.launch",
        weekStart: week,
        divisionId: code,
        pairId: plan.pairs[0].id,
        expectedVersion: plan.version,
      },
      now + hour,
    );
    assert.equal(s.challenges.length, 2);
  });

  test(`${code}: a removed or cancelled last game is not assigned again`, () => {
    const s = fixture(code);
    processDeadlines(s, now);
    const plan = s.weeklyRounds[0].manualMatchups![code];
    execute(
      s,
      admin,
      {
        type: "admin.week.matchup.remove",
        weekStart: week,
        divisionId: code,
        pairId: plan.pairs[0].id,
        expectedVersion: plan.version,
      },
      now + hour,
    );
    processDeadlines(s, now + 2 * hour);
    assert.equal(waiting(s, code).length, 0);
  });

  test(`${code}: nothing is assigned early, with games open or a challenge unanswered`, () => {
    for (const change of [
      (s: State) =>
        (s.weeklyRounds[0].divisionChallengeOpenings = {
          [code]: "2026-11-25T10:00:00Z",
        }),
      (s: State) =>
        (s.weeklyRounds[0].divisionChallengeOpenings = { [code]: null }),
      (s: State) => (s.challenges = []),
      (s: State) => s.challenges.push(game(code, 2, "p4", "p2", "pending")),
      (s: State) => s.challenges.push(game(code, 2, "p4", "p2", "accepted")),
    ]) {
      const s = fixture(code);
      change(s);
      assert.equal(lastRemainingGame(s, code, now), undefined);
      processDeadlines(s, now);
      assert.equal(waiting(s, code).length, 0);
    }
  });

  test(`${code}: several possible pairings are left to the administrator`, () => {
    // p1 is booked with p5; p4 could meet p2 or p3 in the only game left.
    const s = fixture(code, [
      "defense",
      "defense",
      "defense",
      "attack",
      "attack",
    ]);
    s.challenges = [game(code, 1, "p5", "p1", "accepted")];
    processDeadlines(s, now);
    processDeadlines(s, now + 60000);
    assert.equal(waiting(s, code).length, 0);
    assert.equal(
      s.notifications.filter((n) => n.dedupe === `last-game:${week}:${code}`)
        .length,
      1,
    );
  });

  test(`${code}: a jornada running into the next week still gets its last game`, () => {
    const s = fixture(code);
    s.weeklyRounds[0].divisionChallengeOpenings = {
      [code]: "2026-11-28T19:30:00Z",
    };
    const later = Date.parse("2026-12-01T12:00:00Z");
    processDeadlines(s, later);
    assert.equal(waiting(s, code).length, 1);
    processDeadlines(s, later + 12 * hour);
    assert.equal(s.challenges.length, 2);
    assert.equal(s.challenges[1].weekStart, week);
  });
}
