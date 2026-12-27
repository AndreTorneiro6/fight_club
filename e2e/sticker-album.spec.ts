import { defaultAvatar } from "../lib/gamification-types";
import { openAdminSection } from "./workspace-helper";
import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, admin = true) {
  await page.goto("/auth");
  await page
    .getByLabel("Email", { exact: true })
    .fill(admin ? "admin@fightclub.local" : "jogador@fightclub.local");
  await page
    .getByLabel("Palavra-passe", { exact: true })
    .fill("FightClub2026!");
  await page.getByRole("button", { name: "Entrar na arena" }).click();
  await expect(page).toHaveURL(/\/inicio/);
  if (admin) {
    await page
      .getByRole("button", { name: /^Entrar como administrador/ })
      .click();
    await expect(page).toHaveURL(/\/admin/);
  }
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Saltar visita" })
    .click();
  if (admin) await openAdminSection(page, "Caderneta");
}

test("private album supports daily packs, concurrent settings and one-time club rewards", async ({
  page,
  browser,
}) => {
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Caderneta Neivini", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Fechada aos jogadores", { exact: true }),
  ).toBeVisible();
  const pages = page.getByRole("group", { name: "Páginas" });
  await pages.getByRole("button", { name: "Clube", exact: true }).click();
  await page
    .getByRole("region", { name: "Álbum Neivini" })
    .screenshot({ path: "/var/tmp/neivini-club-page.png" });
  const institutional = await (await page.request.get("/api/album")).json();
  expect(institutional.courts.length).toBeGreaterThan(0);
  for (const court of institutional.courts) {
    const card = page.locator("[data-court-sticker]", {
      hasText: court.name,
    });
    const name = card.locator("strong");
    await expect(name).toBeVisible();
    const dimensions = await name.evaluate((node) => ({
      clientWidth: node.clientWidth,
      scrollWidth: node.scrollWidth,
      clientHeight: node.clientHeight,
      scrollHeight: node.scrollHeight,
    }));
    expect(
      dimensions.scrollWidth,
      JSON.stringify(dimensions),
    ).toBeLessThanOrEqual(dimensions.clientWidth);
    expect(
      dimensions.scrollHeight,
      JSON.stringify(dimensions),
    ).toBeLessThanOrEqual(dimensions.clientHeight);
    await expect(
      page.getByRole("button", { name: `Ampliar cromo de ${court.name}` }),
    ).toBeVisible();
  }
  const enlarged = page.getByRole("dialog", { name: "Cromo ampliado" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page
    .getByRole("button", { name: "Ampliar cromo do Neiva Padel Club" })
    .click();
  await expect(
    enlarged.getByText("NEIVA PADEL CLUB", { exact: true }),
  ).toBeVisible();
  expect(
    await enlarged.evaluate(
      (dialog) => getComputedStyle(dialog).animationName !== "none",
    ),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", {
      name: `Ampliar cromo de ${institutional.courts[0].name}`,
    })
    .click();
  await expect(
    enlarged.getByText(institutional.courts[0].name, { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await pages.getByRole("button").first().click();
  await expect(
    page.locator("[aria-label='Álbum Neivini'] article[data-owned]"),
  ).not.toHaveCount(0);
  await page
    .getByRole("region", { name: "Álbum Neivini" })
    .screenshot({ path: "/var/tmp/neivini-desktop.png" });
  const before = await (await page.request.get("/api/album")).json();
  expect(before.preview).toBe(true);
  expect(before.roster.length).toBeGreaterThan(0);
  const openSettings = (target: Page) =>
    openAdminSection(target, "Definições da caderneta");
  await openSettings(page);
  await page.getByLabel("Permitir abrir saquetas").check();
  await page.getByLabel("Saquetas por dia", { exact: true }).fill("1");
  await page.getByLabel("Cromos por saqueta", { exact: true }).fill("3");
  await page.getByLabel("Ativar o prémio").check();
  await page
    .getByLabel("Nome do prémio", { exact: true })
    .fill("Bebida de teste no clube");
  await page.getByLabel("Quantidade para ganhar", { exact: true }).fill("1");
  await page
    .getByRole("button", {
      name: "Guardar configuração da caderneta",
      exact: true,
    })
    .click();
  await expect(
    page.getByText("Configuração da caderneta guardada.", { exact: true }),
  ).toBeVisible();
  await openAdminSection(page, "Caderneta");
  await page
    .getByRole("button", { name: "Abrir saqueta", exact: true })
    .click();
  const reveal = page.getByRole("region", { name: "Cromos da saqueta" });
  await expect(reveal.getByText("Cromo 1 de 3")).toBeVisible();
  await reveal.getByRole("button", { name: "Saltar" }).click();
  await reveal.getByRole("button", { name: "Ver no álbum" }).click();
  await expect(reveal).toBeHidden();
  // The page turns to a new cromo and brings it on screen.
  await expect(
    page.locator("[aria-label='Álbum Neivini'] [data-owned='true']").first(),
  ).toBeInViewport();
  await expect(
    page.getByRole("button", { name: "Abrir saqueta", exact: true }),
  ).toBeDisabled();
  const first = await (await page.request.get("/api/album")).json();
  const got = first.roster.find((card: { count: number }) => card.count > 0);
  const openPage = () =>
    pages.getByRole("button", { name: new RegExp(`^${got.division}`) }).click();
  await openPage();
  await page
    .getByRole("button", { name: `Ampliar cromo de ${got.name}`, exact: true })
    .click();
  const preview = page.getByRole("dialog", { name: "Cromo ampliado" });
  await expect(preview).toBeVisible();
  const detailedCromo = preview.locator("[data-cromo-detail]");
  await expect(detailedCromo).toBeVisible();
  await expect(detailedCromo).toHaveAttribute(
    "data-theme",
    /^(ouro|prata|bronze)$/,
  );
  await expect(
    detailedCromo.getByRole("heading", { name: "ATRIBUTOS PADEL" }),
  ).toBeVisible();
  const frontFace = detailedCromo.locator('[aria-label="Frente do cromo"]');
  const backFace = detailedCromo.locator('[aria-label="Verso do cromo"]');
  await expect(frontFace).toBeVisible();
  await expect(backFace).toBeHidden();
  const frontPortrait = frontFace.locator('[aria-label^="Frente de"]');
  const fits = () =>
    preview.evaluate(
      (dialog) =>
        dialog.scrollHeight <= dialog.clientHeight &&
        dialog.scrollWidth <= dialog.clientWidth,
    );
  expect(await fits()).toBe(true);
  const frontOverflow = await frontFace.evaluate((face) => ({
    horizontal: face.scrollWidth - face.clientWidth,
    vertical: face.scrollHeight - face.clientHeight,
  }));
  expect(frontOverflow.horizontal).toBeLessThanOrEqual(0);
  expect(frontOverflow.vertical).toBeLessThanOrEqual(0);
  await expect(
    preview.getByRole("button", { name: "Frente", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await detailedCromo.screenshot({ path: "/var/tmp/neivini-cromo-front.png" });
  await preview.getByRole("button", { name: "Verso", exact: true }).click();
  await expect(frontFace).toBeHidden();
  await expect(backFace).toBeVisible();
  expect(await fits()).toBe(true);
  await expect(
    backFace
      .locator("strong")
      .filter({ hasText: institutional.backSettings.backTitle })
      .first(),
  ).toBeVisible();
  await expect(
    backFace.locator("strong span").filter({
      hasText: institutional.backSettings.backIcon,
    }),
  ).toBeAttached();
  const backOverflow = await backFace.evaluate((face) => ({
    horizontal: face.scrollWidth - face.clientWidth,
    vertical: face.scrollHeight - face.clientHeight,
  }));
  expect(backOverflow.horizontal).toBeLessThanOrEqual(0);
  expect(backOverflow.vertical).toBeLessThanOrEqual(0);
  await detailedCromo.screenshot({
    path: "/var/tmp/neivini-cromo-back.png",
  });
  const artworkIds = await page
    .locator("svg[data-cromo-template] [id]")
    .evaluateAll((nodes) => nodes.map((node) => node.id));
  expect(new Set(artworkIds).size).toBe(artworkIds.length);
  await page.keyboard.press("Escape");
  await expect(preview).not.toBeVisible();
  const opened = await (await page.request.get("/api/album")).json();
  expect(opened.ownPacks).toHaveLength(1);
  expect(opened.ownPacks[0].stickerPlayerIds).toHaveLength(3);
  expect(opened.progress.visits).toBe(1);
  const owned = opened.roster.find((card: { count: number }) => card.count > 0);
  const league = await (await page.request.get("/api/league")).json();
  const existing = league.gamificationProfiles.find(
    (profile: { playerId: string }) => profile.playerId === owned.playerId,
  );
  const backSaved = await page.request.post("/api/league", {
    headers: { Origin: new URL(page.url()).origin },
    data: {
      type: "admin.gamification.profile",
      playerId: owned.playerId,
      expectedVersion: existing?.version ?? 0,
      expectedSettingsVersion: league.gamificationSettings[0]?.version ?? 0,
      signature: [
        [
          { x: 0.1, y: 0.2 },
          { x: 0.8, y: 0.7 },
        ],
      ],
      avatar: existing?.avatar ?? defaultAvatar,
      social: { bar: 0, banter: 11, partner: 22, fairplay: 33 },
    },
  });
  expect(backSaved.ok()).toBe(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Caderneta Neivini", exact: true }),
  ).toBeVisible();
  await pages
    .getByRole("button", { name: new RegExp(`^${owned.division}`) })
    .click();
  await page
    .getByRole("button", {
      name: `Ampliar cromo de ${owned.name}`,
      exact: true,
    })
    .first()
    .click();
  await expect(preview.locator('[aria-label="Frente do cromo"]')).toBeVisible();
  await expect(preview.locator('[aria-label="Verso do cromo"]')).toBeHidden();
  await preview.getByRole("button", { name: "Verso", exact: true }).click();
  await expect(preview.locator('[aria-label="Frente do cromo"]')).toBeHidden();
  await expect(preview.locator('[aria-label="Verso do cromo"]')).toBeVisible();
  await expect(preview.getByRole("img", { name: "Assinatura" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Obter vale", exact: true }).click();
  await expect(page.getByText(/Vale disponível — apresenta/)).toBeVisible();
  const claimed = await (await page.request.get("/api/album")).json();
  const reward = claimed.ownRewards[0];
  await openSettings(page);
  await page.getByLabel("Código do vale", { exact: true }).fill(reward.code);
  await page
    .getByRole("button", {
      name: "Confirmar entrega da recompensa",
      exact: true,
    })
    .click();
  await expect(
    page.getByText("Este vale já foi entregue.", { exact: true }),
  ).toBeVisible();
  const colleagueContext = await browser.newContext();
  const colleague = await colleagueContext.newPage();
  await login(colleague);
  await openSettings(colleague);
  await page
    .getByLabel("Nome do prémio", { exact: true })
    .fill("Rascunho local preservado");
  await colleague
    .getByLabel("Nome do prémio", { exact: true })
    .fill("Campanha alterada pelo colega");
  await colleague
    .getByRole("button", {
      name: "Guardar configuração da caderneta",
      exact: true,
    })
    .click();
  await expect(
    page.getByText(
      /Outro administrador alterou a configuração. O teu rascunho/,
    ),
  ).toBeVisible({ timeout: 15000 });
  await expect(page.getByLabel("Nome do prémio", { exact: true })).toHaveValue(
    "Rascunho local preservado",
  );
  await expect(
    page.getByRole("button", {
      name: "Guardar configuração da caderneta",
      exact: true,
    }),
  ).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  const fitsWidth = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(await fitsWidth()).toBe(true);
  await expect(
    page.getByRole("heading", {
      name: "Os teus vales anteriores",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Carregar versão atual", exact: true })
    .click();
  await expect(page.getByLabel("Nome do prémio", { exact: true })).toHaveValue(
    "Campanha alterada pelo colega",
  );
  await page.getByLabel("Saquetas por dia", { exact: true }).fill("2");
  await page
    .getByRole("button", {
      name: "Guardar configuração da caderneta",
      exact: true,
    })
    .click();
  await openAdminSection(page, "Caderneta");
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await fitsWidth()).toBe(true);
  }
  await pages
    .getByRole("button", { name: new RegExp(`^${owned.division}`) })
    .click();
  await page
    .getByRole("button", {
      name: `Ampliar cromo de ${owned.name}`,
      exact: true,
    })
    .click();
  await expect(preview.locator("[data-cromo-detail]")).toBeVisible();
  expect(
    await preview.evaluate(
      (dialog) => dialog.scrollWidth <= dialog.clientWidth,
    ),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await page
    .getByRole("region", { name: "Álbum Neivini" })
    .screenshot({ path: "/var/tmp/neivini-mobile.png" });
  await page.context().grantPermissions(["accelerometer"], {
    origin: new URL(page.url()).origin,
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page
    .getByRole("button", { name: "Abrir a abanar o telemóvel" })
    .click();
  await expect(
    page.getByRole("button", { name: "Desativar movimento", exact: true }),
  ).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
  );
  const shake = () =>
    page.evaluate(() => {
      const event = new Event("devicemotion");
      Object.defineProperty(event, "acceleration", {
        value: { x: 30, y: 0, z: 0 },
      });
      window.dispatchEvent(event);
    });
  await shake();
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/album")).json()).ownPacks.length,
    )
    .toBe(2);
  // A second shake behind the open reveal must not spend the other pack.
  await expect(reveal).toBeVisible();
  await page.waitForTimeout(3100);
  await shake();
  await page.waitForTimeout(500);
  expect(
    (await (await page.request.get("/api/album")).json()).ownPacks,
  ).toHaveLength(2);
  expect(
    (await (await page.request.get("/api/album")).json()).progress.visits,
  ).toBe(1);
  await colleagueContext.close();
  const playerContext = await browser.newContext();
  const player = await playerContext.newPage();
  await login(player, false);
  expect((await player.request.get("/api/album")).status()).toBe(403);
  const denied = await player.request.post("/api/league", {
    headers: { Origin: new URL(player.url()).origin },
    data: {
      type: "admin.stickers.open",
      seasonId: before.season._id,
      requestId: crypto.randomUUID(),
    },
  });
  expect(denied.status()).toBe(403);
  await expect(player.getByText("Caderneta", { exact: true })).toHaveCount(0);
  await expect(
    player.getByRole("link", { name: "Cartões", exact: true }),
  ).toHaveCount(0);
  await player.goto("/perfil#cromo");
  await expect(player.getByRole("tab", { name: "Dados" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(player.getByRole("tab", { name: "Cromo" })).toHaveCount(0);
  await player.goto("/cartoes");
  await expect(
    player.getByText("Os cartões ficam disponíveis quando a caderneta abrir."),
  ).toBeVisible();
  const state = await (await player.request.get("/api/league")).json();
  expect(state.stickerPacks).toEqual([]);
  expect(state.stickerRewards).toEqual([]);
  await playerContext.close();
});
