import { test } from "node:test";
import assert from "node:assert/strict";
import { competitiveCromoAssessment } from "../lib/competitive-cromo";
import { collections, type State } from "../lib/types";

function fixture() {
  const state = Object.fromEntries(
    collections.map((collection) => [collection, []]),
  ) as unknown as State;
  state.divisions = [
    { _id: "gold", name: "Ouro", code: "ouro", tier: 1, capacity: 12 },
    { _id: "silver", name: "Prata", code: "prata", tier: 2, capacity: 12 },
    { _id: "bronze", name: "Bronze", code: "bronze", tier: 3, capacity: 12 },
  ];
  state.players = [
    { _id: "gold-player", divisionId: "gold" },
    { _id: "silver-player", divisionId: "silver" },
    { _id: "bronze-player", divisionId: "bronze" },
    { _id: "partner", divisionId: "gold" },
  ] as State["players"];
  return state;
}

test("competitive cromos start every attribute at 50 and overall at the division baseline", () => {
  const state = fixture();
  for (const [playerId, overall] of [
    ["gold-player", 80],
    ["silver-player", 70],
    ["bronze-player", 60],
  ] as const) {
    const assessment = competitiveCromoAssessment(state, playerId, "season");
    assert.equal(assessment.overall, overall);
    assert.deepEqual(
      Object.values(assessment.attributes),
      [50, 50, 50, 50, 50, 50],
    );
  }
});

test("confirmed historical wins and losses create stable positive and negative variations", () => {
  const state = fixture();
  state.challenges = [
    {
      _id: "game",
      seasonId: "season",
      status: "completed",
      challengerId: "gold-player",
      defenderId: "silver-player",
      challengerTeam: [{ playerId: "partner", name: "Partner" }],
    },
  ] as State["challenges"];
  state.results = [
    {
      _id: "result",
      challengeId: "game",
      seasonId: "season",
      winnerId: "gold-player",
      loserId: "silver-player",
      score: "6-4 6-3",
      confirmedAt: "2026-10-20T20:00:00Z",
    },
  ];
  const winner = competitiveCromoAssessment(state, "partner", "season"),
    loser = competitiveCromoAssessment(state, "silver-player", "season");
  assert.equal(winner.overall, 81);
  assert.equal(loser.overall, 69);
  assert.equal(
    Object.values(winner.attributes).filter((value) => value > 50).length,
    2,
  );
  assert.equal(
    Object.values(loser.attributes).filter((value) => value < 50).length,
    2,
  );
  assert.deepEqual(
    competitiveCromoAssessment(state, "partner", "season"),
    winner,
  );
  assert.deepEqual(
    competitiveCromoAssessment(state, "partner", "another-season"),
    {
      overall: 80,
      attributes: {
        speed: 50,
        smash: 50,
        lob: 50,
        volley: 50,
        defense: 50,
        physic: 50,
      },
      wins: 0,
      losses: 0,
    },
  );
});
