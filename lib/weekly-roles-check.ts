import type { Division, Player, WeeklyRound } from "./types";
import { rankingEntries } from "./ranking-groups";

/** The only role check before an administrator releases a division's papéis:
 * as many teams in Ataque as in Defesa. Combo does both, so it counts for
 * neither side, and open-attack weeks are all-attack by design. */
export function weeklyRolesProblem(
  players: Player[],
  division: Division,
  assignments: WeeklyRound["assignments"],
  weekType?: WeeklyRound["weekType"],
) {
  if (weekType === "OPEN_ATTACK") return null;
  const count = { attack: 0, defense: 0, super_attack: 0 };
  for (const team of rankingEntries(players, division._id)) {
    const member = team.members.find(
      (m) =>
        m.status === "active" &&
        !m.awaitingApproval &&
        !m.registrationRejectedAt,
    );
    const role = assignments.find((a) => a.playerId === member?._id)?.role;
    if (role) count[role]++;
  }
  return count.attack === count.defense
    ? null
    : `Corrige os papéis de ${division.name} antes de publicar: ${count.attack} equipa(s) em Ataque e ${count.defense} em Defesa. O número tem de ser igual (as duplas em Combo não contam).`;
}
