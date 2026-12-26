import { test, expect, type Page } from "@playwright/test";
import { switchWorkspace } from "./workspace-helper";

const signIn = async (page: Page) => {
  await page.goto("/auth");
  await page
    .getByLabel("Email", { exact: true })
    .fill("admin@fightclub.local");
  await page
    .getByLabel("Palavra-passe", { exact: true })
    .fill("FightClub2026!");
  await page.getByRole("button", { name: "Entrar na arena" }).click();
  await expect(page).toHaveURL(/\/inicio/);
};
const post = (page: Page, url: string, data: unknown) =>
  page.evaluate(
    async ([url, body]) =>
      (
        await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        })
      ).status,
    [url, JSON.stringify(data)] as const,
  );
const subscription = (name: string) => ({
  subscription: {
    endpoint: `https://fcm.googleapis.com/fcm/send/${name}`,
    keys: { p256dh: "p".repeat(65), auth: "a".repeat(22) },
  },
});

test("signing out on one device leaves the others subscribed", async ({
  browser,
}) => {
  const phone = await (await browser.newContext()).newPage();
  const laptop = await (await browser.newContext()).newPage();
  await signIn(phone);
  await signIn(laptop);
  expect(await post(phone, "/api/push", subscription("phone"))).toBe(200);
  expect(await post(laptop, "/api/push", subscription("laptop"))).toBe(200);
  expect(
    await post(laptop, "/api/auth/logout", {
      endpoint: subscription("laptop").subscription.endpoint,
    }),
  ).toBe(200);
  const { endpoints } = await (await phone.request.get("/api/push")).json();
  expect(endpoints).toEqual([subscription("phone").subscription.endpoint]);
});

test("opening the app replaces a registration the server dropped", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const fresh = subscription("fresh").subscription;
  // Headless browsers have no push service, so the device is simulated: it
  // still holds a subscription that the server no longer knows.
  await context.addInitScript((fresh) => {
    Object.defineProperty(Notification, "permission", { get: () => "granted" });
    const current = () => localStorage.getItem("test-device") ?? "dead";
    const make = (name: string) => {
      const value = {
        ...fresh,
        endpoint: fresh.endpoint.replace("fresh", name),
      };
      return {
        endpoint: value.endpoint,
        toJSON: () => value,
        unsubscribe: async () => {
          localStorage.setItem("test-device", "none");
          return true;
        },
      } as unknown as PushSubscription;
    };
    PushManager.prototype.getSubscription = async () =>
      current() === "none" ? null : make(current());
    PushManager.prototype.subscribe = async () => {
      localStorage.setItem("test-device", "fresh");
      return make("fresh");
    };
  }, fresh);
  // The config only reports keys when the server has them.
  await context.route("**/api/push", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: {
        ...(await response.json()),
        configured: true,
        publicKey: "B".repeat(87),
      },
    });
  });
  const page = await context.newPage();
  await signIn(page);
  const registered = () =>
    expect.poll(async () => {
      const { endpoints } = await (await page.request.get("/api/push")).json();
      return endpoints?.filter((e: string) => /fresh|dead/.test(e));
    });
  await registered().toEqual([fresh.endpoint]);
  // Turned on once: signing out stops them, signing in brings them back.
  await switchWorkspace(page, "player");
  await page.goto("/perfil#conta");
  await page.getByRole("button", { name: "Saltar visita", exact: true }).click();
  await page.getByRole("button", { name: "Terminar sessão" }).last().click();
  await expect(page).toHaveURL(/\/auth/);
  await signIn(page);
  await registered().toEqual([fresh.endpoint]);
});
