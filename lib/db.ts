import type { LeagueType } from "./types";
import { hasWomenDivisions, scopeToLeague } from "./league";
import { reconcileStickerTrades } from "./sticker-trading";
import { validateProfilePhoto } from "./photo-access";
import { matchOrder } from "./match-order";
import { filterSpectatorView } from "./spectator-view";
import { weeklyPublishedAt } from "./weekly-publication";
import { teamPosition } from "./team-competition";
import { reconcileCoins } from "./coins";
import { publicActor, workspaceActor } from "./workspace";
import type { Player, Session, User } from "./types";
import { emailLookup, normalizeEmail, EMAIL_IN_USE } from "./email";
import { enqueueNotifications } from "./notification-delivery";
import { settlePredictions } from "./predictions";
import { filterFeatureView } from "./feature-view";
import { applyDemoDivisionPreview } from "./demo-preview";
import {
  mandatoryReservedTeamKeys,
  visibleMandatoryMatchups,
} from "./mandatory-matchups";
import {
  MongoClient,
  type ClientSession,
  type Db,
  type Document,
} from "mongodb";
import {
  collections,
  defaultSettings,
  type Actor,
  type Entity,
  type State,
  type View,
} from "./types";
import {
  execute,
  processDeadlines,
  expireRejectedRegistrations,
} from "./engine";
import { ensure, involves } from "./rules";

const globalDb = globalThis as unknown as {
  mongo?: Promise<MongoClient>;
  indexes?: Promise<void>;
};
export async function database() {
  ensure(
    process.env.MONGODB_URI,
    "Configura MONGODB_URI no ficheiro .env.local ou inicia npm run dev:demo.",
    503,
  );
  globalDb.mongo ??= new MongoClient(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 8000,
  })
    .connect()
    .catch((e) => {
      globalDb.mongo = undefined;
      throw e;
    });
  const client = await globalDb.mongo;
  const db = client.db(process.env.MONGODB_DB ?? "fight_club");
  globalDb.indexes ??= indexes(db);
  await globalDb.indexes;
  return { client, db };
}
async function indexes(db: Db) {
  await db
    .collection("clubPhotoUnlocks")
    .createIndex({ photoId: 1, playerId: 1 }, { unique: true });
  await db.collection("clubPhotoFiles").createIndex({ createdAt: 1 });
  await db
    .collection("matchVotes")
    .createIndex({ userId: 1, challengeId: 1 }, { unique: true });
  await db
    .collection("matchDiscussionMessages")
    .createIndex({ requestId: 1 }, { unique: true });
  await db
    .collection("matchDiscussionMessages")
    .createIndex({ challengeId: 1, createdAt: 1 });
  await db
    .collection("adminTestChallenges")
    .createIndex({ attackerId: 1, requestId: 1 }, { unique: true });
  await db
    .collection("placementEvents")
    .createIndex({ seasonId: 1, divisionId: 1, status: 1 });
  await db
    .collection("gamificationProfiles")
    .createIndex({ playerId: 1 }, { unique: true });
  await db.collection("sponsors").createIndex({ published: 1, order: 1 });
  await db.collection("teamMessages").createIndex({ teamId: 1, createdAt: 1 });
  await db
    .collection("teamMessages")
    .createIndex({ playerId: 1, requestId: 1 }, { unique: true });
  await db.collection("coinEntries").createIndex(
    { requestId: 1 },
    {
      unique: true,
      partialFilterExpression: { requestId: { $type: "string" } },
    },
  );
  await db
    .collection("coinEntries")
    .createIndex({ playerId: 1, createdAt: -1 });
  await db
    .collection("notification_deliveries")
    .createIndex({ status: 1, availableAt: 1 });
  await db
    .collection("push_subscriptions")
    .createIndex({ userId: 1, playerId: 1 });
  await db
    .collection("playerAttributes")
    .createIndex({ playerId: 1 }, { unique: true });
  await db
    .collection("stickerSettings")
    .createIndex({ seasonId: 1 }, { unique: true });
  await db
    .collection("stickerPacks")
    .createIndex({ userId: 1, requestId: 1 }, { unique: true });
  await db
    .collection("stickerPacks")
    .createIndex({ userId: 1, seasonId: 1, day: 1 });
  await db
    .collection("stickerRewards")
    .createIndex({ userId: 1, campaignId: 1 }, { unique: true });
  await db
    .collection("stickerCatalogs")
    .createIndex({ seasonId: 1 }, { unique: true });
  await db
    .collection("stickerInventories")
    .createIndex(
      { seasonId: 1, userId: 1, stickerPlayerId: 1 },
      { unique: true },
    );
  await db
    .collection("stickerMovements")
    .createIndex({ seasonId: 1, userId: 1, createdAt: -1 });
  await db
    .collection("stickerMigrations")
    .createIndex({ seasonId: 1 }, { unique: true });
  await db
    .collection("stickerTrades")
    .createIndex({ initiatorUserId: 1, requestId: 1 }, { unique: true });
  await db
    .collection("stickerTrades")
    .createIndex({ seasonId: 1, status: 1, expiresAt: 1 });
  await db
    .collection("stickerTradeMessages")
    .createIndex({ userId: 1, requestId: 1 }, { unique: true });
  await db
    .collection("stickerTradeMessages")
    .createIndex({ tradeId: 1, createdAt: 1, _id: 1 });
  await db
    .collection("stickerPreferences")
    .createIndex({ seasonId: 1, userId: 1 }, { unique: true });
  await db
    .collection("stickerReports")
    .createIndex({ tradeId: 1, reporterUserId: 1, status: 1 });
  await db.collection("adminNotes").createIndex({ archived: 1, updatedAt: -1 });
  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db
    .collection("sessions")
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db
    .collection("tokens")
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db
    .collection("rate_limits")
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db
    .collection("players")
    .createIndex(
      { email: 1 },
      { unique: true, partialFilterExpression: { email: { $gt: "" } } },
    );
  await db
    .collection("players")
    .createIndex({ userId: 1 }, { unique: true, sparse: true });
  await db
    .collection("results")
    .createIndex({ challengeId: 1 }, { unique: true });
  await db.collection("matches").createIndex({ courtId: 1, start: 1, end: 1 });
  await db.collection("challenges").createIndex({ seasonId: 1, status: 1 });
  // Additive indexes: existing seasons and challenges are never backfilled or
  // interpreted as approved publications when enabling the new features.
  await db.collection("competitionConfigurations").createIndex({ seasonId: 1 });
  await db
    .collection("competitionRounds")
    .createIndex(
      { competitionId: 1, divisionId: 1, number: 1 },
      { unique: true },
    );
  await db
    .collection("competitionSchedules")
    .createIndex({ roundId: 1, status: 1 });
  await db
    .collection("competitionSchedules")
    .createIndex({ roundId: 1, revision: 1 }, { unique: true });
  await db
    .collection("competitionChallenges")
    .createIndex({ roundId: 1, defenderId: 1, createdAt: 1 });
  await db
    .collection("competitionAbsences")
    .createIndex({ competitionId: 1, divisionId: 1, teamId: 1 });
  await db.collection("competitionRecoveries").createIndex({ roundId: 1 });
  await db
    .collection("predictions")
    .createIndex({ userId: 1, challengeId: 1 }, { unique: true });
  await db
    .collection("predictions")
    .createIndex({ settlement: 1, playerId: 1 });
  await db
    .collection("notifications")
    .createIndex({ playerId: 1, createdAt: -1 });
  await db
    .collection("locks")
    .updateOne(
      { _id: "league" as never },
      { $setOnInsert: { version: 0 } },
      { upsert: true },
    );
}
export async function readState(
  db: Db,
  session?: ClientSession,
  options: { audit?: boolean; notificationsFor?: Actor; album?: boolean } = {},
): Promise<State> {
  const state = {} as State;
  const read = async (key: (typeof collections)[number]) => {
    if (
      options.album &&
      !key.startsWith("sticker") &&
      ![
        "players",
        "divisions",
        "courts",
        "seasons",
        "playerAttributes",
        "gamificationProfiles",
        "gamificationSettings",
        "results",
        "challenges",
        "settings",
      ].includes(key)
    ) {
      (state[key] as Entity[]) = [];
      return;
    }
    if (
      options.notificationsFor &&
      [
        "stickerCatalogs",
        "stickerInventories",
        "stickerMovements",
        "stickerMigrations",
        "stickerTrades",
        "stickerTradeMessages",
        "stickerPreferences",
        "stickerReports",
      ].includes(key)
    ) {
      (state[key] as Entity[]) = [];
      return;
    }
    if (key === "audit" && options.audit === false) {
      state.audit = [];
      return;
    }
    const recipient = options.notificationsFor;
    const filter =
      key === "notifications" && recipient
        ? {
            playerId: {
              $in: [
                recipient.playerId,
                ...(recipient.role === "admin" ? ["__admins__"] : []),
              ],
            },
          }
        : {};
    (state[key] as Entity[]) = await db
      .collection<Entity>(key)
      .find(filter, { session })
      .toArray();
  };
  if (session) {
    // MongoDB sessions must not run parallel operations within a transaction.
    for (const key of collections) await read(key);
  } else {
    // Bound independent snapshot reads so active clients do not exhaust the connection pool.
    for (let offset = 0; offset < collections.length; offset += 8)
      await Promise.all(collections.slice(offset, offset + 8).map(read));
  }
  const admins = await db
    .collection<User>("users")
    .find({ role: "admin", verified: true }, { session })
    .toArray();
  const ids = new Set(admins.map((a) => a._id));
  state.adminTestAccounts = state.players
    .filter(
      (p) =>
        p.userId &&
        ids.has(p.userId) &&
        p.status !== "removed" &&
        !p.awaitingApproval &&
        !p.registrationRejectedAt,
    )
    .map((p) => ({ playerId: p._id, name: p.name }));
  state.chatAdministrators = state.adminTestAccounts.map((a) => ({ ...a }));
  if (state.settings[0])
    state.settings = [{ ...defaultSettings, ...state.settings[0] }];
  return state;
}
export async function saveState(
  db: Db,
  before: State,
  after: State,
  session: ClientSession,
) {
  for (const key of collections) {
    const old = new Map(
      ((before[key] ?? []) as Entity[]).map((x) => [x._id, JSON.stringify(x)]),
    );
    const next = new Set(((after[key] ?? []) as Entity[]).map((x) => x._id));
    const ops: Document[] = [];
    for (const entity of after[key] ?? [])
      if (old.get(entity._id) !== JSON.stringify(entity))
        ops.push({
          replaceOne: {
            filter: { _id: entity._id },
            replacement: entity,
            upsert: true,
          },
        });
    for (const entity of before[key] ?? [])
      if (!next.has(entity._id))
        ops.push({ deleteOne: { filter: { _id: entity._id } } });
    if (ops.length)
      await db.collection<Entity>(key).bulkWrite(ops as never, { session });
  }
  await enqueueNotifications(db, before, after, session);
}
export async function transaction<T>(
  fn: (state: State, db: Db, session: ClientSession) => Promise<T> | T,
) {
  const { client, db } = await database();
  const session = client.startSession();
  try {
    return await session.withTransaction(
      async () => {
        // Every league mutation writes this shared lock, forcing transaction retry on concurrent changes.
        // It serializes ranking, capacity, challenge-limit and court-overlap checks for this club.
        await db
          .collection("locks")
          .updateOne(
            { _id: "league" as never },
            { $inc: { version: 1 } },
            { session },
          );
        const state = await readState(db, session),
          before = structuredClone(state);
        const result = await fn(state, db, session);
        reconcileCoins(state, before);
        reconcileStickerTrades(state, Date.now());
        const expired = expireRejectedRegistrations(state);
        // Explicit deletions and expired refusals revoke account access in the same transaction.
        const remainingPlayers = new Set(
          state.players.map((player) => player._id),
        );
        const deletedPlayers = [
          ...new Map(
            [
              ...expired,
              ...before.players.filter(
                (player) => !remainingPlayers.has(player._id),
              ),
            ].map((player) => [player._id, player]),
          ).values(),
        ];
        if (deletedPlayers.length) {
          const playerIds = deletedPlayers.map((p) => p._id);
          const userIds = deletedPlayers.flatMap((p) =>
            p.userId ? [p.userId] : [],
          );
          const emails = deletedPlayers.map((p) => p.email).filter(Boolean);
          await db.collection("notification_deliveries").deleteMany(
            {
              $or: [
                { playerId: { $in: playerIds } },
                { userId: { $in: userIds } },
              ],
            },
            { session },
          );
          await db.collection("push_subscriptions").deleteMany(
            {
              $or: [
                { playerId: { $in: playerIds } },
                { userId: { $in: userIds } },
              ],
            },
            { session },
          );
          await db
            .collection("sessions")
            .deleteMany({ userId: { $in: userIds } }, { session });
          await db
            .collection("tokens")
            .deleteMany({ email: { $in: emails } }, { session });
          await db
            .collection("photos")
            .deleteMany({ owner: { $in: userIds } }, { session });
          await db
            .collection<Entity>("users")
            .deleteMany({ _id: { $in: userIds } }, { session });
        }
        await saveState(db, before, state, session);
        return result;
      },
      { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } },
    );
  } finally {
    await session.endSession();
  }
}
export async function validateActorSession(
  actor: Actor,
  db: Db,
  session: ClientSession,
) {
  ensure(
    !actor.workspaceSelectionRequired,
    "Escolhe o espaço de trabalho para continuar.",
    409,
  );
  if (!actor.sessionId) return;
  const active = await db.collection<Session>("sessions").findOne(
    {
      _id: actor.sessionId,
      userId: actor.userId,
      expiresAt: { $gt: new Date() },
    },
    { session },
  );
  const user = await db
    .collection<User>("users")
    .findOne({ _id: actor.userId }, { session });
  ensure(active && user?.verified, "Sessão expirada.", 401);
  const profile = await db
    .collection<Player>("players")
    .findOne({ _id: actor.playerId, userId: actor.userId }, { session });
  ensure(profile, "Perfil não encontrado.", 403);
  const current = workspaceActor(user, active, actor.playerId, profile);
  ensure(
    !current.workspaceSelectionRequired &&
      current.role === actor.role &&
      current.workspace === actor.workspace,
    "O espaço de trabalho mudou. Atualiza a página.",
    409,
  );
}
export async function mutate(actor: Actor, command: unknown) {
  return transaction(async (s, db, session) => {
    await validateActorSession(actor, db, session);
    ensure(s.settings.length, "Inicializa a liga com npm run seed.", 503);
    processDeadlines(s, Date.now(), false);
    const previousEmails = new Map(
      s.players.map((player) => [player._id, normalizeEmail(player.email)]),
    );
    if (
      command &&
      typeof command === "object" &&
      "type" in command &&
      command.type === "profile.save" &&
      "photo" in command &&
      typeof command.photo === "string"
    ) {
      await validateProfilePhoto(
        db,
        session,
        actor,
        s.players.find((p) => p._id === actor.playerId)?.photo ?? "",
        command.photo,
      );
    }
    const result = execute(s, actor, command);
    settlePredictions(s);
    for (const player of s.players) {
      if (
        !player.email ||
        previousEmails.get(player._id) === normalizeEmail(player.email)
      )
        continue;
      const account = await db
        .collection("users")
        .findOne(emailLookup(player.email), { session });
      ensure(
        !account || String(account._id) === player.userId,
        EMAIL_IN_USE,
        409,
      );
    }
    if (
      (("deleted" in result && result.deleted) ||
        ("reset" in result && result.reset)) &&
      "notificationIds" in result
    ) {
      await db
        .collection("notification_deliveries")
        .deleteMany(
          { notificationId: { $in: result.notificationIds } },
          { session },
        );
    }

    // Admin profile/email edits must keep the linked authentication account consistent.
    for (const p of s.players.filter((p) => p.userId))
      await db
        .collection("users")
        .updateOne(
          { _id: p.userId as never },
          { $set: { name: p.name, email: p.email } },
          { session },
        );
    return result;
  });
}
export async function view(
  actor: Actor,
  options: {
    includeAudit?: boolean;
    previewDivision?: string;
    /** Administrators' chosen league; players always get their own. */
    league?: LeagueType;
  } = {},
): Promise<View> {
  const { db } = await database();
  const s = await readState(db, undefined, {
    audit: actor.role === "admin" && options.includeAudit !== false,
    notificationsFor: actor,
  });
  ensure(s.settings.length, "Inicializa a liga com npm run seed.", 503);
  const me = s.players.find((p) => p._id === actor.playerId);
  if (
    (me?.awaitingApproval || me?.registrationRejectedAt) &&
    actor.role !== "admin"
  ) {
    const empty = Object.fromEntries(
      collections.map((key) => [key, []]),
    ) as unknown as State;
    return {
      ...empty,
      players: [me],
      actor: publicActor(actor),
      demo: process.env.DEMO_MODE === "true",
    };
  }
  applyDemoDivisionPreview(s, actor, options.previewDivision);
  s.registrationLinks =
    actor.role === "admin"
      ? s.registrationLinks.map((x) => ({ ...x, tokenHash: "" }))
      : [];
  const leagueDivisions =
    actor.role === "admin" &&
    (hasWomenDivisions(s) || options.league === "women")
      ? s.divisions
      : undefined;
  const viewLeague = scopeToLeague(s, actor, options.league);
  filterFeatureView(s, actor);
  if (s.stickerAccess?.enabled)
    s.stickerAccess.pendingProposals = await db
      .collection("stickerTrades")
      .countDocuments({
        status: "PENDING",
        expiresAt: { $gt: new Date().toISOString() },
        proposerUserId: { $ne: actor.userId },
        $or: [
          { initiatorUserId: actor.userId },
          { recipientUserId: actor.userId },
        ],
        seasonId: {
          $in: s.seasons
            .filter((season) => season.status === "active")
            .map((season) => season._id),
        },
      });
  // Expiration is persisted by jobs/commands. Derived UI status stays accurate between scheduler runs.
  const mine = s.challenges
    .filter(
      (c) => actor.role === "admin" || involves(c, actor.playerId, s.players),
    )
    .map((c) => c._id);
  if (actor.role !== "admin") {
    s.players = s.players.map(({ membershipPayment, ...p }) => p);
    s.challenges = s.challenges.map(({ courtPayments, ...c }) => c);
    s.players = s.players
      .filter(
        (p) =>
          (!p.awaitingApproval && !p.registrationRejectedAt) ||
          p._id === actor.playerId,
      )
      .map((p) =>
        p._id === actor.playerId
          ? p
          : {
              ...p,
              email: "",
              phone: "",
              userId: undefined,
              notificationPreferences: undefined,
            },
      );
    s.weeklyRounds = s.weeklyRounds
      .filter(
        (round) =>
          weeklyPublishedAt(round) ||
          Object.values(round.manualMatchups ?? {}).some((plan) =>
            plan.pairs.some((pair) => pair.publishedAt),
          ),
      )
      .map((round) => ({
        ...round,
        assignments: round.assignments.filter((a) =>
          weeklyPublishedAt(
            round,
            s.players.find((p) => p._id === a.playerId)?.divisionId ??
              round.teamSnapshot?.find((t) => t.playerIds.includes(a.playerId))
                ?.divisionId ??
              "__unknown_division__",
          ),
        ),
        dynamicAssignments: round.dynamicAssignments?.filter((a) =>
          weeklyPublishedAt(
            round,
            s.players.find((p) => p._id === a.playerId)?.divisionId ??
              round.teamSnapshot?.find((t) => t.playerIds.includes(a.playerId))
                ?.divisionId ??
              "__unknown_division__",
          ),
        ),
        teamSnapshot: round.teamSnapshot?.filter((t) =>
          weeklyPublishedAt(round, t.divisionId),
        ),
        approvedAt: undefined,
        approvedBy: undefined,
        approvedVersion: undefined,
        approvalSnapshot: undefined,
        warnings: undefined,
        divisionTransitions: undefined,
        divisionRoleGeneration: undefined,
        mandatoryReservedTeamKeys: mandatoryReservedTeamKeys(round),
        manualMatchups: visibleMandatoryMatchups(
          round,
          s.players,
          actor.playerId,
        ),
        divisionPublications: round.divisionPublications
          ? Object.fromEntries(
              Object.entries(round.divisionPublications)
                .filter(([, p]) => p.publishedAt)
                .map(([id, p]) => [
                  id,
                  { publishedAt: p.publishedAt, publishedBy: p.publishedBy },
                ]),
            )
          : undefined,
      }));
    s.availability = s.availability.filter(
      (x) => x.playerId === actor.playerId,
    );
    s.exceptions = s.exceptions
      .filter((x) => x.playerId === actor.playerId || x.vacation)
      .map((x) =>
        x.playerId === actor.playerId ? x : { ...x, note: "Férias" },
      );
    s.slots = s.slots.filter((x) => mine.includes(x.challengeId));
    s.messages = s.messages.filter(
      (x) =>
        mine.includes(x.challengeId) &&
        (!x.audienceIds || x.audienceIds.includes(actor.playerId)),
    );
    s.audit = [];
    for (const c of s.challenges) delete c.origin;
    s.challenges = s.challenges.map((c) =>
      mine.includes(c._id)
        ? c
        : {
            ...c,
            refusalReason: undefined,
            refusalNote: undefined,
            disputeNote: undefined,
          },
    );
    s.seasons = s.seasons.map((x) => ({
      ...x,
      archivedRankings: x.archivedRankings?.map((p) => ({
        ...p,
        email: "",
        phone: "",
        userId: undefined,
        notificationPreferences: undefined,
        membershipPayment: undefined,
      })),
    }));
  }
  const allPlayers = s.players;
  s.players = allPlayers.map((p) => ({
    ...p,
    teamPosition: teamPosition(allPlayers, p._id),
    previousTeamPosition: teamPosition(allPlayers, p._id, true),
  }));
  s.notifications = s.notifications.filter(
    (n) =>
      n.playerId === actor.playerId ||
      (actor.role === "admin" && n.playerId === "__admins__"),
  );
  filterSpectatorView(s, actor);
  s.challenges.sort(matchOrder());
  return {
    ...s,
    viewLeague,
    leagueDivisions,
    actor: publicActor(actor),
    demo: process.env.DEMO_MODE === "true",
  };
}
