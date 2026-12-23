import { createHash } from "node:crypto";
import type { Db } from "mongodb";
import { onlyActiveLeague } from "./league";
import type { LeagueType, RegistrationLink } from "./types";

/** Public landing/login artwork: the active season, overridden by a valid league invite. */
export async function resolveLandingLeague(
  db: Db,
  invite = "",
): Promise<LeagueType | null> {
  const active = await db
    .collection<{ status: string; leagueType?: LeagueType | null }>("seasons")
    .find({ status: "active" }, { projection: { status: 1, leagueType: 1 } })
    .toArray();
  let leagueType = onlyActiveLeague(active);
  if (/^[a-f0-9]{64}$/.test(invite)) {
    const link = await db
      .collection<RegistrationLink>("registrationLinks")
      .findOne({
        tokenHash: createHash("sha256").update(invite).digest("hex"),
      });
    if (
      link &&
      link.active &&
      Date.parse(link.expiresAt) > Date.now() &&
      link.uses < link.maxUses &&
      (link.leagueType === "men" || link.leagueType === "women")
    )
      leagueType = link.leagueType;
  }
  return leagueType;
}
