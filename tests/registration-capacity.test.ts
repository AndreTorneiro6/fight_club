import test from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { createAccount } from "../lib/auth";
import { database, transaction, mutate } from "../lib/db";
import { seed } from "../scripts/seed";
import type { Player, User, Actor } from "../lib/types";

test("pending accounts cannot consume approved division capacity and approval enforces the limit", async () => {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB = "capacity_test";
  try {
    await seed(true);
    const { db, client } = await database();
    try {
      await transaction((s) => {
        s.divisions.find((d) => d._id === "prata")!.capacity = 8;
      });
      const admin = await db
        .collection<User>("users")
        .findOne({ role: "admin" });
      const actor: Actor = {
        userId: admin!._id,
        playerId: "player-1",
        role: "admin",
      };
      const ids: string[] = [];
      for (let i = 0; i < 3; i++) {
        const user = await createAccount({
          email: `pending${i}@example.test`,
          name: `Pending ${i}`,
          passwordHash: "test-only",
          verified: false,
          privacyAccepted: true,
        });
        ids.push(user._id);
      }
      assert.equal(
        await db.collection<Player>("players").countDocuments({
          divisionId: "prata",
          awaitingApproval: { $ne: true },
          status: { $ne: "removed" },
        }),
        8,
      );
      const p = await db
        .collection<Player>("players")
        .findOne({ userId: ids[0] });
      assert.equal(p?.divisionId, "");
      const command = (player: Player) => ({
        type: "admin.player.save",
        playerId: player._id,
        ...player,
        divisionId: "prata",
        position: 1,
        status: "active",
      });
      await assert.rejects(mutate(actor, command(p!)), /divisão está completa/);
      await transaction((s) => {
        s.divisions.find((d) => d._id === "prata")!.capacity = 9;
      });
      await mutate(actor, command(p!));
      const second = await db
        .collection<Player>("players")
        .findOne({ userId: ids[1] });
      await assert.rejects(
        mutate(actor, command(second!)),
        /divisão está completa/,
      );
      assert.equal(
        await db.collection<Player>("players").countDocuments({
          divisionId: "prata",
          awaitingApproval: { $ne: true },
          status: { $ne: "removed" },
        }),
        9,
      );
      // Unassigned registrations share one bounded pending queue.
      await transaction((s) => {
        const pending = s.players.find((entry) => entry.awaitingApproval)!;
        while (
          s.players.filter((entry) => entry.awaitingApproval).length < 100
        ) {
          const index = s.players.filter((entry) =>
            entry._id.startsWith("queue-"),
          ).length;
          s.players.push({
            ...pending,
            _id: `queue-${index}`,
            userId: `queue-user-${index}`,
            name: `Queue ${index}`,
            email: `queue${index}@example.test`,
            number: 500 + index,
          });
        }
      });
      await assert.rejects(
        createAccount({
          email: "queue-overflow@example.test",
          name: "Overflow",
          passwordHash: "test-only",
          verified: true,
          privacyAccepted: true,
        }),
        /muitas inscrições/,
      );
      assert.equal(
        await db.collection<User>("users").countDocuments({
          email: "queue-overflow@example.test",
        }),
        0,
      );
    } finally {
      await client.close();
    }
  } finally {
    await mongo.stop();
  }
});
