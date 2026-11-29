import { rankingEntries } from "../lib/ranking-groups";
import type { View } from "../lib/types";

/** Equal Ataque and Defesa per division: top half defends, bottom half attacks
 * and an odd team out takes Combo. Named teams get the role asked for. */
export function balancedRoles(
  s: View,
  divisionId: string,
  wanted: Record<string, "attack" | "defense"> = {},
) {
  const teams = rankingEntries(s.players, divisionId),
    half = Math.floor(teams.length / 2);
  const roles = teams.map((_, i) =>
    i < half
      ? ("defense" as const)
      : i >= teams.length - half
        ? ("attack" as const)
        : ("super_attack" as const),
  );
  // Swapping keeps the counts; never move the first or last team's role.
  for (const [id, role] of Object.entries(wanted)) {
    const from = teams.findIndex((t) => t.id === id);
    if (from < 0 || roles[from] === role) continue;
    const to = roles.findIndex(
      (r, i) =>
        r === role && i > 0 && i < teams.length - 1 && !(teams[i].id in wanted),
    );
    [roles[from], roles[to]] = [roles[to], roles[from]];
  }
  return teams.map((team, i) => ({ team, role: roles[i] }));
}
