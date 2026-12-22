/** Admin-curated parts of a cromo. Visible to everyone who can see the album. */
export const cromoBadges = {
  bar: "Rei do Bar",
  champion: "Rei do Campo",
  scavenger: "Scavenger das Bolas",
  fairplay: "Fair Play",
  social: "Social Player",
  organizer: "Organizador",
  trade: "Troca de Cromos",
  "vale-tudo": "Vale Tudo",
} as const;
export type CromoBadge = keyof typeof cromoBadges;
export const cromoBadgeIds = Object.keys(cromoBadges) as CromoBadge[];
export const playerTypes = [
  "Competitivo",
  "Social",
  "Estratégico",
  "Disciplinado",
] as const;
export type PlayerType = (typeof playerTypes)[number];
export const historyDivisions = ["ouro", "prata", "bronze"] as const;
export interface CromoExtras {
  /** true awards, false removes, absent follows the automatic rule. */
  badges?: Partial<Record<CromoBadge, boolean>>;
  types?: PlayerType[];
  history?: Partial<Record<(typeof historyDivisions)[number], number>>;
}
