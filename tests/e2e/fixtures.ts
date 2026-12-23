import { test as base, type BrowserContext } from "@playwright/test";

export * from "@playwright/test";

const apiPort = process.env.E2E_API_PORT ?? "8787";

// The server allows each address 10 new rooms a minute. The local server believes this
// header, so every browser gets an address of its own instead of waiting for the limit.
async function prepare(context: BrowserContext) {
  const part = () => Math.floor(Math.random() * 254) + 1;
  const address = `10.${part()}.${part()}.${part()}`;
  await context.route(new RegExp(`:${apiPort}/rooms`), (route) =>
    route.continue({ headers: { ...route.request().headers(), "cf-connecting-ip": address } })
  );
  // Without the bot check's script the game falls back to its test token at once. A test
  // that is about the script can still answer for it with page.route, which wins over this.
  await context.route("https://challenges.cloudflare.com/**", (route) => route.abort());
}

export const test = base.extend<object, object>({
  browser: [
    async ({ browser }, use) => {
      const newContext = browser.newContext.bind(browser);
      browser.newContext = async (options) => {
        const context = await newContext(options);
        await prepare(context);
        return context;
      };
      await use(browser);
    },
    { scope: "worker" },
  ],
});
