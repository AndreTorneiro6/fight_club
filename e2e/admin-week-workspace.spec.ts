import { test, expect } from "@playwright/test";
import { enterAdminWorkspace } from "./workspace-helper";
import { addClubDays, clubWeek } from "../lib/calendar";
import type { View } from "../lib/types";

test("weekly workspace preserves context across tasks, reload and game management on mobile", async ({
  page,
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
  const state: View = await (await page.request.get("/api/league")).json();
  const week = addClubDays(clubWeek().start, 14);
  const game = {
    ...state.challenges[0],
    weekStart: week,
    scheduledAt: undefined,
    status: "accepted" as const,
  };
  const fixture: View = {
    ...state,
    settings: [{ ...state.settings[0], weeklyCompetition: true }],
    challenges: [game],
  };
  // The other division opened last week's jornada late, on its Saturday.
  const late = addClubDays(clubWeek().start, -7),
    openedAt = `${addClubDays(late, 5)}T12:00:00Z`;
  const other = state.divisions.find((d) => d._id !== game.divisionId)!;
  fixture.seasons = state.seasons.map((season) =>
    season.status === "active"
      ? { ...season, start: late, firstCompetitionWeek: late }
      : season,
  );
  fixture.challenges.push({
    ...game,
    _id: "late-game",
    number: 99,
    divisionId: other._id,
    weekStart: late,
  });
  fixture.weeklyRounds = [
    {
      _id: late,
      weekStart: late,
      version: 1,
      assignments: [],
      divisionPublications: { [other._id]: { publishedAt: openedAt } },
      divisionChallengeOpenings: { [other._id]: openedAt },
    },
  ];
  // A third division already opened next week's jornada.
  const ahead = addClubDays(clubWeek().start, 7),
    early = state.divisions.find(
      (d) => d._id !== game.divisionId && d._id !== other._id,
    )!;
  fixture.weeklyRounds.push({
    _id: ahead,
    weekStart: ahead,
    version: 1,
    assignments: [],
    divisionPublications: {
      [early._id]: { publishedAt: "2026-01-01T00:00:00Z" },
    },
    divisionChallengeOpenings: { [early._id]: "2026-01-01T00:00:00Z" },
  });
  let writes = 0;
  await page.route("**/api/league", async (route) => {
    if (route.request().method() === "GET")
      await route.fulfill({ json: fixture });
    else {
      writes++;
      await route.abort();
    }
  });
  await page.goto("/admin");
  await page.getByRole("link", { name: "Gerir jornada", exact: true }).click();
  const jornada = page.getByLabel("Jornada a gerir", { exact: true });
  const divisao = page.getByLabel("Divisão a gerir", { exact: true });
  // Switching division always returns to the current jornada.
  await jornada.selectOption(week);
  await divisao.selectOption(early._id);
  await expect(jornada).toHaveValue(ahead);
  await expect(jornada.locator("option:checked")).toContainText("· atual");
  await divisao.selectOption(other._id);
  await expect(jornada).toHaveValue(late);
  await expect(
    page.getByRole("button", { name: "Guardar rascunho" }),
  ).toBeEnabled();
  // The running jornada is listed once: no entry for the week it runs into.
  await expect(
    jornada.locator(`option[value="${clubWeek().start}"]`),
  ).toHaveCount(0);
  await expect(jornada.locator("option:checked")).toContainText("· atual");
  await expect(page.getByText(/continuação/i)).toHaveCount(0);
  await divisao.selectOption(game.divisionId);
  await expect(jornada).toHaveValue(clubWeek().start);
  const summary = page.getByRole("group", { name: /^Jornadas de / });
  await expect(
    summary.getByRole("button", { name: /^Jornada atual/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await summary.getByRole("button", { name: /^Próxima jornada/ }).click();
  await expect(jornada).toHaveValue(addClubDays(clubWeek().start, 7));
  await jornada.selectOption(week);
  const steps = page.getByRole("navigation", { name: "Tarefas da semana" });
  await steps.getByRole("button", { name: /Jogos obrigatórios/ }).click();
  await expect(
    page.getByRole("heading", {
      name: "Definir jogos por divisão",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Jornada a definir")).toHaveCount(0);
  await expect(page.getByLabel("Divisão dos jogos")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`week=${week}`));
  await steps.getByRole("button", { name: /Papéis/ }).click();
  await expect(
    page.getByRole("heading", {
      name: "Atribuição semanal de ataque e defesa",
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Categoria dos papéis")).toHaveCount(0);
  await page
    .getByRole("link", { name: "Alterar tipo de semana", exact: true })
    .click();
  const weekType = page.getByLabel("Tipo de semana");
  await expect(weekType).toBeEnabled();
  await weekType.selectOption("OPEN_ATTACK");
  await expect(weekType).toHaveValue("OPEN_ATTACK");
  await expect(page).toHaveURL(new RegExp(`week=${week}.*division=all`));
  await page.getByRole("link", { name: "Voltar à gestão da semana" }).click();
  await expect(page.getByLabel("Divisão a gerir", { exact: true })).toHaveValue(
    game.divisionId,
  );
  const defense = page.getByRole("button", { name: /^Defesa:/ }).first();
  await defense.click();
  await steps.getByRole("button", { name: /Agendar jogos/ }).click();
  await expect(page).toHaveURL(/task=schedule/);
  await steps.getByRole("button", { name: /Papéis/ }).click();
  await expect(defense).toHaveAttribute("aria-pressed", "true");
  await steps.getByRole("button", { name: /Agendar jogos/ }).click();
  await expect(page).toHaveURL(/task=schedule/);
  await expect(
    page.getByRole("heading", { name: "Jogos por agendar", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Jornada a gerir", { exact: true })).toHaveValue(
    week,
  );
  await expect(page.getByLabel("Divisão a gerir", { exact: true })).toHaveValue(
    game.divisionId,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("link", { name: "Agendar jogo", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/admin-week-mobile.png",
    fullPage: true,
  });
  await page.getByRole("link", { name: "Agendar jogo", exact: true }).click();
  await page.getByRole("link", { name: "Voltar à gestão da semana" }).click();
  await expect(page.getByLabel("Jornada a gerir", { exact: true })).toHaveValue(
    week,
  );
  await steps.getByRole("button", { name: /Resultados e correções/ }).click();
  await expect(
    page.getByRole("link", { name: "Gerir jogo", exact: true }),
  ).toBeVisible();
  expect(writes).toBe(0);
});
