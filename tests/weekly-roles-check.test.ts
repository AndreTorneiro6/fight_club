import test from "node:test";
import assert from "node:assert/strict";
import { weeklyRolesProblem } from "../lib/weekly-roles-check";
import type { Division, Player } from "../lib/types";

const division = { _id: "ouro", name: "Ouro" } as Division;
const players = Array.from(
  { length: 5 },
  (_, i) =>
    ({
      _id: `p${i}`,
      name: `P${i}`,
      divisionId: "ouro",
      position: i + 1,
      status: "active",
      partner: "",
    }) as Player,
);
const papers = (...roles: ("attack" | "defense" | "super_attack")[]) =>
  roles.map((role, i) => ({ playerId: `p${i}`, role }));

test("papéis need as many teams in Ataque as in Defesa", () => {
  assert.match(
    weeklyRolesProblem(
      players,
      division,
      papers("defense", "defense", "defense", "attack", "attack"),
    )!,
    /Ouro.*2 equipa\(s\) em Ataque e 3 em Defesa/,
  );
});

test("Combo counts for neither side and open-attack weeks are exempt", () => {
  assert.equal(
    weeklyRolesProblem(
      players,
      division,
      papers("defense", "defense", "super_attack", "attack", "attack"),
    ),
    null,
  );
  assert.equal(
    weeklyRolesProblem(
      players,
      division,
      papers("defense", "attack", "attack", "attack", "attack"),
      "OPEN_ATTACK",
    ),
    null,
  );
});
