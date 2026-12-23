import type { Actor, State } from "./types";

export const DEMO_DIVISION_COOKIE = "fc_demo_division";

/** Demo-only division preview chosen from the player's top bar select. */
export function demoPreviewDivision(
  request: Request,
  playerId?: string,
): string | undefined {
  if (process.env.DEMO_MODE !== "true" || !playerId) return undefined;
  const name = `${DEMO_DIVISION_COOKIE}_${playerId}`;
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    const raw = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return undefined;
}

/**
 * Applies a non-destructive division preview to a player-facing snapshot so
 * every screen (ranking, games, cards, stats, album) sees the selected
 * division while the real league data stays untouched.
 */
export function applyDemoDivisionPreview(
  s: State,
  actor: Actor,
  divisionId?: string,
) {
  if (process.env.DEMO_MODE !== "true" || !divisionId) return;
  if (actor.role !== "player") return;
  if (!s.divisions.some((d) => d._id === divisionId)) return;
  const player = s.players.find((p) => p._id === actor.playerId);
  if (!player || player.spectator || player.divisionId === divisionId) return;
  const others = s.players.filter(
    (p) =>
      p._id !== player._id &&
      p.divisionId === divisionId &&
      !p.spectator &&
      p.status !== "removed" &&
      !p.awaitingApproval &&
      !p.registrationRejectedAt,
  );
  const position =
    others.reduce((highest, p) => Math.max(highest, p.position), 0) + 1;
  player.divisionId = divisionId;
  player.position = position;
  player.previousPosition = position;
  player.partner = "";
  player.partnerId = undefined;
}
