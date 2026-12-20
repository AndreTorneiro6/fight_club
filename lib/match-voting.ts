import {
  formatSetScores,
  setScoresSchema,
  validateSetScores,
  type SetScore,
} from "./set-scores";
import { challengeParticipants } from "./team-competition";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createHash } from "node:crypto";
import {
  officialVotingResult,
  matchVoteOutcome,
  voteOutcomeLabel,
} from "./match-vote-outcome";
import { editChatMessage } from "./edit-chat-message";
import type { Actor, Challenge, Message, State } from "./types";
import { ensure, LeagueError } from "./rules";
import {
  discussionTargets,
  isVotingMatch,
  matchVotingCutoff,
  matchVotingSettings,
} from "./match-voting-targets";
import {
  validateSetWinners,
  voteFormat,
  type MatchVoteFormat,
  type SetWinner,
} from "./match-vote-format";

export interface MatchVote {
  settledFingerprint?: string;
  settlementVersion?: number;
  _id: string;
  challengeId: string;
  userId: string;
  playerId: string;
  winnerId: string;
  /** Older records can omit format and are inferred from their prediction fields. */
  format?: MatchVoteFormat;
  setScore?: "2-0" | "2-1";
  setWinners?: SetWinner[];
  setScores?: SetScore[];
  isPublic?: boolean;
  winnerPoints?: number;
  exactScorePoints?: number;
  points?: number;
  settlement?: "settled" | "void";
  resultFingerprint?: string;
  settledAt?: string;
  createdAt: string;
  updatedAt: string;
  lockAt: string;
  withdrawnAt?: string;
  notifiedAt?: string;
}
export interface MatchDiscussionMessage extends Message {
  requestId: string;
}
const schema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("admin.match-discussion.edit"),
      challengeId: z.string().min(1).max(100),
      messageId: z.string().min(1).max(100),
      expectedUpdatedAt: z.string().datetime(),
      text: z.string().trim().min(1).max(2000),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.match-discussion.delete"),
      challengeId: z.string().min(1).max(100),
      messageId: z.string().min(1).max(100),
      expectedUpdatedAt: z.string().datetime(),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.match-vote.reset"),
      confirmation: z.literal("RESET"),
      releaseId: z.literal("players-1.8.0").default("players-1.8.0"),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.match-vote.announce"),
      sendAt: z.string().datetime(),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.match-vote.predict"),
      challengeId: z.string().min(1).max(100),
      format: z.enum(["set_tally", "set_winners", "set_scores"]),
      winnerId: z.string().min(1).max(100).optional(),
      setScore: z.enum(["2-0", "2-1"]).optional(),
      setWinners: z
        .array(z.enum(["attacker", "defender"]))
        .min(2)
        .max(3)
        .optional(),
      setScores: setScoresSchema.optional(),
      public: z.boolean().optional(),
      expectedUpdatedAt: z.string().datetime().nullable().optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.match-vote.settings"),
      expectedVersion: z.number().int().min(0),
      lockMinutes: z.union([z.literal(30), z.literal(60)]),
      predictionFormat: z
        .enum(["set_tally", "set_winners", "set_scores", "both"])
        .optional(),
      allowPublicPredictions: z.boolean().optional(),
      editPolicy: z.enum(["editable", "single"]).optional(),
      winnerPoints: z.number().int().min(0).max(100).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.match-vote.save"),
      challengeId: z.string().min(1).max(100),
      winnerId: z.string().min(1).max(100),
      public: z.boolean().optional(),
      expectedUpdatedAt: z.string().datetime().nullable().optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.match-vote.remove"),
      challengeId: z.string().min(1).max(100),
      expectedWinnerId: z.string().min(1).max(100),
      expectedUpdatedAt: z.string().datetime(),
    })
    .strict(),
  z
    .object({
      type: z.literal("admin.match-discussion.send"),
      challengeId: z.string().min(1).max(100),
      text: z.string().trim().min(1).max(2000),
      mentionIds: z.array(z.string().min(1).max(100)).max(20).default([]),
      requestId: z.string().uuid(),
    })
    .strict(),
]);
/** Account-level predictions shared by both workspaces; all writes are transactional. */
export function executeMatchVoting(
  state: State,
  actor: Actor,
  raw: unknown,
  timestamp = Date.now(),
) {
  const normalized =
    raw &&
    typeof raw === "object" &&
    "type" in raw &&
    /^(match-vote|match-discussion)\./.test(String(raw.type))
      ? { ...raw, type: `admin.${raw.type}` }
      : raw;
  const cmd = schema.parse(normalized),
    at = new Date(timestamp).toISOString();
  if (
    cmd.type === "admin.match-vote.reset" ||
    cmd.type === "admin.match-vote.settings" ||
    cmd.type === "admin.match-vote.announce"
  )
    ensure(
      actor.role === "admin",
      "Só os administradores podem configurar as apostas.",
      403,
    );
  ensure(
    state.players.some(
      (p) =>
        p._id === actor.playerId &&
        p.userId === actor.userId &&
        p.status === "active" &&
        !p.awaitingApproval &&
        !p.registrationRejectedAt,
    ),
    "Perfil indisponível.",
    403,
  );
  if (cmd.type === "admin.match-vote.reset") {
    if (
      state.audit.some(
        (e) =>
          e.action === cmd.type &&
          JSON.parse(e.details).releaseId === cmd.releaseId,
      )
    )
      return {
        reset: false,
        votes: 0,
        messages: 0,
        notificationIds: [] as string[],
      };
    const votes = state.matchVotes ?? [],
      messages = state.matchDiscussionMessages ?? [];
    const notificationIds = state.notifications
      .filter((n) => n.bettingNotice)
      .map((n) => n._id);
    state.matchVotes = [];
    state.matchDiscussionMessages = [];
    state.notifications = state.notifications.filter((n) => !n.bettingNotice);
    state.audit.push({
      _id: randomUUID(),
      userId: actor.userId,
      action: cmd.type,
      details: JSON.stringify({
        releaseId: cmd.releaseId,
        voteIds: votes.map((v) => v._id),
        messageIds: messages.map((m) => m._id),
        notificationIds,
      }),
      createdAt: at,
    });
    return {
      reset: true,
      votes: votes.length,
      messages: messages.length,
      notificationIds,
    };
  }
  if (cmd.type === "admin.match-vote.announce") {
    const previous = matchVotingSettings(state);
    if (previous.announcement) {
      ensure(
        previous.announcement.sendAt === cmd.sendAt,
        "O anúncio já está agendado.",
        409,
      );
      return { ok: true, sendAt: cmd.sendAt };
    }
    ensure(
      Date.parse(cmd.sendAt) > timestamp,
      "Escolhe uma hora futura para o anúncio.",
    );
    state.matchVotingSettings = [
      {
        ...previous,
        version: previous.version + 1,
        announcement: {
          sendAt: cmd.sendAt,
          createdBy: actor.userId,
          createdAt: at,
        },
      },
    ];
    state.audit.push({
      _id: randomUUID(),
      userId: actor.userId,
      action: cmd.type,
      details: JSON.stringify({ sendAt: cmd.sendAt }),
      createdAt: at,
    });
    return { ok: true, sendAt: cmd.sendAt };
  }
  if (cmd.type === "admin.match-vote.settings") {
    const before = matchVotingSettings(state);
    ensure(
      before.version === cmd.expectedVersion,
      "As regras mudaram. Atualiza antes de guardar.",
      409,
    );
    const after = {
      ...before,
      _id: "match-voting",
      version: before.version + 1,
      lockMinutes: cmd.lockMinutes,
      predictionFormat: cmd.predictionFormat ?? before.predictionFormat,
      allowPublicPredictions:
        cmd.allowPublicPredictions ?? before.allowPublicPredictions,
      editPolicy: cmd.editPolicy ?? before.editPolicy,
      winnerPoints: cmd.winnerPoints ?? before.winnerPoints,
      updatedAt: at,
      updatedBy: actor.userId,
    };
    state.matchVotingSettings = [after];
    state.audit.push({
      _id: randomUUID(),
      userId: actor.userId,
      action: cmd.type,
      details: JSON.stringify({ before, after }),
      createdAt: at,
    });
    return { ok: true };
  }
  const challenge = state.challenges.find((c) => c._id === cmd.challengeId);
  ensure(
    challenge && isVotingMatch(state, challenge),
    "Este jogo não está oficialmente publicado.",
    404,
  );
  if (
    cmd.type === "admin.match-vote.save" ||
    cmd.type === "admin.match-vote.predict" ||
    cmd.type === "admin.match-vote.remove"
  ) {
    const settings = matchVotingSettings(state);
    if (cmd.type === "admin.match-vote.save")
      ensure(
        [challenge.challengerId, challenge.defenderId].includes(cmd.winnerId),
        "Escolhe uma das duplas deste jogo.",
      );
    ensure(
      ["scheduled", "accepted", "schedule_pending"].includes(challenge.status),
      "A votação deste jogo está encerrada.",
      409,
    );
    const cutoff = matchVotingCutoff(state, challenge),
      existing = state.matchVotes?.find(
        (v) => v.userId === actor.userId && v.challengeId === challenge._id,
      );
    if (cmd.type === "admin.match-vote.save")
      ensure(
        existing &&
          !existing.withdrawnAt &&
          voteFormat(existing) === "winner_only",
        "Este formato antigo já não aceita novos palpites. Atualiza a aplicação.",
        409,
      );
    ensure(cutoff, "O jogo ainda não tem horário confirmado.");
    const lockAt =
      existing && existing.lockAt < cutoff ? existing.lockAt : cutoff;
    ensure(at < lockAt, "A votação deste jogo está encerrada.", 409);
    const before = existing ? { ...existing } : null;
    if (cmd.type === "admin.match-vote.remove") {
      if (!existing || existing.withdrawnAt) return { ok: true };
      ensure(
        existing.winnerId === cmd.expectedWinnerId &&
          existing.updatedAt === cmd.expectedUpdatedAt,
        "O teu voto mudou noutra sessão. Atualiza antes de o retirar.",
        409,
      );
      existing.withdrawnAt = at;
      existing.updatedAt = at;
      state.audit.push({
        _id: randomUUID(),
        userId: actor.userId,
        action: cmd.type,
        details: JSON.stringify({ before, challengeId: challenge._id }),
        createdAt: at,
      });
      return { ok: true };
    }
    if (cmd.type === "admin.match-vote.predict")
      ensure(
        settings.predictionFormat === "both" ||
          settings.predictionFormat === cmd.format,
        "Escolhe um dos formatos de palpite ativos.",
        409,
      );
    if (cmd.expectedUpdatedAt !== undefined)
      ensure(
        (existing?.updatedAt ?? null) === cmd.expectedUpdatedAt,
        "O teu palpite mudou noutra sessão. Atualiza antes de guardar.",
        409,
      );
    ensure(
      !existing || !!existing.withdrawnAt || settings.editPolicy === "editable",
      "O palpite já foi guardado. Só podes eliminá-lo antes do fecho; não pode ser editado.",
      409,
    );
    let prediction: {
      winnerId: string;
      format: MatchVoteFormat;
      setScore?: "2-0" | "2-1";
      setWinners?: SetWinner[];
      setScores?: SetScore[];
    };
    if (cmd.type === "admin.match-vote.predict") {
      if (cmd.format === "set_tally") {
        ensure(
          cmd.winnerId &&
            [challenge.challengerId, challenge.defenderId].includes(
              cmd.winnerId,
            ),
          "Escolhe uma das duplas deste jogo.",
        );
        ensure(cmd.setScore, "Escolhe o resultado em sets (2-0 ou 2-1).");
        ensure(
          !cmd.setWinners,
          "O resultado em sets não pode incluir vencedores por set.",
        );
        prediction = {
          winnerId: cmd.winnerId,
          format: "set_tally",
          setScore: cmd.setScore,
        };
      } else if (cmd.format === "set_winners") {
        ensure(
          !cmd.winnerId && !cmd.setScore,
          "O vencedor é calculado a partir dos sets.",
        );
        ensure(cmd.setWinners, "Indica o vencedor de cada set.");
        const { winnerSide } = validateSetWinners(cmd.setWinners);
        prediction = {
          winnerId:
            winnerSide === "attacker"
              ? challenge.challengerId
              : challenge.defenderId,
          format: "set_winners",
          setWinners: [...cmd.setWinners],
        };
      } else {
        ensure(
          !cmd.winnerId && !cmd.setScore && !cmd.setWinners,
          "O vencedor é calculado a partir do resultado dos sets.",
        );
        ensure(cmd.setScores, "Indica o resultado de cada set.");
        const attacks = cmd.setScores.filter(
          (set) => set.attacker > set.defender,
        ).length;
        const winnerId =
          attacks === 2 ? challenge.challengerId : challenge.defenderId;
        prediction = {
          winnerId,
          format: "set_scores",
          setScores: validateSetScores(
            cmd.setScores,
            challenge.challengerId,
            challenge.defenderId,
            winnerId,
          ),
        };
      }
    } else {
      prediction = { winnerId: cmd.winnerId, format: "winner_only" };
    }
    if (cmd.public === true && !settings.allowPublicPredictions)
      throw new LeagueError("Os palpites públicos estão desativados.", 403);
    const isPublic = settings.allowPublicPredictions
      ? (cmd.public ??
        (existing && !existing.withdrawnAt ? !!existing.isPublic : false))
      : false;
    if (existing) {
      const resubmitting = !!existing.withdrawnAt;
      delete existing.withdrawnAt;
      existing.winnerId = prediction.winnerId;
      existing.format = prediction.format;
      if (prediction.setScore) existing.setScore = prediction.setScore;
      else delete existing.setScore;
      if (prediction.setWinners)
        existing.setWinners = [...prediction.setWinners];
      else delete existing.setWinners;
      if (prediction.setScores)
        existing.setScores = prediction.setScores.map((set) => ({ ...set }));
      else delete existing.setScores;
      existing.isPublic = isPublic;
      existing.updatedAt = at;
      existing.lockAt = lockAt;
      if (resubmitting) {
        existing.winnerPoints = settings.winnerPoints;
        existing.exactScorePoints = 0;
      } else {
        existing.winnerPoints ??= settings.winnerPoints;
        existing.exactScorePoints ??= 0;
      }
      delete existing.points;
      delete existing.settlement;
      delete existing.resultFingerprint;
      delete existing.settledAt;
    } else
      (state.matchVotes ??= []).push({
        _id: randomUUID(),
        challengeId: challenge._id,
        userId: actor.userId,
        playerId: actor.playerId,
        winnerId: prediction.winnerId,
        format: prediction.format,
        ...(prediction.setScore ? { setScore: prediction.setScore } : {}),
        ...(prediction.setWinners
          ? { setWinners: [...prediction.setWinners] }
          : {}),
        ...(prediction.setScores
          ? { setScores: prediction.setScores.map((set) => ({ ...set })) }
          : {}),
        isPublic,
        winnerPoints: settings.winnerPoints,
        exactScorePoints: 0,
        createdAt: at,
        updatedAt: at,
        lockAt,
      });
    state.audit.push({
      _id: randomUUID(),
      userId: actor.userId,
      action: cmd.type,
      details: JSON.stringify({
        before,
        challengeId: challenge._id,
        winnerId: prediction.winnerId,
        format: prediction.format,
        setScore: prediction.setScore,
        setWinners: prediction.setWinners,
        setScores: prediction.setScores,
        isPublic,
      }),
      createdAt: at,
    });
    const saved = state.matchVotes!.find(
      (v) => v.userId === actor.userId && v.challengeId === challenge._id,
    )!;
    if (!saved.notifiedAt) {
      for (const playerId of challengeParticipants(challenge, state.players))
        bettingNotice(
          state,
          actor.playerId,
          playerId,
          "Novo palpite no teu jogo",
          `Alguém guardou um palpite para o resultado do teu jogo #${challenge.number}. Vê os palpites na Central de Apostas.`,
          `bet:${challenge._id}:${randomUUID()}`,
          at,
          challenge._id,
        );
      saved.notifiedAt = at;
    }
    return { ok: true };
  }
  if (
    cmd.type === "admin.match-discussion.edit" ||
    cmd.type === "admin.match-discussion.delete"
  )
    return editChatMessage(
      state,
      actor,
      state.matchDiscussionMessages ?? [],
      cmd,
      at,
    );
  const duplicate = state.matchDiscussionMessages?.find(
    (m) => m.requestId === cmd.requestId,
  );
  if (duplicate) {
    ensure(
      duplicate.playerId === actor.playerId &&
        duplicate.challengeId === cmd.challengeId &&
        duplicate.text === cmd.text &&
        JSON.stringify(duplicate.mentions?.map((m) => m.playerId) ?? []) ===
          JSON.stringify([...new Set(cmd.mentionIds)]),
      "Este pedido já foi utilizado com outros valores.",
      409,
    );
    return { id: duplicate._id };
  }
  const targets = discussionTargets(state);
  const mentions = [...new Set(cmd.mentionIds)].map((id) => {
    const target = targets.find((t) => t.playerId === id);
    ensure(
      target && cmd.text.includes(`@${target.name}`),
      "Escolhe uma pessoa da lista de menções.",
    );
    return target;
  });
  const message: MatchDiscussionMessage = {
    _id: randomUUID(),
    challengeId: challenge._id,
    playerId: actor.playerId,
    text: cmd.text,
    mentions,
    requestId: cmd.requestId,
    createdAt: at,
  };
  (state.matchDiscussionMessages ??= []).push(message);
  state.audit.push({
    _id: randomUUID(),
    userId: actor.userId,
    action: cmd.type,
    details: JSON.stringify({
      messageId: message._id,
      challengeId: challenge._id,
      mentionIds: mentions.map((m) => m.playerId),
    }),
    createdAt: at,
  });
  const recipients = new Set([
    ...challengeParticipants(challenge, state.players),
    ...(state.matchDiscussionMessages ?? [])
      .filter((m) => m.challengeId === challenge._id)
      .map((m) => m.playerId),
    ...mentions.map((m) => m.playerId),
  ]);
  for (const playerId of recipients)
    bettingNotice(
      state,
      actor.playerId,
      playerId,
      mentions.some((m) => m.playerId === playerId)
        ? "Mencionaram-te na conversa do jogo"
        : "Nova mensagem na conversa do jogo",
      `${state.players.find((p) => p._id === actor.playerId)?.name ?? "Jogador"}: ${cmd.text}`,
      `bet-chat:${message._id}:${playerId}`,
      at,
      challenge._id,
      message._id,
    );
  return { id: message._id };
}

function bettingNotice(
  state: State,
  sender: string | undefined,
  playerId: string,
  title: string,
  body: string,
  dedupe: string,
  at: string,
  challengeId?: string,
  chatMessageId?: string,
) {
  const player = state.players.find((p) => p._id === playerId);
  if (
    !player ||
    playerId === sender ||
    player.status !== "active" ||
    player.awaitingApproval ||
    player.registrationRejectedAt ||
    state.notifications.some((n) => n.dedupe === dedupe)
  )
    return;
  const notice: State["notifications"][number] = {
    _id: randomUUID(),
    playerId,
    title,
    body,
    dedupe,
    read: false,
    createdAt: at,
    kind: "general" as const,
    bettingNotice: true,
    challengeId,
    chatMessageId,
  };
  state.notifications.push(notice);
  return notice;
}
/** Provisional updates never settle bets or replace official-result notifications. */
export function notifyMatchVoteLiveScore(
  state: State,
  challenge: Challenge,
  timestamp: number,
) {
  const score = challenge.liveScore;
  if (!score || !isVotingMatch(state, challenge)) return;
  const recipients = new Set<string>();
  for (const vote of state.matchVotes ?? []) {
    if (
      vote.challengeId !== challenge._id ||
      vote.withdrawnAt ||
      recipients.has(vote.userId)
    )
      continue;
    const player = state.players.find(
      (p) => p._id === vote.playerId && p.userId === vote.userId,
    );
    if (!player) continue;
    recipients.add(vote.userId);
    const notice = bettingNotice(
      state,
      undefined,
      player._id,
      "Marcador em direto atualizado",
      `Jogo #${challenge.number} · Sets (ataque / defesa): ${score.attacker}–${score.defender}.${score.games ? ` Jogos por set: ${formatSetScores(score.games)}.` : ""} Marcador provisório; o resultado oficial ainda não foi confirmado.`,
      `bet-live:${challenge._id}:${score.scheduledAt}:${score.version}:${vote.userId}`,
      new Date(timestamp).toISOString(),
      challenge._id,
    );
    if (notice) {
      notice.deliveryChannels = ["push"];
      notice.bettingLiveScore = {
        userId: vote.userId,
        version: score.version,
        scheduledAt: score.scheduledAt,
      };
    }
  }
}

/** Official result changes notify active bettors once per version, including corrections. */
export function settleMatchVotes(
  state: State,
  timestamp: number,
  challengeId: string,
) {
  const at = new Date(timestamp).toISOString();
  const settings = matchVotingSettings(state);
  for (const c of state.challenges.filter(
    (c) => c._id === challengeId && isVotingMatch(state, c),
  )) {
    const official = officialVotingResult(state, c);
    if (!official) continue;
    const fingerprint = createHash("sha256")
      .update(
        JSON.stringify([
          official.result.winnerId,
          official.sets ?? null,
          official.result.score ?? null,
        ]),
      )
      .digest("hex");
    for (const vote of state.matchVotes ?? []) {
      if (
        vote.challengeId !== c._id ||
        vote.withdrawnAt ||
        (vote.settledFingerprint === fingerprint &&
          vote.settlement === "settled")
      )
        continue;
      const player = state.players.find(
        (p) => p._id === vote.playerId && p.userId === vote.userId,
      );
      if (
        !player ||
        player.status !== "active" ||
        player.awaitingApproval ||
        player.registrationRejectedAt
      )
        continue;
      const corrected = !!vote.settledFingerprint;
      vote.settlementVersion = (vote.settlementVersion ?? 0) + 1;
      const outcome = matchVoteOutcome(
        vote,
        official.result.winnerId,
        official.sets,
        official.result.score,
      );
      const points =
        outcome === "miss"
          ? 0
          : (vote.winnerPoints ?? settings.winnerPoints) +
            (outcome === "exact"
              ? (vote.exactScorePoints ?? settings.exactScorePoints)
              : 0);
      vote.points = points;
      vote.settlement = "settled";
      vote.resultFingerprint = fingerprint;
      vote.settledAt = at;
      const notice = bettingNotice(
        state,
        undefined,
        player._id,
        corrected
          ? "Resultado do teu palpite atualizado"
          : "O resultado do teu palpite já está disponível",
        `Jogo #${c.number}: ${voteOutcomeLabel[outcome]} ${points} ${points === 1 ? "ponto" : "pontos"}.${official.sets ? ` Resultado oficial (ataque / defesa): ${formatSetScores(official.sets)}.` : official.result.score ? ` Resultado oficial: ${official.result.score}.` : ""}`,
        `bet-result:${c._id}:${vote.userId}:${vote.settlementVersion}`,
        at,
        c._id,
      );
      if (notice) notice.deliveryChannels = ["push"];
      if (notice)
        notice.bettingResult = {
          userId: vote.userId,
          version: vote.settlementVersion,
          fingerprint,
        };
      vote.settledFingerprint = fingerprint;
    }
  }
}
export function processMatchVotingAnnouncement(
  state: State,
  timestamp: number,
) {
  const announcement = state.matchVotingSettings?.[0]?.announcement;
  if (
    !announcement ||
    announcement.sentAt ||
    timestamp < Date.parse(announcement.sendAt)
  )
    return;
  const at = new Date(timestamp).toISOString();
  for (const player of state.players)
    bettingNotice(
      state,
      undefined,
      player._id,
      "A Central de Apostas já está disponível! 🎾",
      "Prevê os resultados dos sets, acompanha os teus palpites e conversa sobre cada jogo. Um palpite por pessoa, partilhado entre os teus espaços. Toca nesta notificação para entrar.",
      `betting-launch:${announcement.sendAt}:${player._id}`,
      at,
    );
  for (const n of state.notifications.filter((n) =>
    n.dedupe?.startsWith(`betting-launch:${announcement.sendAt}:`),
  ))
    n.deliveryChannels = ["push"];
  announcement.sentAt = at;
  state.audit.push({
    _id: randomUUID(),
    userId: "system",
    action: "match-vote.announced",
    details: JSON.stringify({ sendAt: announcement.sendAt }),
    createdAt: at,
  });
}
