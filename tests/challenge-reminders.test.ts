import { test } from "node:test";
import assert from "node:assert/strict";
import { execute, processDeadlines } from "../lib/engine";
import {
  pendingChallengers,
  sendChallengeReminders,
} from "../lib/challenge-reminders";
import { executeStickerAlbum } from "../lib/sticker-album";
import { notificationTarget } from "../lib/notification-link";
import {
  collections,
  defaultSettings,
  type Actor,
  type State,
} from "../lib/types";

const week = "2026-10-26",
  admin: Actor = { role: "admin", userId: "u1", playerId: "p1" },
  // Tuesday 10:00 in Lisbon; challenges opened on Monday.
  tuesday = Date.parse("2026-10-27T10:00:00Z");

function fixture() {
  const s = Object.fromEntries(
    collections.map((k) => [k, []]),
  ) as unknown as State;
  s.settings = [{ ...defaultSettings, weeklyCompetition: true }];
  s.divisions = [
    { _id: "gold", code: "ouro", name: "Ouro", tier: 1, capacity: 12 },
  ];
  s.seasons = [
    {
      _id: "season",
      name: "Época",
      start: "2026-10-01",
      end: "2027-04-01",
      pauseStart: "",
      pauseEnd: "",
      status: "active",
    },
  ];
  s.players = [1, 2, 3, 4].map((n) => ({
    _id: `p${n}`,
    userId: `u${n}`,
    name: `P ${n}`,
    partner: "",
    email: "",
    phone: "",
    photo: "",
    number: n,
    position: n,
    previousPosition: n,
    divisionId: "gold",
    status: "active",
    wins: 0,
    losses: 0,
    challengesWon: 0,
    challengesLost: 0,
    createdAt: "2026-10-01T00:00:00Z",
  }));
  s.weeklyRounds = [
    {
      _id: week,
      weekStart: week,
      weekType: "NORMAL",
      version: 1,
      publishedAt: "2026-10-26T08:00:00Z",
      challengesOpenAt: "2026-10-26T08:00:00Z",
      assignments: s.players.map((p, i) => ({
        playerId: p._id,
        role: i < 2 ? "defense" : "attack",
      })),
    } as State["weeklyRounds"][number],
  ];
  return s;
}
const reminded = (s: State) =>
  s.notifications
    .filter((n) => n.dedupe?.startsWith("challenge-reminder:"))
    .map((n) => n.playerId)
    .sort();

test("reminds attackers once a day, from the day after opening", () => {
  const s = fixture();
  assert.equal(sendChallengeReminders(s, tuesday - 86400000), 0, "opening day");
  assert.equal(sendChallengeReminders(s, tuesday - 3600000), 0, "before 10:00");
  assert.equal(sendChallengeReminders(s, tuesday + 12 * 3600000), 0, "night");
  assert.equal(sendChallengeReminders(s, tuesday), 2);
  assert.deepEqual(reminded(s), ["p3", "p4"]);
  assert.deepEqual(s.settings[0].remindedToday, {
    day: "2026-10-27",
    playerIds: ["p3", "p4"],
  });
  assert.equal(sendChallengeReminders(s, tuesday + 60000), 0);
  assert.equal(sendChallengeReminders(s, tuesday + 86400000), 2);
  assert.equal(s.notifications.filter((n) => !n.read).length, 2);
  assert.deepEqual(s.notifications[0].deliveryChannels, ["push"]);
  assert.equal(notificationTarget(s.notifications[0]), "/desafios");
});

test("stops once the team has challenged, and the reminder is retired", () => {
  const s = fixture();
  sendChallengeReminders(s, tuesday);
  s.challenges = [
    {
      _id: "c",
      challengerId: "p3",
      defenderId: "p1",
      divisionId: "gold",
      weekStart: week,
      status: "pending",
      createdAt: "2026-10-27T10:30:00Z",
      respondBy: "2026-11-01T10:00:00Z",
      challengerTeam: [
        { playerId: "p3", name: "P 3" },
        { playerId: "p4", name: "P 4" },
      ],
    } as unknown as State["challenges"][number],
  ];
  assert.deepEqual(pendingChallengers(s, tuesday + 86400000), []);
  processDeadlines(s, tuesday + 3600000, true);
  assert.ok(
    s.notifications
      .filter((n) => n.dedupe?.startsWith("challenge-reminder:"))
      .every((n) => n.read),
  );
});

test("the admin can turn it off, space it out and remind by hand", () => {
  const s = fixture();
  const save = (values: object) =>
    execute(
      s,
      admin,
      {
        type: "admin.notifications.reminders",
        enabled: true,
        hour: 10,
        everyDays: 1,
        albumNotice: true,
        ...values,
      },
      tuesday,
    );
  save({ enabled: false });
  assert.equal(sendChallengeReminders(s, tuesday), 0);
  execute(s, admin, { type: "admin.notifications.remind-now" }, tuesday);
  assert.deepEqual(reminded(s), ["p3", "p4"]);
  save({ everyDays: 2 });
  assert.equal(sendChallengeReminders(s, tuesday + 86400000), 0);
  assert.equal(sendChallengeReminders(s, tuesday + 2 * 86400000), 2);
});

test("opening the caderneta to players notifies them once", () => {
  const s = fixture();
  const settings = (communityEnabled: boolean) =>
    executeStickerAlbum(
      s,
      admin,
      {
        type: "admin.stickers.settings",
        seasonId: "season",
        expectedVersion: s.stickerSettings?.[0]?.version ?? 0,
        enabled: true,
        communityEnabled,
        dailyPacks: 1,
        packSize: 3,
        rewardEnabled: false,
        rewardTitle: "",
        rewardMetric: "visits",
        rewardTarget: 10,
      },
      tuesday,
    );
  const notices = () =>
    s.notifications.filter((n) => n.dedupe?.startsWith("album-open:"));
  settings(false);
  assert.equal(notices().length, 0);
  settings(true);
  assert.equal(notices().length, 4);
  assert.equal(notificationTarget(notices()[0]), "/caderneta");
  settings(false);
  settings(true);
  assert.equal(notices().length, 4);
});
