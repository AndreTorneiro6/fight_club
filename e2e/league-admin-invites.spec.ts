import { test, expect, type Page } from "@playwright/test";
import { enterAdminWorkspace, openAdminSection } from "./workspace-helper";

async function loginAdmin(page: Page) {
  await page.goto("/auth");
  await page.getByLabel("Email", { exact: true }).fill("admin@fightclub.local");
  await page
    .getByLabel("Palavra-passe", { exact: true })
    .fill("FightClub2026!");
  await page.getByRole("button", { name: "Entrar na arena" }).click();
  await expect(page).toHaveURL(/\/inicio/);
  await enterAdminWorkspace(page);
  await expect(
    page.getByRole("heading", { name: "Painel do administrador" }),
  ).toBeVisible();
  const skip = page.getByRole("button", { name: "Saltar visita", exact: true });
  if (await skip.isVisible()) await skip.click();
}

test("admin chooses the monitored league, creates a league invite and assigns a division before approving", async ({
  browser,
}) => {
  const adminContext = await browser.newContext({
    viewport: { width: 1440, height: 1050 },
  });
  const admin = await adminContext.newPage();
  await loginAdmin(admin);

  const monitor = admin.getByRole("group", {
    name: "Liga a monitorizar",
  });
  await expect(
    monitor.getByRole("button", { name: "Masculina" }),
  ).toHaveAttribute("aria-pressed", "true");
  await monitor.getByRole("button", { name: "Feminina" }).click();
  expect(
    await admin.evaluate(() =>
      localStorage.getItem("fightclub:admin:monitored-league"),
    ),
  ).toBe("women");

  await openAdminSection(admin, "Convites");
  await expect(
    admin.getByRole("heading", {
      name: "Inscrições pelo grupo de WhatsApp",
      exact: true,
    }),
  ).toBeVisible();
  await admin.getByLabel("Nome do convite").fill("Grupo Feminino E2E");
  const inviteLeague = admin.getByRole("combobox", {
    name: /Liga do convite/,
  });
  await expect(inviteLeague).toHaveValue("women");
  await admin.getByRole("button", { name: "Criar link de inscrição" }).click();
  await expect(
    admin.getByText("Link de inscrição criado.", { exact: true }),
  ).toBeVisible();
  const inviteUrl = await admin
    .getByRole("textbox", { name: "Link para partilhar" })
    .inputValue();
  expect(inviteUrl).toContain("/inscricao?invite=");
  await expect(admin.getByText(/Grupo Feminino E2E/)).toBeVisible();
  await expect(admin.getByText(/Feminina · 0\/50 inscrições/)).toBeVisible();

  const guestContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const guest = await guestContext.newPage();
  await guest.goto(inviteUrl);
  await expect(guest.locator("main.auth-main")).toHaveClass(/auth-women/);
  await expect(
    guest.getByRole("combobox", { name: "Categoria / Ranking", exact: true }),
  ).toHaveCount(0);
  await guest.getByLabel("Nome", { exact: true }).fill("Convidada Feminina");
  await guest
    .getByLabel("Email", { exact: true })
    .fill("league-invite@example.test");
  await guest
    .getByLabel("Palavra-passe", { exact: true })
    .fill("FightClub2026!");
  await guest.getByRole("checkbox").check();
  await guest.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(guest).toHaveURL(/\/inicio/);
  await expect(
    guest.getByRole("heading", { name: "Inscrição recebida", exact: true }),
  ).toBeVisible();

  await openAdminSection(admin, "Jogadores");
  await admin.getByRole("button", { name: /^Pendentes \(/ }).click();
  const search = admin.getByLabel("Filtrar jogadores", { exact: true });
  await search.fill("league-invite@example.test");
  const row = admin.getByRole("row").filter({ hasText: "Convidada Feminina" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Sem divisão");
  await expect(
    row.getByRole("button", { name: "Aprovar inscrição" }),
  ).toBeDisabled();

  // The monitored league filters the pending list; legacy/null players stay in both.
  await monitor.getByRole("button", { name: "Masculina" }).click();
  await expect(row).toHaveCount(0);
  await monitor.getByRole("button", { name: "Feminina" }).click();
  await expect(row).toHaveCount(1);

  // Women are placed only in women's divisions, which the club creates once.
  await admin.getByRole("button", { name: "Criar divisões femininas" }).click();
  await expect(
    admin.getByRole("button", { name: "Criar divisões femininas" }),
  ).toHaveCount(0);
  await row
    .getByRole("combobox", { name: "Divisão de Convidada Feminina" })
    .selectOption({ label: "Prata" });
  await expect(
    admin.getByText("Divisão atualizada.", { exact: true }),
  ).toBeVisible();
  const approve = row.getByRole("button", { name: "Aprovar inscrição" });
  await expect(approve).toBeEnabled();
  admin.once("dialog", (dialog) => void dialog.accept());
  await approve.click();
  await expect(
    admin.getByText("Estado atualizado.", { exact: true }),
  ).toBeVisible();

  const state = await (await admin.request.get("/api/league")).json();
  const player = state.players.find(
    (entry: { email: string }) => entry.email === "league-invite@example.test",
  );
  expect(
    state.divisions.find((d: { _id: string }) => d._id === player.divisionId),
  ).toMatchObject({ code: "prata", leagueType: "women" });
  expect(player.awaitingApproval).toBe(false);
  expect(player.status).toBe("active");
  expect(player.leagueType).toBe("women");

  // Cleanup the disposable registration and invite.
  const removed = await admin.request.post("/api/league", {
    headers: { Origin: "http://localhost:3100" },
    data: {
      type: "admin.player.save",
      playerId: player._id,
      name: player.name,
      email: player.email,
      phone: player.phone,
      photo: player.photo,
      divisionId: player.divisionId,
      position: player.position,
      status: "removed",
      partner: player.partner,
    },
  });
  expect(removed.ok(), await removed.text()).toBe(true);
  const link = state.registrationLinks.find(
    (entry: { label: string }) => entry.label === "Grupo Feminino E2E",
  );
  if (link) {
    const revoked = await admin.request.post("/api/league", {
      headers: { Origin: "http://localhost:3100" },
      data: { type: "admin.registration.revoke", linkId: link._id },
    });
    expect(revoked.ok(), await revoked.text()).toBe(true);
  }
  await guestContext.close();
  await adminContext.close();
});
