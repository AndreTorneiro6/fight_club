import { test } from "node:test";
import assert from "node:assert/strict";
import { posterTeamRole } from "../lib/ranking-poster";
import type { Player } from "../lib/types";
test("weekly poster circles only one consistent role for active team members", () => {
  const members = [
    { _id: "a", status: "active" },
    { _id: "b", status: "active" },
  ] as Player[];
  assert.equal(posterTeamRole(members, { a: "attack", b: "attack" }), "attack");
  assert.equal(
    posterTeamRole(members, { a: "defense", b: "defense" }),
    "defense",
  );
  assert.equal(
    posterTeamRole(members, { a: "attack", b: "defense" }),
    undefined,
  );
  assert.equal(posterTeamRole(members, { a: "attack" }), undefined);
  members[1].status = "inactive";
  assert.equal(posterTeamRole(members, { a: "attack" }), "attack");
});
