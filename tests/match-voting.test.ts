import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { processMatchVotingAnnouncement } from "../lib/match-voting";
import { execute, processDeadlines } from "../lib/engine";
import { filterFeatureView } from "../lib/feature-view";
import {
  collections,
  type State,
  type Player,
  type Challenge,
  type Actor,
} from "../lib/types";
import { isVotingMatch, votingPeriod } from "../lib/match-voting-targets";
const at = Date.parse("2026-11-02T12:00:00Z");
const admin: Actor = { userId: "u1", playerId: "p1", role: "admin" };
function fixture() {
  const s = Object.fromEntries(
    collections.map((c) => [c, []]),
  ) as unknown as State;
  s.players = [1, 2, 3, 4].map((i) => ({
    _id: `p${i}`,
    userId: `u${i}`,
    name: `Pessoa ${i}`,
    status: "active",
    partner: "",
    divisionId: "d1",
    position: i,
  })) as Player[];
  s.challenges = [
    {
      _id: "c1",
      number: 1,
      challengerId: "p3",
      defenderId: "p2",
      status: "scheduled",
      scheduledAt: "2026-11-03T19:00:00Z",
      officialPublication: {
        roundId: "r1",
        scheduleId: "s1",
        version: 1,
        publishedAt: "2026-11-01T12:00:00Z",
      },
    },
  ] as Challenge[];
  return s;
}
const vote = {
  type: "admin.match-vote.predict",
  challengeId: "c1",
  winnerId: "p3",
  format: "set_tally",
  setScore: "2-0",
};
test("account vote saves one per account, edits in place by default and leaves competitive/coin/prediction state unchanged", () => {
  const s = fixture(),
    before = structuredClone(s);
  execute(s, admin, vote, at);
  execute(s, admin, { ...vote, winnerId: "p2" }, at + 1);
  assert.equal(s.matchVotes!.length, 1);
  assert.equal(s.matchVotes![0].winnerId, "p2");
  assert.equal(s.matchVotes![0].updatedAt, new Date(at + 1).toISOString());
  for (const key of [
    "players",
    "challenges",
    "matches",
    "results",
    "history",
    "coinEntries",
    "predictions",
    "messages",
  ] as const)
    assert.deepEqual(s[key], before[key]);
  assert.equal(s.audit.length, 2);
});
test("player workspace can predict and chat, but cannot configure even for an admin account", () => {
  const s = fixture(),
    player = {
      ...admin,
      role: "player" as const,
      accountRole: "admin" as const,
    };
  execute(s, player, vote, at);
  execute(
    s,
    player,
    {
      type: "match-discussion.send",
      challengeId: "c1",
      text: "Olá",
      requestId: randomUUID(),
    },
    at,
  );
  execute(s, admin, { ...vote, winnerId: "p2" }, at + 1);
  assert.equal(s.matchVotes![0].winnerId, "p2");
  for (const command of [
    { type: "admin.match-vote.settings", expectedVersion: 0, lockMinutes: 60 },
    { type: "admin.match-vote.reset", confirmation: "RESET" },
    { type: "admin.match-vote.announce", sendAt: "2026-11-04T14:00:00Z" },
  ])
    assert.throws(() => execute(s, player, command, at), /administradores/);
  assert.throws(
    () => execute(s, admin, { ...vote, winnerId: "p4" }, at),
    /duplas/,
  );
  delete s.challenges[0].officialPublication;
  assert.throws(() => execute(s, admin, vote, at), /publicado/);
});
test("votes lock at the configured cutoff and postponement does not reopen an existing vote", () => {
  const s = fixture();
  execute(s, admin, vote, at);
  assert.throws(
    () => execute(s, admin, vote, Date.parse("2026-11-03T19:00:00Z")),
    /encerrada/,
  );
  s.challenges[0].scheduledAt = "2026-11-05T19:00:00Z";
  assert.throws(
    () => execute(s, admin, vote, Date.parse("2026-11-04T12:00:00Z")),
    /encerrada/,
  );
});
test("general room is independent of participants, validates mentions, retries idempotently and notifies eligible players", () => {
  const s = fixture(),
    cmd = {
      type: "admin.match-discussion.send",
      challengeId: "c1",
      text: "@Pessoa 4 quem ganha?",
      mentionIds: ["p4"],
      requestId: randomUUID(),
    };
  execute(s, admin, cmd, at);
  execute(s, admin, cmd, at);
  assert.equal(s.matchDiscussionMessages!.length, 1);
  assert.equal(s.matchDiscussionMessages![0].mentions![0].playerId, "p4");
  assert.deepEqual(s.messages, []);
  assert.deepEqual(s.notifications.map((n) => n.playerId).sort(), [
    "p2",
    "p3",
    "p4",
  ]);
  assert.throws(
    () => execute(s, admin, { ...cmd, text: "outro texto" }, at),
    /outros valores/,
  );
  assert.throws(
    () =>
      execute(
        s,
        admin,
        { ...cmd, requestId: randomUUID(), mentionIds: ["fake"] },
        at,
      ),
    /menções/,
  );
});
test("player projection keeps own prediction and public discussion but hides audit", () => {
  const s = fixture();
  execute(s, admin, vote, at);
  execute(
    s,
    admin,
    {
      type: "admin.match-discussion.send",
      challengeId: "c1",
      text: "Olá",
      requestId: randomUUID(),
    },
    at,
  );
  filterFeatureView(s, { ...admin, role: "player" });
  assert.equal(s.matchVotes!.length, 1);
  assert.equal(s.matchDiscussionMessages!.length, 1);
  assert.deepEqual(s.audit, []);
});
test("legacy club-confirmed bookings qualify; pending proposals and unpublished optimizer rounds do not", () => {
  const s = fixture(),
    c = s.challenges[0];
  delete c.officialPublication;
  assert.equal(isVotingMatch(s, c), false);
  s.matches.push({
    _id: "m",
    challengeId: c._id,
    start: c.scheduledAt!,
    end: "2026-11-03T20:30:00Z",
    seasonId: "s",
  });
  assert.equal(isVotingMatch(s, c), true);
  c.competitionRoundId = "draft";
  assert.equal(isVotingMatch(s, c), false);
  delete c.competitionRoundId;
  c.status = "schedule_pending";
  assert.equal(isVotingMatch(s, c), false);
  c.status = "cancelled";
  assert.equal(isVotingMatch(s, c), false);
});

test("withdrawal preserves cutoff/history, changes counts once and permits a new vote before closing", () => {
  const s = fixture();
  execute(s, admin, vote, at);
  const original = { ...s.matchVotes![0] };
  const remove = {
    type: "admin.match-vote.remove",
    challengeId: "c1",
    expectedWinnerId: original.winnerId,
    expectedUpdatedAt: original.updatedAt,
  };
  assert.throws(
    () => execute(s, admin, { ...remove, expectedWinnerId: "p2" }, at + 1),
    /noutra sessão/,
  );
  execute(
    s,
    { ...admin, role: "player", accountRole: "admin" },
    remove,
    at + 1,
  );
  execute(s, admin, remove, at + 1);
  execute(s, admin, remove, at + 2);
  assert.equal(s.matchVotes!.filter((v) => !v.withdrawnAt).length, 0);
  assert.equal(s.matchVotes![0].lockAt, original.lockAt);
  assert.equal(s.audit.filter((a) => a.action === remove.type).length, 1);
  execute(s, admin, { ...vote, winnerId: "p2" }, at + 3);
  assert.equal(s.matchVotes!.length, 1);
  assert.equal(s.matchVotes![0].withdrawnAt, undefined);
  assert.throws(
    () => execute(s, admin, remove, Date.parse(original.lockAt)),
    /encerrada/,
  );
});
test("withdrawn vote cannot reopen when the game is postponed past its original cutoff", () => {
  const s = fixture();
  execute(s, admin, vote, at);
  const own = s.matchVotes![0];
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.remove",
      challengeId: "c1",
      expectedWinnerId: own.winnerId,
      expectedUpdatedAt: own.updatedAt,
    },
    at + 1,
  );
  s.challenges[0].scheduledAt = "2026-11-05T19:00:00Z";
  assert.throws(
    () => execute(s, admin, vote, Date.parse("2026-11-04T12:00:00Z")),
    /encerrada/,
  );
});

test("administrator selects 30/60-minute closure independently of predictions with version protection", () => {
  const s = fixture();
  execute(
    s,
    admin,
    { type: "admin.match-vote.settings", expectedVersion: 0, lockMinutes: 60 },
    at,
  );
  execute(s, admin, vote, at);
  assert.equal(s.matchVotes![0].lockAt, "2026-11-03T18:00:00.000Z");
  assert.throws(
    () =>
      execute(
        s,
        admin,
        {
          type: "admin.match-vote.settings",
          expectedVersion: 0,
          lockMinutes: 30,
        },
        at,
      ),
    /mudaram/,
  );
  assert.throws(
    () =>
      execute(
        s,
        { ...admin, role: "player" },
        {
          type: "admin.match-vote.settings",
          expectedVersion: 1,
          lockMinutes: 30,
        },
        at,
      ),
    /administradores/,
  );
  assert.throws(() =>
    execute(
      s,
      admin,
      { type: "admin.match-vote.settings", expectedVersion: 1, lockMinutes: 0 },
      at,
    ),
  );
  execute(
    s,
    admin,
    { type: "admin.match-vote.settings", expectedVersion: 1, lockMinutes: 30 },
    at,
  );
  assert.throws(
    () => execute(s, admin, vote, Date.parse("2026-11-03T18:01:00Z")),
    /encerrada/,
  );
  assert.deepEqual(s.engagementSettings, []);
});
test("default closure is 30 minutes before kickoff and countdown floors at zero", async () => {
  const { votingCountdown } = await import("../lib/match-voting-targets");
  const s = fixture();
  execute(s, admin, vote, at);
  assert.equal(s.matchVotes![0].lockAt, "2026-11-03T18:30:00.000Z");
  assert.equal(
    votingCountdown("2026-11-03T18:30:00Z", Date.parse("2026-11-03T18:00:00Z")),
    "00h 30m 00s",
  );
  assert.equal(
    votingCountdown("2026-11-03T18:30:00Z", Date.parse("2026-11-03T18:31:00Z")),
    "00h 00m 00s",
  );
});

test("default set-tally prediction stores only winner and 2-0/2-1 without writing official state", () => {
  const s = fixture(),
    before = structuredClone(s);
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_tally",
      winnerId: "p3",
      setScore: "2-1",
      expectedUpdatedAt: null,
    },
    at,
  );
  assert.equal(s.matchVotes![0].winnerId, "p3");
  assert.equal(s.matchVotes![0].format, "set_tally");
  assert.equal(s.matchVotes![0].setScore, "2-1");
  assert.equal(s.matchVotes![0].setScores, undefined);
  assert.equal(s.matchVotes![0].setWinners, undefined);
  for (const key of [
    "challenges",
    "results",
    "matches",
    "players",
    "history",
    "coinEntries",
    "predictions",
  ] as const)
    assert.deepEqual(s[key], before[key]);
});
test("prediction format is enforced and incomplete predictions fail validation", () => {
  const s = fixture();
  assert.throws(() =>
    execute(
      s,
      admin,
      {
        type: "admin.match-vote.predict",
        challengeId: "c1",
        format: "set_tally",
        setScores: [
          { attacker: 6, defender: 4 },
          { attacker: 7, defender: 6 },
        ],
      },
      at,
    ),
  );
  assert.throws(
    () =>
      execute(
        s,
        admin,
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_winners",
          setWinners: ["attacker", "attacker"],
        },
        at,
      ),
    /formatos de palpite ativos/,
  );
  assert.throws(
    () =>
      execute(
        s,
        admin,
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_tally",
          winnerId: "p3",
        },
        at,
      ),
    /resultado em sets/,
  );
  assert.throws(
    () =>
      execute(
        s,
        admin,
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_tally",
          winnerId: "p4",
          setScore: "2-0",
        },
        at,
      ),
    /duplas/,
  );
  assert.throws(
    () =>
      execute(
        s,
        { ...admin, playerId: "missing", role: "player" },
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_tally",
          winnerId: "p3",
          setScore: "2-0",
        },
        at,
      ),
    /Perfil indisponível/,
  );
  assert.throws(
    () =>
      execute(
        s,
        admin,
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_tally",
          winnerId: "p3",
          setScore: "2-0",
        },
        Date.parse("2026-11-03T18:30:00Z"),
      ),
    /encerrada/,
  );
  assert.deepEqual(s.matchVotes, []);
});
test("legacy winner-only command edits existing legacy bets but cannot create or recast them", () => {
  const s = fixture();
  const legacy = {
    type: "admin.match-vote.save",
    challengeId: "c1",
    winnerId: "p2",
  };
  assert.throws(() => execute(s, admin, legacy, at), /formato antigo/);
  s.matchVotes = [
    {
      _id: "legacy",
      challengeId: "c1",
      userId: admin.userId,
      playerId: admin.playerId,
      winnerId: "p3",
      createdAt: new Date(at - 1000).toISOString(),
      updatedAt: new Date(at - 1000).toISOString(),
      lockAt: "2026-11-03T18:30:00.000Z",
    },
  ];
  execute(s, admin, legacy, at);
  assert.equal(s.matchVotes[0].winnerId, "p2");
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.remove",
      challengeId: "c1",
      expectedWinnerId: "p2",
      expectedUpdatedAt: s.matchVotes[0].updatedAt,
    },
    at + 1,
  );
  assert.throws(() => execute(s, admin, legacy, at + 2), /formato antigo/);
});
test("admin can activate both formats and per-set winners derive the match winner with no game scores", () => {
  const s = fixture(),
    player = (n: number) => ({
      userId: `u${n}`,
      playerId: `p${n}`,
      role: "player" as const,
    });
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.settings",
      expectedVersion: 0,
      lockMinutes: 30,
      predictionFormat: "both",
    },
    at,
  );
  execute(
    s,
    player(2),
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_winners",
      setWinners: ["attacker", "attacker"],
      expectedUpdatedAt: null,
    },
    at + 1,
  );
  const first = s.matchVotes!.find((v) => v.userId === "u2")!;
  assert.equal(first.winnerId, "p3");
  assert.equal(first.format, "set_winners");
  assert.deepEqual(first.setWinners, ["attacker", "attacker"]);
  assert.equal(first.setScore, undefined);
  assert.equal(first.setScores, undefined);
  assert.throws(
    () =>
      execute(
        s,
        player(3),
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_winners",
          setWinners: ["attacker", "defender"],
        },
        at + 2,
      ),
    /terceiro set/,
  );
  assert.throws(
    () =>
      execute(
        s,
        player(3),
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_winners",
          setWinners: ["attacker", "attacker", "attacker"],
        },
        at + 2,
      ),
    /set adicional/,
  );
  assert.throws(
    () =>
      execute(
        s,
        player(3),
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_winners",
          winnerId: "p2",
          setWinners: ["attacker", "defender", "defender"],
        },
        at + 2,
      ),
    /calculado a partir dos sets/,
  );
  execute(
    s,
    player(3),
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_winners",
      setWinners: ["attacker", "defender", "defender"],
      expectedUpdatedAt: null,
    },
    at + 3,
  );
  const split = s.matchVotes!.find((v) => v.userId === "u3")!;
  assert.equal(split.winnerId, "p2");
  assert.deepEqual(split.setWinners, ["attacker", "defender", "defender"]);
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.settings",
      expectedVersion: 1,
      lockMinutes: 30,
      predictionFormat: "set_winners",
    },
    at + 4,
  );
  assert.throws(
    () =>
      execute(
        s,
        player(4),
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_tally",
          winnerId: "p3",
          setScore: "2-0",
        },
        at + 5,
      ),
    /formatos de palpite ativos/,
  );
  execute(
    s,
    player(4),
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_winners",
      setWinners: ["defender", "defender"],
    },
    at + 5,
  );
  assert.equal(s.matchVotes!.find((v) => v.userId === "u4")!.winnerId, "p2");
});
test("per-set score mode accepts validated game scores and derives the winner", () => {
  const s = fixture();
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.settings",
      expectedVersion: 0,
      lockMinutes: 30,
      predictionFormat: "set_scores",
    },
    at,
  );
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_scores",
      setScores: [
        { attacker: 6, defender: 4 },
        { attacker: 3, defender: 6 },
        { attacker: 10, defender: 8 },
      ],
      expectedUpdatedAt: null,
    },
    at + 1,
  );
  assert.equal(s.matchVotes![0].format, "set_scores");
  assert.equal(s.matchVotes![0].winnerId, "p3");
  assert.deepEqual(s.matchVotes![0].setScores, [
    { attacker: 6, defender: 4 },
    { attacker: 3, defender: 6 },
    { attacker: 10, defender: 8 },
  ]);
  assert.equal(s.matchVotes![0].setScore, undefined);
  assert.equal(s.matchVotes![0].setWinners, undefined);
  assert.equal(s.matchVotes![0].exactScorePoints, 0);
  assert.throws(
    () =>
      execute(
        s,
        { userId: "u4", playerId: "p4", role: "player" },
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_scores",
          setScores: [
            { attacker: 6, defender: 5 },
            { attacker: 6, defender: 4 },
          ],
        },
        at + 2,
      ),
    /Pontuação inválida/,
  );
});
test("single-choice policy rejects edits until removal; editable policy edits in place with concurrency protection and format switches", () => {
  const s = fixture();
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.settings",
      expectedVersion: 0,
      lockMinutes: 30,
      predictionFormat: "both",
      editPolicy: "single",
    },
    at,
  );
  const tally = {
    type: "admin.match-vote.predict",
    challengeId: "c1",
    format: "set_tally",
    winnerId: "p3",
    setScore: "2-0",
    expectedUpdatedAt: null,
  };
  execute(s, admin, tally, at + 1);
  const own = structuredClone(s.matchVotes![0]);
  const auditCount = s.audit.length;
  assert.throws(
    () =>
      execute(
        s,
        admin,
        { ...tally, winnerId: "p2", expectedUpdatedAt: own.updatedAt },
        at + 2,
      ),
    /não pode ser editado/,
  );
  assert.throws(
    () => execute(s, admin, { ...vote, winnerId: "p2" }, at + 2),
    /não pode ser editado/,
  );
  assert.deepEqual(s.matchVotes![0], own);
  assert.equal(s.audit.length, auditCount);
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.remove",
      challengeId: "c1",
      expectedWinnerId: own.winnerId,
      expectedUpdatedAt: own.updatedAt,
    },
    at + 3,
  );
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_winners",
      setWinners: ["attacker", "defender", "defender"],
      expectedUpdatedAt: new Date(at + 3).toISOString(),
    },
    at + 4,
  );
  const recast = s.matchVotes![0];
  assert.equal(s.matchVotes!.length, 1);
  assert.equal(recast._id, own._id);
  assert.equal(recast.withdrawnAt, undefined);
  assert.equal(recast.winnerId, "p2");
  assert.equal(recast.format, "set_winners");
  assert.equal(recast.lockAt, own.lockAt);
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.settings",
      expectedVersion: 1,
      lockMinutes: 30,
      editPolicy: "editable",
    },
    at + 5,
  );
  assert.throws(
    () =>
      execute(
        s,
        admin,
        {
          ...tally,
          winnerId: "p3",
          expectedUpdatedAt: own.updatedAt,
        },
        at + 6,
      ),
    /noutra sessão/,
  );
  execute(
    s,
    admin,
    {
      ...tally,
      winnerId: "p3",
      expectedUpdatedAt: recast.updatedAt,
    },
    at + 6,
  );
  assert.equal(s.matchVotes!.length, 1);
  assert.equal(s.matchVotes![0].winnerId, "p3");
  assert.equal(s.matchVotes![0].format, "set_tally");
  assert.equal(s.matchVotes![0].setScore, "2-0");
  assert.equal(s.matchVotes![0].setWinners, undefined);
});

test("re-submitting after removal snapshots the current scoring rules", () => {
  const s = fixture();
  execute(s, admin, vote, at);
  const own = s.matchVotes![0];
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.remove",
      challengeId: "c1",
      expectedWinnerId: own.winnerId,
      expectedUpdatedAt: own.updatedAt,
    },
    at + 1,
  );
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.settings",
      expectedVersion: 0,
      lockMinutes: 30,
      winnerPoints: 8,
    },
    at + 2,
  );
  execute(
    s,
    admin,
    { ...vote, expectedUpdatedAt: new Date(at + 1).toISOString() },
    at + 3,
  );
  assert.equal(s.matchVotes![0].winnerPoints, 8);
  assert.equal(s.matchVotes![0].exactScorePoints, 0);
});

test("public bets show author and prediction while private bets stay anonymous and admin can disable the option", () => {
  const s = fixture(),
    second = { userId: "u4", playerId: "p4", role: "player" as const };
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_tally",
      winnerId: "p3",
      setScore: "2-0",
    },
    at,
  );
  execute(
    s,
    second,
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_tally",
      winnerId: "p2",
      setScore: "2-1",
      public: true,
      expectedUpdatedAt: null,
    },
    at + 1,
  );
  const view = structuredClone(s);
  filterFeatureView(view, admin);
  assert.deepEqual(view.matchPublicVotes, [
    {
      challengeId: "c1",
      playerName: "Pessoa 4",
      winnerId: "p2",
      format: "set_tally",
      setScore: "2-1",
      own: false,
    },
  ]);
  assert.equal(
    JSON.stringify(view.matchPublicVotes).includes("Pessoa 1"),
    false,
  );
  assert.equal(JSON.stringify(view.matchPublicVotes).includes("u1"), false);
  assert.equal(JSON.stringify(view.matchPublicVotes).includes("u4"), false);
  assert.equal(view.matchVoteSummaries![0].total, 2);
  const ownView = structuredClone(s);
  filterFeatureView(ownView, second);
  assert.equal(ownView.matchPublicVotes![0].own, true);
  assert.equal(ownView.matchVotes!.length, 1);
  assert.equal(ownView.matchVotes![0].userId, "u4");
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.settings",
      expectedVersion: 0,
      lockMinutes: 30,
      allowPublicPredictions: false,
    },
    at + 2,
  );
  const hidden = structuredClone(s);
  filterFeatureView(hidden, admin);
  assert.deepEqual(hidden.matchPublicVotes, []);
  assert.throws(
    () =>
      execute(
        s,
        { userId: "u2", playerId: "p2", role: "player" },
        {
          type: "admin.match-vote.predict",
          challengeId: "c1",
          format: "set_tally",
          winnerId: "p2",
          setScore: "2-0",
          public: true,
        },
        at + 3,
      ),
    /públicos estão desativados/,
  );
});

test("admin tunes public option, edit policy, formats and winner points without an exact-score bonus", () => {
  const s = fixture();
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.settings",
      expectedVersion: 0,
      lockMinutes: 60,
      predictionFormat: "both",
      allowPublicPredictions: false,
      editPolicy: "single",
      winnerPoints: 5,
    },
    at,
  );
  assert.deepEqual(
    {
      version: s.matchVotingSettings![0].version,
      lockMinutes: s.matchVotingSettings![0].lockMinutes,
      predictionFormat: s.matchVotingSettings![0].predictionFormat,
      allowPublicPredictions: s.matchVotingSettings![0].allowPublicPredictions,
      editPolicy: s.matchVotingSettings![0].editPolicy,
      winnerPoints: s.matchVotingSettings![0].winnerPoints,
    },
    {
      version: 1,
      lockMinutes: 60,
      predictionFormat: "both",
      allowPublicPredictions: false,
      editPolicy: "single",
      winnerPoints: 5,
    },
  );
  const audit = s.audit.at(-1)!;
  assert.equal(audit.action, "admin.match-vote.settings");
  assert.equal(JSON.parse(audit.details).after.predictionFormat, "both");
  const view = structuredClone(s);
  filterFeatureView(view, { ...admin, role: "player" });
  assert.deepEqual(view.matchVotingSettings![0], {
    _id: "match-voting",
    version: 1,
    lockMinutes: 60,
    predictionFormat: "both",
    allowPublicPredictions: false,
    editPolicy: "single",
    winnerPoints: 5,
    exactScorePoints: 2,
  });
  assert.throws(() =>
    execute(
      s,
      admin,
      {
        type: "admin.match-vote.settings",
        expectedVersion: 1,
        lockMinutes: 30,
        exactScorePoints: 9,
      },
      at + 1,
    ),
  );
  assert.throws(() =>
    execute(
      s,
      admin,
      {
        type: "admin.match-vote.settings",
        expectedVersion: 1,
        lockMinutes: 30,
        winnerPoints: -1,
      },
      at + 1,
    ),
  );
});

test("set settlement awards only winner points, without an exact-score bonus", async () => {
  const { settleMatchVotes } = await import("../lib/match-voting");
  const { matchVoteOutcome } = await import("../lib/match-vote-outcome");
  const s = fixture();
  s.players.push({
    ...s.players[0],
    _id: "p5",
    userId: "u5",
    name: "Pessoa 5",
    position: 5,
  });
  execute(
    s,
    admin,
    {
      type: "admin.match-vote.settings",
      expectedVersion: 0,
      lockMinutes: 30,
      predictionFormat: "both",
      winnerPoints: 4,
    },
    at,
  );
  const voter = (n: number) => ({
    userId: `u${n}`,
    playerId: `p${n}`,
    role: "player" as const,
  });
  execute(
    s,
    voter(1),
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_tally",
      winnerId: "p2",
      setScore: "2-0",
    },
    at + 1,
  );
  execute(
    s,
    voter(2),
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_tally",
      winnerId: "p2",
      setScore: "2-1",
    },
    at + 1,
  );
  execute(
    s,
    voter(3),
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_winners",
      setWinners: ["defender", "defender"],
    },
    at + 1,
  );
  execute(
    s,
    voter(4),
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_winners",
      setWinners: ["defender", "attacker", "defender"],
    },
    at + 1,
  );
  execute(
    s,
    voter(5),
    {
      type: "admin.match-vote.predict",
      challengeId: "c1",
      format: "set_winners",
      setWinners: ["attacker", "attacker"],
    },
    at + 1,
  );
  const c = s.challenges[0],
    sets = [
      { attacker: 1, defender: 6 },
      { attacker: 4, defender: 6 },
    ];
  c.status = "completed";
  s.results = [
    {
      _id: "r",
      challengeId: c._id,
      winnerId: c.defenderId,
      loserId: c.challengerId,
      score: "1-6, 4-6",
      setScores: sets,
      confirmedAt: new Date(at + 2).toISOString(),
      seasonId: "season",
    },
  ];
  const byUser = (n: number) =>
    s.matchVotes!.find((v) => v.userId === `u${n}`)!;
  assert.equal(matchVoteOutcome(byUser(1), c.defenderId, sets), "exact");
  assert.equal(matchVoteOutcome(byUser(2), c.defenderId, sets), "winner");
  assert.equal(matchVoteOutcome(byUser(3), c.defenderId, sets), "exact");
  assert.equal(matchVoteOutcome(byUser(4), c.defenderId, sets), "winner");
  assert.equal(matchVoteOutcome(byUser(5), c.defenderId, sets), "miss");
  settleMatchVotes(s, at + 2, c._id);
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((n) => byUser(n).points),
    [4, 4, 4, 4, 0],
  );
  assert(
    s.notifications
      .filter((n) => n.bettingResult)
      .every((n) => n.bettingNotice),
  );
});

test("third-set visibility follows complete first two sets, not incomplete or invalid scores", async () => {
  const { requiredPredictionSets } =
    await import("../lib/match-score-prediction");
  assert.equal(
    requiredPredictionSets([
      { attacker: 6, defender: 4 },
      { attacker: 7, defender: 6 },
    ]),
    2,
  );
  assert.equal(
    requiredPredictionSets([
      { attacker: 6, defender: 4 },
      { attacker: 4, defender: 6 },
    ]),
    3,
  );
  assert.equal(
    requiredPredictionSets([
      { attacker: 6, defender: 5 },
      { attacker: 4, defender: 6 },
    ]),
    undefined,
  );
  assert.equal(
    requiredPredictionSets([
      { attacker: 6, defender: -1 },
      { attacker: 4, defender: 6 },
    ]),
    undefined,
  );
});

test("shared predictions expose grouped results without authors, only the actor's own raw vote", () => {
  const s = fixture();
  const cmd = {
    type: "admin.match-vote.predict",
    challengeId: "c1",
    format: "set_tally",
    winnerId: "p3",
    setScore: "2-0",
  };
  execute(s, admin, cmd, at);
  execute(s, { userId: "u4", playerId: "p4", role: "admin" }, cmd, at + 1);
  const view = structuredClone(s);
  filterFeatureView(view, admin);
  assert.equal(view.matchVotes!.length, 1);
  assert.equal(view.matchVotes![0].userId, admin.userId);
  assert.deepEqual(view.matchVoteSummaries, [
    {
      challengeId: "c1",
      total: 2,
      outcomes: [{ winnerId: "p3", setScore: "2-0", count: 2 }],
    },
  ]);
  assert.deepEqual(view.matchPublicVotes, []);
  assert.equal(
    view.audit.some((e) => e.action === cmd.type),
    false,
  );
  assert.equal(s.audit.filter((e) => e.action === cmd.type).length, 2);
  assert.equal(JSON.stringify(view.matchVoteSummaries).includes("u4"), false);
  const own = s.matchVotes![1];
  execute(
    s,
    { userId: "u4", playerId: "p4", role: "admin" },
    {
      type: "admin.match-vote.remove",
      challengeId: "c1",
      expectedWinnerId: own.winnerId,
      expectedUpdatedAt: own.updatedAt,
    },
    at + 2,
  );
  const after = structuredClone(s);
  filterFeatureView(after, admin);
  assert.equal(after.matchVoteSummaries![0].total, 1);
  const playerView = structuredClone(s);
  filterFeatureView(playerView, { ...admin, role: "player" });
  assert.equal(playerView.matchVoteSummaries![0].total, 1);
  assert.equal(playerView.matchVotes!.length, 1);
  s.challenges[0].status = "cancelled";
  filterFeatureView(s, admin);
  assert.deepEqual(s.matchVoteSummaries, []);
});

test("bets notify only saved match teammates anonymously, excluding sender, and recasts don't spam", () => {
  const s = fixture();
  s.challenges[0].challengerTeam = [
    { playerId: "p3", name: "Pessoa 3" },
    { playerId: "p4", name: "Pessoa 4" },
  ];
  execute(s, admin, vote, at);
  assert.deepEqual(s.notifications.map((n) => n.playerId).sort(), [
    "p2",
    "p3",
    "p4",
  ]);
  assert.equal(
    s.notifications.every(
      (n) => n.bettingNotice && !n.body.includes("Pessoa 1"),
    ),
    true,
  );
  const own = s.matchVotes![0];
  execute(
    s,
    { ...admin, role: "player" },
    {
      type: "match-vote.remove",
      challengeId: "c1",
      expectedWinnerId: own.winnerId,
      expectedUpdatedAt: own.updatedAt,
    },
    at + 1,
  );
  execute(s, { ...admin, role: "player" }, vote, at + 2);
  assert.equal(s.notifications.length, 3);
});

test("chat notifies participants, previous authors and mentions once; viewers and the sender are excluded", () => {
  const s = fixture();
  const chat = (user: number, text: string, mentionIds: string[] = []) => ({
    actor: {
      userId: `u${user}`,
      playerId: `p${user}`,
      role: "player" as const,
    },
    command: {
      type: "match-discussion.send",
      challengeId: "c1",
      text,
      mentionIds,
      requestId: randomUUID(),
    },
  });
  const first = chat(4, "Comecei a conversa");
  execute(s, first.actor, first.command, at);
  assert.deepEqual(s.notifications.map((n) => n.playerId).sort(), ["p2", "p3"]);
  s.notifications = [];
  const second = chat(3, "@Pessoa 1 @Pessoa 4 olá", ["p1", "p4"]);
  execute(s, second.actor, second.command, at + 1);
  execute(s, second.actor, second.command, at + 2);
  assert.deepEqual(s.notifications.map((n) => n.playerId).sort(), [
    "p1",
    "p2",
    "p4",
  ]);
  assert.equal(s.notifications.filter((n) => n.playerId === "p4").length, 1);
  assert.equal(
    s.notifications.every(
      (n) => n.chatMessageId === s.matchDiscussionMessages!.at(-1)!._id,
    ),
    true,
  );
  s.notifications = [];
  const third = chat(2, "Sem menções");
  execute(s, third.actor, third.command, at + 3);
  assert.deepEqual(s.notifications.map((n) => n.playerId).sort(), ["p3", "p4"]);
});

test("launch announcement waits until its scheduled instant, reaches eligible players once, and keeps configuration private", () => {
  const s = fixture();
  s.players[3].status = "suspended";
  const sendAt = "2026-11-02T14:00:00.000Z";
  execute(s, admin, { type: "admin.match-vote.announce", sendAt }, at);
  processMatchVotingAnnouncement(s, Date.parse(sendAt) - 1);
  assert.equal(s.notifications.length, 0);
  const playerView = structuredClone(s);
  filterFeatureView(playerView, { ...admin, role: "player" });
  assert.equal(playerView.matchVotingSettings![0].announcement, undefined);
  processMatchVotingAnnouncement(s, Date.parse(sendAt));
  processMatchVotingAnnouncement(s, Date.parse(sendAt) + 1);
  assert.deepEqual(s.notifications.map((n) => n.playerId).sort(), [
    "p1",
    "p2",
    "p3",
  ]);
  assert.equal(
    s.notifications.every(
      (n) =>
        n.bettingNotice &&
        !n.challengeId &&
        n.deliveryChannels?.join() === "push",
    ),
    true,
  );
  assert.equal(s.matchVotingSettings![0].announcement!.sentAt, sendAt);
});

test("release reset clears betting activity and its notices, retains audit and official state, and is idempotent", () => {
  const s = fixture();
  execute(s, admin, vote, at);
  execute(
    s,
    admin,
    {
      type: "match-discussion.send",
      challengeId: "c1",
      text: "Teste",
      requestId: randomUUID(),
    },
    at,
  );
  const before = structuredClone(s);
  const reset = { type: "admin.match-vote.reset", confirmation: "RESET" };
  execute(s, admin, reset, at + 1);
  assert.equal(s.matchVotes!.length, 0);
  assert.equal(s.matchDiscussionMessages!.length, 0);
  assert.equal(s.notifications.length, 0);
  assert.equal(s.audit.length, before.audit.length + 1);
  for (const key of [
    "players",
    "challenges",
    "results",
    "history",
    "coinEntries",
    "messages",
  ] as const)
    assert.deepEqual(s[key], before[key]);
  execute(s, admin, vote, at + 2);
  execute(s, admin, reset, at + 3);
  assert.equal(s.matchVotes!.length, 1);
});

test("match-discussion: authors edit/delete with concurrency protection; others cannot mutate", () => {
  const s = fixture();
  const owner = admin;
  execute(
    s,
    owner,
    {
      type: "match-discussion.send",
      challengeId: "c1",
      text: "Original",
      requestId: "11111111-1111-4111-8111-111111111111",
    },
    at,
  );
  const message = s.matchDiscussionMessages![0];
  const edit = {
    type: "match-discussion.edit",
    challengeId: "c1",
    messageId: message._id,
    expectedUpdatedAt: message.createdAt,
    text: "Corrigida",
  };
  const before = structuredClone(s);
  assert.throws(
    () =>
      execute(
        s,
        { userId: "u3", playerId: "p3", role: "player" },
        edit,
        at + 1,
      ),
    /tuas mensagens/,
  );
  assert.deepEqual(s, before);
  execute(s, owner, edit, at + 2);
  assert.equal(message.text, "Corrigida");
  assert.ok(message.updatedAt);
  assert.throws(() => execute(s, owner, edit, at + 3), /mensagem mudou/);
  assert.throws(() =>
    execute(
      s,
      owner,
      { ...edit, expectedUpdatedAt: message.updatedAt, text: "   " },
      at + 3,
    ),
  );
  assert.throws(() =>
    execute(
      s,
      owner,
      { ...edit, expectedUpdatedAt: message.updatedAt, challengeId: "missing" },
      at + 3,
    ),
  );
  const notices = s.notifications.length;
  const audit = s.audit.length;
  execute(
    s,
    owner,
    {
      type: "match-discussion.delete",
      challengeId: "c1",
      messageId: message._id,
      expectedUpdatedAt: message.updatedAt,
    },
    at + 4,
  );
  assert.equal(s.matchDiscussionMessages!.length, 0);
  assert.equal(s.notifications.length, notices);
  assert.equal(s.audit.length, audit + 1);
  assert.equal(JSON.parse(s.audit.at(-1)!.details).before.text, "Corrigida");
});

test("official result settles only active bettors, distinguishes exact/winner/miss, and deduplicates corrections", async () => {
  const { settleMatchVotes } = await import("../lib/match-voting");
  const { matchVoteOutcome, officialResultNews, votingPhase } =
    await import("../lib/match-vote-outcome");
  const s = fixture(),
    c = s.challenges[0];
  const sets = [
    { attacker: 1, defender: 6 },
    { attacker: 4, defender: 6 },
  ];
  s.matchVotes = [1, 2, 3, 4].map((i) => ({
    _id: `v${i}`,
    challengeId: c._id,
    userId: `u${i}`,
    playerId: `p${i}`,
    winnerId: i === 3 ? c.challengerId : c.defenderId,
    setScores:
      i === 2
        ? [
            { attacker: 2, defender: 6 },
            { attacker: 4, defender: 6 },
          ]
        : sets,
    createdAt: new Date(at).toISOString(),
    updatedAt: new Date(at).toISOString(),
    lockAt: new Date(at + 1000).toISOString(),
    ...(i === 4 ? { withdrawnAt: new Date(at + 500).toISOString() } : {}),
  }));
  assert.equal(votingPhase(s, c, at), "open");
  assert.equal(votingPhase(s, c, Date.parse(c.scheduledAt!)), "waiting");
  settleMatchVotes(s, at, c._id);
  assert.equal(s.notifications.length, 0);
  c.status = "completed";
  c.winnerId = c.defenderId;
  c.setScores = sets;
  s.results = [
    {
      _id: "r",
      challengeId: c._id,
      winnerId: c.defenderId,
      loserId: c.challengerId,
      score: "1-6, 4-6",
      setScores: sets,
      confirmedAt: new Date(at).toISOString(),
      seasonId: "season",
      rankingOutcome: {
        before: { attacker: 8, defender: 7 },
        after: { attacker: 8, defender: 7 },
      },
    },
  ];
  assert.equal(votingPhase(s, c, at), "result");
  assert.equal(matchVoteOutcome(s.matchVotes[0], c.defenderId, sets), "exact");
  assert.equal(matchVoteOutcome(s.matchVotes[1], c.defenderId, sets), "winner");
  assert.equal(matchVoteOutcome(s.matchVotes[2], c.defenderId, sets), "miss");
  assert.match(officialResultNews(s, c)!, /mantêm o 7/);
  settleMatchVotes(s, at, c._id);
  assert.equal(s.notifications.length, 3);
  settleMatchVotes(s, at + 1, c._id);
  assert.equal(s.notifications.length, 3);
  assert(
    s.notifications.every(
      (n) => n.bettingNotice && n.bettingResult?.version === 1,
    ),
  );
  assert(
    s.notifications.every(
      (n) => JSON.stringify(n.deliveryChannels) === JSON.stringify(["push"]),
    ),
  );
  s.results[0].setScores = [
    { attacker: 2, defender: 6 },
    { attacker: 4, defender: 6 },
  ];
  settleMatchVotes(s, at + 2, c._id);
  assert.equal(s.notifications.length, 6);
  settleMatchVotes(s, at + 3, c._id);
  assert.equal(s.notifications.length, 6);
  assert(s.notifications.slice(3).every((n) => n.title.includes("atualizado")));
});

test("closing bets and worker ticks never publish retrospective result notices", () => {
  const s = fixture(),
    c = s.challenges[0];
  c.status = "completed";
  c.winnerId = c.defenderId;
  s.results = [
    {
      _id: "old",
      challengeId: c._id,
      winnerId: c.defenderId,
      loserId: c.challengerId,
      score: "1-6, 4-6",
      setScores: [
        { attacker: 1, defender: 6 },
        { attacker: 4, defender: 6 },
      ],
      confirmedAt: new Date(at).toISOString(),
      seasonId: "season",
    },
  ];
  s.matchVotes = [
    {
      _id: "old-vote",
      challengeId: c._id,
      userId: "u1",
      playerId: "p1",
      winnerId: c.defenderId,
      createdAt: new Date(at - 1000).toISOString(),
      updatedAt: new Date(at - 1000).toISOString(),
      lockAt: new Date(at - 500).toISOString(),
    },
  ];
  processDeadlines(s, at + 1000, false);
  assert.equal(s.notifications.filter((n) => n.bettingResult).length, 0);
  assert.equal(s.matchVotes[0].settledFingerprint, undefined);
});

test("submitting one game's result never backfills another game's bettors", async () => {
  const { settleMatchVotes } = await import("../lib/match-voting");
  const s = fixture(),
    first = s.challenges[0];
  first.status = "completed";
  const second = { ...first, _id: "old-game" };
  s.challenges.push(second);
  const sets = [
    { attacker: 4, defender: 6 },
    { attacker: 3, defender: 6 },
  ];
  s.results = [first, second].map((c) => ({
    _id: `r-${c._id}`,
    challengeId: c._id,
    winnerId: c.defenderId,
    loserId: c.challengerId,
    score: "4-6, 3-6",
    setScores: sets,
    confirmedAt: new Date(at).toISOString(),
    seasonId: "season",
  }));
  s.matchVotes = [first, second].map((c) => ({
    _id: `v-${c._id}`,
    challengeId: c._id,
    userId: "u1",
    playerId: "p1",
    winnerId: c.defenderId,
    setScores: sets,
    createdAt: new Date(at - 1000).toISOString(),
    updatedAt: new Date(at - 1000).toISOString(),
    lockAt: new Date(at - 500).toISOString(),
  }));
  settleMatchVotes(s, at, first._id);
  assert.equal(s.notifications.filter((n) => n.bettingResult).length, 1);
  assert.equal(s.notifications[0].challengeId, first._id);
  assert.equal(s.matchVotes[1].settledFingerprint, undefined);
});

test("betting week uses Lisbon playing dates and separates postponed, previous and future rounds", () => {
  const c = fixture().challenges[0];
  assert.equal(votingPeriod(c, at), "current");
  assert.equal(
    votingPeriod({ ...c, scheduledAt: "2026-10-31T19:00:00Z" }, at),
    "past",
  );
  assert.equal(
    votingPeriod(
      { ...c, weekStart: "2026-10-26", scheduledAt: "2026-11-09T19:00:00Z" },
      at,
    ),
    "future",
  );
  assert.equal(
    votingPeriod({ ...c, scheduledAt: undefined, weekStart: "2026-11-02" }, at),
    "current",
  );
  // In summer, UTC Sunday 23:30 is already Monday in Lisbon.
  assert.equal(
    votingPeriod(
      { ...c, scheduledAt: "2026-07-05T23:30:00Z" },
      Date.parse("2026-07-06T12:00:00Z"),
    ),
    "current",
  );
});
