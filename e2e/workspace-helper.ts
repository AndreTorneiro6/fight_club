import { expect, type Page } from "@playwright/test";
import { adminFeature, adminGroups } from "../lib/admin-sections";

/** Existing administration scenarios explicitly enter their administration workspace. */
export async function enterAdminWorkspace(page: Page) {
  const state = await (await page.request.get("/api/league")).json();
  if (state.actor.accountRole !== "admin") return;
  await page
    .getByRole("button", { name: /^Entrar como administrador/ })
    .click();
  await expect(page).toHaveURL(/\/admin/);
}

export async function switchWorkspace(
  page: Page,
  workspace: "admin" | "player",
) {
  const response = await page.request.post("/api/auth/workspace", {
    headers: { Origin: new URL(page.url()).origin },
    data: { workspace },
  });
  expect(response.ok(), await response.text()).toBe(true);
  await page.goto(workspace === "admin" ? "/admin" : "/inicio");
}

/** The features are in the sidebar (on phones, behind "Ferramentas"); their screens are tabs. */
export async function openAdminSection(page: Page, label: string) {
  const id = adminGroups
    .flatMap((group) => group.items)
    .find(([, name]) => name === label)?.[0];
  const feature = id ? adminFeature(id) : undefined;
  const nav = page.getByRole("navigation", {
    name: "Secções da administração",
  });
  const sheet = page.getByRole("button", { name: "Ferramentas", exact: true });
  await expect(nav.or(sheet).first()).toBeVisible();
  if (!(await nav.isVisible())) await sheet.click();
  for (const group of await nav.locator("details:not([open]) > summary").all())
    await group.click();
  await nav
    .getByRole("button", { name: feature?.label ?? label, exact: true })
    .click();
  if (feature && feature.views.length > 1)
    await page
      .getByRole("navigation", { name: "Separadores" })
      .getByRole("link", { name: label, exact: true })
      .click();
}

/** Cards and cromos are hidden from players until the admin opens the Caderneta. */
export async function releaseCaderneta(page: Page, open = true) {
  const album = await (await page.request.get("/api/album")).json();
  const response = await page.request.post("/api/league", {
    headers: { Origin: new URL(page.url()).origin },
    data: {
      type: "admin.stickers.settings",
      seasonId: album.season._id,
      expectedVersion: album.settings?.version ?? 0,
      enabled: open,
      communityEnabled: open,
      tradesEnabled: false,
      dailyPacks: 1,
      packSize: 3,
      rewardEnabled: false,
      rewardTitle: "Prémio",
      rewardMetric: "visits",
      rewardTarget: 5,
    },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}
