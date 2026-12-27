import { selectBettingWeek } from "./betting-helper";
import { test, expect } from "@playwright/test";
import {
  enterAdminWorkspace,
  openAdminSection,
  switchWorkspace,
} from "./workspace-helper";

test("central shares one prediction across workspaces and keeps configuration admin-only on mobile", async ({
  page,
  browser,
}) => {
  await page.goto("/auth");
  await page.getByLabel("Email", { exact: true }).fill("admin@fightclub.local");
  await page
    .getByLabel("Palavra-passe", { exact: true })
    .fill("FightClub2026!");
  await page.getByRole("button", { name: "Entrar na arena" }).click();
  await expect(page).toHaveURL(/\/inicio/);
  await enterAdminWorkspace(page);
  await page
    .getByRole("button", { name: "Saltar visita", exact: true })
    .click();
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
    note: "Teste privado da votação",
  });
  await page.reload();
  await openAdminSection(page, "Regras das apostas");
  const central = page.getByRole("region", {
    name: "Central de Apostas",
    exact: true,
  });
  await central
    .getByLabel("Fechar votação antes do jogo", { exact: true })
    .selectOption("60");
  await central
    .getByRole("button", { name: "Guardar regras das apostas", exact: true })
    .click();
  await expect(
    central.getByLabel("Fechar votação antes do jogo", { exact: true }),
  ).toHaveValue("60");
  await openAdminSection(page, "Central de Apostas");
  const state = await (await page.request.get("/api/league")).json(),
    challenge = state.challenges.find((c: any) => c._id === game.id);
  await selectBettingWeek(page, challenge);
  const card = central.getByRole("article", {
    name: `Votação do jogo ${challenge.number}`,
    exact: true,
  });
  await expect(card).toBeVisible();
  const groups = central.getByRole("group", {
    name: "Estado das apostas",
    exact: true,
  });
  const mineGroup = groups.getByRole("button", { name: /^Os meus palpites/ });
  const openGroup = groups.getByRole("button", { name: /^Abertas/ });
  await expect(openGroup).toHaveAttribute("aria-pressed", "true");
  await mineGroup.click();
  await expect(central).toContainText("Ainda não tens palpites guardados");
  await expect(card).toHaveCount(0);
  await groups.getByRole("button", { name: /^A aguardar/ }).click();
  await expect(card).toHaveCount(0);
  await openGroup.click();
  const timer = card.getByRole("timer", {
    name: `Tempo para fechar votação do jogo ${challenge.number}`,
  });
  await expect(timer).toContainText(/Fecha em \d+h \d+m \d+s/);

  await expect(card).toContainText("Jogo do título · 1.º lugar em disputa");
  await expect(card).toContainText("ATAQUE · 2.º lugar");
  await expect(card).toContainText("DEFESA · 1.º lugar");
  await expect(card).toContainText("as duplas trocam o 2.º e o 1.º lugares");
  await card
    .getByRole("button", { name: "Prever resultado", exact: true })
    .click();
  const editor = page.getByRole("dialog", {
    name: `O teu palpite · Jogo #${challenge.number}`,
  });
  await expect(editor).toContainText("Não altera o resultado oficial do jogo.");
  await editor
    .getByRole("group", { name: "Equipa vencedora", exact: true })
    .getByRole("button", { name: /ATAQUE/ })
    .click();
  await editor
    .getByRole("group", { name: "Resultado em sets", exact: true })
    .getByRole("button", { name: "2-1", exact: true })
    .click();
  await editor
    .getByRole("checkbox", { name: /Tornar este palpite público/ })
    .check();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await editor
    .getByRole("button", { name: "Guardar palpite", exact: true })
    .click();
  const ownPrediction = card.getByRole("button", {
    name: /O teu palpite: .* vence · 2-1/,
  });
  await expect(ownPrediction).toBeVisible();
  await expect(ownPrediction).toContainText("Público");
  await expect(mineGroup).toContainText("1");
  await mineGroup.click();
  await expect(ownPrediction).toBeVisible();
  await expect(
    card.getByRole("button", { name: "Editar palpite", exact: true }),
  ).toBeVisible();
  await expect(
    card.getByRole("region", { name: /Palpites por resultado/ }),
  ).toContainText("vence · 2-1");
  await expect(
    card.getByRole("region", { name: /Palpites públicos/ }),
  ).toContainText("vence · 2-1");
  await ownPrediction.click();
  await expect(mineGroup).toContainText("0");
  await expect(card).toHaveCount(0);
  await expect(central).toContainText("Ainda não tens palpites guardados");
  await openGroup.click();
  await expect(card).toContainText("0 votos");
  await card
    .getByRole("button", { name: "Prever resultado", exact: true })
    .click();
  await editor
    .getByRole("group", { name: "Equipa vencedora", exact: true })
    .getByRole("button", { name: /ATAQUE/ })
    .click();
  await editor
    .getByRole("group", { name: "Resultado em sets", exact: true })
    .getByRole("button", { name: "2-1", exact: true })
    .click();
  await editor
    .getByRole("button", { name: "Guardar palpite", exact: true })
    .click();
  await expect(ownPrediction).toBeVisible();

  await card.getByRole("button", { name: "Abrir conversa do jogo" }).click();
  const chat = central.getByRole("region", {
    name: "Conversa do jogo",
    exact: true,
  });
  const input = chat.getByRole("combobox", { name: "Mensagem", exact: true });
  await input.fill("@Carlos");
  await chat.getByRole("option", { name: /Carlos Pereira/ }).click();
  await input.press("End");
  await input.pressSequentially("quem vai ganhar?");
  await chat
    .getByRole("button", { name: "Enviar mensagem", exact: true })
    .click();
  await expect(chat.locator("mark.chat-mention")).toHaveText("@Carlos Pereira");
  await expect(input).toHaveValue("");
  const observerContext = await browser.newContext({
    storageState: await page.context().storageState(),
    viewport: { width: 390, height: 844 },
  });
  try {
    const observer = await observerContext.newPage();
    await observer.goto("/admin?tab=voting");
    await selectBettingWeek(observer, challenge);
    await observer
      .getByRole("article", {
        name: `Votação do jogo ${challenge.number}`,
        exact: true,
      })
      .getByRole("button", { name: "Abrir conversa do jogo" })
      .click();
    const observerChat = observer.getByRole("region", {
      name: "Conversa do jogo",
      exact: true,
    });
    await expect(observerChat.locator("mark.chat-mention")).toHaveText(
      "@Carlos Pereira",
    );
    await input.fill("Segunda mensagem da conversa");
    await input.press("Enter");
    await expect(input).toHaveValue("");
    await expect(
      observerChat.getByText("Segunda mensagem da conversa", { exact: true }),
    ).toBeVisible({ timeout: 15000 });
    const observerInput = observerChat.getByRole("combobox", {
      name: "Mensagem",
      exact: true,
    });
    await observerInput.fill("Resposta pelo telemóvel");
    await observerChat
      .getByRole("button", { name: "Enviar mensagem", exact: true })
      .click();
    await expect(
      chat.getByText("Resposta pelo telemóvel", { exact: true }),
    ).toBeVisible({ timeout: 15000 });
    await observer.reload();
    await selectBettingWeek(observer, challenge);
    await observer
      .getByRole("article", {
        name: `Votação do jogo ${challenge.number}`,
        exact: true,
      })
      .getByRole("button", { name: "Abrir conversa do jogo" })
      .click();
    await expect(
      observerChat.getByText("Resposta pelo telemóvel", { exact: true }),
    ).toBeVisible();
  } finally {
    await observerContext.close();
  }
  // The server commits, but the sender loses the response. An edited retry
  // must get a fresh id; an unchanged retry must remain idempotent.
  await page.route("**/api/league", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fetch();
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "Resposta interrompida no teste" }),
    });
  });
  await input.fill("Mensagem com resposta interrompida");
  await chat
    .getByRole("button", { name: "Enviar mensagem", exact: true })
    .click();
  await expect(chat.getByRole("alert")).toContainText("A mensagem foi mantida");
  await expect(input).toHaveValue("Mensagem com resposta interrompida");
  await page.unroute("**/api/league");
  await input.press("Enter");
  await expect(input).toHaveValue("");
  await expect(
    chat.getByText("Mensagem com resposta interrompida", { exact: true }),
  ).toHaveCount(1);
  // Reproduce the same lost response, then change the message before retrying.
  await page.route("**/api/league", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fetch();
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "Resposta interrompida no teste" }),
    });
  });
  await input.fill("Mensagem antes de corrigir");
  await input.press("Enter");
  await expect(chat.getByRole("alert")).toBeVisible();
  await page.unroute("**/api/league");
  await input.fill("Mensagem corrigida após falha");
  await input.press("Enter");
  await expect(input).toHaveValue("");
  await expect(chat.getByRole("alert")).toHaveCount(0);
  await expect(
    chat.getByText("Mensagem corrigida após falha", { exact: true }),
  ).toBeVisible();
  const updated = await (await page.request.get("/api/league")).json();
  expect(
    updated.matchVotes.filter((v: any) => v.challengeId === game.id),
  ).toHaveLength(1);
  expect(
    updated.matchVotes.find((v: any) => v.challengeId === game.id).lockAt,
  ).toBe(new Date(start.getTime() - 60 * 60000).toISOString());
  const ownVote = updated.matchVotes.find(
    (v: any) => v.challengeId === game.id,
  );
  expect(ownVote.format).toBe("set_tally");
  expect(ownVote.setScore).toBe("2-1");
  expect(ownVote.winnerId).toBe(challenge.challengerId);
  expect(ownVote.setScores).toBeUndefined();
  const blockedEdit = await page.request.post("/api/league", {
    headers: { Origin: new URL(page.url()).origin },
    data: {
      type: "admin.match-vote.predict",
      challengeId: game.id,
      format: "set_tally",
      winnerId: challenge.defenderId,
      setScore: "2-0",
      expectedUpdatedAt: new Date(0).toISOString(),
    },
  });
  expect(blockedEdit.status()).toBe(409);
  expect(await blockedEdit.text()).toContain("noutra sessão");
  expect(updated.results).toEqual(state.results);
  expect(updated.history).toEqual(state.history);
  expect(updated.players).toEqual(state.players);

  expect(
    updated.matchDiscussionMessages.filter(
      (m: any) => m.challengeId === game.id,
    ),
  ).toHaveLength(6);
  expect(
    updated.messages.filter((m: any) => m.text.includes("quem vai ganhar?")),
  ).toHaveLength(0);
  expect(
    updated.notifications.filter((n: any) =>
      n.body.includes("quem vai ganhar?"),
    ),
  ).toHaveLength(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "/var/tmp/fc-match-voting-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.reload();
  await selectBettingWeek(page, challenge);
  await expect(
    central.getByRole("article", {
      name: `Votação do jogo ${challenge.number}`,
    }),
  ).toContainText("O teu palpite");
  await page.clock.install({ time: new Date(start.getTime() + 86400000) });
  await page.clock.runFor(1100);
  await selectBettingWeek(page, challenge);
  await expect(card).toHaveCount(0);
  await mineGroup.click();
  await expect(card).toContainText("A aguardar resultado");
  await groups.getByRole("button", { name: /^A aguardar/ }).click();
  await expect(card).toContainText("O teu palpite");
  await card.getByRole("button", { name: "Abrir conversa do jogo" }).click();
  await expect(
    chat.getByText("Resposta pelo telemóvel", { exact: true }),
  ).toBeVisible();
  await switchWorkspace(page, "player");
  await page
    .getByRole("button", { name: "Saltar visita", exact: true })
    .click();
  const playerState = await (await page.request.get("/api/league")).json();
  expect(playerState.matchVotingSettings[0].lockMinutes).toBe(60);
  expect(playerState.matchVotes).toHaveLength(1);
  expect(playerState.matchDiscussionMessages.length).toBeGreaterThan(0);
  await page.goto("/apostas");
  await selectBettingWeek(page, challenge);
  await expect(central).toBeVisible();
  await expect(
    central.getByLabel("Fechar votação antes do jogo", { exact: true }),
  ).toHaveCount(0);
  await mineGroup.click();
  await expect(card).toContainText("O teu palpite");
  const editedVote = await page.request.post("/api/league", {
    headers: { Origin: new URL(page.url()).origin },
    data: {
      type: "match-vote.predict",
      challengeId: game.id,
      format: "set_tally",
      winnerId: challenge.defenderId,
      setScore: "2-0",
      expectedUpdatedAt: ownVote.updatedAt,
    },
  });
  expect(editedVote.ok(), await editedVote.text()).toBeTruthy();
  const afterEdit = await (await page.request.get("/api/league")).json();
  expect(afterEdit.matchVotes).toHaveLength(1);
  expect(afterEdit.matchVotes[0].winnerId).toBe(challenge.defenderId);
  expect(afterEdit.matchVotes[0].setScore).toBe("2-0");
  const forbidden = await page.request.post("/api/league", {
    headers: { Origin: new URL(page.url()).origin },
    data: {
      type: "admin.match-vote.settings",
      expectedVersion: 1,
      lockMinutes: 30,
    },
  });
  expect(forbidden.status()).toBe(403);
  await page.goto("/admin?tab=voting");
  await expect(page).toHaveURL(/\/inicio/);
});
