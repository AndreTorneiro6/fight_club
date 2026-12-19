import { selectBettingWeek } from "./betting-helper";
import { test, expect, type Page } from "@playwright/test";
import { enterAdminWorkspace } from "./workspace-helper";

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

test("players predict and chat, receive targeted notices, and tap the launch announcement directly", async ({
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
    note: "Lançamento em demonstração",
  });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  try {
    const player = await context.newPage();
    await login(player, "adversario@fightclub.local");
    await expect(player.locator(".betting-highlight")).toBeVisible();
    const shortcut = player
      .getByRole("navigation", { name: "Menu principal", exact: true })
      .getByRole("link", { name: "Apostas", exact: true });
    await expect(shortcut).toHaveClass(/betting-nav/);
    await shortcut.click();
    const central = player.getByRole("region", {
      name: "Central de Apostas",
      exact: true,
    });
    await expect(central).toBeVisible();
    await expect(
      central.getByLabel("Fechar votação antes do jogo", { exact: true }),
    ).toHaveCount(0);
    const state = await (await player.request.get("/api/league")).json();
    const match = state.challenges.find((c: any) => c._id === game.id);
    await selectBettingWeek(player, match);
    const card = central.getByRole("article", {
      name: `Votação do jogo ${match.number}`,
      exact: true,
    });
    await card
      .getByRole("button", { name: "Prever resultado", exact: true })
      .click();
    const dialog = player.getByRole("dialog", {
      name: `O teu palpite · Jogo #${match.number}`,
    });
    await dialog
      .getByRole("group", { name: "Equipa vencedora", exact: true })
      .getByRole("button", { name: /ATAQUE/ })
      .click();
    await dialog
      .getByRole("group", { name: "Resultado em sets", exact: true })
      .getByRole("button", { name: "2-0", exact: true })
      .click();
    await dialog
      .getByRole("button", { name: "Guardar palpite", exact: true })
      .click();
    await expect(card).toContainText("O teu palpite");
    await central.getByRole("button", { name: /^Os meus palpites/ }).click();
    await expect(card).toBeVisible();
    const adminState = await (await page.request.get("/api/league")).json();
    expect(
      adminState.notifications.some(
        (n: any) => n.bettingNotice && n.title === "Novo palpite no teu jogo",
      ),
    ).toBe(true);
    expect(adminState.matchVotes).toHaveLength(0);
    expect(
      adminState.matchVoteSummaries.find((s: any) => s.challengeId === game.id)
        .total,
    ).toBe(1);
    await card.getByRole("button", { name: "Abrir conversa do jogo" }).click();
    const chat = player.getByRole("region", {
      name: "Conversa do jogo",
      exact: true,
    });
    await chat
      .getByRole("combobox", { name: "Mensagem", exact: true })
      .fill("Conversa pública do jogo");
    await chat
      .getByRole("button", { name: "Enviar mensagem", exact: true })
      .click();
    await expect(
      chat.getByText("Conversa pública do jogo", { exact: true }),
    ).toBeVisible();
    const own = chat
      .locator(".message")
      .filter({ hasText: "Conversa pública do jogo" });
    await own.getByRole("button", { name: "Editar", exact: true }).click();
    await own
      .getByLabel("Editar mensagem", { exact: true })
      .fill("Texto corrigido");
    await own.getByRole("button", { name: "Guardar alteração" }).click();
    const edited = chat
      .locator(".message")
      .filter({ hasText: "Texto corrigido" });
    await expect(
      edited.getByText("Texto corrigido", { exact: true }),
    ).toBeVisible();
    await edited.getByRole("button", { name: "Editar", exact: true }).click();
    await edited
      .getByLabel("Editar mensagem", { exact: true })
      .fill("Conversa pública do jogo");
    await edited.getByRole("button", { name: "Guardar alteração" }).click();
    await expect(
      own.getByText("Conversa pública do jogo", { exact: true }),
    ).toBeVisible();
    await chat
      .getByRole("combobox", { name: "Mensagem", exact: true })
      .fill("Mensagem para apagar");
    await chat
      .getByRole("button", { name: "Enviar mensagem", exact: true })
      .click();
    const removable = chat
      .locator(".message")
      .filter({ hasText: "Mensagem para apagar" });
    await removable
      .getByRole("button", { name: "Apagar", exact: true })
      .click();
    await removable.getByRole("button", { name: "Confirmar apagar" }).click();
    await expect(removable).toHaveCount(0);
    await page.goto(`/apostas?jogo=${encodeURIComponent(game.id)}`);
    const adminChat = page.getByRole("region", {
      name: "Conversa do jogo",
      exact: true,
    });
    await expect(
      adminChat.getByText("Conversa pública do jogo", { exact: true }),
    ).toBeVisible();
    await adminChat
      .getByRole("combobox", { name: "Mensagem", exact: true })
      .fill("Resposta do participante do jogo");
    await adminChat
      .getByRole("button", { name: "Enviar mensagem", exact: true })
      .click();
    await expect(
      chat.getByText("Resposta do participante do jogo", { exact: true }),
    ).toBeVisible();
    const playerState = await (await player.request.get("/api/league")).json();
    expect(
      playerState.notifications.some(
        (n: any) =>
          n.bettingNotice && n.body.includes("Resposta do participante"),
      ),
    ).toBe(true);
    await post({
      type: "admin.match-vote.announce",
      sendAt: new Date(Date.now() + 1000).toISOString(),
    });
    await expect
      .poll(async () => {
        await post({ type: "notifications.read" });
        return (
          await (await player.request.get("/api/league")).json()
        ).notifications.some((n: any) =>
          n.dedupe?.startsWith("betting-launch:"),
        );
      })
      .toBe(true);
    await player.goto("/notificacoes");
    const announcement = player.getByRole("link", {
      name: /A Central de Apostas já está disponível/,
    });
    await expect(announcement).toHaveAttribute("href", "/apostas");
    await expect(announcement.getByRole("link")).toHaveCount(0);
    await announcement.click();
    await expect(player).toHaveURL(/\/apostas$/);
    await expect(central).toBeVisible();
    expect(
      await player.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await player.screenshot({
      path: "/var/tmp/fc-player-betting-mobile.png",
      fullPage: true,
    });
    const reset = await post({
      type: "admin.match-vote.reset",
      confirmation: "RESET",
    });
    expect(reset.votes).toBe(1);
    expect(reset.messages).toBe(2);
    const after = await (await player.request.get("/api/league")).json();
    expect(after.matchVotes).toEqual([]);
    expect(after.matchDiscussionMessages).toEqual([]);
    expect(after.notifications.filter((n: any) => n.bettingNotice)).toEqual([]);
    expect(after.results).toEqual(state.results);
    expect(after.history).toEqual(state.history);
  } finally {
    await context.close();
  }
});

test("bets default to this week, separate older and future games, and preserve old notification links", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-04T12:00:00Z") });
  await page.route("**/api/league", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const data = await response.json();
    const dates = [
      "2026-11-04T19:00:00Z",
      "2026-10-28T19:00:00Z",
      "2026-11-11T19:00:00Z",
    ];
    data.challenges = dates.map((date, i) => ({
      _id: `week-filter-${i}`,
      number: 900 + i,
      challengerId: "player-2",
      defenderId: "player-1",
      divisionId: "ouro",
      seasonId: data.seasons[0]._id,
      status: "scheduled",
      scheduledAt: date,
      createdAt: "2026-10-20T12:00:00Z",
      weekStart: "2026-10-26",
      playBy: "2026-11-30T23:59:59Z",
      durationMinutes: 90,
    }));
    data.matches = data.challenges.map((c: any) => ({
      _id: `booking-${c._id}`,
      challengeId: c._id,
      start: c.scheduledAt,
      end: new Date(Date.parse(c.scheduledAt) + 90 * 60000).toISOString(),
      seasonId: c.seasonId,
    }));
    data.matchVotes = [];
    data.results = [];
    await route.fulfill({ response, json: data });
  });
  await login(page, "adversario@fightclub.local");
  await page.goto("/apostas");
  const central = page.getByRole("region", {
    name: "Central de Apostas",
    exact: true,
  });
  const card = (number: number) =>
    central.getByRole("article", {
      name: `Votação do jogo ${number}`,
      exact: true,
    });
  await expect(
    central.getByRole("button", { name: "Esta semana", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(card(900)).toBeVisible();
  await expect(card(901)).toHaveCount(0);
  await expect(card(902)).toHaveCount(0);
  await central
    .getByRole("button", { name: "Anteriores", exact: true })
    .click();
  await central.getByRole("button", { name: /^A aguardar/ }).click();
  await expect(card(901)).toBeVisible();
  await expect(card(900)).toHaveCount(0);
  await central.getByRole("button", { name: "Próximas", exact: true }).click();
  await central.getByRole("button", { name: /^Abertas/ }).click();
  await expect(card(902)).toBeVisible();
  await expect(card(900)).toHaveCount(0);
  await page.goto("/apostas?jogo=week-filter-1");
  await expect(card(901)).toBeVisible();
  await expect(
    central.getByRole("button", { name: "Anteriores", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
