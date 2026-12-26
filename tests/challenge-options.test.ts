import { test } from "node:test";
import assert from "node:assert/strict";
import { challengeOptions, unreadChat } from "../lib/challenge-options";
import {
  collections,
  defaultSettings,
  type State,
  type View,
} from "../lib/types";

function fixture() {
  const s = Object.fromEntries(
    collections.map((c) => [c, []]),
  ) as unknown as State;
  s.settings = [{ ...defaultSettings, maxPositionsAbove: 2 }];
  s.players = [1, 2, 3, 4, 5].map((n) => ({
    _id: `p${n}`,
    name: `P${n}`,
    divisionId: "ouro",
    status: "active",
    position: n,
    previousPosition: n,
    number: n,
    partner: "",
    email: "",
    phone: "",
    photo: "",
    wins: 0,
    losses: 0,
    challengesWon: 0,
    challengesLost: 0,
    createdAt: "2026-10-01T00:00:00Z",
  }));
  return s;
}

test("lists only reachable teams, with their rank", () => {
  const s = fixture();
  const found = challengeOptions(s, s.players[3]);
  assert.deepEqual(
    found.teams.map((t) => [t.rank, t.target?._id]),
    [
      [2, "p2"],
      [3, "p3"],
    ],
  );
  assert.equal(found.blocked, "");
});

test("gives one reason when nobody can be challenged", () => {
  const s = fixture();
  assert.match(challengeOptions(s, s.players[0]).blocked, /primeiro lugar/);
  s.players[4].divisionId = "";
  assert.match(challengeOptions(s, s.players[4]).blocked, /não tens divisão/);
});

test("counts only the player's unread chat of that challenge", () => {
  const notice = {
    _id: "n",
    playerId: "p1",
    challengeId: "c",
    chatMessageId: "m",
    read: false,
  };
  const s = {
    notifications: [
      notice,
      { ...notice, _id: "read", read: true },
      { ...notice, _id: "other", challengeId: "d" },
      { ...notice, _id: "someone", playerId: "p2" },
      { ...notice, _id: "betting", bettingNotice: true },
      { ...notice, _id: "plain", chatMessageId: undefined },
    ],
  } as unknown as View;
  assert.deepEqual(
    unreadChat(s, "p1", "c").map((n) => n._id),
    ["n"],
  );
});
