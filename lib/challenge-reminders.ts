import { pendingAttackers } from "./competition";
import { usesManagedCompetition } from "./competition-mode";
import { weeklyPublishedAt } from "./weekly-publication";
import { adminMatchmakingEnabled } from "./weekly-matchmaking-mode";
import { rankingEntries } from "./ranking-groups";
import { challengeReason } from "./rules";
import {
  weeklyChallengeWeek,
  weeklyOpeningAt,
  weeklyRole,
  weeklyTeamCommitment,
} from "./weekly";
import { reminderSettings } from "./reminder-settings";
import type { State } from "./types";

/** Nothing is sent from this hour on, even if the worker is catching up. */
const QUIET_FROM = 21;
const prefixes = ["challenge-reminder:", "round-reminder:"];
const isReminder = (dedupe?: string) =>
  !!dedupe && prefixes.some((prefix) => dedupe.startsWith(prefix));
const lisbonDay = (timestamp: number) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Lisbon" }).format(
    timestamp,
  );
const lisbonHour = (timestamp: number) =>
  Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Lisbon",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(timestamp),
  );
const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 86400000;

/**
 * Players whose team should send a challenge and has not, from the day after
 * the challenges opened. `skip` avoids the eligibility work for people who
 * were reminded recently.
 */
export function pendingChallengers(
  s: State,
  now = Date.now(),
  skip: (playerId: string) => boolean = () => false,
) {
  const today = lisbonDay(now);
  const waited = (openedAt: string) => lisbonDay(Date.parse(openedAt)) < today;
  const out: { playerId: string; managed: boolean }[] = [];
  if (!s.seasons.some((season) => season.status === "active")) return out;
  const inScope = new Set(s.divisions.map((d) => d._id));
  // One answer per team: the rule check is costly and partners share it.
  const canChallenge = new Map<string, boolean>();
  if (s.settings[0]?.weeklyCompetition)
    for (const p of s.players) {
      if (
        p.status !== "active" ||
        p.awaitingApproval ||
        !inScope.has(p.divisionId) ||
        usesManagedCompetition(s, p.divisionId) ||
        adminMatchmakingEnabled(s, p.divisionId) ||
        skip(p._id)
      )
        continue;
      const week = weeklyChallengeWeek(s, now, p.divisionId);
      const round = s.weeklyRounds.find((r) => r.weekStart === week);
      const published = round && weeklyPublishedAt(round, p.divisionId);
      if (!round || !published) continue;
      const opened = weeklyOpeningAt(round, p.divisionId);
      if (opened === null || !waited(opened ?? published)) continue;
      // Cheap answers first, then stop at the nearest reachable team.
      if (
        weeklyRole(s, p._id, now, week) !== "attack" ||
        weeklyTeamCommitment(s, p._id, now)
      )
        continue;
      const teams = rankingEntries(s.players, p.divisionId);
      const rank = teams.findIndex((t) =>
        t.members.some((m) => m._id === p._id),
      );
      if (rank < 1) continue;
      const team = teams[rank].id;
      let able = canChallenge.get(team);
      if (able === undefined) {
        able = teams
          .slice(0, rank)
          .reverse()
          .some((t) =>
            t.members.some((m) => !challengeReason(s, p, m, now)),
          );
        canChallenge.set(team, able);
      }
      if (able) out.push({ playerId: p._id, managed: false });
    }
  for (const playerId of pendingAttackers(s, now, waited))
    if (!skip(playerId)) out.push({ playerId, managed: true });
  return out;
}

/**
 * Sends the reminders that are due. `manual` is the admin's button: it ignores
 * the switch, the hour and the interval, but never sends twice in a day.
 */
export function sendChallengeReminders(
  s: State,
  now = Date.now(),
  manual = false,
) {
  const config = reminderSettings(s);
  const hour = lisbonHour(now);
  if (!manual && (!config.enabled || hour < config.hour || hour >= QUIET_FROM))
    return 0;
  const today = lisbonDay(now);
  const every = manual ? 1 : config.everyDays;
  const latest = new Map<string, string>();
  for (const n of s.notifications)
    if (isReminder(n.dedupe)) {
      const day = n.dedupe!.split(":").at(-1)!;
      if (day > (latest.get(n.playerId) ?? "")) latest.set(n.playerId, day);
    }
  // The log still holds if a reminder was deleted, so it cannot repeat today.
  const log = s.settings[0]?.remindedToday;
  const sentToday = new Set(log?.day === today ? log.playerIds : []);
  const due = pendingChallengers(s, now, (playerId) => {
    if (sentToday.has(playerId)) return true;
    const last = latest.get(playerId);
    return !!last && daysBetween(last, today) < every;
  });
  for (const { playerId, managed } of due) {
    // One live reminder per player: the new one replaces the old.
    for (const n of s.notifications)
      if (n.playerId === playerId && isReminder(n.dedupe)) n.read = true;
    s.notifications.push({
      _id: crypto.randomUUID(),
      playerId,
      kind: "reminder",
      title: "Falta enviar o teu desafio",
      body: "A tua dupla está ao ataque e ainda não desafiou ninguém. Escolhe o adversário.",
      createdAt: new Date(now).toISOString(),
      read: false,
      dedupe: `${managed ? "round" : "challenge"}-reminder:${playerId}:${today}`,
      ...(managed ? { competitionNotice: true } : {}),
      deliveryChannels: ["push"],
    });
  }
  if (due.length) {
    s.settings[0].remindedToday = {
      day: today,
      playerIds: [...sentToday, ...due.map((entry) => entry.playerId)],
    };
  }
  return due.length;
}

/** A sent challenge answers the reminder for both partners. */
export function retireAnsweredReminders(s: State, now = Date.now()) {
  const unread = s.notifications.filter(
    (n) => !n.read && isReminder(n.dedupe),
  );
  if (!unread.length) return;
  // Only this league's players: the other league has its own pass.
  const divisions = new Set(s.divisions.map((d) => d._id));
  const here = new Set(
    s.players.filter((p) => divisions.has(p.divisionId)).map((p) => p._id),
  );
  let waiting: Set<string> | undefined;
  for (const n of unread) {
    if (!here.has(n.playerId)) continue;
    const answered = n.dedupe!.startsWith("round-reminder:")
      ? !(waiting ??= new Set(pendingAttackers(s, now, () => true))).has(
          n.playerId,
        )
      : !!weeklyTeamCommitment(s, n.playerId, now);
    if (answered) n.read = true;
  }
}
