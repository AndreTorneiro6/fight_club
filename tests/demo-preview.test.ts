import { test } from "node:test";
import assert from "node:assert/strict";
import {
  collections,
  defaultSettings,
  type Actor,
  type Player,
  type State,
} from "../lib/types";
import {
  DEMO_DIVISION_COOKIE,
  applyDemoDivisionPreview,
  demoPreviewDivision,
} from "../lib/demo-preview";

function fixture() {
  const state = Object.fromEntries(
    collections.map((key) => [key, []]),
  ) as unknown as State;
  state.settings = [{ ...defaultSettings }];
  state.divisions = [
    { _id: "gold", name: "Ouro", code: "ouro", tier: 1, capacity: 24 },
    { _id: "silver", name: "Prata", code: "prata", tier: 2, capacity: 24 },
  ];
  const player = (id: string, divisionId: string, position: number): Player =>
    ({
      _id: id,
      userId: `u-${id}`,
      name: id,
      email: "",
      phone: "",
      photo: "",
      number: position,
      divisionId,
      position,
      previousPosition: position,
      status: "active",
      partner: "",
      partnerId: undefined,
      wins: 0,
      losses: 0,
      challengesWon: 0,
      challengesLost: 0,
      createdAt: "2026-10-01T00:00:00Z",
    }) as Player;
  state.players = [
    { ...player("p1", "gold", 1), partner: "Parceiro", partnerId: "p9" },
    player("p2", "silver", 4),
    player("p3", "silver", 9),
    { ...player("p4", "silver", 20), awaitingApproval: true },
  ];
  return state;
}
const player: Actor = { userId: "u-p1", playerId: "p1", role: "player" };
const withDemoMode = (value: string | undefined, run: () => void) => {
  const previous = process.env.DEMO_MODE;
  try {
    if (value === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = value;
    run();
  } finally {
    if (previous === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = previous;
  }
};
function requestWithCookie(
  cookie: string,
  url = "http://localhost/api/league",
) {
  return new Request(url, { headers: { cookie } });
}
test("demo division preview reads only the current player's cookie in demo mode", () => {
  const request = requestWithCookie(
    `other=1; ${DEMO_DIVISION_COOKIE}_p1=silver; ${DEMO_DIVISION_COOKIE}_p2=gold`,
  );
  withDemoMode(undefined, () =>
    assert.equal(demoPreviewDivision(request, "p1"), undefined),
  );
  withDemoMode("false", () =>
    assert.equal(demoPreviewDivision(request, "p1"), undefined),
  );
  withDemoMode("true", () => {
    assert.equal(demoPreviewDivision(request, "p1"), "silver");
    assert.equal(demoPreviewDivision(request, "p2"), "gold");
    assert.equal(demoPreviewDivision(request, "p3"), undefined);
  });
});
test("demo division preview moves only the player's snapshot and is non-destructive", () => {
  const s = fixture(),
    before = structuredClone(s);
  withDemoMode("false", () => {
    applyDemoDivisionPreview(s, player, "silver");
    assert.deepEqual(s, before);
  });
  withDemoMode("true", () => {
    applyDemoDivisionPreview(s, { ...player, role: "admin" }, "silver");
    assert.deepEqual(s, before);
    applyDemoDivisionPreview(s, player, "missing");
    assert.deepEqual(s, before);
    applyDemoDivisionPreview(s, player, "gold");
    assert.deepEqual(s, before);
    applyDemoDivisionPreview(s, player, "silver");
    const moved = s.players.find((p) => p._id === "p1")!;
    assert.equal(moved.divisionId, "silver");
    assert.equal(moved.position, 10);
    assert.equal(moved.previousPosition, 10);
    assert.equal(moved.partner, "");
    assert.equal(moved.partnerId, undefined);
    assert.deepEqual(
      s.players.filter((p) => p._id !== "p1"),
      before.players.filter((p) => p._id !== "p1"),
    );
  });
});
