import {
  divisionLeague,
  hasWomenDivisions,
  hasWomenLeague,
  inLeague,
  leaguePasses,
  playerLeague,
} from "./league";
import { lastRemainingGame, LAST_GAME_ASSIGNED } from "./last-game";
import { runningWeek } from "./matchday";
import { enforceJornadaOpenings, plannedOpenings } from "./jornada-gate";
import { matchdayWeekLabel } from "./matchday";
import {
  canBeChallenged,
  canChallenge,
  weeklyRoleName,
} from "./weekly-role-rules";
import {
  validateManualWeek,
  manualPairingReason,
} from "./manual-week-matchups";
import { usesManagedCompetition } from "./competition-mode";
import {
  adminMatchmakingEnabled,
  ADMIN_MATCHMAKING_MESSAGE,
} from "./weekly-matchmaking-mode";
import { reconcileStickerTrades } from "./sticker-trading";
import { executeTeamSpace } from "./team-space-command";
import { canRecordOfficialResult } from "./result-readiness";
import { executeLiveScore } from "./live-score-command";
import { executeChampionHistory } from "./champion-history";
import { executeClubPhotos } from "./club-photos";
import {
  executeMatchVoting,
  processMatchVotingAnnouncement,
  settleMatchVotes,
} from "./match-voting";
import {
  resultPositions,
  resultTeamRanks,
  reconcileResultRanking,
} from "./result-ranking";
import { challengeTeamRanks } from "./challenge-team-ranks";
import { chatMentionTargets } from "./chat-mentions";
import { editChatMessage } from "./edit-chat-message";
import { weeklyPublishedAt } from "./weekly-publication";
import { effectiveRoles } from "./effective-roles";
import { divisionRoundCompletion } from "./round-transition";
import {
  correctPublishedDivisionPapers,
  withdrawAutomaticDivisionPapers,
  publishDivisionPapers,
  scheduleDivisionPapersPublication,
  configureDivisionPapersPublicationDelay,
  divisionPaperSignature,
} from "./division-weekly-publication";
import { weeklyRolesProblem } from "./weekly-roles-check";
import { challengeDistance } from "./challenge-distance";
import {
  dynamicWeeklyEnabled,
  dynamicWeeklyPlan,
  dynamicRole,
} from "./dynamic-weekly";
import { firstCompetitionWeek } from "./competition-calendar";
import { validateFirstCompetitionWeek } from "./season-weeks";
import { pauseWeeklyChallenges } from "./weekly-challenge-hold";
import { planChallengeReconciliation } from "./challenge-reconciliation";
import {
  teamPosition,
  challengeSide,
  challengeMemberIds,
  challengeParticipants,
  challengeRepresentative,
  challengeTeamKey,
} from "./team-competition";
import {
  scheduleWeeklyOpening,
  configureWeeklyOpeningDelay,
  notifyWeeklyOpenings,
} from "./weekly-opening";
import {
  notifyResponseReminder,
  notifyResponseExpired,
  responseDeadlineText,
  responseWindowText,
} from "./challenge-response-notices";
import { autoWeeklyRanking, publishWeeklyRanking } from "./weekly-ranking";
import { autoWeeklyTurnover } from "./weekly-turnover";
import { notificationPresentation } from "./notification-presentation";
import type { Notification } from "./types";
import {
  generateWeeklyRoles,
  autoWeeklyRoles,
  refreshGeneratedWeeklyDrafts,
  synchronizeWeeklyRoles,
  notifyRoleChanges,
  weeklyApprovalSnapshot,
  weeklyTeamSnapshot,
} from "./weekly-role-workflow";
import {
  setScoresSchema,
  validateSetScores,
  formatSetScores,
  type SetScore,
} from "./set-scores";
import { executeAdminTest } from "./admin-test-challenges";
import { executePlacement } from "./placement";
import { executeGamification } from "./gamification";
import { executeSponsors } from "./sponsors";
import { executeCoins } from "./coins";
import { executeStickerAlbum } from "./sticker-album";
import {
  retireAnsweredReminders,
  sendChallengeReminders,
} from "./challenge-reminders";
import { executeAdminNotes } from "./admin-notes";
import { executePlayerAttributes } from "./player-attributes";
import {
  executeCompetition,
  updateCompetitionRanking,
  processCompetitionDeadlines,
  managedRoundOpen,
} from "./competition";
import { executeEngagement } from "./predictions";
import { emailSchema, normalizeEmail, EMAIL_IN_USE } from "./email";
import { courtPaymentPlayers } from "./payments";
import { rankingEntries, teamMembers } from "./ranking-groups";
import {
  weeklyPositionReason,
  weeklyChallengeWeek,
  frozenRanking,
  weeklyReason,
  weeklyPriority,
  weeklyChallengePriority,
  weeklyWindow,
  weeklyBookingReason,
  weeklyOpeningAt,
} from "./weekly";
import { clubWeek, clubDay } from "./calendar";
import { whatsappNumber } from "./notification-delivery";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  activeChallenges,
  limitChallenges,
  LeagueError,
  canRefuse,
  challengeReason,
  effectiveStatus,
  playLimit,
  ensure,
  involves,
  overlaps,
  terminal,
} from "./rules";
import {
  isDraftMatchup,
  isWaitingMatchup,
  MANDATORY_MATCHUP_HOURS,
  assignedMandatoryMatchup,
} from "./mandatory-matchups";
import {
  defaultSettings,
  type Actor,
  type ManualWeekMatchup,
  type Challenge,
  type Player,
  type State,
} from "./types";

const id = z.string().min(1).max(100);
const text = z.string().trim().max(2000);
const short = z.string().trim().max(150);
const date = z.iso.datetime({ offset: true });
const day = z.iso.date();
const email = emailSchema;
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const prizeSchema = z.object({
  sponsorId: z.string().uuid().optional(),
  title: short.min(2),
  description: text,
  divisionId: z.string().max(100),
  placement: short,
});
const initialSlotsSchema = z
  .array(z.object({ start: date, end: date }))
  .min(3)
  .max(4)
  .optional();
const playerFields = {
  name: short.min(2),
  email: z.union([email, z.literal("")]),
  phone: z.string().max(40),
  photo: z
    .string()
    .max(300)
    .refine(
      (v) =>
        !v || /^https:\/\//.test(v) || /^\/api\/photos\/[a-f\d-]+$/.test(v),
      "Usa uma fotografia carregada ou URL HTTPS.",
    ),
  divisionId: id,
  leagueType: z
    .union([z.enum(["men", "women", "both"]), z.null()])
    .optional(),
  position: z.number().int().min(1).max(10000),
  status: z.enum(["active", "inactive", "suspended", "removed"]),
  partner: short,
};
export const settingsSchema = z.object({
  leagueEmailsEnabled: z.boolean().default(false),
  weeklyCompetition: z.boolean().default(false),
  weeklyMandatoryChallenges: z.boolean().optional(),
  weeklyDynamicRoles: z.boolean().optional(),
  weeklyDynamicDivisionIds: z.array(z.string()).max(10).optional(),
  manualMatchmakingDivisionIds: z.array(id).max(10).optional(),
  divisionChallengeDistances: z
    .record(z.string(), z.number().int().min(1).max(100))
    .optional(),
  autoWeeklyRoles: z.boolean().optional(),
  roleDraftLeadDays: z.number().int().min(0).max(28).optional(),
  autoWeeklyRanking: z.boolean().optional(),
  autoWeeklyTurnover: z.boolean().optional(),
  weeklyRankingDay: z.number().int().min(0).max(6).optional(),
  weeklyRankingHour: z.number().int().min(0).max(23).optional(),
  requireClubConfirmation: z.boolean().default(true),
  initialSuggestionCount: z.union([z.literal(3), z.literal(4)]).default(4),
  rulesText: z.string().trim().max(12000).default(""),
  prizes: z.array(prizeSchema).max(30).default([]),
  maxPositionsAbove: z.number().int().min(1).max(100),
  maxActiveChallenges: z.number().int().min(1).max(10),
  minDaysBetween: z.number().int().min(0).max(90),
  acceptHours: z.number().int().min(1).max(720),
  scheduleDays: z.number().int().min(1).max(90),
  playDays: z.number().int().min(1).max(180),
  matchMinutes: z.number().int().min(15).max(240),
  slotStepMinutes: z.number().int().min(5).max(120),
  rankingModel: z.enum(["swap", "leapfrog"]),
  refusalRule: z.enum(["busy_only", "reason", "forfeit"]),
  cancellationRule: z.enum(["admin_only", "participants"]),
  reminderHours: z.number().int().min(1).max(168),
  promotionCount: z.number().int().min(0).max(100),
  relegationCount: z.number().int().min(0).max(100),
  promotionPlacement: z.enum(["top", "bottom"]),
  relegationPlacement: z.enum(["top", "bottom"]),
  titleMaxPosition: z.number().int().min(1).max(100),
  titleChangesOnWin: z.boolean(),
  titleAffectsRanking: z.boolean(),
  seasonMonths: z.number().int().min(1).max(24),
  extendDays: z.number().int().min(1).max(90),
  extendResponseHours: z.number().int().min(1).max(720),
});
export const commandSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("admin.week.ouro.opponents.save"),
    weekStart: day,
    expectedVersion: z.number().int().min(0),
    teamKey: z.string().min(1).max(201),
    allowedTeamKeys: z.array(z.string().min(1).max(201)).max(100),
  }),
  z.object({
    type: z.literal("admin.division.matchmaking.set"),
    weekStart: day.optional(),
    divisionId: id,
    manual: z.boolean(),
  }),
  z.object({
    type: z.literal("mandatory.matchup.confirm"),
    weekStart: day,
    pairId: id,
  }),
  z.object({
    type: z.literal("admin.week.matchup.launch"),
    weekStart: day,
    divisionId: id,
    pairId: id,
    expectedVersion: z.number().int().min(0),
  }),
  z.object({
    type: z.literal("admin.week.matchup.schedule"),
    weekStart: day,
    divisionId: id,
    pairId: id,
    expectedVersion: z.number().int().min(0),
    start: date,
    courtId: id,
    minutes: z.number().int().min(15).max(240),
    note: text.min(3),
  }),
  z.object({
    type: z.literal("admin.week.matchup.assign"),
    weekStart: day,
    divisionId: id,
    challengerId: id,
    defenderId: id,
    pairId: id.optional(),
    expectedVersion: z.number().int().min(0),
  }),
  z.object({
    type: z.literal("admin.week.matchup.add"),
    weekStart: day,
    divisionId: id,
    challengerId: id,
    defenderId: id,
    expectedVersion: z.number().int().min(0),
  }),
  z.object({
    type: z.literal("admin.week.matchup.remove"),
    weekStart: day,
    divisionId: id,
    pairId: id,
    expectedVersion: z.number().int().min(0),
  }),
  z.object({
    type: z.literal("admin.week.matchups.publish"),
    weekStart: day,
    divisionId: id,
    expectedVersion: z.number().int().min(0),
  }),
  z.object({
    type: z.literal("admin.challenge.distance.set"),
    divisionId: id,
    distance: z.number().int().min(1).max(100),
    expectedDistance: z.number().int().min(1),
    reason: text.min(3),
  }),
  z.object({
    type: z.literal("admin.week.opening.delay.set"),
    weekStart: day,
    divisionId: id,
    expectedVersion: z.number().int().min(0),
    minutes: z.number().int().min(0).max(10080),
    activate: z.boolean().default(false),
    reason: text.min(3),
  }),
  z.object({
    type: z.literal("admin.week.division.publish.set"),
    weekStart: day,
    divisionId: id,
    expectedVersion: z.number().int().min(0),
    publishesAt: date.nullable(),
    reason: text.min(3),
  }),
  z.object({
    type: z.literal("admin.week.division.publish.delay.set"),
    weekStart: day,
    divisionId: id,
    expectedVersion: z.number().int().min(0),
    minutes: z.number().int().min(0).max(10080),
    activate: z.boolean().default(false),
    reason: text.min(3),
  }),
  z.object({
    type: z.literal("admin.week.challenges.pause"),
    weekStart: day,
    divisionIds: z.array(id).min(1).max(10),
    expectedVersion: z.number().int().min(0),
    operationId: id,
    reason: text.min(10),
  }),
  z.object({
    type: z.literal("admin.challenges.reconciliation.preview"),
    seasonId: id,
    weekStart: day,
    divisionId: id.optional(),
  }),
  z.object({
    type: z.literal("admin.challenges.reconciliation.apply"),
    seasonId: id,
    weekStart: day,
    divisionId: id.optional(),
    fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
    operationId: id,
    reason: text.min(10),
    confirmation: z.literal("RECONCILIAR"),
    notifyPlayers: z.literal(true),
  }),

  z.object({
    type: z.literal("admin.week.opening.set"),
    weekStart: day,
    expectedVersion: z.number().int().min(0),
    opensAt: date.nullable(),
    divisionId: id.optional(),
    reason: text.min(3),
  }),
  z.object({
    type: z.literal("admin.ranking.publishWeekly"),
    seasonId: id,
    divisionId: id.optional(),
    weekStart: day.optional(),
  }),
  z.object({
    type: z.literal("admin.week.division.withdrawAutomatic"),
    divisionId: id,
    weekStart: day,
    expectedVersion: z.number().int().min(0),
    reason: text.min(10),
  }),
  z.object({
    type: z.literal("admin.week.division.save"),
    divisionId: id,
    weekStart: day,
    expectedVersion: z.number().int().min(0),
    assignments: z.array(
      z.object({
        playerId: id,
        role: z.enum(["attack", "defense", "super_attack"]),
      }),
    ),
  }),
  z.object({
    type: z.literal("admin.week.division.approve"),
    divisionId: id,
    weekStart: day,
    expectedVersion: z.number().int().min(0),
  }),
  z.object({
    type: z.literal("admin.week.division.correct"),
    divisionId: id,
    weekStart: day,
    expectedVersion: z.number().int().min(0),
    changes: z
      .array(
        z.object({
          playerId: id,
          role: z.enum(["attack", "defense", "super_attack"]),
        }),
      )
      .min(1),
    reason: text.min(3),
  }),
  z.object({
    type: z.literal("admin.week.division.publish"),
    divisionId: id,
    weekStart: day,
    expectedVersion: z.number().int().min(0),
  }),
  z.object({
    type: z.literal("admin.week.generate"),
    divisionId: id.optional(),
    weekStart: day,
    expectedVersion: z.number().int().min(0),
  }),
  z.object({
    type: z.literal("admin.week.approve"),
    weekStart: day,
    expectedVersion: z.number().int().min(0),
  }),
  z.object({
    type: z.literal("admin.ranking.move"),
    playerId: id,
    targetPlayerId: id,
  }),
  z.object({
    type: z.literal("admin.partner.set"),
    playerId: id,
    partnerId: z.union([id, z.literal("")]),
  }),
  z.object({
    type: z.literal("admin.week.save"),
    expectedVersion: z.number().int().min(0),
    weekType: z.enum(["NORMAL", "OPEN_ATTACK"]).optional(),
    weekStart: day,
    publish: z.boolean(),
    assignments: z
      .array(
        z.object({
          playerId: id,
          role: z.enum(["attack", "defense", "super_attack"]),
        }),
      )
      .max(1000),
  }),
  z.object({
    type: z.literal("admin.registration.create"),
    label: short.min(2),
    expiryDays: z.number().int().min(1).max(90),
    maxUses: z.number().int().min(1).max(500),
    leagueType: z.enum(["men", "women", "both"]).default("both"),
  }),
  z.object({ type: z.literal("admin.registration.reject"), playerId: id }),
  z.object({ type: z.literal("admin.registration.revoke"), linkId: id }),
  z.object({
    type: z.literal("admin.result.record"),
    challengeId: id,
    winnerId: id,
    setScores: setScoresSchema.optional(),
    score: short.default(""),
  }),
  z.object({
    type: z.literal("admin.result.setWinner"),
    challengeId: id,
    winnerId: id,
    reason: text.min(3),
  }),
  z.object({
    type: z.literal("notifications.preferences"),
    email: z.boolean(),
    whatsapp: z.boolean(),
    phone: z.string().max(40),
  }),
  z.object({
    type: z.literal("challenge.create"),
    weekStart: day.optional(),
    defenderId: id,
    titleFight: z.boolean().default(false),
    initialSlots: initialSlotsSchema,
  }),
  z.object({
    type: z.literal("admin.challenge.create"),
    weekStart: day.optional(),
    challengerId: id,
    defenderId: id,
    initialSlots: initialSlotsSchema,
  }),
  z.object({
    type: z.literal("admin.challenge.assign"),
    challengeId: id,
    challengerId: id,
    defenderId: id,
  }),
  z.object({
    type: z.literal("admin.content.save"),
    expectedContentVersion: z.number().int().min(0).optional(),
    rulesText: z.string().trim().max(12000).optional(),
    prizes: z.array(prizeSchema).max(30).optional(),
  }),
  z.object({
    type: z.literal("challenge.respond"),
    challengeId: id,
    accept: z.boolean(),
    selectedStart: date.optional(),
    reason: short.optional(),
    note: text.optional(),
  }),
  z.object({
    type: z.literal("challenge.cancel"),
    challengeId: id,
    note: text.min(2),
  }),
  z.object({
    type: z.literal("slot.add"),
    challengeId: id,
    playerId: id.optional(),
    start: date,
    end: date,
  }),
  z.object({ type: z.literal("slot.delete"), slotId: id }),
  z.object({
    type: z.literal("match.schedule"),
    challengeId: id,
    start: date,
    courtId: id.optional(),
  }),
  z.object({
    type: z.literal("match.accept_slot"),
    challengeId: id,
    slotId: id,
  }),
  z.object({
    type: z.literal("match.confirm_time"),
    challengeId: id,
    proposalId: id,
  }),
  z.object({
    type: z.literal("match.reject_time"),
    challengeId: id,
    proposalId: id,
    note: text.min(3),
  }),
  z.object({
    type: z.literal("admin.challenges.team_positions.normalize"),
    snapshots: z
      .array(
        z.object({
          challengeId: id,
          challengerPosition: z.number().int().positive(),
          defenderPosition: z.number().int().positive(),
        }),
      )
      .min(1)
      .max(100),
    note: text.min(3),
  }),
  z.object({
    type: z.literal("admin.match.delete"),
    challengeId: id,
    note: text.min(3),
  }),
  z.object({
    type: z.literal("admin.match.update"),
    challengeId: id,
    postpone: z.boolean().optional(),
    unschedule: z.boolean().optional(),
    expectedScheduleState: z.string().max(2000).optional(),
    start: date.optional(),
    courtId: id.optional(),
    minutes: z.number().int().min(15).max(240).optional(),
    note: text.min(3),
  }),
  z.object({
    type: z.literal("admin.match.approve"),
    challengeId: id,
    proposalId: id,
    courtId: id,
  }),
  z.object({
    type: z.literal("admin.match.reject"),
    challengeId: id,
    proposalId: id,
    note: text.min(3),
  }),
  z.object({
    type: z.literal("result.report"),
    challengeId: id,
    winnerId: id,
    setScores: setScoresSchema.optional(),
    score: short.default(""),
  }),
  z.object({ type: z.literal("result.confirm"), challengeId: id }),
  z.object({
    type: z.literal("result.dispute"),
    challengeId: id,
    note: text.min(3),
  }),
  z
    .object({
      type: z.literal("message.edit"),
      challengeId: id,
      messageId: id,
      expectedUpdatedAt: z.string().datetime(),
      text: z.string().trim().min(1).max(2000),
    })
    .strict(),
  z
    .object({
      type: z.literal("message.delete"),
      challengeId: id,
      messageId: id,
      expectedUpdatedAt: z.string().datetime(),
    })
    .strict(),
  z.object({
    type: z.literal("message.send"),
    challengeId: id,
    text: text.min(1),
    mentionIds: z.array(id).max(12).default([]),
  }),
  z.object({
    type: z.literal("profile.save"),
    name: short.min(2),
    phone: z.string().max(40),
    partner: short,
    photo: playerFields.photo,
    cardNickname: z.string().trim().max(40).optional(),
    cardSlogan: z.string().trim().max(100).optional(),
  }),
  z.object({
    type: z.literal("availability.save"),
    windows: z
      .array(
        z.object({
          weekday: z.number().int().min(0).max(6),
          start: clock,
          end: clock,
        }),
      )
      .max(28),
  }),
  z.object({
    type: z.literal("exception.add"),
    playerId: id.optional(),
    vacation: z.boolean().default(false),
    from: day,
    to: day,
    note: text,
  }),
  z.object({ type: z.literal("exception.delete"), exceptionId: id }),
  z.object({
    type: z.literal("notifications.read"),
    notificationId: id.optional(),
    /** Only the chat notices of one challenge. */
    challengeId: id.optional(),
  }),
  z.discriminatedUnion("kind", [
    z.object({
      type: z.literal("admin.payment.set"),
      kind: z.literal("membership"),
      playerId: id,
      paid: z.boolean(),
    }),
    z.object({
      type: z.literal("admin.payment.set"),
      kind: z.literal("court"),
      playerId: id,
      challengeId: id,
      paid: z.boolean(),
    }),
  ]),
  z.object({
    type: z.literal("admin.player.delete"),
    playerId: id,
    confirmation: z.literal("ELIMINAR"),
  }),
  z.object({
    type: z.literal("admin.spectator.save"),
    playerId: id.optional(),
    name: playerFields.name,
    email: playerFields.email,
    phone: playerFields.phone,
    photo: playerFields.photo,
    status: playerFields.status,
  }),
  z.object({
    type: z.literal("admin.player.save"),
    playerId: id.optional(),
    teamPosition: z.number().int().min(1).max(10000).optional(),
    ...playerFields,
  }),
  z.object({
    type: z.literal("admin.players.import"),
    rows: z
      .array(z.object({ ...playerFields, playerId: id.optional() }))
      .min(1)
      .max(1000),
  }),
  z.object({
    type: z.literal("admin.settings.save"),
    settings: settingsSchema,
  }),
  z
    .object({
      type: z.literal("admin.notifications.email-policy"),
      enabled: z.boolean(),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.notifications.reminders"),
      enabled: z.boolean(),
      hour: z.number().int().min(8).max(20),
      everyDays: z.number().int().min(1).max(7),
      albumNotice: z.boolean(),
    })
    .strict(),
  z.object({ type: z.literal("admin.notifications.remind-now") }).strict(),
  z.object({ type: z.literal("admin.division.women.create") }),
  z.object({
    type: z.literal("admin.division.save"),
    divisionId: id,
    capacity: z.number().int().min(1).max(10000),
  }),
  z.object({
    type: z.literal("admin.court.save"),
    playtomicResourceId: z.string().trim().max(100).optional(),
    courtId: id.optional(),
    name: short.min(2),
    active: z.boolean(),
  }),
  z.object({
    type: z.literal("admin.resolve"),
    challengeId: id,
    action: z.enum(["winner", "void", "replay", "extend"]),
    winnerId: id.optional(),
    setScores: setScoresSchema.optional(),
    score: short.optional(),
  }),
  z.object({
    type: z.literal("admin.result.correct"),
    challengeId: id,
    winnerId: id,
    setScores: setScoresSchema.optional(),
    score: short.default(""),
    note: text.min(3),
  }),
  z.object({
    type: z.literal("admin.schedule"),
    challengeId: id,
    start: date,
    courtId: id,
    minutes: z.number().int().min(15).max(240),
  }),
  z.object({ type: z.literal("admin.champion"), divisionId: id, playerId: id }),
  z.object({
    type: z.literal("admin.champions.clear"),
    confirmation: z.literal("ESVAZIAR"),
    reason: short.min(3),
  }),
  z.object({
    type: z.literal("admin.season.create"),
    name: short.min(2),
    start: day,
    end: day,
    pauseStart: z.union([day, z.literal("")]),
    pauseEnd: z.union([day, z.literal("")]),
    leagueType: z.enum(["men", "women", "both"]).default("both"),
  }),
  z.object({
    type: z.literal("admin.season.update"),
    firstCompetitionWeek: z.union([day, z.literal("")]).optional(),
    seasonId: id,
    expectedVersion: z.number().int().min(0),
    name: short.min(2),
    start: day,
    end: day,
    pauseStart: z.union([day, z.literal("")]),
    pauseEnd: z.union([day, z.literal("")]),
    // Omitted on plain date/name edits; the season keeps its league type.
    leagueType: z.enum(["men", "women", "both"]).optional(),
    // Omitted keeps the announcement; empty removes it.
    news: z.string().trim().max(140).optional(),
  }),
  z.object({
    type: z.literal("admin.season.status"),
    seasonId: id,
    status: z.enum(["active", "paused", "completed"]),
    promote: z.boolean().default(false),
  }),
]);
export type Command = z.infer<typeof commandSchema>;
const uid = () => randomUUID();

export function execute(
  s: State,
  actor: Actor,
  raw: unknown,
  timestamp = Date.now(),
) {
  const openings = leaguePasses(s).map((league) =>
    inLeague(s, league, plannedOpenings),
  );
  const result = inLeague(s, commandLeague(s, actor, raw), (view) =>
    executeCommand(view, actor, raw, timestamp),
  );
  const input = (raw ?? {}) as Record<string, unknown>;
  // Only a request to open challenges is refused; publishing keeps the papers.
  const requested =
    (input.type === "admin.week.opening.set" && !!input.opensAt) ||
    (input.type === "admin.week.opening.delay.set" && !!input.activate);
  leaguePasses(s).forEach((league, i) =>
    inLeague(s, league, (view) =>
      enforceJornadaOpenings(
        view,
        openings[i] ?? new Map(),
        requested,
        timestamp,
      ),
    ),
  );
  return result;
}
/** The league a command acts on, from whatever it names; null means global. */
function commandLeague(s: State, actor: Actor, raw: unknown) {
  if (!hasWomenLeague(s)) return null;
  const c = (raw ?? {}) as Record<string, string | undefined>;
  if (
    // Both check for another league's running season.
    c.type === "admin.season.create" ||
    c.type === "admin.season.update" ||
    // Adds divisions, so it must see the real list.
    c.type === "admin.division.women.create" ||
    // Checks the league itself: it can move a player between the two.
    c.type === "admin.player.save" ||
    c.type?.startsWith("admin.division.save")
  )
    return null;
  const season = s.seasons.find((x) => x._id === c.seasonId);
  if (season) return season.leagueType ?? null;
  const division = s.divisions.find(
    (d) =>
      d._id ===
      (c.divisionId ??
        s.challenges.find((x) => x._id === c.challengeId)?.divisionId),
  );
  if (division) return divisionLeague(division);
  const player = s.players.find(
    (p) =>
      p._id ===
      (c.playerId ??
        c.challengerId ??
        c.attackerId ??
        (actor.role === "admin" ? undefined : actor.playerId)),
  );
  if (player) return playerLeague(s, player);
  return actor.role === "admin" ? (actor.league ?? null) : null;
}
function executeCommand(
  s: State,
  actor: Actor,
  raw: unknown,
  timestamp: number,
) {
  const featureType =
    raw && typeof raw === "object" && "type" in raw ? String(raw.type) : "";
  const profile = s.players.find((p) => p._id === actor.playerId);
  if (
    actor.role === "spectator" ||
    (profile?.spectator && actor.role !== "admin")
  )
    ensure(
      [
        "profile.save",
        "notifications.read",
        "notifications.preferences",
        "match-vote.predict",
        "match-vote.save",
        "match-vote.remove",
        "admin.match-vote.predict",
        "admin.match-vote.save",
        "admin.match-vote.remove",
      ].includes(featureType) || featureType.startsWith("stickers."),
      "Esta ação não está disponível no modo espetador.",
      403,
    );
  if (featureType.startsWith("team."))
    return executeTeamSpace(s, actor, raw, timestamp);
  if (featureType === "admin.live-score.save")
    return executeLiveScore(s, actor, raw, timestamp);
  if (featureType === "admin.champions.correct-history")
    return executeChampionHistory(s, actor, raw, timestamp);
  if (featureType.startsWith("admin.test."))
    return executeAdminTest(s, actor, raw, timestamp);
  if (featureType.startsWith("admin.placement."))
    return executePlacement(s, actor, raw, timestamp);
  if (
    featureType.startsWith("admin.gamification.") ||
    featureType === "gamification.profile.save"
  )
    return executeGamification(s, actor, raw, timestamp);
  if (featureType.startsWith("admin.sponsors."))
    return executeSponsors(s, actor, raw, timestamp);
  if (
    featureType.startsWith("match-vote.") ||
    featureType.startsWith("match-discussion.") ||
    featureType.startsWith("admin.match-vote.") ||
    featureType.startsWith("admin.match-discussion.")
  )
    return executeMatchVoting(s, actor, raw, timestamp);
  if (featureType.startsWith("admin.photos."))
    return executeClubPhotos(s, actor, raw, timestamp);
  if (featureType.startsWith("admin.coins."))
    return executeCoins(s, actor, raw, timestamp);
  if (
    featureType.startsWith("admin.stickers.") ||
    featureType.startsWith("stickers.")
  )
    return executeStickerAlbum(s, actor, raw, timestamp);
  if (featureType.startsWith("admin.notes."))
    return executeAdminNotes(s, actor, raw, timestamp);
  if (featureType === "player.attributes.save")
    return executePlayerAttributes(
      s,
      actor,
      raw,
      new Date(timestamp).toISOString(),
    );
  if (featureType.startsWith("competition."))
    return executeCompetition(s, actor, raw, timestamp);
  if (
    featureType === "prediction.save" ||
    featureType === "admin.engagement.settings"
  )
    return executeEngagement(s, actor, raw, new Date(timestamp).toISOString());
  const cmd = commandSchema.parse(raw);
  if ("assignments" in cmd || "changes" in cmd) {
    const papers =
      "assignments" in cmd
        ? cmd.assignments
        : "changes" in cmd
          ? cmd.changes
          : [];
    if (Array.isArray(papers))
      for (const paper of papers) {
        if (paper.role !== "super_attack") continue;
        const p = s.players.find((p) => p._id === paper.playerId);
        ensure(p, "Jogador inexistente.");
        const teams = rankingEntries(s.players, p.divisionId);
        ensure(
          ![teams[0], teams.at(-1)].some((t) =>
            t?.members.some((m) => m._id === p._id),
          ),
          "Combo não está disponível para a primeira nem para a última equipa.",
        );
      }
  }

  if (
    [
      "admin.ranking.move",
      "admin.partner.set",
      "admin.player.save",
      "admin.players.import",
      "admin.division.save",
      "admin.division.women.create",
      "admin.champion",
      "admin.season.create",
      "admin.player.delete",
      "admin.season.status",
    ].includes(cmd.type)
  ) {
    const sourceId =
      "playerId" in cmd && typeof cmd.playerId === "string"
        ? cmd.playerId
        : undefined;
    const sourceDivision = sourceId
      ? s.players.find((p) => p._id === sourceId)?.divisionId
      : undefined;
    const targetDivision =
      "divisionId" in cmd && typeof cmd.divisionId === "string"
        ? cmd.divisionId
        : undefined;
    ensure(
      !(sourceDivision || targetDivision
        ? [sourceDivision, targetDivision]
            .filter(Boolean)
            .some((d) => managedRoundOpen(s, d))
        : managedRoundOpen(s)),
      "Uma jornada oficial está por liquidar. Fecha-a antes de alterar equipas ou ranking.",
    );
  }
  if (
    [
      "challenge.create",
      "admin.challenge.create",
      "admin.challenge.assign",
    ].includes(cmd.type)
  ) {
    const targetId = "challengerId" in cmd ? cmd.challengerId : actor.playerId;
    const player = s.players.find((p) => p._id === targetId);
    ensure(
      !managedRoundOpen(s, player?.divisionId) &&
        !(s.competitionConfigurations ?? []).some(
          (c) =>
            c.enabled &&
            (s.competitionRounds ?? []).some(
              (r) =>
                r.competitionId === c._id &&
                r.divisionId === player?.divisionId,
            ),
        ),
      "Usa os desafios da jornada oficial em Jornadas.",
    );
  }
  if ("challengeId" in cmd && typeof cmd.challengeId === "string") {
    const managed = s.challenges.find(
      (c) => c._id === cmd.challengeId && c.competitionRoundId,
    );
    if (
      managed &&
      [
        "admin.resolve",
        "admin.match.delete",
        "admin.match.update",
        "admin.match.approve",
        "admin.match.reject",
        "match.schedule",
        "match.accept_slot",
        "match.confirm_time",
        "match.reject_time",
        "admin.challenge.delete",
        "admin.challenge.cancel",
        "admin.challenge.edit",
        "admin.schedule",
        "schedule.propose",
        "schedule.confirm",
        "challenge.cancel",
      ].includes(cmd.type)
    )
      ensure(
        false,
        "Altera o calendário oficial através de uma revisão aprovada e publicada.",
      );
    if (managed && cmd.type === "admin.result.correct")
      ensure(
        !(s.competitionRounds ?? []).find(
          (r) => r._id === managed.competitionRoundId,
        )?.settledAt,
        "Resultado já liquidado. Exige revisão explícita do ranking e histórico.",
      );
  }
  if (cmd.type.startsWith("admin.week.") && "weekStart" in cmd) {
    const first = firstCompetitionWeek(s);
    ensure(
      !first || String(cmd.weekStart) >= first,
      "Esta semana é anterior ao início competitivo da época.",
    );
  }
  const now = new Date(timestamp).toISOString();
  const rules = s.settings[0];
  const admin = actor.role === "admin";
  const me = () => {
    const p = s.players.find((p) => p._id === actor.playerId);
    ensure(p, "Perfil não encontrado.", 404);
    return p;
  };
  const player = (pid: string) => {
    const p = s.players.find((p) => p._id === pid);
    ensure(p, "Jogador não encontrado.", 404);
    return p;
  };
  const challenge = (cid: string) => {
    const c = s.challenges.find((c) => c._id === cid);
    ensure(c, "Desafio não encontrado.", 404);
    return c;
  };
  const participant = (c: Challenge) =>
    ensure(
      involves(c, actor.playerId, s.players) || admin,
      "Sem permissão.",
      403,
    );
  const log = (action: string, details: unknown) =>
    s.audit.push({
      _id: uid(),
      userId: actor.userId,
      action,
      details: JSON.stringify(details),
      createdAt: now,
    });
  const eligiblePartner = (candidate: Player) =>
    !candidate.spectator &&
    candidate.status !== "removed" &&
    !candidate.awaitingApproval &&
    !candidate.registrationRejectedAt;
  const pair = (
    p: Player,
    target?: Player,
    previous?: Player,
    legacyLabel = "",
  ) => {
    if (target)
      ensure(
        target._id !== p._id &&
          target.divisionId === p.divisionId &&
          eligiblePartner(p) &&
          eligiblePartner(target),
        "Escolhe outro jogador aprovado da mesma categoria.",
      );
    const before = s.players.map((member) =>
      member._id === p._id && previous ? { ...previous } : { ...member },
    );
    const patches = new Map<string, { partner: string; partnerId?: string }>();
    for (const subject of [
      before.find((member) => member._id === p._id)!,
      ...(target ? [before.find((member) => member._id === target._id)!] : []),
    ]) {
      patches.set(subject._id, { partner: "" });
      const uniqueName =
        before.filter(
          (member) =>
            member.divisionId === subject.divisionId &&
            member.name === subject.name &&
            eligiblePartner(member),
        ).length === 1;
      for (const other of before) {
        if (
          other._id !== subject._id &&
          (other.partnerId === subject._id ||
            (!other.partnerId &&
              uniqueName &&
              other.divisionId === subject.divisionId &&
              other.partner === subject.name))
        )
          patches.set(other._id, { partner: "" });
      }
    }
    patches.set(
      p._id,
      target
        ? { partner: target.name, partnerId: target._id }
        : { partner: legacyLabel },
    );
    if (target) patches.set(target._id, { partner: p.name, partnerId: p._id });
    const after = s.players.map((member) => ({
      ...member,
      ...(patches.get(member._id) ?? {}),
      ...(patches.has(member._id) && !patches.get(member._id)!.partnerId
        ? { partnerId: undefined }
        : {}),
    }));
    const membersOf = (pool: Player[], pid: string) => {
      const member = pool.find((row) => row._id === pid)!;
      return (
        rankingEntries(pool, member.divisionId)
          .find((entry) => entry.members.some((row) => row._id === pid))
          ?.members.map((row) => row._id)
          .sort()
          .join(":") ?? pid
      );
    };
    const changedTeams = [...patches.keys()].filter(
      (pid) => membersOf(before, pid) !== membersOf(after, pid),
    );
    const active = [
      ...new Map(
        changedTeams
          .flatMap((pid) => activeChallenges(s, pid, timestamp))
          .map((c) => [c._id, c]),
      ).values(),
    ];
    const reconciledChallenges: string[] = [];
    if (active.length) {
      ensure(
        target &&
          !p.partnerId &&
          !target.partnerId &&
          changedTeams.every((pid) => [p._id, target._id].includes(pid)) &&
          active.length === 1,
        "Resolve os desafios ativos antes de alterar os parceiros da equipa.",
      );
      const c = active[0];
      const sides = [
        ...new Set(
          [p._id, target._id]
            .map((pid) => challengeSide(c, pid, before))
            .filter((side): side is "attack" | "defense" => !!side),
        ),
      ];
      ensure(
        sides.length === 1 &&
          !c.competitionRoundId &&
          !c.officialPublication &&
          effectiveStatus(c, timestamp) !== "live" &&
          !["result_pending", "disputed"].includes(c.status),
        "Este desafio não permite alterar a dupla. Resolve-o primeiro.",
      );
      const side = sides[0];
      const weekOf = (row: (typeof s.challenges)[number]) =>
        row.weekStart ?? clubWeek(row.createdAt).start;
      ensure(
        !weeklyPublishedAt(
          s.weeklyRounds.find((r) => r.weekStart === weekOf(c)),
          c.divisionId,
        ) ||
          !s.challenges.some(
            (other) =>
              other.status === "completed" &&
              !other.competitionRoundId &&
              weekOf(other) === weekOf(c) &&
              [p._id, target._id].some((pid) => {
                const played = challengeSide(other, pid, before);
                return played && played !== side;
              }),
          ),
        "Um dos jogadores já jogou no papel contrário nesta jornada.",
      );
      const members = rankingEntries(after, p.divisionId).find((entry) =>
        entry.members.some((member) => member._id === p._id),
      )!.members;
      const snapshot = members.map((member) => ({
        playerId: member._id,
        name: member.name,
      }));
      if (side === "attack") {
        c.challengerTeam = snapshot;
        c.challengerTeamId = members
          .map((member) => member._id)
          .sort()
          .join(":");
      } else {
        c.defenderTeam = snapshot;
        c.defenderTeamId = members
          .map((member) => member._id)
          .sort()
          .join(":");
      }
      for (const message of s.messages.filter(
        (message) => message.challengeId === c._id && message.audienceIds,
      ))
        message.audienceIds = [
          ...new Set([...message.audienceIds!, ...members.map((m) => m._id)]),
        ];
      reconciledChallenges.push(c._id);
    }
    const changes = [];
    for (const [pid, patch] of patches) {
      const member = player(pid),
        old = before.find((row) => row._id === pid)!;
      if (old.partner !== patch.partner || old.partnerId !== patch.partnerId)
        changes.push({
          playerId: pid,
          before: { partner: old.partner, partnerId: old.partnerId },
          after: patch,
        });
      member.partner = patch.partner;
      if (patch.partnerId) member.partnerId = patch.partnerId;
      else delete member.partnerId;
    }
    if (changes.length)
      log("partners.updated", { changes, reconciledChallenges });
    // The new partner takes the published role of whoever already held the game.
    const shared = s.challenges.find((c) => c._id === reconciledChallenges[0]);
    if (!shared) return;
    const weekStart = shared.weekStart ?? clubWeek(shared.createdAt).start;
    const round = s.weeklyRounds.find((r) => r.weekStart === weekStart);
    if (!round || !weeklyPublishedAt(round, shared.divisionId)) return;
    const holder = [p._id, target!._id].find((pid) =>
      challengeSide(shared, pid, before),
    );
    const roles = effectiveRoles(round);
    const role = roles.find((r) => r.playerId === holder)?.role;
    const pairIds = [p._id, target!._id];
    if (
      !role ||
      pairIds.every(
        (pid) => roles.find((r) => r.playerId === pid)?.role === role,
      )
    )
      return;
    round.dynamicAssignments = [
      ...roles.filter((r) => !pairIds.includes(r.playerId)),
      ...pairIds.map((playerId) => ({ playerId, role })),
    ];
    round.version = (round.version ?? 0) + 1;
    notifyRoleChanges(s, round, roles, round.dynamicAssignments, timestamp);
    log("week.effective-roles.synchronized", {
      weekStart,
      divisionId: shared.divisionId,
      triggerChallengeId: shared._id,
      before: roles,
      after: round.dynamicAssignments,
      version: round.version,
    });
  };
  const notify = (
    pid: string,
    title: string,
    body: string,
    cid?: string,
    dedupe?: string,
    metadata?: Pick<
      Notification,
      | "seasonId"
      | "deliveryChannels"
      | "kind"
      | "chatMessageId"
      | "mandatoryMatchup"
    >,
  ) => {
    if (
      dedupe &&
      s.notifications.some((n) => n.dedupe === dedupe && n.playerId === pid)
    )
      return;
    const kind = notificationPresentation({ title, body, ...metadata }).kind;
    const match = cid ? s.challenges.find((c) => c._id === cid) : undefined;
    if (
      match &&
      ["challenge", "accepted", "schedule", "result", "update"].includes(kind)
    ) {
      const a =
        match.challengerTeam?.map((m) => m.name).join(" + ") ??
        s.players.find((p) => p._id === match.challengerId)?.name;
      const d =
        match.defenderTeam?.map((m) => m.name).join(" + ") ??
        s.players.find((p) => p._id === match.defenderId)?.name;
      if (a && d) body = `${a} × ${d}. ${body}`;
    }
    s.notifications.push({
      _id: uid(),
      kind,
      playerId: pid,
      title,
      body,
      challengeId: cid,
      ...metadata,
      read: false,
      createdAt: now,
      dedupe,
    });
  };
  const notifyAdmins = (
    title: string,
    body: string,
    cid?: string,
    dedupe?: string,
    metadata?: Pick<
      Notification,
      | "seasonId"
      | "deliveryChannels"
      | "kind"
      | "chatMessageId"
      | "mandatoryMatchup"
    >,
  ) => {
    // Administrative notifications also appear in the activity log. Actor recipients are resolved by the server.
    notify("__admins__", title, body, cid, dedupe, metadata);
  };
  const notifyTeam = (
    pid: string,
    title: string,
    body: string,
    cid: string,
  ) => {
    const c = s.challenges.find((c) => c._id === cid);
    const side = c ? challengeSide(c, pid, s.players) : undefined;
    for (const id of c && side ? challengeMemberIds(c, side, s.players) : [pid])
      notify(id, title, body, cid);
  };
  const history = (
    p: Player,
    old: number,
    reason: string,
    cid?: string,
    divisionId = p.divisionId,
  ) => {
    s.history.push({
      _id: uid(),
      playerId: p._id,
      divisionId,
      oldPosition: old,
      newPosition: p.position,
      reason,
      challengeId: cid,
      createdAt: now,
    });
  };
  const season = () => {
    const season = s.seasons.find((x) => x.status === "active");
    ensure(season, "Não existe uma época ativa. Contacta o administrador.");
    const today = lisbonDay(timestamp);
    ensure(
      today >= season.start && today <= season.end,
      "A época está fora das datas de competição.",
    );
    ensure(
      !season.pauseStart ||
        today < season.pauseStart ||
        today > season.pauseEnd,
      "A época está no período de pausa.",
    );
    return season;
  };
  const compact = (divisionId: string, reason: string) => {
    const players = s.players.filter(
      (p) =>
        !p.spectator && p.divisionId === divisionId && p.status !== "removed",
    );
    const locked = new Set(
      players
        .filter((p) => frozenRanking(s, p._id, timestamp))
        .map((p) => p.position),
    );
    let position = 1;
    for (const p of players
      .filter((p) => !frozenRanking(s, p._id, timestamp))
      .sort((a, b) => a.position - b.position)) {
      while (locked.has(position)) position++;
      if (p.position !== position) {
        const old = p.position;
        p.previousPosition = old;
        p.position = position;
        history(p, old, reason);
      }
      position++;
    }
  };
  const movePosition = (
    p: Player,
    pos: number,
    reason: string,
    cid?: string,
  ) => {
    ensure(
      !frozenRanking(s, p._id, timestamp),
      "A posição deste jogador está congelada durante as férias.",
    );
    const locked = new Set(
      s.players
        .filter(
          (x) =>
            x.divisionId === p.divisionId &&
            x.status !== "removed" &&
            frozenRanking(s, x._id, timestamp),
        )
        .map((x) => x.position),
    );
    ensure(
      !locked.has(pos),
      "Esta posição está congelada por férias de outro jogador.",
    );
    if (
      p.position === pos &&
      !s.players.some(
        (other) =>
          other._id !== p._id &&
          other.divisionId === p.divisionId &&
          other.status !== "removed" &&
          other.position === pos,
      )
    )
      return;
    const others = s.players
      .filter(
        (x) =>
          x.divisionId === p.divisionId &&
          x.status !== "removed" &&
          x._id !== p._id &&
          !frozenRanking(s, x._id, timestamp),
      )
      .sort((a, b) => a.position - b.position);
    const free = [];
    for (let value = 1; free.length < others.length + 1; value++)
      if (!locked.has(value)) free.push(value);
    ensure(free.includes(pos), "Posição superior ao número de jogadores.");
    others.splice(free.indexOf(pos), 0, p);
    let next = 1;
    for (const x of others) {
      while (locked.has(next)) next++;
      if (x.position !== next) {
        const old = x.position;
        x.previousPosition = old;
        x.position = next;
        history(x, old, reason, cid);
      }
      next++;
    }
  };
  const crown = (divisionId: string, pid: string, seasonId: string) => {
    const members = teamMembers(s.players, pid);
    const teamId = members
      .map((m) => m._id)
      .sort()
      .join(":");
    const snapshot = members.map((m) => ({ playerId: m._id, name: m.name }));
    const current = s.champions.find(
      (c) => c.divisionId === divisionId && !c.until,
    );
    if (
      current &&
      (current.teamId === teamId ||
        (!current.teamId && members.some((m) => m._id === current.playerId)))
    ) {
      current.teamId = teamId;
      current.teamSnapshot ??= snapshot;
      current.defenses++;
      return;
    }
    if (current) current.until = now;
    s.champions.push({
      _id: uid(),
      divisionId,
      playerId: members[0]._id,
      teamId,
      teamSnapshot: snapshot,
      since: now,
      defenses: 0,
      seasonId,
    });
  };
  const applyResult = (
    c: Challenge,
    winnerId: string,
    score: string,
    sets?: SetScore[],
  ) => {
    if (sets) {
      sets = validateSetScores(sets, c.challengerId, c.defenderId, winnerId);
      score = formatSetScores(sets);
    }
    ensure(
      c.competitionRoundId || !managedRoundOpen(s, c.divisionId),
      "Existe uma jornada oficial por liquidar. Resolve o resultado legado antes de publicar uma jornada.",
    );
    ensure(
      !s.results.some((r) => r.challengeId === c._id),
      "Este resultado já foi aplicado.",
    );
    ensure(
      [c.challengerId, c.defenderId].includes(winnerId),
      "Vencedor inválido.",
    );
    const w = player(winnerId),
      l = player(winnerId === c.challengerId ? c.defenderId : c.challengerId);
    const winnerSide = winnerId === c.challengerId ? "attack" : "defense";
    const winningMembers = challengeMemberIds(c, winnerSide, s.players).map(
      player,
    );
    const losingMembers = challengeMemberIds(
      c,
      winnerSide === "attack" ? "defense" : "attack",
      s.players,
    ).map(player);
    const defenderRankBefore = teamPosition(s.players, c.defenderId);
    const rankingBefore = resultPositions(s, c);
    const ranksBefore = resultTeamRanks(s, c);

    ensure(
      w.divisionId === c.divisionId && l.divisionId === c.divisionId,
      "Os jogadores mudaram de divisão. Resolve a classificação antes de confirmar.",
    );
    const matchTimestamp = Date.parse(c.scheduledAt ?? c.createdAt);
    ensure(
      !!c.competitionRoundId ||
        [...winningMembers, ...losingMembers].every(
          (p) => !frozenRanking(s, p._id, matchTimestamp),
        ),
      "O ranking está congelado durante as férias. Regista o resultado após o regresso.",
    );
    const championsBefore = structuredClone(
      s.champions.filter((entry) => entry.divisionId === c.divisionId),
    );
    for (const p of winningMembers) {
      p.wins++;
      p.challengesWon++;
    }
    for (const p of losingMembers) {
      p.losses++;
      p.challengesLost++;
    }
    c.resultStatsPlayerIds = [...winningMembers, ...losingMembers].map(
      (p) => p._id,
    );
    if (
      !c.competitionRoundId &&
      (!c.titleFight || rules.titleAffectsRanking) &&
      winnerSide === "attack" &&
      teamPosition(s.players, w._id) > teamPosition(s.players, l._id) &&
      w.status !== "removed" &&
      l.status !== "removed"
    ) {
      ensure(
        [...winningMembers, ...losingMembers].every(
          (p) => !frozenRanking(s, p._id, matchTimestamp),
        ),
        "O ranking da dupla está protegido por férias.",
      );
      const entries = rankingEntries(s.players, c.divisionId);
      const beforeRanks = new Map(
        entries.flatMap((t, i) =>
          t.members.map((p) => [p._id, i + 1] as const),
        ),
      );
      const from = entries.findIndex((t) =>
          t.members.some((p) => p._id === w._id),
        ),
        to = entries.findIndex((t) => t.members.some((p) => p._id === l._id));
      const slots = entries
        .flatMap((t) => t.members.map((p) => p.position))
        .sort((a, b) => a - b);
      if (rules.rankingModel === "swap")
        [entries[from], entries[to]] = [entries[to], entries[from]];
      else {
        const protectedIds = new Set(
          entries
            .filter((t) =>
              t.members.some((p) => frozenRanking(s, p._id, matchTimestamp)),
            )
            .map((t) => t.id),
        );
        const movable = entries.filter((t) => !protectedIds.has(t.id));
        const a = movable.findIndex((t) =>
            t.members.some((p) => p._id === w._id),
          ),
          d = movable.findIndex((t) => t.members.some((p) => p._id === l._id));
        const [attacking] = movable.splice(a, 1);
        movable.splice(d, 0, attacking);
        let index = 0;
        for (let i = 0; i < entries.length; i++)
          if (!protectedIds.has(entries[i].id)) entries[i] = movable[index++];
      }
      let slot = 0;
      for (const [index, team] of entries.entries())
        for (const p of team.members) {
          const old = p.position,
            next = slots[slot++];
          p.previousPosition = old;
          if (old === next) continue;
          p.position = next;
          history(p, old, "Resultado da dupla — troca de posição", c._id);
          const h = s.history.at(-1)!;
          h.oldTeamPosition = beforeRanks.get(p._id);
          h.newTeamPosition = index + 1;
        }
    }
    const titleChange =
      !c.competitionRoundId &&
      rules.titleChangesOnWin &&
      (c.titleFight || defenderRankBefore === 1);
    if (titleChange)
      crown(c.divisionId, teamMembers(s.players, w._id)[0]._id, c.seasonId);
    c.winnerId = winnerId;
    c.score = score;
    c.setScores = sets;
    c.status = "completed";
    c.completedAt = now;
    if (c.competitionRoundId) {
      const attackerTeam = (
        c.challengerTeam?.map((member) => member.playerId) ?? [c.challengerId]
      )
        .sort()
        .join(":");
      const defenderTeam = (
        c.defenderTeam?.map((member) => member.playerId) ?? [c.defenderId]
      )
        .sort()
        .join(":");
      for (const submitted of s.competitionChallenges ?? []) {
        if (
          submitted.roundId !== c.competitionRoundId ||
          submitted.attackerId !== attackerTeam ||
          submitted.defenderId !== defenderTeam ||
          submitted.status !== "SCHEDULED"
        )
          continue;
        submitted.status = "COMPLETED";
        submitted.decisions.push({
          at: now,
          actorId: actor.userId,
          action: `OFFICIAL_RESULT_CONFIRMED:${c._id}`,
        });
      }
    }
    s.results.push({
      _id: uid(),
      challengeId: c._id,
      winnerId,
      loserId: l._id,
      score,
      setScores: sets,
      confirmedAt: now,
      approvedBy: actor.userId,
      seasonId: c.seasonId,
      rankingEffect: {
        model: rules.rankingModel,
        before: rankingBefore,
        after: resultPositions(s, c),
      },
      rankingOutcome: { before: ranksBefore, after: resultTeamRanks(s, c) },
      ...(titleChange
        ? {
            championsBefore,
            championsAfter: structuredClone(
              s.champions.filter((entry) => entry.divisionId === c.divisionId),
            ),
          }
        : {}),
    });
    if (c.competitionRoundId)
      updateCompetitionRanking(
        s,
        c.competitionRoundId,
        actor.userId,
        timestamp,
      );
    s.results.at(-1)!.rankingOutcome!.after = resultTeamRanks(s, c);
    settleMatchVotes(s, timestamp, c._id);
    notifyTeam(
      w._id,
      "Vitória confirmada 🏆",
      c.competitionRoundId
        ? "Resultado validado e ranking atualizado. Os jogos publicados mantêm o snapshot da jornada."
        : "O resultado e o ranking foram atualizados.",
      c._id,
    );
    notifyTeam(
      l._id,
      "Resultado confirmado",
      c.competitionRoundId
        ? "Resultado validado e ranking atualizado. Os jogos publicados mantêm o snapshot da jornada."
        : "O resultado e o ranking foram atualizados.",
      c._id,
    );
    notifyAdmins(
      "Resultado confirmado",
      `Desafio #${c.number}: vitória de ${w.name}. Ranking atualizado.`,
      c._id,
    );
    log("result.confirmed", { challengeId: c._id, winnerId });
    refreshGeneratedWeeklyDrafts(s, timestamp);
  };
  const schedule = (
    c: Challenge,
    start: string,
    courtId: string | undefined,
    minutes: number,
    manual: boolean,
    commit = true,
    completed = false,
  ) => {
    const end = new Date(Date.parse(start) + minutes * 60000).toISOString();
    if (rules.weeklyCompetition && c.status === "pending") {
      const roleError = weeklyReason(
        s,
        player(c.challengerId),
        player(c.defenderId),
        timestamp,
        c._id,
      );
      ensure(!roleError, roleError ?? "Papéis da jornada inválidos.");
      ensure(
        weeklyChallengePriority(s, c, timestamp).eligible,
        "Existe outro desafio com prioridade. Aguarda decisão administrativa.",
      );
    }
    const weeklyBooking = weeklyBookingReason(s, c, start, timestamp);
    ensure(!weeklyBooking, weeklyBooking ?? "Jogo semanal inválido.");
    ensure(
      completed ? Date.parse(end) <= timestamp : Date.parse(start) > timestamp,
      completed
        ? "Um jogo concluído tem de terminar no passado."
        : "Escolhe um horário futuro.",
    );
    ensure(
      Date.parse(end) <= playLimit(s, c),
      "O jogo termina depois do prazo.",
    );
    ensure(
      [
        "accepted",
        "schedule_pending",
        "scheduled",
        ...(manual ? ["pending"] : []),
        ...(completed ? ["completed"] : []),
      ].includes(c.status),
      "Não é possível marcar este desafio.",
    );
    if (!manual) {
      for (const pid of [c.challengerId, c.defenderId])
        ensure(
          s.slots.some(
            (x) =>
              x.challengeId === c._id &&
              x.playerId === pid &&
              Date.parse(x.start) <= Date.parse(start) &&
              Date.parse(x.end) >= Date.parse(end),
          ),
          "O horário não é compatível para ambos.",
        );
    }
    for (const pid of challengeParticipants(c, s.players)) {
      ensure(
        !s.exceptions.some(
          (x) =>
            x.playerId === pid &&
            x.from <= lisbonDay(Date.parse(end) - 1) &&
            x.to >= lisbonDay(Date.parse(start)),
        ),
        "Um jogador está indisponível nessa data.",
      );
      ensure(
        !s.matches.some(
          (m) =>
            m.challengeId !== c._id &&
            overlaps(start, end, m.start, m.end) &&
            s.challenges.some(
              (x) =>
                x._id === m.challengeId &&
                !["cancelled", "refused", "expired"].includes(x.status) &&
                involves(x, pid, s.players),
            ),
        ),
        "Um jogador já tem outro jogo neste horário.",
      );
    }
    if (courtId) {
      ensure(
        s.courts.some((x) => x._id === courtId && x.active),
        "Campo indisponível.",
      );
      ensure(
        !s.matches.some(
          (m) =>
            m.courtId === courtId &&
            m.challengeId !== c._id &&
            overlaps(start, end, m.start, m.end) &&
            s.challenges.some(
              (x) =>
                x._id === m.challengeId &&
                !["cancelled", "refused", "expired"].includes(x.status),
            ),
        ),
        "Conflito: campo já reservado neste horário.",
      );
    }
    if (!commit) return;
    c.scheduledAt = start;
    c.courtId = courtId;
    c.durationMinutes = minutes;
    c.status = completed ? "completed" : "scheduled";
    notifyAdmins(
      "Jogo marcado",
      `Desafio #${c.number}: ${new Date(start).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}.`,
      c._id,
    );
    s.matches = s.matches.filter((x) => x.challengeId !== c._id);
    s.matches.push({
      _id: uid(),
      challengeId: c._id,
      courtId,
      start,
      end,
      seasonId: c.seasonId,
    });
    for (const pid of challengeParticipants(c, s.players))
      notify(
        pid,
        "Jogo marcado ✅",
        `${new Date(start).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}${courtId ? " · " + s.courts.find((x) => x._id === courtId)?.name : ""}`,
        c._id,
      );
  };
  const closeIncompatibleQueue = (accepted: Challenge) => {
    if (!rules.weeklyCompetition || accepted.competitionRoundId) return;
    const week = accepted.weekStart ?? clubWeek(accepted.createdAt).start;
    const committed = new Set(
      [accepted.challengerId, accepted.defenderId].flatMap((id) =>
        teamMembers(s.players, id).map((m) => m._id),
      ),
    );
    for (const waiting of s.challenges.filter(
      (other) =>
        other._id !== accepted._id &&
        !other.competitionRoundId &&
        other.status === "pending" &&
        Date.parse(other.respondBy) > timestamp &&
        (other.weekStart ?? clubWeek(other.createdAt).start) === week &&
        [other.challengerId, other.defenderId].some((id) => committed.has(id)),
    )) {
      waiting.status = "cancelled";
      waiting.queueClosedByChallengeId = accepted._id;
      waiting.queueClosureReason =
        "O adversário já tem outro desafio aceite nesta semana. O pedido em fila foi encerrado, sem derrota nem alteração do ranking. Podes escolher outro adversário elegível.";
      const recipients = new Set(
        [waiting.challengerId, waiting.defenderId]
          .flatMap((id) => teamMembers(s.players, id).map((m) => m._id))
          .filter((id) => !committed.has(id)),
      );
      for (const pid of recipients)
        notify(
          pid,
          "Fila encerrada — adversário já tem desafio aceite",
          waiting.queueClosureReason,
          waiting._id,
          `queue-closed:${waiting._id}:${accepted._id}:${pid}`,
          { deliveryChannels: ["push"] },
        );
      notifyAdmins(
        "Pedido em fila encerrado",
        `O desafio #${waiting.number} ficou incompatível com o desafio aceite #${accepted.number}. As duplas em espera foram avisadas. Sem derrota nem alteração do ranking.`,
        waiting._id,
      );
      log("challenge.queue.closed", {
        challengeId: waiting._id,
        acceptedChallengeId: accepted._id,
        weekStart: week,
        reason: waiting.queueClosureReason,
      });
    }
  };
  const completeProposal = (c: Challenge) => {
    const proposal = c.scheduleProposal!;
    if (!proposal.challengerConfirmed || !proposal.defenderConfirmed) return;
    closeIncompatibleQueue(c);
    if (rules.requireClubConfirmation && !proposal.clubConfirmed) {
      notifyAdmins(
        "Confirmar campo e horário",
        `Os dois jogadores aceitaram o horário do desafio #${c.number}.`,
        c._id,
        `club-approval:${proposal._id}`,
      );
      return;
    }
    for (const pid of challengeParticipants(c, s.players))
      ensure(
        player(pid).status === "active" &&
          player(pid).divisionId === c.divisionId,
        "Os participantes devem estar ativos na divisão do desafio.",
      );
    schedule(c, proposal.start, proposal.courtId, proposal.minutes, true);
    proposal.confirmedAt = now;
  };
  const proposeTime = (
    c: Challenge,
    start: string,
    courtId: string | undefined,
    minutes: number,
    manual: boolean,
    confirmedOwner?: string,
  ) => {
    schedule(c, start, courtId, minutes, manual, false);
    const previousStatus =
      c.status === "scheduled"
        ? "scheduled"
        : (c.scheduleProposal?.previousStatus ??
          (c.status === "pending" ? "pending" : "accepted"));
    c.scheduleProposal = {
      _id: uid(),
      start,
      courtId,
      minutes,
      proposedBy: actor.playerId,
      createdAt: now,
      challengerConfirmed:
        challengeSide(c, actor.playerId, s.players) === "attack" ||
        confirmedOwner === c.challengerId,
      defenderConfirmed:
        challengeSide(c, actor.playerId, s.players) === "defense" ||
        confirmedOwner === c.defenderId,
      clubConfirmed: false,
      previousStatus,
    };
    c.status = "schedule_pending";
    for (const pid of challengeParticipants(c, s.players))
      notify(
        pid,
        "Horário proposto · confirma a tua presença",
        `${new Date(start).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}. Depois dos jogadores, o clube confirma o campo.`,
        c._id,
      );
    notifyAdmins(
      "Pedido de marcação",
      `Foi proposto um horário para o desafio #${c.number}. Aguarda as confirmações dos jogadores.`,
      c._id,
    );
    log("schedule.proposed", {
      challengeId: c._id,
      proposal: c.scheduleProposal,
    });
    completeProposal(c);
  };
  const currentProposal = (c: Challenge, pid: string) => {
    ensure(
      c.status === "schedule_pending" && c.scheduleProposal,
      "Não existe uma proposta de horário pendente.",
    );
    ensure(
      c.scheduleProposal._id === pid,
      "O horário foi alterado. Revê a proposta atual antes de confirmar.",
    );
    ensure(
      effectiveStatus(c, timestamp) !== "expired",
      "O prazo para confirmar o horário expirou.",
    );
    return c.scheduleProposal;
  };

  const refreshDynamicRoles = (
    divisionId: string,
    weekStart: string,
    triggerChallengeId?: string,
  ) => {
    const finalPlan = dynamicWeeklyPlan(s, divisionId, weekStart);
    const round = s.weeklyRounds.find((r) => r.weekStart === weekStart)!;
    const beforeRoles = effectiveRoles(round);
    const teamIds = new Set(
      finalPlan.teams.flatMap((t) => t.members.map((m) => m._id)),
    );
    const divisionRoles = finalPlan.teams.flatMap((t) => {
      const role =
        dynamicRole(s, t.members[0]._id, weekStart) ??
        beforeRoles.find((r) => t.members.some((m) => m._id === r.playerId))
          ?.role ??
        (finalPlan.teams.indexOf(t) === 0
          ? ("defense" as const)
          : ("attack" as const));
      return t.members.map((m) => ({ playerId: m._id, role }));
    });
    const afterRoles = [
      ...beforeRoles.filter((r) => !teamIds.has(r.playerId)),
      ...divisionRoles,
    ];
    if (
      JSON.stringify(
        [...beforeRoles].sort((a, b) => a.playerId.localeCompare(b.playerId)),
      ) !==
      JSON.stringify(
        [...afterRoles].sort((a, b) => a.playerId.localeCompare(b.playerId)),
      )
    ) {
      round.dynamicAssignments = afterRoles;
      round.version = (round.version ?? 0) + 1;
      notifyRoleChanges(s, round, beforeRoles, afterRoles, timestamp);
      log("week.dynamic-roles.changed", {
        weekStart: weekStart,
        divisionId: divisionId,
        triggerChallengeId: triggerChallengeId,
        before: beforeRoles,
        after: afterRoles,
        version: round.version,
      });
    }
    refreshGeneratedWeeklyDrafts(s, timestamp);
    return finalPlan;
  };
  if (cmd.type.startsWith("result."))
    ensure(
      admin,
      "Só o administrador pode registar ou alterar resultados.",
      403,
    );
  if (cmd.type.startsWith("admin."))
    ensure(admin, "Apenas administradores.", 403);
  else if (
    ![
      "notifications.read",
      "notifications.preferences",
      "profile.save",
      "availability.save",
      "exception.add",
      "exception.delete",
    ].includes(cmd.type)
  )
    ensure(
      me().status === "active" || admin,
      "A tua conta de jogador não está ativa.",
      403,
    );
  const assignMandatoryPair = (pair: ManualWeekMatchup, weekStart: string) => {
    pair.publishedAt = new Date(timestamp).toISOString();
    pair.mandatoryPendingUntil = new Date(
      timestamp + MANDATORY_MATCHUP_HOURS * 3600000,
    ).toISOString();
    const mandatoryPendingUntil = pair.mandatoryPendingUntil;
    const attackers = teamMembers(s.players, pair.challengerId);
    const lastGame = actor.userId === LAST_GAME_ACTOR;
    for (const member of attackers) {
      notify(
        member._id,
        "🥊 Jogo obrigatório atribuído",
        (lastGame
          ? "É o único jogo que falta nesta jornada. Abre Desafios e usa «Desafiar» para enviar o desafio a essa dupla."
          : "Abre Desafios e usa «Desafiar» para enviar o desafio à dupla escolhida pelo administrador.") +
          " Podes propor horários no formulário habitual. Tens 12 horas para enviar; depois, o jogo é criado automaticamente. O administrador também pode lançar o desafio imediatamente, sem definir o horário.",
        undefined,
        `mandatory-matchup:${pair.id}:${member._id}`,
        {
          deliveryChannels: ["push"],
          kind: "challenge",
          mandatoryMatchup: {
            pairId: pair.id,
            weekStart,
            divisionId: attackers[0].divisionId,
          },
        },
      );
    }
    notifyAdmins(
      "Jogo obrigatório atribuído",
      `Emparelhamento obrigatório publicado para a ${matchdayWeekLabel(s, weekStart, attackers[0].divisionId, timestamp)}. Aguarda o desafio da dupla atacante (12h), ou lança o desafio imediatamente em Jogos obrigatórios.`,
      undefined,
      `mandatory-matchup:${pair.id}`,
    );
    log("mandatory.matchup.published", {
      pairId: pair.id,
      challengerId: pair.challengerId,
      defenderId: pair.defenderId,
      weekStart: weekStart,
      mandatoryPendingUntil,
    });
  };
  switch (cmd.type) {
    case "admin.division.matchmaking.set": {
      ensure(
        s.divisions.some((d) => d._id === cmd.divisionId),
        "Divisão inválida.",
      );
      ensure(
        rules.weeklyCompetition,
        "Ativa a competição semanal antes de definir o modo de confrontos.",
      );
      ensure(
        !usesManagedCompetition(s, cmd.divisionId),
        "Usa Competição e jornadas para esta divisão.",
      );
      if (cmd.weekStart) {
        validateManualWeek(s, cmd.weekStart, timestamp);
        const round =
          s.weeklyRounds.find((r) => r.weekStart === cmd.weekStart) ??
          generateWeeklyRoles(s, cmd.weekStart, actor.userId, timestamp);
        const before = round.manualMatchmaking?.[cmd.divisionId];
        round.manualMatchmaking = {
          ...round.manualMatchmaking,
          [cmd.divisionId]: cmd.manual,
        };
        log("admin.division.matchmaking.changed", {
          divisionId: cmd.divisionId,
          weekStart: cmd.weekStart,
          before,
          manual: cmd.manual,
        });
        break;
      }
      const before = rules.manualMatchmakingDivisionIds ?? [];
      const after = cmd.manual
        ? [...new Set([...before, cmd.divisionId])]
        : before.filter((id) => id !== cmd.divisionId);
      if (JSON.stringify(before) === JSON.stringify(after)) break;
      rules.manualMatchmakingDivisionIds = after;
      log("admin.division.matchmaking.changed", {
        divisionId: cmd.divisionId,
        manual: cmd.manual,
        before,
        after,
      });
      break;
    }
    case "mandatory.matchup.confirm": {
      const round = s.weeklyRounds.find((r) => r.weekStart === cmd.weekStart);
      const pair = Object.values(round?.manualMatchups ?? {})
        .flatMap((p) => p.pairs)
        .find((p) => p.id === cmd.pairId);
      ensure(pair?.publishedAt, "Jogo obrigatório não encontrado.", 404);
      ensure(
        teamMembers(s.players, pair.challengerId).some(
          (p) => p._id === me()._id,
        ),
        "Só a dupla atacante pode confirmar este jogo obrigatório.",
        403,
      );
      if (pair.challengeId) return { id: pair.challengeId };
      return executeCommand(
        s,
        actor,
        {
          type: "challenge.create",
          weekStart: cmd.weekStart,
          defenderId: pair.defenderId,
        },
        timestamp,
      );
    }
    case "admin.week.matchup.launch": {
      const round = s.weeklyRounds.find((r) => r.weekStart === cmd.weekStart);
      const plan = round?.manualMatchups?.[cmd.divisionId];
      const pair = plan?.pairs.find((p) => p.id === cmd.pairId);
      ensure(pair?.publishedAt, "Atribuição obrigatória não encontrada.", 404);
      if (pair.challengeId) return { id: pair.challengeId };
      ensure(
        plan!.version === cmd.expectedVersion,
        "A atribuição mudou. Atualiza antes de lançar o desafio.",
        409,
      );
      const draft = structuredClone(s);
      const result = executeCommand(
        draft,
        actor,
        {
          type: "admin.challenge.create",
          weekStart: cmd.weekStart,
          challengerId: pair.challengerId,
          defenderId: pair.defenderId,
        },
        timestamp,
      ) as { id: string };
      draft.audit.push({
        _id: uid(),
        userId: actor.userId,
        action: "mandatory.matchup.launched",
        createdAt: now,
        details: JSON.stringify({
          pairId: pair.id,
          challengeId: result.id,
          weekStart: cmd.weekStart,
          divisionId: cmd.divisionId,
        }),
      });
      Object.assign(s, draft);
      return result;
    }
    case "admin.week.matchup.schedule": {
      const round = s.weeklyRounds.find((r) => r.weekStart === cmd.weekStart);
      const plan = round?.manualMatchups?.[cmd.divisionId];
      ensure(
        plan && plan.version === cmd.expectedVersion,
        "A atribuição mudou. Atualiza antes de marcar.",
        409,
      );
      const pair = plan.pairs.find((p) => p.id === cmd.pairId);
      ensure(
        pair?.publishedAt && !pair.challengeId,
        "Este jogo já foi criado ou a atribuição foi retirada. Atualiza antes de marcar.",
        409,
      );
      // Creation, court validation, booking and notifications commit together.
      const draft = structuredClone(s);
      const result = executeCommand(
        draft,
        actor,
        {
          type: "admin.challenge.create",
          weekStart: cmd.weekStart,
          challengerId: pair.challengerId,
          defenderId: pair.defenderId,
        },
        timestamp,
      ) as { id: string };
      const game = draft.challenges.find((c) => c._id === result.id)!;
      // Players receive the final booking, without an intermediate request to arrange a time.
      draft.notifications = draft.notifications.filter(
        (n) => n.challengeId !== result.id,
      );
      executeCommand(
        draft,
        actor,
        {
          type: "admin.match.update",
          challengeId: result.id,
          expectedScheduleState: JSON.stringify([
            game.status,
            game.scheduledAt ?? null,
            game.scheduleProposal?._id ?? null,
          ]),
          start: cmd.start,
          courtId: cmd.courtId,
          minutes: cmd.minutes,
          note: cmd.note,
        },
        timestamp,
      );
      draft.audit.push({
        _id: uid(),
        userId: actor.userId,
        action: "mandatory.matchup.scheduled",
        createdAt: now,
        details: JSON.stringify({
          pairId: pair.id,
          challengeId: result.id,
          weekStart: cmd.weekStart,
          divisionId: cmd.divisionId,
          note: cmd.note,
        }),
      });
      Object.assign(s, draft);
      return result;
    }
    case "admin.week.matchup.assign":
    case "admin.week.matchup.add":
    case "admin.week.matchup.remove":
    case "admin.week.matchups.publish": {
      validateManualWeek(s, cmd.weekStart, timestamp, cmd.divisionId);
      ensure(
        s.divisions.some((d) => d._id === cmd.divisionId) &&
          !usesManagedCompetition(s, cmd.divisionId),
        "Divisão inválida para este planeamento.",
      );
      const round =
        s.weeklyRounds.find((r) => r.weekStart === cmd.weekStart) ??
        generateWeeklyRoles(s, cmd.weekStart, actor.userId, timestamp);
      const plan = round.manualMatchups?.[cmd.divisionId] ?? {
        version: 0,
        pairs: [],
      };
      ensure(
        plan.version === cmd.expectedVersion,
        "O rascunho mudou. Atualiza antes de continuar.",
        409,
      );
      if (cmd.type === "admin.week.matchup.assign") {
        const existing = cmd.pairId
          ? plan.pairs.find((pair) => pair.id === cmd.pairId)
          : undefined;
        ensure(!cmd.pairId || existing, "Confronto não encontrado.", 404);
        ensure(
          !existing ||
            (existing.challengerId === cmd.challengerId &&
              existing.defenderId === cmd.defenderId),
          "O confronto mudou. Atualiza antes de atribuir.",
          409,
        );
        if (existing?.publishedAt) return { ok: true, pairId: existing.id };
        ensure(
          !existing?.challengeId,
          "Este jogo já foi criado. Gere-o no detalhe do desafio.",
        );
        const reason = manualPairingReason(
          s,
          cmd.divisionId,
          cmd.weekStart,
          cmd.challengerId,
          cmd.defenderId,
          existing?.id,
        );
        ensure(!reason, reason ?? "Confronto inválido.");
        const teams = rankingEntries(s.players, cmd.divisionId);
        const challengerTeamKey = teams.find((t) =>
          t.members.some((p) => p._id === cmd.challengerId),
        )!.id;
        const defenderTeamKey = teams.find((t) =>
          t.members.some((p) => p._id === cmd.defenderId),
        )!.id;
        ensure(
          !existing ||
            (existing.challengerTeamKey === challengerTeamKey &&
              existing.defenderTeamKey === defenderTeamKey),
          "Uma dupla mudou desde o rascunho. Remove e volta a escolher esse confronto.",
          409,
        );
        const pair: ManualWeekMatchup = existing ?? {
          id: uid(),
          challengerId: cmd.challengerId,
          defenderId: cmd.defenderId,
          challengerTeamKey,
          defenderTeamKey,
        };
        round.manualMatchups = {
          ...round.manualMatchups,
          [cmd.divisionId]: {
            version: plan.version + 1,
            pairs: existing ? plan.pairs : [...plan.pairs, pair],
          },
        };
        assignMandatoryPair(pair, cmd.weekStart);
        log("admin.week.matchup.assigned", { ...cmd, pair });
        return { ok: true, pairId: pair.id };
      }
      if (cmd.type === "admin.week.matchup.add") {
        const reason = manualPairingReason(
          s,
          cmd.divisionId,
          cmd.weekStart,
          cmd.challengerId,
          cmd.defenderId,
        );
        ensure(!reason, reason ?? "Confronto inválido.");
        const teams = rankingEntries(s.players, cmd.divisionId);
        const pair = {
          id: uid(),
          challengerId: cmd.challengerId,
          defenderId: cmd.defenderId,
          challengerTeamKey: teams.find((t) =>
            t.members.some((p) => p._id === cmd.challengerId),
          )!.id,
          defenderTeamKey: teams.find((t) =>
            t.members.some((p) => p._id === cmd.defenderId),
          )!.id,
        };
        round.manualMatchups = {
          ...round.manualMatchups,
          [cmd.divisionId]: {
            version: plan.version + 1,
            pairs: [...plan.pairs, pair],
          },
        };
        log("admin.week.matchup.added", { ...cmd, pair });
      } else if (cmd.type === "admin.week.matchup.remove") {
        const pair = plan.pairs.find((p) => p.id === cmd.pairId);
        ensure(
          pair && !pair.challengeId,
          "Este jogo já foi criado. Gere-o no detalhe do desafio.",
        );
        if (pair.publishedAt)
          for (const pid of teamMembers(s.players, pair.challengerId).map(
            (member) => member._id,
          ))
            notify(
              pid,
              "Jogo obrigatório retirado",
              "A administração retirou este confronto antes de o jogo ser criado.",
              undefined,
              `mandatory-matchup-removed:${pair.id}:${pid}`,
              { deliveryChannels: ["push"], kind: "challenge" },
            );
        round.manualMatchups = {
          ...round.manualMatchups,
          [cmd.divisionId]: {
            version: plan.version + 1,
            pairs: plan.pairs.filter((p) => p.id !== cmd.pairId),
          },
        };
        log("admin.week.matchup.removed", { ...cmd, pair });
      } else {
        const pending = plan.pairs.filter(isDraftMatchup);
        if (!pending.length)
          return {
            ok: true,
            ids: plan.pairs.flatMap((p) =>
              p.challengeId ? [p.challengeId] : [],
            ),
          };
        // Validate all pairs first (atomic)
        const teams = rankingEntries(s.players, cmd.divisionId);
        for (const pair of pending) {
          ensure(
            teams.find((t) =>
              t.members.some((p) => p._id === pair.challengerId),
            )?.id === pair.challengerTeamKey &&
              teams.find((t) =>
                t.members.some((p) => p._id === pair.defenderId),
              )?.id === pair.defenderTeamKey,
            "Uma dupla mudou desde o rascunho. Remove e volta a escolher esse confronto.",
            409,
          );
          const reason = manualPairingReason(
            s,
            cmd.divisionId,
            cmd.weekStart,
            pair.challengerId,
            pair.defenderId,
            pair.id,
          );
          ensure(!reason, reason ?? "Confronto inválido.");
        }
        plan.version++;
        log("admin.week.matchups.published", {
          weekStart: cmd.weekStart,
          divisionId: cmd.divisionId,
          pairIds: pending.map((p) => p.id),
        });
        for (const pair of pending) assignMandatoryPair(pair, cmd.weekStart);
      }
      break;
    }
    case "admin.week.ouro.opponents.save": {
      // Retired: kept so already-open admin pages get a clear answer.
      ensure(
        false,
        "As exclusões de adversários de Ouro foram retiradas: todas as divisões seguem as mesmas regras. Atualiza a página.",
        409,
      );
      break;
    }
    case "admin.challenge.distance.set": {
      ensure(
        s.divisions.some((d) => d._id === cmd.divisionId),
        "Divisão inexistente.",
      );
      const previous = challengeDistance(s, cmd.divisionId);
      ensure(
        previous === cmd.expectedDistance,
        "Outro administrador alterou a distância. Atualiza antes de guardar.",
        409,
      );
      ensure(
        cmd.distance < rankingEntries(s.players, cmd.divisionId).length,
        "A distância deve ser inferior ao número de duplas.",
      );
      if (previous === cmd.distance) return { ok: true };
      if (s.divisions.find((d) => d._id === cmd.divisionId)?.code === "ouro")
        rules.ouroNormalReach = null;
      rules.divisionChallengeDistances = {
        ...rules.divisionChallengeDistances,
        [cmd.divisionId]: cmd.distance,
      };
      if (dynamicWeeklyEnabled(s)) {
        const week = weeklyChallengeWeek(s, timestamp, cmd.divisionId),
          round = s.weeklyRounds.find((r) => r.weekStart === week);
        if (weeklyPublishedAt(round, cmd.divisionId))
          refreshDynamicRoles(cmd.divisionId, week);
      }
      refreshGeneratedWeeklyDrafts(s, timestamp);
      log("challenge.distance.changed", {
        divisionId: cmd.divisionId,
        previous,
        distance: cmd.distance,
        reason: cmd.reason,
      });
      return { ok: true, distance: cmd.distance };
    }
    case "admin.week.opening.delay.set":
      return configureWeeklyOpeningDelay(s, actor, cmd, timestamp);
    case "admin.week.division.publish.set":
      return scheduleDivisionPapersPublication(
        s,
        actor,
        cmd.weekStart,
        cmd.expectedVersion,
        cmd.publishesAt,
        cmd.reason,
        timestamp,
        cmd.divisionId,
      );
    case "admin.week.division.publish.delay.set":
      return configureDivisionPapersPublicationDelay(s, actor, cmd, timestamp);
    case "admin.week.challenges.pause":
      return pauseWeeklyChallenges(s, actor, cmd, timestamp);
    case "admin.challenges.reconciliation.preview": {
      ensure(
        s.seasons.some((x) => x._id === cmd.seasonId),
        "Época inexistente.",
      );
      ensure(
        clubWeek(cmd.weekStart).start === cmd.weekStart,
        "Escolhe a segunda-feira da jornada.",
      );
      ensure(
        !cmd.divisionId || s.divisions.some((d) => d._id === cmd.divisionId),
        "Divisão inexistente.",
      );
      return planChallengeReconciliation(s, cmd, timestamp);
    }
    case "admin.challenges.reconciliation.apply": {
      const prior = s.audit.find(
        (a) =>
          a.action === "challenge.reconciliation.applied" &&
          JSON.parse(a.details).operationId === cmd.operationId,
      );
      if (prior) {
        const saved = JSON.parse(prior.details);
        ensure(
          saved.fingerprint === cmd.fingerprint &&
            saved.seasonId === cmd.seasonId &&
            saved.weekStart === cmd.weekStart &&
            saved.divisionId === cmd.divisionId,
          "Identificador da operação já utilizado com outro plano.",
          409,
        );
        return { alreadyApplied: true, ...saved.summary };
      }
      ensure(
        s.seasons.some((x) => x._id === cmd.seasonId),
        "Época inexistente.",
      );
      ensure(
        clubWeek(cmd.weekStart).start === cmd.weekStart,
        "Escolhe a segunda-feira da jornada.",
      );
      ensure(
        !cmd.divisionId || s.divisions.some((d) => d._id === cmd.divisionId),
        "Divisão inexistente.",
      );
      const plan = planChallengeReconciliation(s, cmd, timestamp);
      ensure(
        plan.fingerprint === cmd.fingerprint,
        "Os desafios mudaram. Gera e revê uma nova simulação antes de aplicar.",
        409,
      );
      ensure(
        plan.canApply,
        "Existem compromissos protegidos ou identidades por resolver. Nenhum desafio foi alterado.",
        409,
      );
      for (const row of plan.cancelled) {
        const c = challenge(row.id);
        c.status = "cancelled";
        c.queueClosedByChallengeId = row.retainedId;
        c.queueClosureReason = row.reason;
        log("challenge.reconciliation.cancelled", {
          operationId: cmd.operationId,
          challengeId: c._id,
          retainedChallengeId: row.retainedId,
          reason: cmd.reason,
          explanation: row.reason,
        });
      }
      for (const draft of plan.notificationDrafts)
        notify(
          draft.playerId,
          draft.title,
          draft.body,
          draft.challengeId,
          `challenge-reconciliation:${cmd.operationId}:${draft.playerId}`,
          { kind: "update", deliveryChannels: ["push"] },
        );
      const summary = {
        retained: plan.kept.length,
        cancelled: plan.cancelled.length,
        notified: plan.notificationDrafts.length,
      };
      log("challenge.reconciliation.applied", {
        operationId: cmd.operationId,
        fingerprint: cmd.fingerprint,
        seasonId: cmd.seasonId,
        weekStart: cmd.weekStart,
        divisionId: cmd.divisionId,
        reason: cmd.reason,
        policy: plan.policy,
        summary,
      });
      notifyAdmins(
        "Revisão dos desafios por dupla",
        `${summary.retained} mantidos; ${summary.cancelled} cancelados; ${summary.notified} jogadores avisados.`,
        undefined,
        `challenge-reconciliation-admin:${cmd.operationId}`,
      );
      return { alreadyApplied: false, ...summary };
    }
    case "admin.ranking.move": {
      const source = player(cmd.playerId),
        target = player(cmd.targetPlayerId);
      ensure(
        source.divisionId === target.divisionId,
        "Move equipas dentro da mesma categoria.",
      );
      const entries = rankingEntries(s.players, source.divisionId);
      const from = entries.findIndex((entry) =>
        entry.members.some((member) => member._id === source._id),
      );
      const to = entries.findIndex((entry) =>
        entry.members.some((member) => member._id === target._id),
      );
      ensure(
        from >= 0 && to >= 0,
        "Escolhe equipas aprovadas para alterar o ranking.",
      );
      if (from === to) return { id: source._id };
      ensure(
        !entries[from].members.some((member) =>
          frozenRanking(s, member._id, timestamp),
        ),
        "O ranking desta equipa está congelado durante as férias.",
      );
      const beforeTeamRanks = new Map(
        entries.flatMap((entry, index) =>
          entry.members.map((m) => [m._id, index + 1] as const),
        ),
      );
      const before = entries.flatMap((entry) =>
        entry.members.map((member) => ({
          playerId: member._id,
          position: member.position,
        })),
      );
      const slots = before
        .map((member) => member.position)
        .sort((a, b) => a - b);
      ensure(
        new Set(slots).size === slots.length &&
          slots.every((position) => position > 0),
        "Revê as posições atuais antes de ordenar as equipas.",
      );
      const [moved] = entries.splice(from, 1);
      entries.splice(to, 0, moved);
      const ordered = entries.flatMap((entry) => entry.members);
      for (const [index, member] of ordered.entries())
        ensure(
          !frozenRanking(s, member._id, timestamp) ||
            member.position === slots[index],
          "Esta alteração deslocaria uma posição congelada. Mantém as equipas em férias na posição atual.",
        );
      for (const [index, member] of ordered.entries())
        if (member.position !== slots[index]) {
          const old = member.position;
          member.previousPosition = old;
          member.position = slots[index];
          history(member, old, "Posição da equipa alterada pelo administrador");
          const h = s.history.at(-1)!;
          h.oldTeamPosition = beforeTeamRanks.get(member._id);
          h.newTeamPosition =
            entries.findIndex((t) =>
              t.members.some((m) => m._id === member._id),
            ) + 1;
        }
      log("ranking.team.moved", {
        divisionId: source.divisionId,
        team: moved.members.map((member) => member._id),
        before,
        after: ordered.map((member) => ({
          playerId: member._id,
          position: member.position,
        })),
      });
      return { id: source._id };
    }
    case "admin.partner.set": {
      pair(
        player(cmd.playerId),
        cmd.partnerId ? player(cmd.partnerId) : undefined,
      );
      return { id: cmd.playerId };
    }
    case "admin.ranking.publishWeekly": {
      return publishWeeklyRanking(
        s,
        cmd.seasonId,
        actor.userId,
        timestamp,
        cmd.divisionId,
        cmd.weekStart,
      );
    }
    case "admin.week.division.withdrawAutomatic":
      return withdrawAutomaticDivisionPapers(
        s,
        cmd.divisionId,
        cmd.weekStart,
        cmd.expectedVersion,
        cmd.reason,
        actor.userId,
        timestamp,
      );
    case "admin.week.division.save": {
      const r = s.weeklyRounds.find((r) => r.weekStart === cmd.weekStart);
      ensure(r, "Escolhe papéis por publicar desta divisão.");
      ensure(
        (r.version ?? 0) === cmd.expectedVersion,
        "Outro administrador alterou os papéis. Atualiza antes de continuar.",
        409,
      );
      ensure(
        cmd.weekStart >= runningWeek(s, cmd.divisionId, timestamp),
        "Escolhe uma semana atual ou futura.",
      );
      if (weeklyPublishedAt(r, cmd.divisionId)) {
        // Validate against the same rules as publication without changing live roles or notifying players.
        correctPublishedDivisionPapers(
          structuredClone(s),
          cmd.divisionId,
          cmd.weekStart,
          cmd.expectedVersion,
          cmd.assignments,
          "Validar rascunho de republicação.",
          actor.userId,
          timestamp,
          false,
        );
        r.divisionRoleDrafts = {
          ...r.divisionRoleDrafts,
          [cmd.divisionId]: cmd.assignments,
        };
        r.version = (r.version ?? 0) + 1;
        log("week.division.revision.saved", {
          divisionId: cmd.divisionId,
          weekStart: cmd.weekStart,
          assignments: cmd.assignments,
        });
        return { id: r._id };
      }
      ensure(
        new Set(cmd.assignments.map((a) => a.playerId)).size ===
          cmd.assignments.length,
        "Cada jogador só pode ter um papel.",
      );
      for (const a of cmd.assignments) {
        const p = player(a.playerId);
        ensure(
          p.divisionId === cmd.divisionId &&
            p.status === "active" &&
            !p.awaitingApproval,
          "Jogador inválido para esta divisão.",
        );
        ensure(
          !weeklyPositionReason(s.players, p._id, a.role),
          "Papel inválido para esta posição.",
        );
      }
      for (const t of rankingEntries(s.players, cmd.divisionId)) {
        const roles = t.members
          .map((m) => cmd.assignments.find((a) => a.playerId === m._id)?.role)
          .filter(Boolean);
        ensure(
          new Set(roles).size <= 1,
          "Os parceiros devem ter o mesmo papel.",
        );
      }
      ensure(
        !s.challenges.some(
          (c) =>
            c.weekStart === cmd.weekStart &&
            c.divisionId === cmd.divisionId &&
            !["cancelled", "refused"].includes(c.status),
        ),
        "Já existem desafios nesta divisão; os papéis estão bloqueados.",
      );
      r.assignments = [
        ...r.assignments.filter(
          (a) => player(a.playerId).divisionId !== cmd.divisionId,
        ),
        ...cmd.assignments,
      ];
      if (r.divisionPublications) delete r.divisionPublications[cmd.divisionId];
      r.version = (r.version ?? 0) + 1;
      delete r.approvedAt;
      delete r.approvedVersion;
      delete r.approvalSnapshot;
      log("week.division.saved", {
        divisionId: cmd.divisionId,
        weekStart: cmd.weekStart,
        assignments: cmd.assignments,
      });
      return { id: r._id };
    }
    case "admin.week.division.correct":
      return correctPublishedDivisionPapers(
        s,
        cmd.divisionId,
        cmd.weekStart,
        cmd.expectedVersion,
        cmd.changes,
        cmd.reason,
        actor.userId,
        timestamp,
      );
    case "admin.week.division.approve":
    case "admin.week.division.publish":
      return publishDivisionPapers(
        s,
        cmd.divisionId,
        cmd.weekStart,
        cmd.expectedVersion,
        cmd.type.endsWith("approve"),
        actor.userId,
        timestamp,
      );
    case "admin.week.opening.set":
      return scheduleWeeklyOpening(
        s,
        actor,
        cmd.weekStart,
        cmd.expectedVersion,
        cmd.opensAt,
        cmd.reason,
        timestamp,
        cmd.divisionId,
      );
    case "admin.week.generate": {
      const old = s.weeklyRounds.find((r) => r.weekStart === cmd.weekStart);
      ensure(
        (old?.version ?? 0) === cmd.expectedVersion,
        "Outro administrador alterou os papéis. Atualiza antes de continuar.",
        409,
      );
      const r = generateWeeklyRoles(
        s,
        cmd.weekStart,
        actor.userId,
        timestamp,
        cmd.divisionId,
      );
      return { id: r._id };
    }
    case "admin.week.approve": {
      const r = s.weeklyRounds.find((r) => r.weekStart === cmd.weekStart);
      ensure(r && !weeklyPublishedAt(r), "Escolhe um rascunho por publicar.");
      ensure(
        (r.version ?? 0) === cmd.expectedVersion,
        "Outro administrador alterou os papéis. Atualiza antes de continuar.",
        409,
      );
      const probe = structuredClone(s);
      executeCommand(
        probe,
        actor,
        {
          type: "admin.week.save",
          weekStart: cmd.weekStart,
          expectedVersion: cmd.expectedVersion,
          assignments: r.assignments,
          weekType: r.weekType,
          publish: false,
        },
        timestamp,
      );
      const eligible = s.players.filter(
        (p) =>
          p.status === "active" &&
          !p.awaitingApproval &&
          !p.registrationRejectedAt,
      );
      ensure(
        eligible.every((p) => r.assignments.some((a) => a.playerId === p._id)),
        "Atribui papéis a todas as equipas antes de aprovar.",
      );
      for (const division of s.divisions) {
        const problem = weeklyRolesProblem(
          s.players,
          division,
          r.assignments,
          r.weekType,
        );
        ensure(!problem, problem ?? "");
      }
      r.version = (r.version ?? 0) + 1;
      r.approvedAt = now;
      r.approvedBy = actor.userId;
      r.approvedVersion = r.version;
      r.approvalSnapshot = weeklyApprovalSnapshot(s, r);
      log("week.roles.approved", {
        weekStart: r.weekStart,
        version: r.version,
      });
      return { id: r._id };
    }
    case "admin.week.save": {
      const existing = s.weeklyRounds.find(
        (r) => r.weekStart === cmd.weekStart,
      );
      ensure(
        !weeklyPublishedAt(existing),
        "Os papéis publicados são históricos e não podem ser alterados.",
        409,
      );
      ensure(
        cmd.expectedVersion === undefined ||
          cmd.expectedVersion === (existing?.version ?? 0),
        "Outro administrador alterou os papéis. Atualiza antes de continuar.",
        409,
      );
      ensure(
        clubWeek(cmd.weekStart).start === cmd.weekStart,
        "A semana deve começar numa segunda-feira.",
      );
      ensure(
        cmd.weekStart >= clubWeek(timestamp).start,
        "Não podes alterar os papéis de semanas anteriores.",
      );
      const ids = cmd.assignments.map((entry) => entry.playerId);
      ensure(
        new Set(ids).size === ids.length,
        "Cada jogador só pode ter um papel semanal.",
      );
      for (const entry of cmd.assignments)
        ensure(
          player(entry.playerId).status === "active" &&
            !player(entry.playerId).awaitingApproval,
          "Só podes atribuir papéis a jogadores aprovados e ativos.",
        );
      for (const division of s.divisions) {
        for (const team of rankingEntries(s.players, division._id)) {
          const roles = team.members
            .map(
              (member) =>
                cmd.assignments.find((entry) => entry.playerId === member._id)
                  ?.role,
            )
            .filter(Boolean);
          ensure(
            new Set(roles).size <= 1,
            "Os parceiros da mesma equipa devem ter o mesmo papel semanal.",
          );
        }
      }
      if (cmd.publish)
        for (const p of s.players.filter(
          (p) => p.status === "active" && !p.awaitingApproval,
        ))
          ensure(
            ids.includes(p._id),
            `Atribui ataque ou defesa a ${p.name} antes de publicar.`,
          );
      for (const c of s.challenges.filter(
        (c) =>
          (c.weekStart ?? clubWeek(c.createdAt).start) === cmd.weekStart &&
          !["cancelled", "refused", "expired"].includes(c.status),
      )) {
        if (
          (cmd.weekType ?? existing?.weekType) === "OPEN_ATTACK" ||
          existing?.manualMatchups?.[c.divisionId]?.pairs.some(
            (pair) => pair.challengeId === c._id,
          )
        )
          continue;
        ensure(
          canChallenge(
            cmd.assignments.find((entry) => entry.playerId === c.challengerId)
              ?.role,
          ) &&
            canBeChallenged(
              cmd.assignments.find((entry) => entry.playerId === c.defenderId)
                ?.role,
            ),
          "Mantém os papéis dos jogadores que já têm desafios nesta semana.",
        );
      }
      for (const entry of cmd.assignments) {
        const reason = weeklyPositionReason(
          s.players,
          entry.playerId,
          entry.role,
        );
        ensure(!reason, reason ?? "Papel inválido para esta posição.");
      }
      if (cmd.publish)
        for (const division of s.divisions) {
          const problem = weeklyRolesProblem(
            s.players,
            division,
            cmd.assignments,
            cmd.weekType ?? existing?.weekType,
          );
          ensure(!problem, problem ?? "");
        }
      const candidate = {
        ...(existing ?? {}),
        _id: cmd.weekStart,
        weekStart: cmd.weekStart,
        assignments: cmd.assignments,
        teamSnapshot: weeklyTeamSnapshot(s),
        weekType: cmd.weekType ?? existing?.weekType ?? "NORMAL",
      };
      if (cmd.publish)
        ensure(
          existing?.approvedAt &&
            existing.approvedVersion === (existing.version ?? 0) &&
            existing.approvalSnapshot === weeklyApprovalSnapshot(s, candidate),
          "Aprova esta versão dos papéis antes de publicar.",
          409,
        );
      const round = {
        ...candidate,
        version: (existing?.version ?? 0) + 1,
        ...(cmd.publish
          ? { publishedAt: now, publishedBy: actor.userId }
          : {
              approvedAt: undefined,
              approvedBy: undefined,
              approvedVersion: undefined,
              approvalSnapshot: undefined,
            }),
      };
      if (cmd.publish)
        for (const [divisionId, minutes] of Object.entries(
          round.divisionOpeningDelays ?? {},
        )) {
          if (round.divisionTransitions?.[divisionId]) continue;
          const opensAt = new Date(timestamp + minutes * 60000).toISOString();
          ensure(
            Date.parse(opensAt) <= Date.parse(clubWeek(cmd.weekStart).endsAt),
            "O intervalo de abertura ultrapassa o fim da jornada.",
          );
          round.divisionChallengeOpenings = {
            ...round.divisionChallengeOpenings,
            [divisionId]: opensAt,
          };
        }
      s.weeklyRounds = [
        ...s.weeklyRounds.filter((entry) => entry.weekStart !== cmd.weekStart),
        round,
      ];
      if (cmd.publish)
        for (const entry of cmd.assignments)
          notify(
            entry.playerId,
            "Papel semanal publicado",
            `${matchdayWeekLabel(s, cmd.weekStart, s.players.find((p) => p._id === entry.playerId)?.divisionId, timestamp)}: ${weeklyRoleName(entry.role)}. Consulta os adversários disponíveis.`,
          );
      if (cmd.publish && cmd.weekStart === weeklyChallengeWeek(s, timestamp))
        for (const division of s.divisions)
          for (const team of rankingEntries(s.players, division._id)) {
            const p = team.members[0];
            if (
              cmd.assignments.find((a) => a.playerId === p._id)?.role ===
                "attack" &&
              !s.challenges.some(
                (c) =>
                  c.weekStart === cmd.weekStart &&
                  !["cancelled", "refused", "expired"].includes(c.status) &&
                  team.members.some((m) =>
                    [c.challengerId, c.defenderId].includes(m._id),
                  ),
              ) &&
              !s.players.some((d) => !challengeReason(s, p, d, timestamp))
            )
              notifyAdmins(
                "Bloqueio potencial de desafios",
                `${matchdayWeekLabel(s, cmd.weekStart, team.members[0].divisionId, timestamp)}: ${team.members.map((m) => m.name).join(" + ")} não tem duplas disponíveis para desafiar.`,
                undefined,
                `weekly-no-targets:${cmd.weekStart}:${team.id}`,
              );
          }
      log("week.roles.saved", {
        weekStart: cmd.weekStart,
        published: cmd.publish,
        assignments: cmd.assignments,
      });
      break;
    }
    case "admin.registration.create": {
      const token = randomBytes(32).toString("hex");
      const link = {
        _id: uid(),
        label: cmd.label,
        leagueType: cmd.leagueType === "both" ? null : cmd.leagueType,
        tokenHash: createHash("sha256").update(token).digest("hex"),
        expiresAt: new Date(
          timestamp + cmd.expiryDays * 86400000,
        ).toISOString(),
        maxUses: cmd.maxUses,
        uses: 0,
        active: true,
        createdAt: now,
      };
      s.registrationLinks.push(link);
      log("registration.link.created", {
        linkId: link._id,
        label: link.label,
        leagueType: link.leagueType,
        maxUses: link.maxUses,
        expiresAt: link.expiresAt,
      });
      return { id: link._id, token };
    }
    case "admin.registration.reject": {
      const p = player(cmd.playerId);
      ensure(
        p.awaitingApproval,
        "Esta inscrição já não está a aguardar aprovação.",
      );
      ensure(
        !activeChallenges(s, p._id, timestamp).length,
        "Resolve os desafios ativos antes de recusar a inscrição.",
      );
      const before = { ...p };
      const oldPosition = p.position;
      p.awaitingApproval = false;
      p.registrationRejectedAt = now;
      p.status = "removed";
      p.position = 0;
      p.previousPosition = oldPosition;
      history(p, oldPosition, "Inscrição recusada");
      if (p.divisionId) compact(p.divisionId, "Inscrição recusada");
      notify(
        p._id,
        "Inscrição recusada",
        "O clube não aprovou a tua inscrição. Contacta o clube se precisares de esclarecimentos.",
      );
      log("registration.rejected", {
        playerId: p._id,
        before,
        after: { ...p },
      });
      break;
    }
    case "admin.registration.revoke": {
      const link = s.registrationLinks.find((x) => x._id === cmd.linkId);
      ensure(link, "Convite não encontrado.", 404);
      link.active = false;
      log("registration.link.revoked", { linkId: link._id });
      break;
    }
    case "admin.challenge.create":
    case "challenge.create": {
      const currentSeason = season(),
        p =
          cmd.type === "admin.challenge.create"
            ? player(cmd.challengerId)
            : me(),
        d = player(cmd.defenderId);
      const titleFight = cmd.type === "challenge.create" && cmd.titleFight;
      const requestedWeek =
        cmd.weekStart ?? weeklyChallengeWeek(s, timestamp, p.divisionId);
      const mandatoryPair = assignedMandatoryMatchup(
        s,
        requestedWeek,
        p._id,
        d._id,
      );
      const manual = !!mandatoryPair;
      if (manual) {
        // The confirmation window belongs to the assignment, even across Sunday.
        validateManualWeek(
          s,
          requestedWeek,
          Date.parse(mandatoryPair!.publishedAt!),
          p.divisionId,
        );
        const reason = manualPairingReason(
          s,
          p.divisionId,
          requestedWeek,
          p._id,
          d._id,
          mandatoryPair.id,
        );
        ensure(!reason, reason ?? "Confronto inválido.");
        const teams = rankingEntries(s.players, p.divisionId);
        ensure(
          teams.find((t) => t.members.some((m) => m._id === p._id))?.id ===
            mandatoryPair.challengerTeamKey &&
            teams.find((t) => t.members.some((m) => m._id === d._id))?.id ===
              mandatoryPair.defenderTeamKey,
          "A composição de uma dupla mudou. Contacta a administração.",
          409,
        );
      }
      if (rules.weeklyCompetition && cmd.weekStart && !manual)
        ensure(
          cmd.weekStart === weeklyChallengeWeek(s, timestamp, p.divisionId),
          "Os papéis da semana mudaram. Atualiza a página antes de enviar o desafio.",
          409,
        );
      const weekly = weeklyReason(
        s,
        p,
        d,
        timestamp,
        undefined,
        cmd.type === "admin.challenge.create",
        requestedWeek,
        manual,
      );
      ensure(!weekly, weekly ?? "Desafio semanal inválido.");
      const window = rules.weeklyCompetition
        ? weeklyWindow(s, [p._id, d._id], timestamp, requestedWeek)
        : null;
      if (
        [
          "challenge.create",
          "admin.challenge.create",
          "admin.challenge.assign",
        ].includes(cmd.type)
      ) {
        const reason = challengeReason(
          s,
          p,
          d,
          timestamp,
          titleFight,
          cmd.type === "admin.challenge.create" || !!mandatoryPair,
          requestedWeek,
        );
        ensure(!reason, reason ?? "Desafio inválido.");
      } else {
        ensure(
          p._id !== d._id && p.divisionId === d.divisionId,
          "Escolhe dois jogadores diferentes da mesma divisão.",
        );
        ensure(
          p.status === "active" && d.status === "active",
          "Os dois jogadores devem estar ativos.",
        );
        for (const x of [p, d])
          ensure(
            rules.weeklyCompetition ||
              limitChallenges(s, x, timestamp).length <
                rules.maxActiveChallenges,
            "Limite de desafios simultâneos atingido.",
          );
        ensure(
          !s.challenges.some(
            (c) =>
              !terminal.has(effectiveStatus(c, timestamp)) &&
              involves(c, p._id, s.players) &&
              involves(c, d._id, s.players),
          ),
          "Já existe um desafio entre estes jogadores.",
        );
      }
      if (titleFight)
        ensure(
          s.champions.some(
            (c) =>
              c.divisionId === p.divisionId &&
              teamMembers(s.players, d._id).some((m) => m._id === c.playerId) &&
              !c.until,
          ),
          "O defensor não é o campeão atual.",
        );
      const c: Challenge = {
        origin: {
          kind:
            actor.userId === "system:weekly-matchmaking"
              ? "rules"
              : cmd.type === "admin.challenge.create"
                ? "admin"
                : "player",
          actorUserId: actor.userId,
          createdAt: now,
        },
        _id: uid(),
        number: Math.max(0, ...s.challenges.map((c) => c.number)) + 1,
        seasonId: currentSeason._id,
        divisionId: p.divisionId,
        challengerId: p._id,
        defenderId: d._id,
        challengerTeam: teamMembers(s.players, p._id).map((member) => ({
          playerId: member._id,
          name: member.name,
        })),
        defenderTeam: teamMembers(s.players, d._id).map((member) => ({
          playerId: member._id,
          name: member.name,
        })),
        challengerPosition: teamPosition(s.players, p._id),
        positionSnapshotModel: "team",
        effectiveChallengeDistance: Math.max(
          challengeDistance(s, p.divisionId),
          teamPosition(s.players, p._id) - teamPosition(s.players, d._id),
        ),
        challengerTeamId: teamMembers(s.players, p._id)
          .map((m) => m._id)
          .sort()
          .join(":"),
        defenderTeamId: teamMembers(s.players, d._id)
          .map((m) => m._id)
          .sort()
          .join(":"),
        defenderPosition: teamPosition(s.players, d._id),
        status: "pending",
        createdAt: now,
        respondBy: new Date(
          timestamp + rules.acceptHours * 3600000,
        ).toISOString(),
        scheduleBy: new Date(
          timestamp + rules.scheduleDays * 86400000,
        ).toISOString(),
        playBy: new Date(
          Math.min(
            timestamp + rules.playDays * 86400000,
            Date.parse(currentSeason.end + "T23:59:59Z"),
          ),
        ).toISOString(),
        durationMinutes: rules.matchMinutes,
        titleFight,
        ...(window
          ? { weekStart: window.weekStart, deferredUntil: window.deferredUntil }
          : {}),
      };
      if (window) {
        c.playBy = new Date(
          Math.min(
            Date.parse(window.playBy),
            Date.parse(currentSeason.end + "T23:59:59Z"),
          ),
        ).toISOString();
        c.scheduleBy = c.playBy;
      }
      if (cmd.initialSlots) {
        const seen = new Set<string>();
        for (const slot of cmd.initialSlots) {
          ensure(
            !seen.has(slot.start),
            "Os horários propostos devem ser diferentes.",
          );
          seen.add(slot.start);
          ensure(
            Date.parse(slot.start) > timestamp &&
              Date.parse(slot.end) - Date.parse(slot.start) >=
                c.durationMinutes * 60000 &&
              Date.parse(slot.end) <= playLimit(s, c),
            "Cada opção deve ser futura, permitir o jogo completo e respeitar o prazo.",
          );
          ensure(
            !s.exceptions.some(
              (x) =>
                x.playerId === p._id &&
                x.from <= lisbonDay(Date.parse(slot.end) - 1) &&
                x.to >= lisbonDay(Date.parse(slot.start)),
            ),
            "Uma proposta coincide com uma exceção de disponibilidade.",
          );
          ensure(
            !s.matches.some(
              (m) =>
                overlaps(slot.start, slot.end, m.start, m.end) &&
                s.challenges.some(
                  (x) =>
                    x._id === m.challengeId &&
                    involves(x, p._id, s.players) &&
                    !["cancelled", "expired", "refused"].includes(x.status),
                ),
            ),
            "Uma proposta coincide com outro jogo do atacante.",
          );
        }
      }
      if (
        rules.weeklyCompetition &&
        (rules.weeklyMandatoryChallenges ||
          (manual && cmd.type === "admin.challenge.create"))
      ) {
        // Include the candidate only in the priority projection until all guards pass.
        const priority = weeklyChallengePriority(
          { ...s, challenges: [...s.challenges, c] },
          c,
          timestamp,
        );
        ensure(
          priority.eligible,
          "Existe um desafio anterior com prioridade. A organização tem de resolver a fila antes de atribuir outro adversário.",
          409,
        );
        c.status = "accepted";
        c.mandatoryAssignment = true;
        c.weeklyPriorityWinner = true;
        c.weeklyPriorityReason = priority.reason;
        c.scheduleBy = c.playBy;
      }
      if (mandatoryPair) {
        c.mandatoryAssignment = true;
        mandatoryPair.challengeId = c._id;
        delete mandatoryPair.mandatoryPendingUntil;
        const plan = s.weeklyRounds.find((r) => r.weekStart === requestedWeek)!
          .manualMatchups![p.divisionId];
        plan.version += 1;
      }
      s.challenges.push(c);
      if (c.mandatoryAssignment && c.status === "accepted")
        closeIncompatibleQueue(c);
      if (cmd.initialSlots)
        s.slots.push(
          ...cmd.initialSlots.map((slot) => ({
            _id: uid(),
            challengeId: c._id,
            playerId: p._id,
            offeredBy: actor.playerId,
            ...slot,
          })),
        );
      if (c.mandatoryAssignment && c.status === "accepted") {
        for (const pid of challengeParticipants(c, s.players))
          notify(
            pid,
            actor.userId === "system:weekly-matchmaking"
              ? "🥊 Adversário atribuído pela prioridade"
              : "🥊 Adversário da jornada definido",
            (actor.userId === "system:weekly-matchmaking"
              ? "Este confronto é necessário para permitir o máximo de jogos após os desafios prioritários. "
              : "") +
              "O desafio é obrigatório. As duas duplas devem combinar o horário; não é necessário aceitar ou recusar o adversário. O clube confirma a marcação conforme as regras.",
            c._id,
            `mandatory-challenge:${c._id}:${pid}`,
            { deliveryChannels: ["push"], kind: "challenge" },
          );
        notifyAdmins(
          "Confronto obrigatório atribuído",
          `Desafio #${c.number}: adversário definido, a aguardar combinação do horário.`,
          c._id,
        );
        log("challenge.automatically-assigned", {
          challengeId: c._id,
          priorityReason: c.weeklyPriorityReason,
        });
      } else {
        for (const member of c.defenderTeam ?? [{ playerId: d._id }])
          notify(
            member.playerId,
            `🥊 ${teamMembers(s.players, p._id)
              .map((m) => m.name)
              .join(" + ")} desafiou a tua dupla`,
            `Tens ${responseWindowText(c.createdAt, c.respondBy)} para aceitar ou recusar o desafio. Prazo: ${responseDeadlineText(c.respondBy)} (Portugal).`,
            c._id,
            `challenge-received:${c._id}:${member.playerId}`,
            { deliveryChannels: ["push"] },
          );
        for (const pid of challengeMemberIds(c, "attack", s.players))
          notify(
            pid,
            "🥊 A tua dupla enviou um desafio",
            `A tua dupla desafiou ${teamMembers(s.players, d._id)
              .map((m) => m.name)
              .join(
                " + ",
              )}. Aguarda resposta até ${responseDeadlineText(c.respondBy)} (Portugal).`,
            c._id,
            `challenge-sent:${c._id}:${pid}`,
            { deliveryChannels: ["push"] },
          );
        notifyAdmins(
          "Novo desafio",
          `${teamMembers(s.players, p._id)
            .map((m) => m.name)
            .join(" + ")} desafiou ${teamMembers(s.players, d._id)
            .map((m) => m.name)
            .join(" + ")}. Desafio #${c.number}.`,
          c._id,
        );
        if (cmd.type === "admin.challenge.create")
          notify(
            p._id,
            "Ataque atribuído pelo administrador",
            `Vais desafiar ${d.name}.`,
            c._id,
          );
      }
      log(
        cmd.type === "admin.challenge.create"
          ? "admin.challenge.created"
          : "challenge.created",
        {
          challengeId: c._id,
          challengerId: p._id,
          defenderId: d._id,
          initialSlots: cmd.initialSlots,
        },
      );
      if (
        c.mandatoryAssignment &&
        c.status === "accepted" &&
        dynamicWeeklyEnabled(s)
      ) {
        const plan = dynamicWeeklyPlan(s, c.divisionId, c.weekStart!);
        const finalPlan = refreshDynamicRoles(
          c.divisionId,
          c.weekStart!,
          c._id,
        );
        const activeTeams = finalPlan.teams.filter((t) =>
          t.members.every(
            (m) =>
              m.status === "active" &&
              !m.awaitingApproval &&
              !m.registrationRejectedAt,
          ),
        ).length;
        if (finalPlan.maximumMatches * 2 < activeTeams)
          notifyAdmins(
            "Jornada com duplas sem adversário",
            `Após preservar o desafio prioritário #${c.number}, as regras permitem no máximo ${finalPlan.maximumMatches} jogos para ${activeTeams} duplas. Revê as ausências e as opções disponíveis.`,
            c._id,
            `dynamic-partial:${c.weekStart}:${c.divisionId}:${finalPlan.maximumMatches}`,
          );
        log("week.dynamic-roles.updated", {
          weekStart: c.weekStart,
          divisionId: c.divisionId,
          triggerChallengeId: c._id,
          maximumMatches: plan.maximumMatches,
        });
      }
      if (c.mandatoryAssignment && c.status === "accepted" && c.weekStart) {
        if (
          weeklyPublishedAt(
            s.weeklyRounds.find((r) => r.weekStart === c.weekStart),
            c.divisionId,
          )
        )
          synchronizeWeeklyRoles(
            s,
            c.weekStart,
            actor.userId,
            timestamp,
            c.divisionId,
          );
        refreshGeneratedWeeklyDrafts(s, timestamp);
      }
      return { id: c._id };
    }
    case "admin.challenge.assign": {
      const c = challenge(cmd.challengeId),
        attacker = player(cmd.challengerId),
        defender = player(cmd.defenderId);
      ensure(
        !c.courtPayments?.some((entry) => entry.paid),
        "Revê os pagamentos do campo antes de alterar os participantes.",
      );
      ensure(
        ["pending", "accepted"].includes(c.status) &&
          effectiveStatus(c, timestamp) !== "expired",
        "Só é possível atribuir papéis antes da marcação.",
      );
      ensure(
        !c.titleFight,
        "Mantém os participantes do Title Fight ou cancela e cria um novo combate.",
      );
      ensure(
        attacker._id !== defender._id &&
          attacker.divisionId === defender.divisionId &&
          attacker.divisionId === c.divisionId,
        "Escolhe jogadores diferentes da divisão do desafio.",
      );
      ensure(
        attacker.status === "active" && defender.status === "active",
        "Os jogadores devem estar ativos.",
      );
      const attackerRank = teamPosition(s.players, attacker._id),
        defenderRank = teamPosition(s.players, defender._id);
      const adaptive = dynamicWeeklyEnabled(s);
      ensure(
        attackerRank > defenderRank &&
          (adaptive ||
            attackerRank - defenderRank <= challengeDistance(s, c.divisionId)),
        "Adversário fora do limite de posições.",
      );
      ensure(
        adaptive ||
          defenderRank !== 1 ||
          attackerRank <= rules.titleMaxPosition,
        "Posição fora das regras do jogo do título.",
      );
      const weekly = weeklyReason(
        s,
        attacker,
        defender,
        timestamp,
        c._id,
        true,
        c.weekStart,
        adminMatchmakingEnabled(s, c.divisionId, c.weekStart),
      );
      ensure(!weekly, weekly ?? "Papéis semanais inválidos.");
      ensure(
        c.challengerId !== attacker._id || c.defenderId !== defender._id,
        "Os papéis já estão atribuídos.",
      );
      for (const p of [attacker, defender])
        ensure(
          rules.weeklyCompetition ||
            limitChallenges(s, p, timestamp).filter((x) => x._id !== c._id)
              .length < rules.maxActiveChallenges,
          "Limite de desafios simultâneos atingido.",
        );
      ensure(
        !s.challenges.some(
          (x) =>
            x._id !== c._id &&
            !terminal.has(effectiveStatus(x, timestamp)) &&
            involves(x, attacker._id, s.players) &&
            involves(x, defender._id, s.players),
        ),
        "Já existe outro desafio entre estes jogadores.",
      );
      const before = { challengerId: c.challengerId, defenderId: c.defenderId };
      const priorParticipants = challengeParticipants(c, s.players);
      for (const message of s.messages.filter((m) => m.challengeId === c._id))
        message.audienceIds ??= priorParticipants;
      c.challengerId = attacker._id;
      c.defenderId = defender._id;
      c.challengerTeam = teamMembers(s.players, attacker._id).map((member) => ({
        playerId: member._id,
        name: member.name,
      }));
      c.defenderTeam = teamMembers(s.players, defender._id).map((member) => ({
        playerId: member._id,
        name: member.name,
      }));
      c.challengerTeamId = challengeTeamKey(c, "attack", s.players);
      c.defenderTeamId = challengeTeamKey(c, "defense", s.players);
      c.challengerPosition = teamPosition(s.players, attacker._id);
      c.positionSnapshotModel = "team";
      c.defenderPosition = teamPosition(s.players, defender._id);
      // A mandatory weekly game stays assigned; only optional challenges need a new acceptance.
      const mandatory =
        (!!c.mandatoryAssignment ||
          adminMatchmakingEnabled(s, c.divisionId, c.weekStart)) &&
        !!c.weekStart;
      if (mandatory) c.mandatoryAssignment = true;
      c.status = mandatory ? "accepted" : "pending";
      c.respondBy = new Date(
        timestamp + rules.acceptHours * 3600000,
      ).toISOString();
      // Consent and proposed windows belonged to the former assignment. Messages remain in the audit/history.
      s.slots = s.slots.filter((x) => x.challengeId !== c._id);
      for (const pid of new Set([
        ...priorParticipants,
        ...challengeParticipants(c, s.players),
      ]))
        notify(
          pid,
          "Ataque e defesa atualizados",
          mandatory
            ? `${attacker.name} ataca · ${defender.name} defende. Combinem o horário do jogo.`
            : `${attacker.name} ataca · ${defender.name} defende. É necessária uma nova aceitação.`,
          c._id,
        );
      log("admin.challenge.assigned", {
        challengeId: c._id,
        before,
        after: { challengerId: c.challengerId, defenderId: c.defenderId },
      });
      if (mandatory && !c.competitionRoundId && dynamicWeeklyEnabled(s))
        refreshDynamicRoles(c.divisionId, c.weekStart!, c._id);
      if (mandatory) {
        if (
          weeklyPublishedAt(
            s.weeklyRounds.find((r) => r.weekStart === c.weekStart),
            c.divisionId,
          )
        )
          synchronizeWeeklyRoles(
            s,
            c.weekStart!,
            actor.userId,
            timestamp,
            c.divisionId,
          );
        refreshGeneratedWeeklyDrafts(s, timestamp);
      }
      break;
    }
    case "admin.content.save": {
      if (cmd.expectedContentVersion !== undefined)
        ensure(
          cmd.expectedContentVersion === (rules.contentVersion ?? 0),
          "O conteúdo foi alterado por outro administrador. Reabre o editor antes de guardar.",
          409,
        );
      for (const prize of cmd.prizes ?? [])
        ensure(
          !prize.sponsorId ||
            s.sponsors?.some((sponsor) => sponsor._id === prize.sponsorId),
          "Patrocinador do prémio inválido.",
        );
      ensure(
        cmd.rulesText !== undefined || cmd.prizes !== undefined,
        "Indica o conteúdo a publicar.",
      );
      for (const prize of cmd.prizes ?? [])
        ensure(
          !prize.divisionId ||
            s.divisions.some((d) => d._id === prize.divisionId),
          "Divisão do prémio inválida.",
        );
      if (cmd.rulesText !== undefined) rules.rulesText = cmd.rulesText;
      if (cmd.prizes !== undefined) rules.prizes = cmd.prizes;
      rules.contentVersion = (rules.contentVersion ?? 0) + 1;
      log("league.content.updated", cmd);
      break;
    }
    case "challenge.respond": {
      const c = challenge(cmd.challengeId);
      ensure(
        challengeSide(c, actor.playerId, s.players) === "defense" || admin,
        "Só o defensor pode responder.",
        403,
      );
      ensure(
        c.status === "pending" && effectiveStatus(c, timestamp) !== "expired",
        "O desafio já não está pendente.",
      );
      season();
      if (rules.weeklyCompetition) {
        const roleError = weeklyReason(
          s,
          player(c.challengerId),
          player(c.defenderId),
          timestamp,
          c._id,
        );
        ensure(!roleError, roleError ?? "Papéis da jornada inválidos.");
        const priority = weeklyChallengePriority(s, c, timestamp);
        ensure(
          priority.eligible,
          "Existe outro desafio com prioridade. Aguarda decisão administrativa.",
        );
        if (cmd.accept) {
          c.weeklyPriorityWinner = true;
          c.weeklyPriorityReason = priority.reason;
        }
      }
      if (cmd.accept) {
        c.status = "accepted";
        c.playBy = c.scheduleBy = new Date(playLimit(s, c)).toISOString();
        for (const pid of challengeParticipants(c, s.players))
          notify(
            pid,
            "Desafio aceite ⚔️",
            "Indica a tua disponibilidade para marcar o jogo.",
            c._id,
          );
        notifyAdmins(
          "Desafio aceite",
          `O desafio #${c.number} foi aceite. Os jogadores vão escolher o horário.`,
          c._id,
        );
        if (cmd.selectedStart) {
          const end = new Date(
            Date.parse(cmd.selectedStart) + c.durationMinutes * 60000,
          ).toISOString();
          ensure(
            s.slots.some(
              (x) =>
                x.challengeId === c._id &&
                x.playerId === c.challengerId &&
                Date.parse(x.start) <= Date.parse(cmd.selectedStart!) &&
                Date.parse(x.end) >= Date.parse(end),
            ),
            "Escolhe um dos horários propostos pelo atacante.",
          );
          s.slots.push({
            _id: uid(),
            challengeId: c._id,
            playerId: c.defenderId,
            offeredBy: actor.playerId,
            start: cmd.selectedStart,
            end,
          });
          const source = s.slots.find(
            (x) =>
              x.challengeId === c._id &&
              x.playerId === c.challengerId &&
              x.start === cmd.selectedStart,
          );
          proposeTime(
            c,
            cmd.selectedStart,
            undefined,
            c.durationMinutes,
            false,
            source &&
              challengeSide(
                c,
                source.offeredBy ?? source.playerId,
                s.players,
              ) === challengeSide(c, source.playerId, s.players)
              ? source.playerId
              : undefined,
          );
        }
      } else {
        ensure(
          canRefuse(s, c, timestamp),
          "Só podes recusar se já tens outro desafio aceite ou ativo.",
        );
        ensure(
          cmd.reason &&
            [
              "Outro desafio ativo",
              "Lesão",
              "Indisponibilidade",
              "Viagem",
              "Outro",
            ].includes(cmd.reason),
          "Indica um motivo válido.",
        );
        if (cmd.reason === "Outro")
          ensure(
            cmd.note && cmd.note.trim().length >= 3,
            "Explica o motivo da recusa.",
          );
        c.refusalReason = cmd.reason;
        c.refusalNote = cmd.note;
        c.status = "refused";
        notifyTeam(
          c.challengerId,
          "Desafio recusado",
          `${player(c.defenderId).name}: ${cmd.reason}`,
          c._id,
        );
        notifyAdmins(
          "Desafio recusado",
          `${player(c.defenderId).name}: ${cmd.reason}`,
          c._id,
        );
        if (rules.refusalRule === "forfeit" && cmd.reason !== "Lesão")
          applyResult(c, c.challengerId, "Falta de comparência / recusa");
      }
      if (cmd.accept) closeIncompatibleQueue(c);
      log("challenge.responded", {
        challengeId: c._id,
        accept: cmd.accept,
        reason: cmd.reason,
      });
      if (rules.weeklyCompetition && c.status === "accepted")
        c.scheduleBy = c.playBy;
      break;
    }
    case "challenge.cancel": {
      const c = challenge(cmd.challengeId);
      participant(c);
      ensure(!terminal.has(c.status), "Desafio já encerrado.");
      ensure(
        admin ||
          (!c.mandatoryAssignment && rules.cancellationRule === "participants"),
        "Só o administrador pode cancelar desafios.",
      );
      c.status = "cancelled";
      for (const pid of challengeParticipants(c, s.players))
        notify(pid, "Desafio cancelado", cmd.note, c._id);
      notifyAdmins(
        "Desafio cancelado",
        `O desafio #${c.number} foi cancelado. ${cmd.note}`,
        c._id,
      );
      log("challenge.cancelled", { challengeId: c._id, note: cmd.note });
      // A freed weekly slot can change the best plan; notify teams whose role changes.
      if (
        c.weekStart &&
        !c.competitionRoundId &&
        dynamicWeeklyEnabled(s) &&
        weeklyPublishedAt(
          s.weeklyRounds.find((r) => r.weekStart === c.weekStart),
          c.divisionId,
        )
      )
        refreshDynamicRoles(c.divisionId, c.weekStart, c._id);
      break;
    }
    case "slot.add": {
      const c = challenge(cmd.challengeId);
      const requestedPlayerId = cmd.playerId ?? actor.playerId;
      const side = challengeSide(c, actor.playerId, s.players);
      const playerId =
        challengeRepresentative(c, requestedPlayerId, s.players) ??
        requestedPlayerId;
      ensure(
        (side && challengeSide(c, requestedPlayerId, s.players) === side) ||
          admin,
        "Só podes propor a tua disponibilidade.",
        403,
      );
      ensure(
        involves(c, playerId, s.players),
        "Só podes propor a tua disponibilidade.",
        403,
      );
      ensure(
        (c.status === "accepted" ||
          (c.status === "pending" && playerId === c.challengerId)) &&
          effectiveStatus(c, timestamp) !== "expired",
        "Desafio fora do prazo de marcação.",
      );
      ensure(
        Date.parse(cmd.start) > timestamp &&
          Date.parse(cmd.end) > Date.parse(cmd.start) &&
          Date.parse(cmd.end) <= playLimit(s, c),
        "Horário inválido ou fora do prazo.",
      );
      ensure(
        Date.parse(cmd.end) - Date.parse(cmd.start) >=
          c.durationMinutes * 60000,
        "A janela deve permitir a duração completa do jogo.",
      );
      ensure(
        !s.exceptions.some(
          (x) =>
            challengeMemberIds(
              c,
              playerId === c.challengerId ? "attack" : "defense",
              s.players,
            ).includes(x.playerId) &&
            x.from <= lisbonDay(Date.parse(cmd.end) - 1) &&
            x.to >= lisbonDay(Date.parse(cmd.start)),
        ),
        "Tens uma exceção de disponibilidade nessa data.",
      );
      s.slots.push({
        _id: uid(),
        challengeId: c._id,
        playerId,
        offeredBy: actor.playerId,
        start: cmd.start,
        end: cmd.end,
      });
      notifyTeam(
        playerId === c.challengerId ? c.defenderId : c.challengerId,
        "Nova disponibilidade",
        "O adversário propôs um horário. Consulta as opções compatíveis.",
        c._id,
      );
      if (admin)
        log("admin.availability.proposed", {
          challengeId: c._id,
          playerId,
          start: cmd.start,
          end: cmd.end,
        });
      break;
    }
    case "slot.delete": {
      const slot = s.slots.find((x) => x._id === cmd.slotId);
      ensure(slot, "Horário não encontrado.", 404);
      const slotChallenge = challenge(slot.challengeId);
      ensure(
        (challengeSide(slotChallenge, slot.playerId, s.players) &&
          challengeSide(slotChallenge, slot.playerId, s.players) ===
            challengeSide(slotChallenge, actor.playerId, s.players)) ||
          admin,
        "Sem permissão.",
        403,
      );
      ensure(
        ["pending", "accepted"].includes(challenge(slot.challengeId).status),
        "Jogo já marcado.",
      );
      s.slots = s.slots.filter((x) => x._id !== slot._id);
      if (admin)
        log("admin.availability.removed", {
          challengeId: slot.challengeId,
          slotId: slot._id,
        });
      break;
    }
    case "match.schedule": {
      const c = challenge(cmd.challengeId);
      participant(c);
      ensure(effectiveStatus(c, timestamp) !== "expired", "Prazo expirado.");
      season();
      proposeTime(c, cmd.start, cmd.courtId, c.durationMinutes, false);
      break;
    }
    case "match.accept_slot": {
      const c = challenge(cmd.challengeId),
        slot = s.slots.find(
          (x) => x._id === cmd.slotId && x.challengeId === c._id,
        );
      ensure(
        involves(c, actor.playerId, s.players),
        "Só os jogadores podem aceitar um horário.",
        403,
      );
      ensure(
        slot &&
          challengeSide(c, slot.playerId, s.players) !==
            challengeSide(c, actor.playerId, s.players),
        "Escolhe uma proposta do adversário.",
      );
      ensure(
        ["pending", "accepted"].includes(c.status) &&
          effectiveStatus(c, timestamp) !== "expired",
        "Não é possível aceitar este horário agora.",
      );
      if (c.status === "pending") {
        ensure(
          challengeSide(c, actor.playerId, s.players) === "defense",
          "Só o defensor pode aceitar o desafio.",
          403,
        );
        if (rules.weeklyCompetition) {
          const roleError = weeklyReason(
            s,
            player(c.challengerId),
            player(c.defenderId),
            timestamp,
            c._id,
          );
          ensure(!roleError, roleError ?? "Papéis da jornada inválidos.");
          const priority = weeklyChallengePriority(s, c, timestamp);
          ensure(
            priority.eligible,
            "Existe outro desafio com prioridade. Aguarda decisão administrativa.",
          );
          c.weeklyPriorityWinner = true;
          c.weeklyPriorityReason = priority.reason;
        }
        c.status = "accepted";
        c.playBy = c.scheduleBy = new Date(playLimit(s, c)).toISOString();
      }
      season();
      const end = new Date(
        Date.parse(slot.start) + c.durationMinutes * 60000,
      ).toISOString();
      s.slots.push({
        _id: uid(),
        challengeId: c._id,
        playerId: challengeRepresentative(c, actor.playerId, s.players)!,
        offeredBy: actor.playerId,
        start: slot.start,
        end,
      });
      proposeTime(
        c,
        slot.start,
        undefined,
        c.durationMinutes,
        false,
        challengeSide(c, slot.offeredBy ?? slot.playerId, s.players) ===
          challengeSide(c, slot.playerId, s.players)
          ? slot.playerId
          : undefined,
      );
      closeIncompatibleQueue(c);
      break;
    }
    case "match.confirm_time": {
      const c = challenge(cmd.challengeId);
      ensure(
        involves(c, actor.playerId, s.players),
        "Só os jogadores podem confirmar a sua presença.",
        403,
      );
      const proposal = currentProposal(c, cmd.proposalId);
      if (
        challengeSide(c, actor.playerId, s.players) === "attack"
          ? proposal.challengerConfirmed
          : proposal.defenderConfirmed
      )
        break;
      schedule(
        c,
        proposal.start,
        proposal.courtId,
        proposal.minutes,
        true,
        false,
      );
      if (challengeSide(c, actor.playerId, s.players) === "attack")
        proposal.challengerConfirmed = true;
      else proposal.defenderConfirmed = true;
      log("schedule.player.confirmed", {
        challengeId: c._id,
        proposalId: proposal._id,
        playerId: actor.playerId,
      });
      notifyTeam(
        challengeSide(c, actor.playerId, s.players) === "attack"
          ? c.defenderId
          : c.challengerId,
        "Adversário confirmou o horário",
        "Consulta as confirmações do jogo.",
        c._id,
      );
      completeProposal(c);
      break;
    }
    case "admin.match.approve": {
      const c = challenge(cmd.challengeId),
        proposal = currentProposal(c, cmd.proposalId);
      ensure(
        proposal.challengerConfirmed && proposal.defenderConfirmed,
        "O atacante e o defensor têm de aceitar o horário primeiro.",
      );
      proposal.courtId = cmd.courtId;
      proposal.clubConfirmed = true;
      completeProposal(c);
      log("schedule.club.confirmed", {
        challengeId: c._id,
        proposalId: proposal._id,
        courtId: cmd.courtId,
      });
      break;
    }
    case "admin.match.reject":
    case "match.reject_time": {
      const c = challenge(cmd.challengeId);
      if (cmd.type === "match.reject_time")
        ensure(
          involves(c, actor.playerId, s.players),
          "Só os participantes podem recusar o horário.",
          403,
        );
      const proposal = currentProposal(c, cmd.proposalId);
      c.status = proposal.previousStatus;
      delete c.scheduleProposal;
      for (const pid of challengeParticipants(c, s.players))
        notify(pid, "Horário não confirmado", cmd.note, c._id);
      notifyAdmins(
        "Horário não confirmado",
        `Desafio #${c.number}: ${cmd.note}`,
        c._id,
      );
      log(
        cmd.type === "admin.match.reject"
          ? "schedule.club.rejected"
          : "schedule.player.rejected",
        { challengeId: c._id, proposal, note: cmd.note },
      );
      break;
    }
    case "result.report": {
      const c = challenge(cmd.challengeId);
      ensure(
        involves(c, actor.playerId, s.players),
        "Só os jogadores podem registar o resultado.",
        403,
      );
      ensure(
        c.status === "scheduled" &&
          c.scheduledAt &&
          Date.parse(c.scheduledAt) + c.durationMinutes * 60000 <= timestamp,
        "Regista o resultado depois do jogo terminar.",
      );
      ensure(
        [c.challengerId, c.defenderId].includes(cmd.winnerId),
        "Vencedor inválido.",
      );
      const sets = cmd.setScores
        ? validateSetScores(
            cmd.setScores,
            c.challengerId,
            c.defenderId,
            cmd.winnerId,
          )
        : undefined;
      c.setScores = sets;
      c.status = "result_pending";
      c.winnerId = cmd.winnerId;
      c.reportedBy = actor.playerId;
      c.score = sets ? formatSetScores(sets) : cmd.score;
      notifyTeam(
        challengeSide(c, actor.playerId, s.players) === "attack"
          ? c.defenderId
          : c.challengerId,
        "Confirma o resultado do jogo",
        "Confirma ou contesta o resultado submetido.",
        c._id,
      );
      notifyAdmins(
        "Resultado submetido",
        `O desafio #${c.number} aguarda confirmação do resultado pelo adversário.`,
        c._id,
      );
      log("result.reported", { challengeId: c._id, winnerId: cmd.winnerId });
      break;
    }
    case "result.confirm": {
      const c = challenge(cmd.challengeId);
      ensure(c.status === "result_pending", "Não existe resultado pendente.");
      ensure(
        involves(c, actor.playerId, s.players) &&
          challengeSide(c, c.reportedBy ?? "", s.players) !==
            challengeSide(c, actor.playerId, s.players),
        "Só o adversário pode confirmar.",
        403,
      );
      applyResult(c, c.winnerId!, c.score ?? "", c.setScores);
      break;
    }
    case "result.dispute": {
      const c = challenge(cmd.challengeId);
      ensure(c.status === "result_pending", "Não existe resultado pendente.");
      ensure(
        involves(c, actor.playerId, s.players) &&
          challengeSide(c, c.reportedBy ?? "", s.players) !==
            challengeSide(c, actor.playerId, s.players),
        "Só o adversário pode contestar.",
        403,
      );
      c.status = "disputed";
      c.disputeNote = cmd.note;
      notifyAdmins("Resultado em disputa ⚠️", cmd.note, c._id);
      notify(c.reportedBy!, "Resultado contestado", cmd.note, c._id);
      log("result.disputed", { challengeId: c._id, note: cmd.note });
      break;
    }
    case "message.edit":
    case "message.delete": {
      const c = challenge(cmd.challengeId);
      participant(c);
      return editChatMessage(s, actor, s.messages, cmd, now);
    }
    case "message.send": {
      const c = challenge(cmd.challengeId);
      participant(c);
      const targets = chatMentionTargets(s, c),
        mentionIds = [...new Set(cmd.mentionIds)];
      const mentions = mentionIds.map((id) => {
        const target = targets.find((t) => t.playerId === id);
        ensure(
          target && cmd.text.includes(`@${target.name}`),
          "Só podes mencionar membros deste desafio ou administradores, escolhendo o nome na lista.",
        );
        return target;
      });
      const message = {
        _id: uid(),
        challengeId: c._id,
        playerId: actor.playerId,
        text: cmd.text,
        createdAt: now,
        ...(mentions.length ? { mentions } : {}),
      };
      s.messages.push(message);
      {
        const recipients = new Set(
          admin
            ? challengeParticipants(c, s.players)
            : challengeMemberIds(
                c,
                challengeSide(c, actor.playerId, s.players) === "attack"
                  ? "defense"
                  : "attack",
                s.players,
              ),
        );
        if (!admin)
          for (const a of s.chatAdministrators ?? [])
            recipients.add(a.playerId);
        for (const mention of mentions) recipients.add(mention.playerId);
        recipients.delete(actor.playerId);
        for (const playerId of recipients) {
          const mentioned = mentionIds.includes(playerId);
          notify(
            playerId,
            mentioned
              ? "💬 Foste mencionado no desafio"
              : admin
                ? "Mensagem do clube no desafio"
                : "Nova mensagem no desafio",
            `${player(actor.playerId).name}: ${cmd.text.slice(0, 180)}`,
            c._id,
            `chat-message:${message._id}:${playerId}`,
            {
              kind: "update",
              deliveryChannels: ["push"],
              chatMessageId: message._id,
            },
          );
        }
        if (!admin && !s.chatAdministrators)
          notifyAdmins(
            "Nova mensagem no desafio",
            cmd.text.slice(0, 120),
            c._id,
            undefined,
            {
              kind: "update",
              deliveryChannels: ["push"],
              chatMessageId: message._id,
            },
          );
        return { id: message._id };
      }
    }
    case "notifications.preferences": {
      const p = me();
      const phone = whatsappNumber(cmd.phone);
      ensure(
        !cmd.whatsapp || phone,
        "Indica um número WhatsApp com indicativo, por exemplo +351912345678.",
      );
      const samePhone = whatsappNumber(p.phone) === phone;
      p.phone = cmd.whatsapp ? phone! : cmd.phone;
      p.notificationPreferences = {
        email: cmd.email,
        whatsapp: cmd.whatsapp,
        whatsappConsentAt: cmd.whatsapp
          ? samePhone
            ? (p.notificationPreferences?.whatsappConsentAt ?? now)
            : now
          : undefined,
      };
      log("notifications.preferences", {
        playerId: p._id,
        email: cmd.email,
        whatsapp: cmd.whatsapp,
      });
      break;
    }
    case "profile.save": {
      ensure(
        cmd.partner === me().partner,
        "O parceiro é atribuído pelo administrador.",
      );
      const previousName = me().name;
      if (me().notificationPreferences?.whatsapp && me().phone !== cmd.phone) {
        me().notificationPreferences!.whatsapp = false;
        me().notificationPreferences!.whatsappConsentAt = undefined;
      }
      Object.assign(me(), {
        name: cmd.name,
        phone: cmd.phone,
        photo: cmd.photo,
        cardNickname: cmd.cardNickname ?? me().cardNickname,
        cardSlogan: cmd.cardSlogan ?? me().cardSlogan,
      });
      if (previousName !== cmd.name) {
        const changes = [];
        for (const other of s.players)
          if (
            other.partnerId === me()._id ||
            (!other.partnerId &&
              other.divisionId === me().divisionId &&
              other.partner === previousName &&
              s.players.filter(
                (row) =>
                  row._id !== me()._id &&
                  row.divisionId === me().divisionId &&
                  row.name === previousName,
              ).length === 0)
          ) {
            changes.push({
              playerId: other._id,
              before: other.partner,
              after: cmd.name,
            });
            other.partner = cmd.name;
          }
        if (changes.length) log("partners.renamed", { changes });
      }
      break;
    }
    case "availability.save": {
      for (const w of cmd.windows)
        ensure(w.start < w.end, "A hora final deve ser posterior à inicial.");
      s.availability = s.availability.filter(
        (x) => x.playerId !== actor.playerId,
      );
      s.availability.push(
        ...cmd.windows.map((w) => ({
          _id: uid(),
          playerId: actor.playerId,
          ...w,
        })),
      );
      break;
    }
    case "exception.add": {
      const target = cmd.playerId ? player(cmd.playerId) : me();
      ensure(
        target._id === actor.playerId || admin,
        "Só o administrador pode gerir as férias de outro jogador.",
        403,
      );
      ensure(cmd.from <= cmd.to, "Intervalo de datas inválido.");
      if (cmd.vacation) {
        ensure(
          target.status === "active",
          "Só jogadores ativos podem registar férias.",
        );
        ensure(
          !s.matches.some(
            (m) =>
              s.challenges.some(
                (c) =>
                  c._id === m.challengeId &&
                  involves(c, target._id, s.players) &&
                  !terminal.has(c.status),
              ) &&
              clubDay(m.start) <= cmd.to &&
              clubDay(Date.parse(m.end) - 1) >= cmd.from,
          ),
          "Já tens um jogo confirmado durante as férias. Pede ao clube para o alterar primeiro.",
        );
      }
      s.exceptions.push({
        _id: uid(),
        playerId: target._id,
        from: cmd.from,
        to: cmd.to,
        note: cmd.note,
        vacation: cmd.vacation,
      });
      if (cmd.vacation && rules.weeklyCompetition)
        for (const c of s.challenges.filter(
          (c) =>
            involves(c, target._id, s.players) &&
            !c.competitionRoundId &&
            !terminal.has(c.status) &&
            !c.scheduledAt,
        )) {
          const window = weeklyWindow(
            s,
            [c.challengerId, c.defenderId],
            timestamp,
            c.weekStart,
          );
          if (window.deferredUntil) {
            c.deferredUntil = window.deferredUntil;
            c.playBy = window.playBy;
            c.scheduleBy = window.playBy;
            if (c.scheduleProposal) {
              c.status = c.scheduleProposal.previousStatus;
              delete c.scheduleProposal;
            }
            notifyAdmins(
              "Desafio adiado por férias",
              `Desafio #${c.number}: jogar a partir de ${window.deferredUntil}.`,
              c._id,
            );
          }
        }
      if (admin && target._id !== actor.playerId && cmd.vacation)
        notify(
          target._id,
          "Férias registadas pelo clube",
          `A tua posição fica congelada de ${cmd.from} a ${cmd.to}. Os desafios podem ser jogados após o regresso.`,
        );
      log("availability.exception.added", {
        playerId: target._id,
        from: cmd.from,
        to: cmd.to,
        vacation: cmd.vacation,
      });
      break;
    }
    case "exception.delete": {
      const e = s.exceptions.find((x) => x._id === cmd.exceptionId);
      ensure(
        e && (e.playerId === actor.playerId || admin),
        "Sem permissão.",
        403,
      );
      s.exceptions = s.exceptions.filter((x) => x._id !== cmd.exceptionId);
      if (e.vacation && rules.weeklyCompetition)
        for (const c of s.challenges.filter(
          (c) =>
            involves(c, e.playerId, s.players) &&
            c.deferredUntil &&
            !terminal.has(c.status) &&
            !c.scheduledAt,
        )) {
          const window = weeklyWindow(
            s,
            [c.challengerId, c.defenderId],
            timestamp,
            c.weekStart,
          );
          c.deferredUntil = window.deferredUntil ?? clubDay(timestamp);
          c.playBy = window.playBy;
          c.scheduleBy = window.playBy;
        }
      log("availability.exception.deleted", {
        playerId: e.playerId,
        exceptionId: e._id,
        vacation: !!e.vacation,
        from: e.from,
        to: e.to,
      });
      if (admin && e.playerId !== actor.playerId && e.vacation)
        notify(
          e.playerId,
          "Férias atualizadas pelo clube",
          "O clube removeu um período de férias. Consulta o teu perfil para verificar as datas em vigor.",
        );
      break;
    }
    case "notifications.read": {
      for (const n of s.notifications)
        if (
          (n.playerId === actor.playerId ||
            (admin && n.playerId === "__admins__")) &&
          (!cmd.notificationId || n._id === cmd.notificationId) &&
          (!cmd.challengeId ||
            (n.challengeId === cmd.challengeId &&
              !!n.chatMessageId &&
              !n.bettingNotice))
        )
          n.read = true;
      break;
    }
    case "admin.payment.set": {
      const p = player(cmd.playerId);
      let previous;
      if (cmd.kind === "membership") {
        ensure(
          !p.awaitingApproval &&
            !p.registrationRejectedAt &&
            p.status !== "removed",
          "Só podes registar quotas de jogadores aprovados.",
        );
        previous = p.membershipPayment;
        if ((previous?.paid ?? false) === cmd.paid) break;
        p.membershipPayment = {
          paid: cmd.paid,
          updatedAt: now,
          updatedBy: actor.userId,
        };
      } else {
        const c = challenge(cmd.challengeId);
        ensure(
          [
            "schedule_pending",
            "scheduled",
            "result_pending",
            "disputed",
            "completed",
          ].includes(c.status),
          "Escolhe um jogo com horário proposto ou já marcado.",
        );
        ensure(
          courtPaymentPlayers(s, c).some((member) => member.playerId === p._id),
          "Este jogador não participa neste jogo.",
        );
        previous = c.courtPayments?.find((entry) => entry.playerId === p._id);
        if ((previous?.paid ?? false) === cmd.paid) break;
        c.courtPayments = [
          ...(c.courtPayments ?? []).filter(
            (entry) => entry.playerId !== p._id,
          ),
          {
            playerId: p._id,
            paid: cmd.paid,
            updatedAt: now,
            updatedBy: actor.userId,
          },
        ];
      }
      log("payment.updated", {
        kind: cmd.kind,
        playerId: p._id,
        ...("challengeId" in cmd ? { challengeId: cmd.challengeId } : {}),
        previousPaid: previous?.paid ?? false,
        paid: cmd.paid,
      });
      break;
    }
    case "admin.player.delete": {
      const p = player(cmd.playerId);
      ensure(
        p._id !== actor.playerId && p.userId !== actor.userId,
        "Não podes eliminar a tua própria conta.",
        403,
      );
      const referencesPlayer = (row: { playerId: string }) =>
        row.playerId === p._id;
      const referencesTeam = (teamId: string) =>
        teamId.split(":").includes(p._id);
      const hasCompetitionHistory =
        (s.adminTestChallenges ?? []).some((c) =>
          [c.attackerId, c.defenderId].includes(p._id),
        ) ||
        (s.placementEvents ?? []).some((e) =>
          e.teams.some((t) =>
            t.members.some((m) => m.playerId === cmd.playerId),
          ),
        ) ||
        (s.gamificationProfiles ?? []).some(referencesPlayer) ||
        (s.coinEntries ?? []).some(referencesPlayer) ||
        (s.clubPhotoUnlocks ?? []).some(referencesPlayer) ||
        (s.matchVotes ?? []).some(referencesPlayer) ||
        (s.matchDiscussionMessages ?? []).some(
          (message) =>
            referencesPlayer(message) ||
            message.mentions?.some(referencesPlayer),
        ) ||
        (s.competitionSchedules ?? []).some((schedule) =>
          schedule.snapshot.some((team) => team.members.some(referencesPlayer)),
        ) ||
        (s.competitionChallenges ?? []).some(
          (c) => referencesTeam(c.attackerId) || referencesTeam(c.defenderId),
        ) ||
        (s.competitionAbsences ?? []).some((absence) =>
          referencesTeam(absence.teamId),
        ) ||
        (s.competitionRecoveries ?? []).some((recovery) =>
          recovery.teamIds.some(referencesTeam),
        ) ||
        (s.predictions ?? []).some(
          (prediction) =>
            prediction.playerId === p._id ||
            (!!p.userId && prediction.userId === p.userId),
        ) ||
        s.challenges.some(
          (c) =>
            c.challengerId === p._id ||
            c.defenderId === p._id ||
            c.winnerId === p._id ||
            c.reportedBy === p._id ||
            c.scheduleProposal?.proposedBy === p._id ||
            c.challengerTeam?.some(referencesPlayer) ||
            c.defenderTeam?.some(referencesPlayer) ||
            c.courtPayments?.some(referencesPlayer),
        ) ||
        s.results.some(
          (result) =>
            result.winnerId === p._id ||
            result.loserId === p._id ||
            result.championsBefore?.some(referencesPlayer) ||
            result.championsAfter?.some(referencesPlayer),
        ) ||
        s.champions.some(referencesPlayer) ||
        s.messages.some(referencesPlayer) ||
        s.seasons.some((season) =>
          season.archivedRankings?.some((member) => member._id === p._id),
        );
      ensure(
        !hasCompetitionHistory,
        "Este jogador tem histórico de competição. Usa Remover jogador para preservar os jogos e os registos.",
        409,
      );
      ensure(
        !frozenRanking(s, p._id, timestamp),
        "A posição deste jogador está congelada durante as férias.",
      );
      const before = { ...p };
      pair(p);
      const oldPosition = p.position;
      p.position = 0;
      history(p, oldPosition, "Jogador eliminado");
      s.players = s.players.filter((member) => member._id !== p._id);
      s.availability = s.availability.filter((row) => row.playerId !== p._id);
      s.exceptions = s.exceptions.filter((row) => row.playerId !== p._id);
      s.slots = s.slots.filter((row) => row.playerId !== p._id);
      s.notifications = s.notifications.filter((row) => row.playerId !== p._id);
      for (const round of s.weeklyRounds)
        round.assignments = round.assignments.filter(
          (row) => row.playerId !== p._id,
        );
      if (p.divisionId) compact(p.divisionId, "Eliminação de jogador");
      log("player.deleted", {
        playerId: p._id,
        before,
        accountDeleted: !!p.userId,
      });
      return { deletedPlayerId: p._id };
    }
    case "admin.spectator.save": {
      const { type, playerId, ...data } = cmd;
      const existing = playerId ? player(playerId) : undefined;
      ensure(
        !existing?.userId || data.email,
        "Um perfil com conta precisa de um email.",
      );
      ensure(
        !data.email ||
          !s.players.some(
            (p) => p._id !== playerId && normalizeEmail(p.email) === data.email,
          ),
        EMAIL_IN_USE,
        409,
      );
      const before = existing ? { ...existing } : null;
      if (existing && !existing.spectator) {
        const affected = teamMembers(s.players, existing._id);
        ensure(
          affected.every(
            (p) =>
              activeChallenges(s, p._id, timestamp).length === 0 &&
              !frozenRanking(s, p._id, timestamp),
          ),
          "Resolve os desafios e o congelamento da dupla antes de mudar para espetador.",
        );
        ensure(
          !managedRoundOpen(s, existing.divisionId),
          "Fecha a jornada oficial antes de alterar a dupla.",
        );
        pair(existing, undefined, before!, "");
      }
      let p = existing;
      if (!p) {
        p = {
          _id: uid(),
          ...data,
          number: Math.max(0, ...s.players.map((p) => p.number)) + 1,
          divisionId: "",
          position: 0,
          previousPosition: 0,
          partner: "",
          wins: 0,
          losses: 0,
          challengesWon: 0,
          challengesLost: 0,
          createdAt: now,
        };
        s.players.push(p);
      }
      if (p.phone !== data.phone && p.notificationPreferences) {
        p.notificationPreferences.whatsapp = false;
        delete p.notificationPreferences.whatsappConsentAt;
      }
      Object.assign(p, data, {
        spectator: true,
        divisionId: "",
        position: 0,
        previousPosition: 0,
        partner: "",
        partnerId: undefined,
        awaitingApproval: false,
        registrationRejectedAt: undefined,
      });
      if (before && !before.spectator) {
        history(
          p,
          before.position,
          "Alterado para espetador",
          undefined,
          before.divisionId,
        );
        compact(before.divisionId, "Saída de jogador para modo espetador");
        s.availability = s.availability.filter((w) => w.playerId !== p!._id);
        s.exceptions = s.exceptions.filter((w) => w.playerId !== p!._id);
      }
      log("player.spectator.saved", { before, after: p });
      return { id: p._id };
    }
    case "admin.player.save": {
      const {
        type,
        playerId,
        teamPosition: requestedTeamPosition,
        leagueType: requestedLeagueType,
        ...data
      } = cmd;
      const existing = playerId ? player(playerId) : undefined;
      let leagueType =
        requestedLeagueType === undefined
          ? (existing?.leagueType ?? null)
          : requestedLeagueType === "both" || requestedLeagueType === null
            ? null
            : requestedLeagueType;
      const assigningDivision =
        !!existing && !existing.divisionId && !!data.divisionId;
      ensure(
        !existing ||
          requestedTeamPosition !== undefined ||
          teamMembers(s.players, existing._id).length < 2 ||
          data.position === existing.position,
        "A posição pertence à dupla. Altera a posição da equipa, não a de um parceiro isolado.",
      );
      ensure(
        !existing?.userId || data.email,
        "Um jogador com conta precisa de um email.",
      );
      ensure(
        s.divisions.some((d) => d._id === data.divisionId),
        "Divisão inválida.",
      );
      ensure(
        !data.email ||
          !s.players.some(
            (p) => p._id !== playerId && normalizeEmail(p.email) === data.email,
          ),
        EMAIL_IN_USE,
        409,
      );
      const division = s.divisions.find((d) => d._id === data.divisionId)!;
      if (hasWomenDivisions(s)) {
        // With no league sent, the chosen division decides (and can move them).
        ensure(
          requestedLeagueType === undefined ||
            !leagueType ||
            leagueType === divisionLeague(division),
          "A divisão escolhida é da outra liga. Muda a liga ou a divisão do jogador.",
          409,
        );
        leagueType = divisionLeague(division);
      }
      if (
        !existing ||
        existing.divisionId !== data.divisionId ||
        existing.status === "removed" ||
        (!!existing.awaitingApproval && data.status === "active")
      )
        ensure(
          s.players.filter(
            (p) =>
              p._id !== existing?._id &&
              p.divisionId === data.divisionId &&
              p.status !== "removed" &&
              !p.awaitingApproval,
          ).length < division.capacity,
          "A divisão está completa.",
        );
      if (
        existing &&
        (existing.divisionId !== data.divisionId || data.status === "removed")
      )
        ensure(
          activeChallenges(s, existing._id, timestamp).length === 0,
          "Resolve os desafios ativos antes de mudar a divisão ou remover o jogador.",
        );
      if (existing && frozenRanking(s, existing._id, timestamp))
        ensure(
          data.divisionId === existing.divisionId &&
            data.position === existing.position &&
            data.status !== "removed",
          "A posição deste jogador está congelada durante as férias.",
        );
      const before = existing ? { ...existing } : null;
      let p = existing;
      if (!p) {
        p = {
          _id: uid(),
          ...data,
          leagueType,
          position:
            s.players.filter(
              (x) => x.divisionId === data.divisionId && x.status !== "removed",
            ).length + 1,
          previousPosition: 0,
          number: Math.max(0, ...s.players.map((x) => x.number)) + 1,
          wins: 0,
          losses: 0,
          challengesWon: 0,
          challengesLost: 0,
          createdAt: now,
        };
        s.players.push(p);
      } else {
        const oldDivision = p.divisionId,
          oldPosition = p.position;
        if (p.phone !== cmd.phone && p.notificationPreferences) {
          p.notificationPreferences.whatsapp = false;
          p.notificationPreferences.whatsappConsentAt = undefined;
        }
        if (
          (p.awaitingApproval || p.registrationRejectedAt) &&
          data.status === "active"
        ) {
          p.awaitingApproval = false;
          delete p.registrationRejectedAt;
          notify(
            p._id,
            "Inscrição aprovada",
            "O clube aprovou a tua entrada na liga. Já podes fazer desafios.",
          );
          log("registration.approved", { playerId: p._id });
        }
        Object.assign(p, {
          name: data.name,
          email: data.email,
          phone: data.phone,
          photo: data.photo,
          leagueType,
          status: data.status,
          partner: data.partner,
        });
        if (oldDivision !== data.divisionId) {
          p.divisionId = data.divisionId;
          p.position =
            s.players.filter(
              (x) =>
                x._id !== p!._id &&
                x.divisionId === data.divisionId &&
                x.status !== "removed",
            ).length + 1;
          p.previousPosition = oldPosition;
          // A pending registration has no previous division: assigning one is
          // the first placement, not a transfer.
          if (oldDivision) {
            history(
              p,
              oldPosition,
              "Transferência de divisão",
              undefined,
              oldDivision,
            );
            compact(oldDivision, "Transferência de divisão");
          }
        }
        if (data.status === "removed") {
          p.position = 0;
          history(p, oldPosition, "Removido da época");
          compact(oldDivision, "Remoção da época");
        }
      }
      p.spectator = false;
      if (
        !assigningDivision &&
        requestedTeamPosition === undefined &&
        data.status !== "removed" &&
        !frozenRanking(s, p._id, timestamp)
      )
        movePosition(p, data.position, "Alteração do administrador");
      const priorPool = s.players.map((member) =>
        member._id === p!._id && before ? before : member,
      );
      const inferredPartner = rankingEntries(
        priorPool,
        before?.divisionId ?? p.divisionId,
      )
        .find((entry) => entry.members.some((member) => member._id === p!._id))
        ?.members.find((member) => member._id !== p!._id);
      const preservedPartnerId =
        before?.partnerId ??
        (!before?.partner && !data.partner ? inferredPartner?._id : undefined);
      const samePartner =
        preservedPartnerId &&
        data.partner === (before?.partner ?? "") &&
        (!before || before.divisionId === p.divisionId);
      const matches = s.players.filter(
        (other) =>
          other._id !== p!._id &&
          other.divisionId === p!.divisionId &&
          eligiblePartner(other) &&
          other.name === data.partner,
      );
      const target =
        p.status === "removed"
          ? undefined
          : samePartner
            ? s.players.find(
                (other) =>
                  other._id === preservedPartnerId &&
                  other.divisionId === p!.divisionId &&
                  eligiblePartner(other),
              )
            : matches.length === 1
              ? matches[0]
              : undefined;
      pair(
        p,
        target,
        before ?? { ...p, partner: "", partnerId: undefined },
        p.status === "removed" || (before && before.divisionId !== p.divisionId)
          ? ""
          : target
            ? ""
            : data.partner,
      );
      if (
        requestedTeamPosition !== undefined &&
        !assigningDivision &&
        p.status !== "removed"
      ) {
        const teams = rankingEntries(s.players, p.divisionId);
        ensure(
          requestedTeamPosition <= teams.length,
          "Posição da dupla fora do ranking da divisão.",
        );
        executeCommand(
          s,
          actor,
          {
            type: "admin.ranking.move",
            playerId: p._id,
            targetPlayerId: teams[requestedTeamPosition - 1].members[0]._id,
          },
          timestamp,
        );
      }
      log("player.saved", { before, after: p });
      return { id: p._id };
    }
    case "admin.players.import": {
      const seen = new Set<string>();
      for (const row of cmd.rows) {
        if (row.email) {
          ensure(!seen.has(row.email), "Email duplicado no ficheiro.");
          seen.add(row.email);
        }
        const existing = row.playerId
          ? s.players.find((p) => p._id === row.playerId)
          : s.players.find(
              (p) => row.email && normalizeEmail(p.email) === row.email,
            );
        executeCommand(
          s,
          actor,
          { ...row, type: "admin.player.save", playerId: existing?._id },
          timestamp,
        );
      }
      log("players.imported", { count: cmd.rows.length });
      break;
    }
    case "admin.settings.save": {
      if (cmd.settings.manualMatchmakingDivisionIds)
        ensure(
          new Set(cmd.settings.manualMatchmakingDivisionIds).size ===
            cmd.settings.manualMatchmakingDivisionIds.length &&
            cmd.settings.manualMatchmakingDivisionIds.every((id) =>
              s.divisions.some((d) => d._id === id),
            ),
          "Divisões de confrontos manuais inválidas.",
        );
      for (const [divisionId, distance] of Object.entries(
        cmd.settings.divisionChallengeDistances ?? {},
      )) {
        ensure(
          s.divisions.some((d) => d._id === divisionId),
          "Divisão de distância inválida.",
        );
        ensure(
          distance < rankingEntries(s.players, divisionId).length,
          "A distância deve ser inferior ao número de duplas da divisão.",
        );
      }
      s.settings = [
        {
          _id: "league",
          ...cmd.settings,
          // Not client-editable. A changed Ouro distance replaces the old value.
          ouroNormalReach: s.divisions.some((d) => {
            const next = cmd.settings.divisionChallengeDistances?.[d._id];
            return (
              d.code === "ouro" &&
              next !== undefined &&
              next !== rules.divisionChallengeDistances?.[d._id]
            );
          })
            ? null
            : rules.ouroNormalReach,
          rulesText: rules.rulesText,
          prizes: rules.prizes,
          contentVersion: rules.contentVersion,
          ...(rules.reminders ? { reminders: rules.reminders } : {}),
          ...(rules.remindedToday
            ? { remindedToday: rules.remindedToday }
            : {}),
        },
      ];
      log("settings.updated", cmd.settings);
      break;
    }
    case "admin.notifications.email-policy": {
      s.settings[0].leagueEmailsEnabled = cmd.enabled;
      log("notifications.email-policy", { enabled: cmd.enabled });
      break;
    }
    case "admin.notifications.reminders": {
      const { type: _type, ...reminders } = cmd;
      void _type;
      s.settings[0].reminders = reminders;
      log("notifications.reminders", reminders);
      break;
    }
    case "admin.notifications.remind-now": {
      let sent = 0;
      for (const league of leaguePasses(s))
        inLeague(s, league, (view) => {
          sent += sendChallengeReminders(view, timestamp, true);
        });
      log("notifications.remind-now", { sent });
      break;
    }
    case "admin.division.women.create": {
      ensure(
        !hasWomenDivisions(s),
        "A liga feminina já tem as suas divisões.",
        409,
      );
      const created = [...s.divisions]
        .sort((a, b) => a.tier - b.tier)
        .map((d) => ({ ...d, _id: uid(), leagueType: "women" as const }));
      s.divisions.push(...created);
      log("division.women.created", { ids: created.map((d) => d._id) });
      break;
    }
    case "admin.division.save": {
      const d = s.divisions.find((x) => x._id === cmd.divisionId);
      ensure(d, "Divisão inexistente.");
      ensure(
        cmd.capacity >=
          s.players.filter(
            (p) =>
              p.divisionId === d._id &&
              p.status !== "removed" &&
              !p.awaitingApproval,
          ).length,
        "A capacidade é inferior ao número de jogadores.",
      );
      d.capacity = cmd.capacity;
      log("division.updated", cmd);
      break;
    }
    case "admin.court.save": {
      const court = cmd.courtId
        ? s.courts.find((x) => x._id === cmd.courtId)
        : undefined;
      ensure(!cmd.courtId || court, "Campo inexistente.");
      if (court)
        Object.assign(court, {
          name: cmd.name,
          active: cmd.active,
          ...(cmd.playtomicResourceId !== undefined
            ? { playtomicResourceId: cmd.playtomicResourceId }
            : {}),
        });
      else s.courts.push({ _id: uid(), name: cmd.name, active: cmd.active });
      log("court.updated", cmd);
      break;
    }
    case "admin.resolve": {
      const c = challenge(cmd.challengeId);
      if (cmd.action === "winner") {
        ensure(!terminal.has(c.status), "Jogo já encerrado.");
        ensure(cmd.winnerId, "Escolhe o vencedor.");
        ensure(
          cmd.setScores,
          "Indica o resultado por sets para confirmar o vencedor.",
        );
        applyResult(c, cmd.winnerId, cmd.score ?? c.score ?? "", cmd.setScores);
      }
      if (cmd.action === "void") {
        ensure(
          c.status !== "completed",
          "Um resultado confirmado não pode ser anulado sem uma correção auditada.",
        );
        c.status = "cancelled";
      }
      if (cmd.action === "replay") {
        ensure(c.status !== "completed", "Jogo já concluído.");
        c.status = "accepted";
        delete c.winnerId;
        delete c.reportedBy;
        delete c.scheduledAt;
        delete c.scheduleProposal;
        delete c.courtId;
        c.scheduleBy = new Date(
          timestamp + rules.scheduleDays * 86400000,
        ).toISOString();
        c.playBy = new Date(
          timestamp + rules.playDays * 86400000,
        ).toISOString();
        s.matches = s.matches.filter((m) => m.challengeId !== c._id);
      }
      if (cmd.action === "extend") {
        ensure(
          !["completed", "cancelled", "refused"].includes(c.status),
          "Desafio encerrado.",
        );
        if (c.status === "expired")
          c.status = c.expiredFrom ?? (c.scheduledAt ? "scheduled" : "pending");
        c.respondBy = new Date(
          Math.max(timestamp, Date.parse(c.respondBy)) +
            rules.extendResponseHours * 3600000,
        ).toISOString();
        c.scheduleBy = new Date(
          Math.max(timestamp, Date.parse(c.scheduleBy)) +
            rules.extendDays * 86400000,
        ).toISOString();
        c.playBy = new Date(
          Math.max(timestamp, Date.parse(c.playBy)) +
            rules.extendDays * 86400000,
        ).toISOString();
      }
      log("admin.resolve", cmd);
      for (const pid of challengeParticipants(c, s.players))
        notify(pid, "Desafio atualizado pelo administrador", cmd.action, c._id);
      break;
    }
    case "admin.challenges.team_positions.normalize": {
      ensure(
        new Set(cmd.snapshots.map((x) => x.challengeId)).size ===
          cmd.snapshots.length,
        "Jogos duplicados na normalização.",
      );
      const changes = cmd.snapshots.map((snapshot) => {
        const c = challenge(snapshot.challengeId),
          ranks = challengeTeamRanks(s, c);
        ensure(
          c.challengerPosition === snapshot.challengerPosition &&
            c.defenderPosition === snapshot.defenderPosition,
          "O jogo mudou: volta a validar as posições.",
          409,
        );
        ensure(
          ranks.source === "legacy-converted" &&
            ranks.attacker &&
            ranks.defender,
          "Não é possível converter este histórico sem rever as posições originais.",
        );
        return { c, ranks, snapshot };
      });
      for (const { c, ranks, snapshot } of changes) {
        c.challengerPosition = ranks.attacker!;
        c.defenderPosition = ranks.defender!;
        c.positionSnapshotModel = "team";
        log("challenge.team_positions.normalized", {
          challengeId: c._id,
          number: c.number,
          note: cmd.note,
          before: {
            attacker: snapshot.challengerPosition,
            defender: snapshot.defenderPosition,
            model: "individual",
          },
          after: {
            attacker: c.challengerPosition,
            defender: c.defenderPosition,
            model: "team",
          },
        });
      }
      return { normalized: changes.length };
    }
    case "admin.match.delete": {
      const c = challenge(cmd.challengeId);
      const results = s.results.filter((entry) => entry.challengeId === c._id);
      const matchHistory = s.history.filter(
        (entry) => entry.challengeId === c._id,
      );
      let rankingReview = false;
      let championReview = false;
      if (matchHistory.length) {
        const lastIndex = s.history.reduce(
          (last, entry, index) => (entry.challengeId === c._id ? index : last),
          -1,
        );
        const canRestore =
          !s.history
            .slice(lastIndex + 1)
            .some((entry) => entry.divisionId === c.divisionId) &&
          matchHistory.every((entry) => {
            const p = player(entry.playerId);
            return (
              p.divisionId === entry.divisionId &&
              p.position === entry.newPosition &&
              p.status !== "removed" &&
              !frozenRanking(s, p._id, timestamp)
            );
          });
        if (canRestore) {
          for (const entry of matchHistory) {
            const p = player(entry.playerId);
            const old = p.position;
            p.position = entry.oldPosition;
            p.previousPosition = entry.oldPosition;
            history(p, old, "Reposição após eliminação de jogo");
          }
        } else rankingReview = true;
      }
      for (const result of results) {
        const winner = player(result.winnerId),
          loser = player(result.loserId);
        const winnerSide = challengeSide(c, result.winnerId, s.players)!;
        const winners = c.resultStatsPlayerIds
          ? challengeMemberIds(c, winnerSide, s.players)
          : [winner._id];
        const losers = c.resultStatsPlayerIds
          ? challengeMemberIds(
              c,
              winnerSide === "attack" ? "defense" : "attack",
              s.players,
            )
          : [loser._id];
        for (const id of winners) {
          const p = player(id);
          p.wins = Math.max(0, p.wins - 1);
          p.challengesWon = Math.max(0, p.challengesWon - 1);
        }
        for (const id of losers) {
          const p = player(id);
          p.losses = Math.max(0, p.losses - 1);
          p.challengesLost = Math.max(0, p.challengesLost - 1);
        }
        if (result.championsBefore && result.championsAfter) {
          const current = s.champions.filter(
            (entry) => entry.divisionId === c.divisionId,
          );
          if (
            JSON.stringify(current) === JSON.stringify(result.championsAfter)
          ) {
            s.champions = [
              ...s.champions.filter(
                (entry) => entry.divisionId !== c.divisionId,
              ),
              ...structuredClone(result.championsBefore),
            ];
          } else championReview = true;
        } else if (c.titleFight) championReview = true;
      }
      const notificationIds = s.notifications
        .filter((entry) => entry.challengeId === c._id)
        .map((entry) => entry._id);
      log("admin.match.deleted", {
        challengeId: c._id,
        number: c.number,
        note: cmd.note,
        challenge: c,
        results,
        rankingReview,
        championReview,
      });
      s.challenges = s.challenges.filter((entry) => entry._id !== c._id);
      s.matches = s.matches.filter((entry) => entry.challengeId !== c._id);
      s.slots = s.slots.filter((entry) => entry.challengeId !== c._id);
      s.messages = s.messages.filter((entry) => entry.challengeId !== c._id);
      s.notifications = s.notifications.filter(
        (entry) => entry.challengeId !== c._id,
      );
      s.history = s.history.filter((entry) => entry.challengeId !== c._id);
      s.results = s.results.filter((entry) => entry.challengeId !== c._id);
      return { deleted: true, notificationIds, rankingReview, championReview };
    }
    case "admin.match.update": {
      const stored = challenge(cmd.challengeId);
      const c = structuredClone(stored);
      ensure(
        ["accepted", "scheduled", "schedule_pending", "completed"].includes(
          c.status,
        ),
        "O desafio deve estar atribuído antes de marcar o jogo.",
      );
      const direct = c.status === "accepted" || c.status === "schedule_pending";
      ensure(
        (c.status !== "accepted" || cmd.expectedScheduleState !== undefined) &&
          (cmd.expectedScheduleState === undefined ||
            cmd.expectedScheduleState ===
              JSON.stringify([
                c.status,
                c.scheduledAt ?? null,
                c.scheduleProposal?._id ?? null,
              ])),
        "O desafio ou horário foi alterado. Atualiza antes de confirmar.",
        409,
      );
      const before = structuredClone(c);
      if (cmd.unschedule) {
        ensure(c.status !== "completed", "Não podes adiar um jogo concluído.");
        ensure(
          c.status === "scheduled" && !!c.scheduledAt,
          "O jogo não está marcado.",
        );
        ensure(
          effectiveStatus(c, timestamp) !== "live",
          "Não podes adiar um jogo em curso.",
        );
        season();
        c.status = "accepted";
        delete c.scheduledAt;
        delete c.courtId;
        delete c.scheduleProposal;
        delete c.deferredUntil;
        delete c.liveScore;
        c.postponementReason = cmd.note;
        c.playBy = c.scheduleBy = new Date(playLimit(s, c)).toISOString();
        s.matches = s.matches.filter((x) => x.challengeId !== c._id);
        Object.assign(stored, c);
        delete stored.scheduleProposal;
        delete stored.scheduledAt;
        delete stored.courtId;
        delete stored.deferredUntil;
        delete stored.liveScore;
        for (const pid of challengeParticipants(c, s.players))
          notify(
            pid,
            "Jogo adiado",
            `O jogo #${c.number} ficou por marcar. ${cmd.note}`,
            c._id,
          );
        log("admin.match.updated", {
          challengeId: c._id,
          before,
          after: { ...c },
          note: cmd.note,
          directScheduling: false,
          postponed: true,
          unscheduled: true,
        });
        break;
      }
      ensure(
        cmd.start && cmd.courtId && cmd.minutes !== undefined,
        "Indica a data, o campo e a duração do jogo.",
      );
      if (cmd.postpone) {
        ensure(c.status !== "completed", "Não podes adiar um jogo concluído.");
        ensure(
          effectiveStatus(c, timestamp) !== "live",
          "Não podes adiar um jogo em curso.",
        );
        ensure(Date.parse(cmd.start) > timestamp, "Escolhe um horário futuro.");
        season();
        c.deferredUntil = clubDay(cmd.start);
        c.postponementReason = cmd.note;
        c.playBy = c.scheduleBy = new Date(playLimit(s, c)).toISOString();
      }
      if (direct) {
        season();
        ensure(
          effectiveStatus(c, timestamp) !== "expired",
          "O prazo expirou. Prolonga-o antes de marcar.",
        );
        for (const pid of challengeParticipants(c, s.players))
          ensure(
            player(pid).status === "active" &&
              player(pid).divisionId === c.divisionId,
            "Os participantes devem estar ativos na divisão do desafio.",
          );
      }
      schedule(
        c,
        cmd.start,
        cmd.courtId,
        cmd.minutes,
        true,
        true,
        c.status === "completed",
      );
      delete c.scheduleProposal;
      Object.assign(stored, c);
      delete stored.scheduleProposal;
      if (direct) closeIncompatibleQueue(stored);
      log("admin.match.updated", {
        challengeId: c._id,
        before,
        after: { ...c },
        note: cmd.note,
        directScheduling: direct,
        postponed: cmd.postpone ?? false,
        unscheduled: false,
        playerTimeConfirmationRequired: direct ? false : undefined,
      });
      break;
    }
    case "admin.schedule": {
      const c = challenge(cmd.challengeId);
      proposeTime(c, cmd.start, cmd.courtId, cmd.minutes, true);
      log("admin.schedule.proposed", cmd);
      break;
    }
    case "admin.result.record": {
      const c = challenge(cmd.challengeId);
      ensure(
        ["scheduled", "result_pending", "disputed"].includes(c.status),
        "O jogo não está disponível para registo de resultado.",
      );
      ensure(
        canRecordOfficialResult(c, timestamp),
        "Regista o resultado depois do jogo começar.",
      );
      applyResult(c, cmd.winnerId, cmd.score, cmd.setScores);
      log("admin.result.recorded", {
        challengeId: c._id,
        winnerId: cmd.winnerId,
        score: c.score,
        setScores: c.setScores,
      });
      if (c.weekStart) {
        const completion = divisionRoundCompletion(
          s,
          c.seasonId,
          c.divisionId,
          c.weekStart,
          timestamp,
        );
        if (completion.ready) {
          // With the automatic turnover the worker closes the week (lib/weekly-turnover.ts).
          if (
            rules.autoWeeklyTurnover === false &&
            completion.hasNextWeek &&
            completion.nextWeek >= clubWeek(timestamp).start
          ) {
            let next = s.weeklyRounds.find(
              (r) => r.weekStart === completion.nextWeek,
            );
            if (!next)
              next = generateWeeklyRoles(
                s,
                completion.nextWeek,
                actor.userId,
                timestamp,
              );
            if (
              !weeklyPublishedAt(next, c.divisionId) &&
              !next.divisionTransitions?.[c.divisionId]
            ) {
              next.divisionTransitions = {
                ...next.divisionTransitions,
                [c.divisionId]: { previousWeek: c.weekStart, preparedAt: now },
              };
              next.divisionChallengeOpenings = {
                ...next.divisionChallengeOpenings,
                [c.divisionId]: null,
              };
              if (next.divisionOpeningDelays)
                delete next.divisionOpeningDelays[c.divisionId];
              delete next.approvedAt;
              delete next.approvedVersion;
              delete next.approvalSnapshot;
              next.version = (next.version ?? 0) + 1;
              log("week.transition.prepared", {
                divisionId: c.divisionId,
                previousWeek: c.weekStart,
                nextWeek: completion.nextWeek,
              });
            }
          }
          return {
            ok: true,
            roundTransition: {
              divisionId: c.divisionId,
              weekStart: c.weekStart,
              seasonId: c.seasonId,
            },
          };
        }
      }
      break;
    }
    case "admin.result.setWinner": {
      const c = challenge(cmd.challengeId);
      ensure(
        [
          "pending",
          "accepted",
          "schedule_pending",
          "scheduled",
          "result_pending",
          "disputed",
        ].includes(c.status),
        "O desafio não está num estado que permita definir vencedor.",
      );
      ensure(
        [c.challengerId, c.defenderId].includes(cmd.winnerId),
        "Vencedor inválido.",
      );
      ensure(
        typeof cmd.reason === "string" && cmd.reason.trim().length >= 3,
        "Indica o motivo da definição do vencedor (mínimo 3 caracteres).",
      );
      // Apply result without set scores - just winner
      applyResult(c, cmd.winnerId, "", undefined);
      log("admin.result.winnerSet", {
        challengeId: c._id,
        winnerId: cmd.winnerId,
        reason: cmd.reason.trim(),
      });
      return { ok: true };
    }
    case "admin.result.correct": {
      const c = challenge(cmd.challengeId),
        result = s.results.find((r) => r.challengeId === c._id);
      ensure(
        c.status === "completed" && result,
        "Não existe resultado confirmado.",
      );
      ensure(
        [c.challengerId, c.defenderId].includes(cmd.winnerId),
        "Vencedor inválido.",
      );
      const sets = cmd.setScores
        ? validateSetScores(
            cmd.setScores,
            c.challengerId,
            c.defenderId,
            cmd.winnerId,
          )
        : undefined;
      const score = sets ? formatSetScores(sets) : cmd.score;
      const before = structuredClone(result);
      const rankingAction = c.competitionRoundId
        ? "managed"
        : reconcileResultRanking(
            s,
            c,
            result,
            cmd.winnerId,
            now,
            (id) => !frozenRanking(s, id, timestamp),
          );
      result.rankingReviewRequired = rankingAction === "manual_review";
      if (result.winnerId !== cmd.winnerId) {
        const oldWinner = player(result.winnerId),
          oldLoser = player(result.loserId);
        const winnerSide = challengeSide(c, result.winnerId, s.players)!;
        const winners = c.resultStatsPlayerIds
          ? challengeMemberIds(c, winnerSide, s.players)
          : [oldWinner._id];
        const losers = c.resultStatsPlayerIds
          ? challengeMemberIds(
              c,
              winnerSide === "attack" ? "defense" : "attack",
              s.players,
            )
          : [oldLoser._id];
        for (const id of winners) {
          const p = player(id);
          p.wins--;
          p.challengesWon--;
          p.losses++;
          p.challengesLost++;
        }
        for (const id of losers) {
          const p = player(id);
          p.losses--;
          p.challengesLost--;
          p.wins++;
          p.challengesWon++;
        }
        result.loserId = result.winnerId;
        result.winnerId = cmd.winnerId;
      }
      result.score = score;
      result.setScores = sets;
      c.setScores = sets;
      c.winnerId = cmd.winnerId;
      c.score = score;
      if (c.competitionRoundId) {
        updateCompetitionRanking(
          s,
          c.competitionRoundId,
          actor.userId,
          timestamp,
        );
        if (result.rankingOutcome)
          result.rankingOutcome.after = resultTeamRanks(s, c);
      }
      // Unsafe legacy corrections remain explicitly flagged for manual review.
      log("result.corrected", {
        before,
        after: result,
        note: cmd.note,
        rankingAction,
      });
      for (const pid of challengeParticipants(c, s.players))
        notify(
          pid,
          "Resultado corrigido pelo administrador",
          `${cmd.note} · Vitória: ${player(cmd.winnerId).name}`,
          c._id,
        );
      if (
        before.winnerId !== result.winnerId ||
        JSON.stringify(before.setScores) !== JSON.stringify(result.setScores)
      )
        settleMatchVotes(s, timestamp, c._id);
      break;
    }
    case "admin.champions.clear": {
      const removed = structuredClone(s.champions);
      if (!removed.length) return { cleared: 0 };
      for (const playerId of new Set(removed.map((entry) => entry.playerId))) {
        const affected = s.players.find((entry) => entry._id === playerId);
        if (affected)
          history(
            affected,
            affected.position,
            "Hall of Champions limpo pelo administrador",
          );
      }
      s.champions = [];
      log("champions.cleared", { reason: cmd.reason, removed });
      return { cleared: removed.length };
    }
    case "admin.champion": {
      const p = player(cmd.playerId);
      ensure(
        p.divisionId === cmd.divisionId && p.status === "active",
        "Escolhe um jogador ativo desta divisão.",
      );
      const current = s.champions.find(
        (c) => c.divisionId === cmd.divisionId && !c.until,
      );
      ensure(
        !current ||
          !teamMembers(s.players, p._id).some(
            (m) => m._id === current.playerId,
          ),
        "Esta dupla já é campeã.",
      );
      crown(
        cmd.divisionId,
        p._id,
        s.seasons.find((x) => x.status === "active")?._id ?? "",
      );
      log("champion.assigned", cmd);
      break;
    }
    case "admin.season.create": {
      ensure(cmd.start < cmd.end, "Datas da época inválidas.");
      ensure(
        (!cmd.pauseStart && !cmd.pauseEnd) ||
          (cmd.pauseStart >= cmd.start &&
            cmd.pauseEnd <= cmd.end &&
            cmd.pauseStart <= cmd.pauseEnd),
        "Período de pausa inválido.",
      );
      s.seasons.push({
        _id: uid(),
        name: cmd.name,
        start: cmd.start,
        end: cmd.end,
        pauseStart: cmd.pauseStart,
        pauseEnd: cmd.pauseEnd,
        status: "draft",
        leagueType: cmd.leagueType === "both" ? null : cmd.leagueType,
      });
      log("season.created", cmd);
      break;
    }
    case "admin.season.update": {
      const target = s.seasons.find((season) => season._id === cmd.seasonId);
      ensure(target, "Época inexistente.", 404);
      ensure(
        target.status !== "completed",
        "Uma época arquivada conserva os seus dados históricos.",
        409,
      );
      ensure(
        (target.version ?? 0) === cmd.expectedVersion,
        "Outro administrador alterou esta época. Atualiza antes de guardar.",
        409,
      );
      ensure(cmd.start < cmd.end, "Datas da época inválidas.");
      ensure(
        (!cmd.pauseStart && !cmd.pauseEnd) ||
          (cmd.pauseStart >= cmd.start &&
            cmd.pauseEnd <= cmd.end &&
            cmd.pauseStart <= cmd.pauseEnd),
        "Período de pausa inválido.",
      );
      const competitionStart =
        cmd.firstCompetitionWeek === undefined
          ? target.firstCompetitionWeek
          : cmd.firstCompetitionWeek || undefined;
      validateFirstCompetitionWeek(
        s,
        target,
        competitionStart,
        cmd.start,
        cmd.end,
      );
      const datesChanged = target.start !== cmd.start || target.end !== cmd.end;
      const pauseChanged =
        target.pauseStart !== cmd.pauseStart ||
        target.pauseEnd !== cmd.pauseEnd;
      const seasonChallenges = s.challenges.filter(
        (c) => c.seasonId === target._id,
      );
      const reservations = s.matches.filter(
        (m) =>
          m.seasonId === target._id &&
          seasonChallenges.some(
            (c) =>
              c._id === m.challengeId &&
              !["cancelled", "refused", "expired"].includes(c.status),
          ),
      );
      const starts = [
        ...reservations.map((m) => m.start),
        ...seasonChallenges
          .filter(
            (c) => !["cancelled", "refused", "expired"].includes(c.status),
          )
          .flatMap((c) => (c.scheduledAt ? [c.scheduledAt] : [])),
      ];
      if (datesChanged)
        ensure(
          starts.every(
            (start) => clubDay(start) >= cmd.start && clubDay(start) <= cmd.end,
          ),
          "As novas datas excluem jogos já marcados. Revê os jogos antes de alterar o período.",
          409,
        );
      const configIds = new Set(
        (s.competitionConfigurations ?? [])
          .filter((c) => c.seasonId === target._id)
          .map((c) => c._id),
      );
      const publishedIds = new Set(
        (s.competitionSchedules ?? [])
          .filter((schedule) => schedule.status === "PUBLISHED")
          .map((schedule) => schedule.roundId),
      );
      if (datesChanged)
        ensure(
          (s.competitionRounds ?? [])
            .filter(
              (round) =>
                configIds.has(round.competitionId) &&
                publishedIds.has(round._id),
            )
            .every(
              (round) =>
                clubDay(round.startsAt) >= cmd.start &&
                clubDay(new Date(Date.parse(round.endsAt) - 1).toISOString()) <=
                  cmd.end,
            ),
          "As novas datas excluem uma jornada publicada. As jornadas oficiais não são alteradas automaticamente.",
          409,
        );
      if (pauseChanged && cmd.pauseStart)
        ensure(
          seasonChallenges
            .filter(
              (c) =>
                !["completed", "cancelled", "refused", "expired"].includes(
                  c.status,
                ),
            )
            .every((c) => {
              const start =
                c.scheduledAt ??
                reservations.find((m) => m.challengeId === c._id)?.start;
              return (
                !start ||
                clubDay(start) < cmd.pauseStart ||
                clubDay(start) > cmd.pauseEnd
              );
            }),
          "A pausa coincide com jogos já marcados. Revê-os antes de alterar a pausa.",
          409,
        );
      const nextLeague =
        cmd.leagueType === undefined || cmd.leagueType === "both"
          ? null
          : cmd.leagueType;
      if (
        cmd.leagueType !== undefined &&
        nextLeague !== (target.leagueType ?? null) &&
        ["active", "paused"].includes(target.status)
      )
        ensure(
          !s.seasons.some(
            (x) =>
              x._id !== target._id &&
              ["active", "paused"].includes(x.status) &&
              (!x.leagueType || !nextLeague || x.leagueType === nextLeague),
          ),
          "Já existe uma época em curso para essa liga.",
          409,
        );
      if (
        cmd.leagueType !== undefined &&
        nextLeague &&
        target.leagueType &&
        nextLeague !== target.leagueType
      )
        ensure(
          !s.challenges.some((c) => c.seasonId === target._id),
          "Esta época já tem desafios e não pode mudar de liga. Cria uma época para a outra liga.",
          409,
        );
      const before = { ...target };
      Object.assign(target, {
        firstCompetitionWeek: competitionStart,
        name: cmd.name,
        start: cmd.start,
        end: cmd.end,
        pauseStart: cmd.pauseStart,
        pauseEnd: cmd.pauseEnd,
        version: (target.version ?? 0) + 1,
        ...(cmd.news === undefined ? {} : { news: cmd.news }),
        ...(cmd.leagueType === undefined
          ? {}
          : {
              leagueType:
                cmd.leagueType === "both" ? null : cmd.leagueType,
            }),
      });
      log("season.updated", {
        seasonId: target._id,
        before,
        after: { ...target },
      });
      break;
    }
    case "admin.season.status": {
      const target = s.seasons.find((x) => x._id === cmd.seasonId);
      ensure(target, "Época inexistente.");
      const previousStatus = target.status;
      ensure(target.status !== "completed", "Época já arquivada.");
      if (cmd.status === "active")
        ensure(
          !s.seasons.some(
            (x) =>
              x._id !== target._id &&
              ["active", "paused"].includes(x.status) &&
              (!x.leagueType ||
                !target.leagueType ||
                x.leagueType === target.leagueType),
          ),
          "Termina a época anterior da mesma liga antes de iniciar outra. Uma época Mista abrange as duas: muda-a primeiro para Masculina.",
        );
      if (cmd.status === "completed") {
        ensure(
          !s.challenges.some(
            (c) =>
              c.seasonId === target._id &&
              !terminal.has(effectiveStatus(c, timestamp)),
          ),
          "Resolve os desafios ativos antes de terminar a época.",
        );
        target.archivedRankings = structuredClone(
          s.players.filter(
            (p) =>
              !p.divisionId || s.divisions.some((d) => d._id === p.divisionId),
          ),
        );
        target.archivedDivisions = structuredClone(s.divisions);
        if (cmd.promote) {
          const divisions = [...s.divisions].sort((a, b) => a.tier - b.tier);
          const lists = divisions.map((d) => rankingEntries(s.players, d._id));
          const transfers = new Map<string, string>();
          for (let i = 0; i < divisions.length - 1; i++) {
            const down = lists[i].slice(
              Math.max(0, lists[i].length - rules.relegationCount),
            );
            const up = lists[i + 1].slice(0, rules.promotionCount);
            for (const p of down.flatMap((t) => t.members)) {
              ensure(
                !transfers.has(p._id),
                "As regras fazem um jogador subir e descer na mesma época. Reduz os números.",
              );
              transfers.set(p._id, divisions[i + 1]._id);
            }
            for (const p of up.flatMap((t) => t.members)) {
              ensure(
                !transfers.has(p._id),
                "As regras fazem um jogador subir e descer na mesma época. Reduz os números.",
              );
              transfers.set(p._id, divisions[i]._id);
            }
          }
          for (const d of divisions)
            ensure(
              s.players.filter(
                (p) =>
                  p.status !== "removed" &&
                  !p.awaitingApproval &&
                  (transfers.get(p._id) ?? p.divisionId) === d._id,
              ).length <= d.capacity,
              "A promoção ultrapassa a capacidade de uma divisão.",
            );
          const previous = new Map(
            s.players.map((p) => [
              p._id,
              { position: p.position, divisionId: p.divisionId },
            ]),
          );
          for (const [pid, did] of transfers) player(pid).divisionId = did;
          for (const d of divisions) {
            const members = s.players.filter(
              (p) => p.divisionId === d._id && p.status !== "removed",
            );
            const stayers = members
              .filter((p) => !transfers.has(p._id))
              .sort((a, b) => a.position - b.position);
            const incoming = members
              .filter((p) => transfers.has(p._id))
              .sort(
                (a, b) =>
                  previous.get(a._id)!.position - previous.get(b._id)!.position,
              );
            const placement = (p: Player) => {
              const from = divisions.find(
                (x) => x._id === previous.get(p._id)!.divisionId,
              )!;
              return from.tier > d.tier
                ? (rules.promotionPlacement ?? "bottom")
                : (rules.relegationPlacement ?? "top");
            };
            const order = [
              ...incoming.filter((p) => placement(p) === "top"),
              ...stayers,
              ...incoming.filter((p) => placement(p) === "bottom"),
            ];
            order.forEach((p, i) => {
              const old = previous.get(p._id)!;
              p.previousPosition = old.position;
              p.position = i + 1;
              if (
                old.position !== p.position ||
                old.divisionId !== p.divisionId
              )
                history(
                  p,
                  old.position,
                  transfers.has(p._id)
                    ? "Promoção/despromoção"
                    : "Início da próxima época",
                  undefined,
                  old.divisionId,
                );
            });
          }
          for (const c of s.champions.filter((c) => !c.until)) {
            if (player(c.playerId).divisionId !== c.divisionId) c.until = now;
          }
        }
      }
      target.status = cmd.status;
      if (
        cmd.status === "active" &&
        previousStatus !== "active" &&
        !target.startAnnouncedAt
      ) {
        target.startAnnouncedAt = now;
        target.startAnnouncedBy = actor.userId;
        let recipients = 0;
        for (const p of s.players.filter(
          (p) =>
            p.status === "active" &&
            !p.awaitingApproval &&
            !p.registrationRejectedAt &&
            (!target.leagueType ||
              !p.divisionId ||
              s.divisions.some((d) => d._id === p.divisionId)),
        )) {
          notify(
            p._id,
            "A época começou! 🎾",
            `A época ${target.name} começou. Consulta o ranking, as jornadas e os avisos da organização.`,
            undefined,
            `season-start:${target._id}:${p._id}`,
            { seasonId: target._id, deliveryChannels: ["push"] },
          );
          recipients++;
        }
        log("season.start.announced", {
          seasonId: target._id,
          recipients,
          channels: ["in-app", "push"],
        });
      }
      target.version = (target.version ?? 0) + 1;
      log("season.status", cmd);
      break;
    }
  }
  return { ok: true };
}

export function lisbonDay(timestamp: number) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(timestamp));
  return `${p.find((x) => x.type === "year")!.value}-${p.find((x) => x.type === "month")!.value}-${p.find((x) => x.type === "day")!.value}`;
}

const LAST_GAME_ACTOR = "system:last-game";

/** When one game is left in an open jornada, assigns it as mandatory, so it
 * follows the usual twelve hours or an administrator's immediate launch. */
function processLastRemainingGames(s: State, timestamp: number) {
  const createdAt = new Date(timestamp).toISOString();
  for (const division of s.divisions) {
    const last = lastRemainingGame(s, division._id, timestamp);
    if (!last) continue;
    const { week, pair } = last;
    const hold = (reason: string) => {
      const dedupe = `last-game:${week}:${division._id}`;
      if (s.notifications.some((n) => n.dedupe === dedupe)) return;
      s.notifications.push({
        _id: uid(),
        playerId: "__admins__",
        kind: "update",
        title: "Último jogo da jornada por definir",
        body: `${division.name}, ${matchdayWeekLabel(s, week, division._id, timestamp)}: falta um jogo. ${reason}`,
        createdAt,
        read: false,
        dedupe,
      });
    };
    if (!pair) {
      hold(
        "Há mais do que um confronto possível; escolhe em Jogos obrigatórios.",
      );
      continue;
    }
    try {
      const draft = structuredClone(s);
      const result = execute(
        draft,
        { role: "admin", userId: LAST_GAME_ACTOR, playerId: LAST_GAME_ACTOR },
        {
          type: "admin.week.matchup.assign",
          weekStart: week,
          divisionId: division._id,
          challengerId: pair.attackerId,
          defenderId: pair.defenderId,
          expectedVersion:
            s.weeklyRounds.find((r) => r.weekStart === week)?.manualMatchups?.[
              division._id
            ]?.version ?? 0,
        },
        timestamp,
      ) as { pairId: string };
      draft.audit.push({
        _id: uid(),
        userId: LAST_GAME_ACTOR,
        action: LAST_GAME_ASSIGNED,
        createdAt,
        details: JSON.stringify({
          pairId: result.pairId,
          weekStart: week,
          divisionId: division._id,
          attackerKey: pair.attackerKey,
          defenderKey: pair.defenderKey,
        }),
      });
      Object.assign(s, draft);
    } catch (error) {
      if (!(error instanceof LeagueError)) throw error;
      hold(error.message);
    }
  }
}

/** Creates expired published games through the same validated command as the administrator. */
function processMandatoryMatchups(s: State, timestamp: number) {
  const SYSTEM = "system:auto-mandatory";
  const due = s.weeklyRounds.flatMap((round) =>
    Object.entries(round.manualMatchups ?? {}).flatMap(([divisionId, plan]) =>
      plan.pairs
        .filter(
          (pair) =>
            isWaitingMatchup(pair) &&
            !!pair.mandatoryPendingUntil &&
            Date.parse(pair.mandatoryPendingUntil) <= timestamp,
        )
        .map((pair) => ({ weekStart: round.weekStart, divisionId, pair })),
    ),
  );
  const createdAt = new Date(timestamp).toISOString();
  for (const { weekStart, divisionId, pair } of due) {
    try {
      const reason = manualPairingReason(
        s,
        divisionId,
        weekStart,
        pair.challengerId,
        pair.defenderId,
        pair.id,
      );
      ensure(!reason, reason ?? "Confronto inválido.");
      const draft = structuredClone(s);
      const result = execute(
        draft,
        { role: "admin", userId: SYSTEM, playerId: SYSTEM },
        {
          type: "admin.challenge.create",
          weekStart,
          challengerId: pair.challengerId,
          defenderId: pair.defenderId,
        },
        timestamp,
      ) as { id: string };
      draft.audit.push({
        _id: uid(),
        userId: SYSTEM,
        action: "mandatory.challenge.auto-created",
        details: JSON.stringify({ challengeId: result.id, pairId: pair.id }),
        createdAt,
      });
      Object.assign(s, draft);
    } catch (error) {
      if (!(error instanceof LeagueError)) throw error;
      // A pair that stopped being valid waits for the administrator and never blocks other commands.
      const dedupe = `mandatory-auto-failed:${pair.id}:${error.message}`;
      if (!s.notifications.some((n) => n.dedupe === dedupe))
        s.notifications.push({
          _id: uid(),
          playerId: "__admins__",
          kind: "update",
          title: "Jogo obrigatório por resolver",
          body: `${matchdayWeekLabel(s, weekStart, undefined, timestamp)}: o jogo não foi criado automaticamente. ${error.message}`,
          createdAt,
          read: false,
          dedupe,
        });
    }
  }
}

export function processScheduledPublications(s: State, timestamp = Date.now()) {
  const now = new Date(timestamp).toISOString();
  for (const r of s.weeklyRounds) {
    if (!r.divisionPublications) continue;
    for (const [divisionId, pub] of Object.entries(r.divisionPublications)) {
      if (!s.divisions.some((d) => d._id === divisionId)) continue;
      if (!pub.scheduledAt) continue;
      if (Date.parse(pub.scheduledAt) > timestamp) continue;
      if (pub.publishedAt) continue;
      if (!pub.approvedAt) continue;
      // Verify the approval snapshot still matches
      const currentSignature = divisionPaperSignature(s, r, divisionId);
      if (pub.approvalSnapshot !== currentSignature) continue;
      // Publish the papers
      publishDivisionPapers(
        s,
        divisionId,
        r.weekStart,
        r.version ?? 0,
        false,
        "system:scheduled-publication",
        timestamp,
      );
    }
  }
}

export function processDeadlines(
  s: State,
  timestamp = Date.now(),
  generateRoles = true,
) {
  const openings = leaguePasses(s).map((league) =>
    inLeague(s, league, plannedOpenings),
  );
  processScheduledWork(s, timestamp, generateRoles);
  leaguePasses(s).forEach((league, i) =>
    inLeague(s, league, (view) =>
      enforceJornadaOpenings(view, openings[i], false, timestamp),
    ),
  );
}
function processScheduledWork(
  s: State,
  timestamp: number,
  generateRoles: boolean,
) {
  reconcileStickerTrades(s, timestamp);
  processMatchVotingAnnouncement(s, timestamp);
  if (generateRoles)
    for (const league of leaguePasses(s))
      inLeague(s, league, (view) => {
        autoWeeklyRoles(view, timestamp);
        autoWeeklyRanking(view, timestamp);
        autoWeeklyTurnover(view, timestamp);
        notifyWeeklyOpenings(view, timestamp);
        retireAnsweredReminders(view, timestamp);
        sendChallengeReminders(view, timestamp);
        processScheduledPublications(view, timestamp);
        processLastRemainingGames(view, timestamp);
      });
  processCompetitionDeadlines(s, timestamp, generateRoles);
  for (const league of leaguePasses(s))
    inLeague(s, league, (view) => processMandatoryMatchups(view, timestamp));
  const now = new Date(timestamp).toISOString(),
    rules = s.settings[0] ?? defaultSettings;
  const add = (
    pid: string,
    title: string,
    body: string,
    c: Challenge,
    key: string,
  ) => {
    if (!s.notifications.some((n) => n.playerId === pid && n.dedupe === key))
      s.notifications.push({
        _id: uid(),
        playerId: pid,
        title,
        body,
        challengeId: c._id,
        read: false,
        createdAt: now,
        dedupe: key,
      });
  };
  for (const c of s.challenges) {
    const responseMeta = {
      id: c._id,
      createdAt: c.createdAt,
      respondBy: c.respondBy,
      label: [
        c.challengerTeam?.map((m) => m.name).join(" + ") ??
          s.players.find((p) => p._id === c.challengerId)?.name,
        c.defenderTeam?.map((m) => m.name).join(" + ") ??
          s.players.find((p) => p._id === c.defenderId)?.name,
      ].join(" × "),
      defenderIds: (c.defenderTeam ?? [{ playerId: c.defenderId }]).map(
        (m) => m.playerId,
      ),
      participantIds: [
        ...(c.challengerTeam ?? [{ playerId: c.challengerId }]),
        ...(c.defenderTeam ?? [{ playerId: c.defenderId }]),
      ].map((m) => m.playerId),
      challengeId: c._id,
    };
    if (!c.competitionRoundId && c.status === "pending" && c.respondBy > now)
      notifyResponseReminder(s, responseMeta, timestamp);
    if (
      c.status === "schedule_pending" &&
      c.scheduleProposal?.previousStatus === "scheduled" &&
      (effectiveStatus(c, timestamp) === "expired" ||
        Date.parse(c.scheduleProposal.start) <= timestamp)
    ) {
      const proposal = c.scheduleProposal;
      delete c.scheduleProposal;
      c.status = "scheduled";
      s.audit.push({
        _id: uid(),
        userId: "system",
        action: "schedule.reschedule.expired",
        details: JSON.stringify({
          challengeId: c._id,
          proposalId: proposal._id,
        }),
        createdAt: now,
      });
      for (const pid of [c.challengerId, c.defenderId, "__admins__"])
        add(
          pid,
          "Proposta de alteração expirou",
          "A marcação anterior mantém-se confirmada.",
          c,
          `reschedule-expired:${proposal._id}`,
        );
      continue;
    }
    if (
      !c.competitionRoundId &&
      effectiveStatus(c, timestamp) === "expired" &&
      c.status !== "expired"
    ) {
      c.expiredFrom = c.status;
      c.status = "expired";
      s.audit.push({
        _id: uid(),
        userId: "system",
        action: "challenge.expired",
        details: JSON.stringify({ challengeId: c._id }),
        createdAt: now,
      });
      if (c.expiredFrom === "pending")
        notifyResponseExpired(s, responseMeta, timestamp);
      for (const pid of c.expiredFrom === "pending"
        ? ["__admins__"]
        : [c.challengerId, c.defenderId, "__admins__"])
        add(
          pid,
          "Prazo expirado",
          "O desafio foi encerrado. O administrador pode prolongar o prazo.",
          c,
          `expired:${c._id}`,
        );
    }
    if (terminal.has(c.status)) continue;
    if (
      c.status === "scheduled" &&
      c.scheduledAt &&
      Date.parse(c.scheduledAt) > timestamp &&
      Date.parse(c.scheduledAt) - timestamp <= rules.reminderHours * 3600000
    )
      for (const pid of challengeParticipants(c, s.players))
        add(
          pid,
          "O teu jogo está próximo 🎾",
          "Consulta o horário e o campo.",
          c,
          `match:${c._id}:${c.scheduledAt}`,
        );
  }
}

/** Remove refused applications after 48 hours; approvals clear the rejection timestamp. */
export function expireRejectedRegistrations(s: State, timestamp = Date.now()) {
  const cutoff = timestamp - 2 * 86400000;
  const expired = s.players.filter(
    (p) =>
      p.registrationRejectedAt &&
      Date.parse(p.registrationRejectedAt) <= cutoff &&
      p.status !== "active" &&
      !p.awaitingApproval &&
      !s.challenges.some((c) => involves(c, p._id, s.players)) &&
      !s.champions.some((c) => c.playerId === p._id),
  );
  const ids = new Set(expired.map((p) => p._id));
  if (!ids.size) return expired;
  s.players = s.players.filter((p) => !ids.has(p._id));
  s.availability = s.availability.filter((entry) => !ids.has(entry.playerId));
  s.exceptions = s.exceptions.filter((entry) => !ids.has(entry.playerId));
  s.slots = s.slots.filter((entry) => !ids.has(entry.playerId));
  s.messages = s.messages.filter((entry) => !ids.has(entry.playerId));
  s.notifications = s.notifications.filter((entry) => !ids.has(entry.playerId));
  for (const p of expired)
    s.audit.push({
      _id: uid(),
      userId: "system",
      action: "registration.deleted",
      details: JSON.stringify({
        playerId: p._id,
        rejectedAt: p.registrationRejectedAt,
        retentionHours: 48,
      }),
      createdAt: new Date(timestamp).toISOString(),
    });
  return expired;
}
