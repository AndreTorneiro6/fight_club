import { test, expect, type Page } from "@playwright/test";
import { enterAdminWorkspace } from "./workspace-helper";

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

test("women's league home: header, phone tiles, feminine wording and admin news", async ({
  page,
  browser,
}, testInfo) => {
  await login(page, "admin@fightclub.local");
  await enterAdminWorkspace(page);
  await skipTour(page);
  await page.goto("/epocas");
  await page
    .getByRole("button", { name: "Editar época", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Editar época",
    exact: true,
  });
  await dialog.getByLabel("Liga desta época").selectOption("women");
  await dialog
    .getByLabel("Novidades na página inicial")
    .fill("Próxima semana há novidades!");
  await dialog
    .getByRole("button", { name: "Guardar alterações da época", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const player = await context.newPage();
  await login(player, "jogador@fightclub.local");
  await skipTour(player);
  const tiles = player.getByRole("navigation", { name: "Atalhos da liga" });
  await expect(player.locator(".women-hero")).toContainText("WOMEN'S LEAGUE");
  await expect(tiles.getByRole("link")).toHaveCount(8);
  await expect(player.locator(".quick-grid")).toBeHidden();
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
    ["Ranking", "ranking"],
    ["Desafios", "desafios"],
    ["Jogos", "jogos"],
    ["Duplas", "perfil"],
    ["Prova", "jornadas"],
    ["Novidades", "notificacoes"],
    ["Prémios", "premios"],
    ["Chat", "apostas"],
  ]) {
    await player.goto("/inicio");
    await tiles.getByRole("link", { name, exact: true }).click();
    await expect(player).toHaveURL(new RegExp(`/${path}`));
  }
  await player.setViewportSize({ width: 1672, height: 941 });
  await player.goto("/inicio");
  await expect(player.locator(".women-hero")).toBeVisible();
  await expect(tiles).toBeHidden();
  await player.screenshot({ path: testInfo.outputPath("desktop.png") });
  expect(await overflow()).toBeLessThanOrEqual(0);
  await context.close();
});
