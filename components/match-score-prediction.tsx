"use client";
import { useRef, useState } from "react";
import { X } from "lucide-react";
import type { Challenge } from "@/lib/types";
import type { MatchVote } from "@/lib/match-voting";
import type { MatchVotingSettings } from "@/lib/match-voting-targets";
import {
  setTallyFromSetScores,
  setWinnersFromSetScores,
  validateSetWinners,
  voteFormat,
  votePredictionText,
  type PredictionFormat,
  type SetWinner,
} from "@/lib/match-vote-format";
import styles from "./admin-match-voting.module.css";
import {
  matchScorePrediction,
  requiredPredictionSets,
} from "@/lib/match-score-prediction";

type DraftSetWinners = [SetWinner | null, SetWinner | null, SetWinner | null];
const emptySetWinners = (): DraftSetWinners => [null, null, null];
type DraftSetScores = [
  { attacker: string; defender: string },
  { attacker: string; defender: string },
  { attacker: string; defender: string },
];
const emptySetScores = (): DraftSetScores => [
  { attacker: "", defender: "" },
  { attacker: "", defender: "" },
  { attacker: "", defender: "" },
];

export default function MatchScorePrediction({
  game,
  attacker,
  defender,
  own,
  open,
  busy,
  settings,
  run,
}: {
  game: Challenge;
  attacker: string;
  defender: string;
  own?: MatchVote;
  open: boolean;
  busy: boolean;
  settings: MatchVotingSettings;
  run: (cmd: unknown, message?: string) => Promise<unknown>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [format, setFormat] = useState<PredictionFormat>("set_tally");
  const [winnerId, setWinnerId] = useState("");
  const [setScore, setSetScore] = useState<"2-0" | "2-1">("2-0");
  const [setWinnerDraft, setSetWinnerDraft] =
    useState<DraftSetWinners>(emptySetWinners);
  const [setScoreDraft, setSetScoreDraft] =
    useState<DraftSetScores>(emptySetScores);
  const [isPublic, setIsPublic] = useState(false);
  const [error, setError] = useState("");
  const [expected, setExpected] = useState<string | null>(null);
  const mine = own?.withdrawnAt ? undefined : own;
  const availableFormats: PredictionFormat[] =
    settings.predictionFormat === "both"
      ? ["set_tally", "set_winners", "set_scores"]
      : [settings.predictionFormat];

  const preparedSetWinners = (): SetWinner[] | undefined => {
    const [first, second, third] = setWinnerDraft;
    if (!first || !second) return;
    if (first === second) return [first, second];
    if (!third) return;
    return [first, second, third];
  };

  const enteredSetScores = setScoreDraft
    .filter((set) => set.attacker !== "" || set.defender !== "")
    .map((set) => ({
      attacker: Number(set.attacker),
      defender: Number(set.defender),
    }));
  const scoreSetCount =
    requiredPredictionSets(enteredSetScores.slice(0, 2)) ?? 2;
  const predictionSetScores = enteredSetScores.slice(0, scoreSetCount);
  let preview: { winnerId: string; setScore: "2-0" | "2-1" } | undefined;
  if (format === "set_tally") {
    if (winnerId) preview = { winnerId, setScore };
  } else if (format === "set_winners") {
    const winners = preparedSetWinners();
    if (winners) {
      try {
        const { winnerSide, setScore: tally } = validateSetWinners(winners);
        preview = {
          winnerId:
            winnerSide === "attacker" ? game.challengerId : game.defenderId,
          setScore: tally,
        };
      } catch {}
    }
  } else if (predictionSetScores.length === scoreSetCount) {
    try {
      const prediction = matchScorePrediction(
        predictionSetScores,
        game.challengerId,
        game.defenderId,
      );
      const tally = setTallyFromSetScores(prediction.setScores);
      if (tally) preview = { winnerId: prediction.winnerId, setScore: tally };
    } catch {}
  }

  const edit = () => {
    const existingFormat = mine ? voteFormat(mine) : undefined;
    const initialFormat: PredictionFormat =
      (existingFormat === "set_tally" ||
        existingFormat === "set_winners" ||
        existingFormat === "set_scores") &&
      availableFormats.includes(existingFormat)
        ? existingFormat
        : availableFormats[0];
    setFormat(initialFormat);
    setWinnerId(mine?.winnerId ?? "");
    setSetScore(
      mine?.setScore ??
        (mine?.setScores
          ? (setTallyFromSetScores(mine.setScores) ?? "2-0")
          : "2-0"),
    );
    const existingWinners =
      mine?.setWinners ??
      (mine?.setScores ? setWinnersFromSetScores(mine.setScores) : []);
    setSetWinnerDraft([
      existingWinners[0] ?? null,
      existingWinners[1] ?? null,
      existingWinners[2] ?? null,
    ]);
    setSetScoreDraft(
      [0, 1, 2].map((index) => ({
        attacker: mine?.setScores?.[index]?.attacker.toString() ?? "",
        defender: mine?.setScores?.[index]?.defender.toString() ?? "",
      })) as DraftSetScores,
    );
    setIsPublic(!!mine?.isPublic && settings.allowPublicPredictions);
    setExpected(own?.updatedAt ?? null);
    setError("");
    dialog.current?.showModal();
  };

  const chooseSetWinner = (index: number, side: SetWinner) =>
    setSetWinnerDraft((current) => {
      const next: DraftSetWinners = [...current] as DraftSetWinners;
      next[index] = side;
      if (index < 2 && next[0] && next[1] && next[0] === next[1])
        next[2] = null;
      return next;
    });

  const neededSetCount =
    setWinnerDraft[0] &&
    setWinnerDraft[1] &&
    setWinnerDraft[0] !== setWinnerDraft[1]
      ? 3
      : 2;

  return (
    <div className="stack">
      {mine && (
        <button
          className={styles.savedPrediction}
          disabled={busy || !open}
          onClick={() =>
            void run(
              {
                type: "match-vote.remove",
                challengeId: game._id,
                expectedWinnerId: mine.winnerId,
                expectedUpdatedAt: mine.updatedAt,
              },
              "Palpite retirado.",
            )
          }
        >
          <strong>
            O teu palpite:{" "}
            {votePredictionText(mine, {
              attackerId: game.challengerId,
              attackerName: attacker,
              defenderId: game.defenderId,
              defenderName: defender,
            })}
          </strong>
          <small>
            {mine.isPublic && settings.allowPublicPredictions
              ? "Público · "
              : ""}
            {open ? "Toca novamente para retirar" : "Palpite encerrado"}
          </small>
        </button>
      )}
      {mine && open && settings.editPolicy === "editable" && (
        <button disabled={busy} onClick={edit}>
          Editar palpite
        </button>
      )}
      {!mine && (
        <button disabled={!open || busy} onClick={edit}>
          Prever resultado
        </button>
      )}
      {mine && (
        <small className="muted">
          {settings.editPolicy === "editable"
            ? "Podes alterar o palpite até ao fecho."
            : "O palpite não pode ser editado. Podes eliminá-lo antes do fecho."}
        </small>
      )}
      <dialog
        ref={dialog}
        className={styles.scoreDialog}
        aria-labelledby={`prediction-title-${game._id}`}
      >
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            try {
              if (format === "set_winners" && !preparedSetWinners())
                throw new Error("Escolhe o vencedor dos sets indicados.");
              if (format === "set_tally" && !winnerId)
                throw new Error("Escolhe uma das duplas deste jogo.");
              const saved = await run(
                format === "set_winners"
                  ? {
                      type: "match-vote.predict",
                      challengeId: game._id,
                      format,
                      setWinners: preparedSetWinners(),
                      public: isPublic,
                      expectedUpdatedAt: expected,
                    }
                  : format === "set_scores"
                    ? {
                        type: "match-vote.predict",
                        challengeId: game._id,
                        format,
                        setScores: predictionSetScores,
                        public: isPublic,
                        expectedUpdatedAt: expected,
                      }
                    : {
                        type: "match-vote.predict",
                        challengeId: game._id,
                        format,
                        winnerId,
                        setScore,
                        public: isPublic,
                        expectedUpdatedAt: expected,
                      },
                "Palpite guardado.",
              );
              if (saved) dialog.current?.close();
            } catch (cause) {
              setError(
                cause instanceof Error ? cause.message : "Revê o teu palpite.",
              );
            }
          }}
        >
          <div className="row between">
            <h2 id={`prediction-title-${game._id}`}>
              O teu palpite · Jogo #{game.number}
            </h2>
            <button
              type="button"
              className="icon-button"
              aria-label="Fechar palpite"
              onClick={() => dialog.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <p className={styles.predictionNotice}>
            É apenas uma previsão. Não altera o resultado oficial do jogo.{" "}
            {settings.editPolicy === "editable"
              ? "Podes alterar o palpite até ao fecho."
              : "Depois de guardar, só podes eliminar o palpite antes do fecho."}
          </p>
          <div className={styles.setTeams}>
            <strong>
              {attacker}
              <small>ATAQUE</small>
            </strong>
            <strong>
              {defender}
              <small>DEFESA</small>
            </strong>
          </div>
          {availableFormats.length > 1 && (
            <div
              className={`tabs ${styles.formatChoices}`}
              role="group"
              aria-label="Formato do palpite"
            >
              {(
                [
                  ["set_tally", "Vencedor + sets (2-0/2-1)"],
                  ["set_winners", "Vencedor de cada set"],
                  ["set_scores", "Resultado de cada set"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={format === id}
                  className={format === id ? "active" : ""}
                  disabled={busy}
                  onClick={() => {
                    setFormat(id);
                    setError("");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {format === "set_tally" ? (
            <>
              <div
                className={styles.choices}
                role="group"
                aria-label="Equipa vencedora"
              >
                {[
                  { id: game.challengerId, name: attacker, side: "ATAQUE" },
                  { id: game.defenderId, name: defender, side: "DEFESA" },
                ].map((team) => (
                  <button
                    key={team.id}
                    type="button"
                    className={
                      winnerId === team.id
                        ? `${styles.teamSummary} ${styles.selectedTeam}`
                        : styles.teamSummary
                    }
                    aria-pressed={winnerId === team.id}
                    disabled={busy}
                    onClick={() => setWinnerId(team.id)}
                  >
                    <small className={styles.position}>{team.side}</small>
                    <strong>{team.name}</strong>
                    <span>
                      {winnerId === team.id ? "✓ Vencedora" : "Escolher"}
                    </span>
                  </button>
                ))}
              </div>
              <div className="tabs" role="group" aria-label="Resultado em sets">
                {(["2-0", "2-1"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={setScore === option}
                    className={setScore === option ? "active" : ""}
                    disabled={busy}
                    onClick={() => setSetScore(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </>
          ) : format === "set_winners" ? (
            <>
              {Array.from({ length: neededSetCount }, (_, index) => (
                <fieldset
                  key={index}
                  className={styles.setRow}
                  role="group"
                  aria-label={`Vencedor do ${index + 1}.º set`}
                >
                  <legend>{index + 1}.º set</legend>
                  {[
                    { side: "attacker" as const, name: attacker },
                    { side: "defender" as const, name: defender },
                  ].map((team) => (
                    <button
                      key={team.side}
                      type="button"
                      aria-pressed={setWinnerDraft[index] === team.side}
                      className={
                        setWinnerDraft[index] === team.side ? "primary" : ""
                      }
                      disabled={busy}
                      onClick={() => chooseSetWinner(index, team.side)}
                    >
                      {team.name}
                    </button>
                  ))}
                </fieldset>
              ))}
              <small className="muted">
                {neededSetCount === 3
                  ? "Um set para cada dupla: escolhe o terceiro."
                  : "O terceiro set aparece apenas se cada dupla ganhar um dos dois primeiros."}
              </small>
            </>
          ) : (
            <fieldset className={`${styles.scoreEntry} stack`}>
              <legend>Resultado por set · ATAQUE / DEFESA</legend>
              <p className="muted">
                Indica os jogos de cada dupla. O 3.º set só é necessário se o
                resultado estiver 1–1; aceita super tie-break.
              </p>
              <div
                className={`${styles.scoreHeader} ${scoreSetCount === 2 ? styles.twoSets : ""}`}
                aria-hidden="true"
              >
                <span>Dupla</span>
                {Array.from({ length: scoreSetCount }, (_, index) => (
                  <strong key={index}>Set {index + 1}</strong>
                ))}
              </div>
              {(
                [
                  ["attacker", attacker, "ATAQUE"],
                  ["defender", defender, "DEFESA"],
                ] as const
              ).map(([side, name, label]) => (
                <div
                  className={`${styles.scoreTeam} ${scoreSetCount === 2 ? styles.twoSets : ""}`}
                  key={side}
                >
                  <span>
                    <strong>{name}</strong>
                    <small>{label}</small>
                  </span>
                  {Array.from({ length: scoreSetCount }, (_, index) => (
                    <input
                      key={index}
                      aria-label={`${index + 1}.º set ${label}`}
                      type="number"
                      min={0}
                      max={99}
                      inputMode="numeric"
                      required
                      value={setScoreDraft[index][side]}
                      onChange={(event) =>
                        setSetScoreDraft((current) => {
                          const next = current.map((set) => ({
                            ...set,
                          })) as DraftSetScores;
                          next[index][side] = event.target.value;
                          if (scoreSetCount === 2)
                            next[2] = { attacker: "", defender: "" };
                          return next;
                        })
                      }
                    />
                  ))}
                </div>
              ))}
              {enteredSetScores.length >= 2 && !preview && (
                <small className={styles.scoreHint} role="status">
                  Confirma resultados válidos (6–0 a 6–4, 7–5, 7–6; super
                  tie-break no 3.º set).
                </small>
              )}
            </fieldset>
          )}
          {preview && (
            <p>
              Este palpite prevê a vitória de{" "}
              <strong>
                {preview.winnerId === game.challengerId ? attacker : defender}
              </strong>{" "}
              · {preview.setScore}
            </p>
          )}
          {settings.allowPublicPredictions && (
            <label className={styles.publicToggle}>
              <input
                type="checkbox"
                checked={isPublic}
                disabled={busy}
                onChange={(event) => setIsPublic(event.target.checked)}
              />
              <span>
                Tornar este palpite público
                <small>
                  Os outros jogadores veem o teu nome e a previsão. Por defeito
                  o teu nome não aparece e o palpite só entra nos totais
                  agregados.
                </small>
              </span>
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className="primary"
            disabled={busy || !open || !preview}
            type="submit"
          >
            Guardar palpite
          </button>
        </form>
      </dialog>
    </div>
  );
}
