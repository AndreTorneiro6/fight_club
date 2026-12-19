import { selectBettingWeek } from "./betting-helper";
import { test, expect, type Page } from "@playwright/test";
import { enterAdminWorkspace, openAdminSection } from "./workspace-helper";

async function login(page: Page, email: string, admin = false) {
  await page.goto("/auth");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Palavra-passe", { exact: true })
    .fill("FightClub2026!");
  await page.getByRole("button", { name: "Entrar na arena" }).click();
  await expect(page).toHaveURL(/\/inicio/);
  if (admin) await enterAdminWorkspace(page);
  await page
    .getByRole("button", { name: "Saltar visita", exact: true })
    .click();
}

test("admin configures formats, public predictions and edit policy; players choose per-set winners, publish, edit and recast", async ({
  page,
  browser,
}) => {
  await login(page, "admin@fightclub.local", true);
  const post = async (data: unknown) => {
    const response = await page.request.post("/api/league", {
      headers: { Origin: new URL(page.url()).origin },
      data,
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json();
  };
  const game = await post({
    type: "admin.challenge.create",
    challengerId: "player-2",
    defenderId: "player-1",
  });
  await post({ type: "challenge.respond", challengeId: game.id, accept: true });
  const start = new Date(Date.now() + 86400000);
  start.setUTCHours(19, 30, 0, 0);
  await post({
    type: "admin.match.update",
    challengeId: game.id,
    expectedScheduleState: JSON.stringify(["accepted", null, null]),
    start: start.toISOString(),
    courtId: "campo-1",
    minutes: 90,
    note: "Teste de formatos e palpites públicos",
  });
  const state = await (await page.request.get("/api/league")).json();
  const challenge = state.challenges.find((c: any) => c._id === game.id);
  const attackerName = state.players.find(
    (p: any) => p._id === challenge.challengerId,
  ).name;
  const defenderName = state.players.find(
    (p: any) => p._id === challenge.defenderId,
  ).name;

  await openAdminSection(page, "Central de Apostas");
  const central = page.getByRole("region", {
    name: "Central de Apostas",
    exact: true,
  });
  await central
    .getByLabel("Fechar votação antes do jogo", { exact: true })
    .selectOption("60");
  await central
    .getByLabel("Formato dos palpites", { exact: true })
    .selectOption("both");
  await central
    .getByLabel("Alteração de palpites", { exact: true })
    .selectOption("editable");
  await central
    .getByLabel("Pontos pelo vencedor certo", { exact: true })
    .fill("4");
  await central
    .getByLabel("Bónus pelo resultado exato", { exact: true })
    .fill("2");
  await central
    .getByLabel("Permitir palpites públicos", { exact: true })
    .check();
  await central
    .getByRole("button", { name: "Guardar regras das apostas", exact: true })
    .click();
  await expect
    .poll(async () => {
      const current = await (await page.request.get("/api/league")).json();
      const settings = current.matchVotingSettings?.[0];
      return [
        settings?.lockMinutes,
        settings?.predictionFormat,
        settings?.allowPublicPredictions,
        settings?.editPolicy,
        settings?.winnerPoints,
        settings?.exactScorePoints,
      ];
    })
    .toEqual([60, "both", true, "editable", 4, 2]);

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const player = await context.newPage();
    await login(player, "adversario@fightclub.local");
    const viewerState = await (await player.request.get("/api/league")).json();
    const ownName = viewerState.players.find(
      (p: any) => p._id === viewerState.actor.playerId,
    ).name;
    await player.goto("/apostas");
    await selectBettingWeek(player, challenge);
    const playerCentral = player.getByRole("region", {
      name: "Central de Apostas",
      exact: true,
    });
    const card = playerCentral.getByRole("article", {
      name: `Votação do jogo ${challenge.number}`,
      exact: true,
    });
    await card
      .getByRole("button", { name: "Prever resultado", exact: true })
      .click();
    const dialog = player.getByRole("dialog", {
      name: `O teu palpite · Jogo #${challenge.number}`,
    });
    await dialog
      .getByRole("group", { name: "Formato do palpite", exact: true })
      .getByRole("button", { name: "Vencedor de cada set", exact: true })
      .click();
    await dialog
      .getByRole("group", {
        name: "Vencedor do 1.º set",
        exact: true,
      })
      .getByRole("button", { name: attackerName, exact: true })
      .click();
    await dialog
      .getByRole("group", {
        name: "Vencedor do 2.º set",
        exact: true,
      })
      .getByRole("button", { name: defenderName, exact: true })
      .click();
    await dialog
      .getByRole("group", {
        name: "Vencedor do 3.º set",
        exact: true,
      })
      .getByRole("button", { name: attackerName, exact: true })
      .click();
    await dialog
      .getByRole("checkbox", { name: /Tornar este palpite público/ })
      .check();
    const setPrediction = `${attackerName} vence · sets: ${attackerName} / ${defenderName} / ${attackerName}`;
    await dialog
      .getByRole("button", { name: "Guardar palpite", exact: true })
      .click();
    await expect(
      card.getByRole("button", { name: /O teu palpite:/ }),
    ).toContainText(setPrediction);
    await expect(
      card.getByRole("button", { name: /O teu palpite:/ }),
    ).toContainText("Público");
    const publicSection = card.getByRole("region", {
      name: `Palpites públicos do jogo ${challenge.number}`,
      exact: true,
    });
    await expect(publicSection).toContainText(ownName);
    await expect(publicSection).toContainText(setPrediction);

    const observerContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    try {
      const observer = await observerContext.newPage();
      await login(observer, "jogador@fightclub.local");
      await observer.goto("/apostas");
      await selectBettingWeek(observer, challenge);
      const observerCard = observer
        .getByRole("region", { name: "Central de Apostas", exact: true })
        .getByRole("article", {
          name: `Votação do jogo ${challenge.number}`,
          exact: true,
        });
      await expect(
        observerCard.getByRole("region", {
          name: `Palpites públicos do jogo ${challenge.number}`,
          exact: true,
        }),
      ).toContainText(ownName);
      await expect(observerCard).toContainText(setPrediction);

      await card
        .getByRole("button", { name: "Editar palpite", exact: true })
        .click();
      await dialog
        .getByRole("group", { name: "Formato do palpite", exact: true })
        .getByRole("button", {
          name: "Vencedor + sets (2-0/2-1)",
          exact: true,
        })
        .click();
      await dialog
        .getByRole("group", { name: "Equipa vencedora", exact: true })
        .getByRole("button", { name: new RegExp(defenderName) })
        .click();
      await dialog
        .getByRole("group", { name: "Resultado em sets", exact: true })
        .getByRole("button", { name: "2-1", exact: true })
        .click();
      await dialog
        .getByRole("checkbox", { name: /Tornar este palpite público/ })
        .uncheck();
      await dialog
        .getByRole("button", { name: "Guardar palpite", exact: true })
        .click();
      const editedPrediction = `${defenderName} vence · 2-1`;
      await expect(
        card.getByRole("button", { name: /O teu palpite:/ }),
      ).toContainText(editedPrediction);
      await expect(
        card.getByRole("button", { name: /O teu palpite:/ }),
      ).not.toContainText("Público");
      await expect(publicSection).not.toContainText(ownName);
      await observer.reload();
      await selectBettingWeek(observer, challenge);
      await expect(
        observerCard.getByRole("region", {
          name: `Palpites públicos do jogo ${challenge.number}`,
          exact: true,
        }),
      ).not.toContainText(ownName);
    } finally {
      await observerContext.close();
    }

    const beforeSingle = await (await page.request.get("/api/league")).json();
    const currentSettings = beforeSingle.matchVotingSettings?.[0];
    await post({
      type: "admin.match-vote.settings",
      expectedVersion: currentSettings?.version ?? 0,
      lockMinutes: 60,
      predictionFormat: "both",
      allowPublicPredictions: true,
      editPolicy: "single",
      winnerPoints: 4,
      exactScorePoints: 2,
    });
    await player.reload();
    await selectBettingWeek(player, challenge);
    await card
      .getByRole("button", { name: /O teu palpite:/ })
      .click();
    await expect(
      card.getByRole("button", { name: "Prever resultado", exact: true }),
    ).toBeVisible();
    await card
      .getByRole("button", { name: "Prever resultado", exact: true })
      .click();
    await dialog
      .getByRole("group", { name: "Equipa vencedora", exact: true })
      .getByRole("button", { name: new RegExp(attackerName) })
      .click();
    await dialog
      .getByRole("group", { name: "Resultado em sets", exact: true })
      .getByRole("button", { name: "2-0", exact: true })
      .click();
    await dialog
      .getByRole("button", { name: "Guardar palpite", exact: true })
      .click();
    await expect(
      card.getByRole("button", { name: /O teu palpite:/ }),
    ).toContainText(`${attackerName} vence · 2-0`);
    await expect(
      card.getByRole("button", { name: "Editar palpite", exact: true }),
    ).toHaveCount(0);
    const finalPlayer = await (await player.request.get("/api/league")).json();
    expect(finalPlayer.matchVotes).toHaveLength(1);
    expect(finalPlayer.matchVotes[0].format).toBe("set_tally");
    expect(finalPlayer.matchVotes[0].setScore).toBe("2-0");
    expect(finalPlayer.matchVotes[0].isPublic).toBe(false);
  } finally {
    const current = await (await page.request.get("/api/league")).json();
    const settings = current.matchVotingSettings?.[0];
    await post({
      type: "admin.match-vote.settings",
      expectedVersion: settings?.version ?? 0,
      lockMinutes: 30,
      predictionFormat: "set_tally",
      allowPublicPredictions: true,
      editPolicy: "editable",
      winnerPoints: 3,
      exactScorePoints: 2,
    });
    await context.close();
  }
});
