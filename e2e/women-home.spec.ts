import { test, expect, type Page } from "@playwright/test";
import { enterAdminWorkspace, switchWorkspace } from "./workspace-helper";

async function login(page: Page, email: string) {
  await page.goto("/auth");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Palavra-passe", { exact: true })
    .fill("FightClub2026!");
  await page.getByRole("button", { name: "Entrar na arena" }).click();
  await expect(page).toHaveURL(/\/inicio/);
}
const skipTour = (page: Page) =>
  page.getByRole("button", { name: "Saltar visita", exact: true }).click();

test("two leagues: separate homes, data and admin switch", async ({
  page,
  browser,
}, testInfo) => {
  await login(page, "admin@fightclub.local");
  await enterAdminWorkspace(page);
  await skipTour(page);
  const league = page.getByRole("group", { name: "Liga a monitorizar" });
  await league.getByRole("button", { name: "Feminina" }).click();
  await expect(page.locator("div.league-women")).toBeVisible();
  await page.getByRole("button", { name: "Criar divisões femininas" }).click();
  await expect(
    page.getByRole("button", { name: "Criar divisões femininas" }),
  ).toHaveCount(0);

  const post = async (data: object) => {
    const response = await page.request.post("/api/league", {
      data,
      headers: { origin: new URL(page.url()).origin },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json();
  };
  const state = async () =>
    (await page.request.get("/api/league")).json() as Promise<any>;

  // The seeded season covers both leagues; make it the men's, as in production.
  const [current] = (await state()).seasons;
  await post({
    type: "admin.season.update",
    seasonId: current._id,
    expectedVersion: current.version ?? 0,
    name: current.name,
    start: current.start,
    end: current.end,
    pauseStart: current.pauseStart,
    pauseEnd: current.pauseEnd,
    leagueType: "men",
  });
  await post({
    type: "admin.season.create",
    name: "Época feminina",
    start: "2026-01-01",
    end: "2027-12-31",
    pauseStart: "",
    pauseEnd: "",
    leagueType: "women",
  });
  const womenView = await state();
  await post({
    type: "admin.season.status",
    seasonId: womenView.seasons.find((x: any) => x.name === "Época feminina")
      ._id,
    status: "active",
  });
  await page.goto("/epocas");
  await page
    .getByRole("button", { name: "Editar época", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Editar época",
    exact: true,
  });
  await dialog
    .getByLabel("Novidades na página inicial")
    .fill("Próxima semana há novidades!");
  await dialog
    .getByRole("button", { name: "Guardar alterações da época", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);

  // Move the second seeded player to the women's league.
  await page
    .context()
    .addCookies([{ name: "fc_league", value: "men", url: page.url() }]);
  const menView = await state();
  expect(menView.viewLeague).toBe("men");
  const moved = menView.players.find(
    (p: any) => p.email === "jogador@fightclub.local",
  );
  await page
    .context()
    .addCookies([{ name: "fc_league", value: "women", url: page.url() }]);
  const gold = (await state()).divisions.find((d: any) => d.code === "ouro");
  await post({
    type: "admin.player.save",
    playerId: moved._id,
    name: moved.name,
    email: moved.email,
    phone: moved.phone,
    photo: moved.photo ?? "",
    divisionId: gold._id,
    position: 1,
    status: "active",
    partner: "",
    leagueType: "women",
  });

  // The administrator can look at either league as a player sees it.
  await switchWorkspace(page, "player");
  await page.goto("/inicio");
  const preview = page.getByRole("combobox", { name: "Ver como liga" });
  await preview.selectOption("women");
  await expect(page.locator(".league-hero")).toContainText("WOMEN'S LEAGUE");
  await page
    .getByRole("button", { name: "Saltar visita", exact: true })
    .click({ timeout: 3000 })
    .catch(() => {});
  // On phones the whole top bar has to fit: the avatar is the way to Perfil.
  const desktop = page.viewportSize()!;
  // The crowded case: the chat button showing, with an unread badge.
  const view = await state();
  const me = view.actor.playerId;
  await page.route("**/api/league", (route) =>
    route.request().method() !== "GET"
      ? route.continue()
      : route.fulfill({
          json: {
            ...view,
            challenges: [
              {
                ...view.challenges[0],
                _id: "chatting",
                challengerId: me,
                status: "accepted",
                scheduledAt: undefined,
              },
            ],
            notifications: [
              {
                _id: "unread",
                playerId: me,
                challengeId: "chatting",
                chatMessageId: "m1",
                read: false,
                title: "Nova mensagem",
                body: "Olá",
                createdAt: new Date().toISOString(),
              },
            ],
          },
        }),
  );
  await page.reload();
  await expect(page.locator(".header-chat .notification-count")).toBeVisible();
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll(".topbar .row > *")]
        .filter((e) => e.getClientRects().length)
        .filter((e) => {
          const box = e.getBoundingClientRect();
          return box.right > innerWidth || box.left < 0;
        })
        .map((e) => e.getAttribute("aria-label") ?? e.className),
    );
    expect(clipped, `top bar at ${width}px`).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath(`admin-${width}.png`) });
  }
  await page.getByRole("link", { name: "O meu perfil" }).click();
  await expect(page).toHaveURL(/\/perfil/);
  await page.unroute("**/api/league");
  await page.setViewportSize(desktop);
  await page.goto("/inicio");
  await preview.selectOption("men");
  await expect(page.locator(".league-hero")).toContainText("MEN'S LEAGUE");
  await switchWorkspace(page, "admin");

  const man = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const manPage = await man.newPage();
  await login(manPage, "adversario@fightclub.local");
  await skipTour(manPage);
  await expect(manPage.locator(".league-hero")).toContainText("MEN'S LEAGUE");
  await expect(manPage.getByText(/^JOGADOR #/)).toBeVisible();
  await expect(manPage.getByText(moved.name)).toHaveCount(0);
  await manPage.screenshot({ path: testInfo.outputPath("men.png") });
  await manPage.setViewportSize({ width: 1672, height: 941 });
  await manPage.screenshot({ path: testInfo.outputPath("men-desktop.png") });

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const player = await context.newPage();
  await login(player, "jogador@fightclub.local");
  await skipTour(player);
  const tiles = player.getByRole("navigation", { name: "Atalhos da liga" });
  await expect(player.locator(".league-hero")).toContainText("WOMEN'S LEAGUE");
  // Ranking, Desafios and Jogos live in the bottom bar, so they are not repeated.
  const enabled = (await (await player.request.get("/api/league")).json())
    .stickerAccess?.enabled;
  await expect(tiles.getByRole("link")).toHaveCount(enabled ? 4 : 2);
  await expect(player.getByText(/^JOGADORA #/)).toBeVisible();
  await expect(player.getByText("Próxima semana há novidades!")).toBeVisible();
  const overflow = () =>
    player.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
  expect(await overflow()).toBeLessThanOrEqual(0);
  await player.screenshot({
    path: testInfo.outputPath("phone.png"),
    fullPage: true,
  });
  for (const [name, path] of [
    ["Regras", "regras"],
    ...(enabled ? [["Cartões", "cartoes"]] : []),
    ["Prémios", "premios"],
  ]) {
    await player.goto("/inicio");
    await tiles.getByRole("link", { name, exact: true }).click();
    await expect(player).toHaveURL(new RegExp(`/${path}`));
  }
  await player.setViewportSize({ width: 1672, height: 941 });
  await player.goto("/inicio");
  await expect(player.locator(".league-hero")).toBeVisible();
  await expect(tiles).toBeHidden();
  await player.screenshot({ path: testInfo.outputPath("desktop.png") });
  expect(await overflow()).toBeLessThanOrEqual(0);
  await context.close();
  await man.close();
});
