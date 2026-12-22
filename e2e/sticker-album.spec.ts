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
    page.getByText("Prévia Neivini exclusiva dos administradores", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Álbum Neivini" }),
  ).toContainText("NEIVINI");
  await page.getByRole("button", { name: "Abrir caderneta →" }).click();
  await expect(
    page.getByRole("heading", { name: "O NOSSO CLUBE" }),
  ).toBeVisible();
  await expect(
    page.getByText("Cromos especiais", { exact: true }),
  ).toBeVisible();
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
  await page.getByRole("button", { name: "Página seguinte →" }).click();
  await expect(page.getByText(/Rating base (80|70|60)/)).toBeVisible();
  await expect(
    page.locator("[aria-label='Álbum Neivini'] article[data-owned]"),
  ).not.toHaveCount(0);
  await page
    .getByRole("region", { name: "Álbum Neivini" })
    .screenshot({ path: "/var/tmp/neivini-desktop.png" });
  await page.getByRole("button", { name: "← Página anterior" }).click();
  const before = await (await page.request.get("/api/album")).json();
  expect(before.preview).toBe(true);
  expect(before.roster.length).toBeGreaterThan(0);
  await page.getByLabel("Ativar saquetas na prévia admin").check();
  await page.getByLabel("Saquetas por dia", { exact: true }).fill("1");
  await page.getByLabel("Cromos por saqueta", { exact: true }).fill("3");
  await page.getByLabel("Ativar recompensa de teste").check();
  await page
    .getByLabel("Nome da recompensa", { exact: true })
    .fill("Bebida de teste no clube");
  await page.getByLabel("Quantidade para ganhar", { exact: true }).fill("1");
  await page
    .getByRole("button", {
      name: "Guardar configuração da caderneta",
      exact: true,
    })
    .click();
  await expect(
    page.getByText("Configuração da prévia guardada.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Abrir saqueta", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Cromos da saqueta" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Abrir saqueta", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: /^Ampliar cromo de/ })
    .first()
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
  const frontPortraitFrame = await frontPortrait.evaluate((portrait) => ({
    width: portrait.clientWidth,
    height: portrait.clientHeight,
    border: getComputedStyle(portrait).borderTopWidth,
  }));
  expect(frontPortraitFrame.height).toBeGreaterThan(
    frontPortraitFrame.width * 1.15,
  );
  expect(frontPortraitFrame.border).not.toBe("0px");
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
  const backPortrait = await backFace
    .locator('[aria-label^="Verso de"]')
    .evaluate((portrait) => ({
      width: portrait.clientWidth,
      height: portrait.clientHeight,
      border: getComputedStyle(portrait).borderTopWidth,
    }));
  expect(backPortrait.width).toBeGreaterThan(backPortrait.height);
  expect(backPortrait.border).toBe("0px");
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
      nickname: "Cromo de teste",
      slogan: "O verso também faz parte da coleção",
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
  await page
    .getByRole("button", { name: `Ir para ${owned.division}`, exact: true })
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
  await expect(
    preview.locator("blockquote", {
      hasText: "O verso também faz parte da coleção",
    }),
  ).toBeVisible();
  await expect(
    preview.getByText("Cromo de teste", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Obter vale", exact: true }).click();
  await expect(page.getByText(/Vale disponível — apresenta/)).toBeVisible();
  const claimed = await (await page.request.get("/api/album")).json();
  const reward = claimed.ownRewards[0];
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
  await page
    .getByLabel("Nome da recompensa", { exact: true })
    .fill("Rascunho local preservado");
  await colleague
    .getByLabel("Nome da recompensa", { exact: true })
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
  await expect(
    page.getByLabel("Nome da recompensa", { exact: true }),
  ).toHaveValue("Rascunho local preservado");
  await expect(
    page.getByRole("button", {
      name: "Guardar configuração da caderneta",
      exact: true,
    }),
  ).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: /^Ampliar cromo de/ })
    .first()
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
  await expect(
    page.getByRole("heading", {
      name: "Os teus vales anteriores",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Carregar versão atual", exact: true })
    .click();
  await expect(
    page.getByLabel("Nome da recompensa", { exact: true }),
  ).toHaveValue("Campanha alterada pelo colega");
  await page.getByLabel("Saquetas por dia", { exact: true }).fill("2");
  await page
    .getByRole("button", {
      name: "Guardar configuração da caderneta",
      exact: true,
    })
    .click();
  await page.context().grantPermissions(["accelerometer"], {
    origin: new URL(page.url()).origin,
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("button", { name: "Ativar shake", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Desativar movimento", exact: true }),
  ).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
  );
  await page.evaluate(() => {
    const event = new Event("devicemotion");
    Object.defineProperty(event, "acceleration", {
      value: { x: 30, y: 0, z: 0 },
    });
    window.dispatchEvent(event);
  });
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/album")).json()).ownPacks.length,
    )
    .toBe(2);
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
  const state = await (await player.request.get("/api/league")).json();
  expect(state.stickerPacks).toEqual([]);
  expect(state.stickerRewards).toEqual([]);
  await playerContext.close();
});
