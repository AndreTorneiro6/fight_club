import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { createAccount } from "../lib/auth";
import { database, transaction, mutate } from "../lib/db";
import { seed } from "../scripts/seed";
import type { Player, User, Actor } from "../lib/types";

test("pending registrations: approval needs a division; legacy records and links still work", async () => {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB = "pending_test";
  try {
    await seed(true);
    const { db, client } = await database();
    try {
      const admin = await db
        .collection<User>("users")
        .findOne({ role: "admin" });
      const actor: Actor = {
        userId: admin!._id,
        playerId: "player-1",
        role: "admin",
      };
      const token = "a".repeat(64);
      await transaction((s) => {
        for (const d of s.divisions) d.capacity = 100;
        // A link created before leagues existed.
        s.registrationLinks.push({
          _id: "old-link",
          label: "antigo",
          tokenHash: createHash("sha256").update(token).digest("hex"),
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          maxUses: 2,
          uses: 0,
          active: true,
        } as (typeof s.registrationLinks)[number]);
      });
      const user = await createAccount({
        email: "old-link@example.test",
        name: "Old Link",
        passwordHash: "test-only",
        verified: true,
        invite: token,
        privacyAccepted: true,
      });
      const find = async () =>
        (await db.collection<Player>("players").findOne({ userId: user._id }))!;
      let p = await find();
      assert.equal(p.awaitingApproval, true);
      const approve = (divisionId: string) =>
        mutate(actor, {
          type: "admin.player.save",
          playerId: p._id,
          ...p,
          divisionId,
          position: 1,
          status: "active",
        });
      await assert.rejects(approve(""), (e: Error) => e.name !== "TypeError");
      // Registered under the old flow: already had a division while pending.
      await transaction((s) => {
        const legacy = s.players.find((x) => x._id === p._id)!;
        legacy.divisionId = "bronze";
        legacy.position =
          1 +
          Math.max(
            ...s.players
              .filter((x) => x.divisionId === "bronze")
              .map((x) => x.position),
          );
      });
      p = await find();
      await approve("bronze");
      assert.equal((await find()).awaitingApproval, false);
      assert.equal((await find()).status, "active");
    } finally {
      await client.close();
    }
  } finally {
    await mongo.stop();
  }
});
