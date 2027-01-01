import { test, expect, type Page } from "./fixtures";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";

// These checks need the production build behind the production headers: the dev
// server has neither the content security policy nor the final chunks.
const dist = path.join(os.tmpdir(), `undercover-first-load-${process.env.E2E_WEB_PORT ?? "default"}`);
const STYLE_FILE = /\/_astro\/(lorelei|micah|open-peeps|voxel-art|adventurer|toon-head)[^/]*\.json$/;
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

let server: http.Server;
let origin = "";

// One worker for the whole file, because every worker would make its own build.
test.describe.configure({ mode: "default" });

test.beforeAll(async () => {
  // A private Vite cache: sharing one breaks the dev server the other specs use.
  execFileSync("bun", ["run", "--cwd", "apps/web", "astro", "build", "--outDir", dist], {
    stdio: "pipe",
    env: { ...process.env, VITE_CACHE_DIR: `${dist}-vite` },
  });
  const headers: { key: string; value: string }[] = JSON.parse(
    fs.readFileSync("apps/web/vercel.json", "utf8")
  ).headers[0].headers;

  server = http.createServer((req, res) => {
    let file = path.join(dist, decodeURIComponent((req.url ?? "/").split("?")[0]));
    if (/^\/r\//.test(req.url ?? "")) file = path.join(dist, "play");
    if (!path.extname(file)) file = path.join(file, "index.html");
    if (!file.startsWith(dist) || !fs.existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    for (const header of headers) res.setHeader(header.key, header.value);
    res.setHeader("Content-Type", TYPES[path.extname(file)] ?? "application/octet-stream");
    res.end(fs.readFileSync(file));
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});

test.afterAll(() => {
  server?.close();
});

function styleRequests(page: Page) {
  const seen: string[] = [];
  page.on("request", (request) => {
    const match = new URL(request.url()).pathname.match(STYLE_FILE);
    if (match) seen.push(match[1]);
  });
  return seen;
}

async function openPicker(page: Page) {
  await page.goto(`${origin}/play?action=join`);
  await page.getByTestId("player-tile").click();
  return page.getByRole("img", { name: "Avatar preview" });
}

const drawn = /^data:image\/svg\+xml(;charset=utf-8)?,%3Csvg/i;

async function isPainted(page: Page, name: string) {
  return page
    .getByRole("img", { name })
    .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
}

// The total, because a build may split the same code into any number of files.
for (const [page, limit] of [
  ["/", 125_000],
  ["/play", 225_000],
] as const) {
  test(`${page} loads at most ${limit / 1000} KB of JavaScript, gzipped`, async ({ page: tab }) => {
    const scripts = new Set<string>();
    tab.on("request", (request) => {
      if (request.resourceType() === "script") scripts.add(new URL(request.url()).pathname);
    });
    await tab.goto(`${origin}${page}`, { waitUntil: "networkidle" });
    expect(scripts.size).toBeGreaterThan(3);
    const sizes = [...scripts].map((file) => gzipSync(fs.readFileSync(path.join(dist, file))).length);
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThanOrEqual(limit);
  });
}

test("the menu fetches no avatar style except the default", async ({ page }) => {
  const seen = styleRequests(page);
  await page.goto(`${origin}/play`);
  await expect(page.getByRole("button", { name: "Host a Room" })).toBeVisible();
  await expect.poll(() => seen).toEqual(["lorelei"]);
});

test("the picker draws every style and fetches each one once", async ({ page }) => {
  const seen = styleRequests(page);
  const preview = await openPicker(page);
  const pictures = new Set<string>();
  for (const label of ["Lorelei", "Micah", "Open peeps", "Voxel Art", "Adventurer", "Toon Head"]) {
    await page.getByRole("radio", { name: label, exact: true }).click();
    await expect.poll(async () => {
      const src = (await preview.getAttribute("src")) ?? "";
      return drawn.test(src) && src.length > 1000 && !pictures.has(src);
    }).toBe(true);
    expect(await isPainted(page, "Avatar preview")).toBe(true);
    pictures.add((await preview.getAttribute("src"))!);
  }
  expect([...seen].sort()).toEqual(["adventurer", "lorelei", "micah", "open-peeps", "toon-head", "voxel-art"]);
});

test("a style that fails to load shows the fallback and is retried", async ({ page }) => {
  let failures = 0;
  await page.route(/\/_astro\/micah[^/]*\.json$/, (route) =>
    failures++ === 0 ? route.abort() : route.continue()
  );
  const preview = await openPicker(page);
  await page.getByRole("radio", { name: "Micah", exact: true }).click();
  await expect(preview).toHaveAttribute("src", /circle cx="50" cy="50" r="40" fill="%23facc15"/);
  expect(await isPainted(page, "Avatar preview")).toBe(true);

  await page.getByRole("radio", { name: "Lorelei", exact: true }).click();
  await page.getByRole("radio", { name: "Micah", exact: true }).click();
  await expect.poll(async () => (await preview.getAttribute("src"))!.length).toBeGreaterThan(1000);
});

test("the easter egg works under the content security policy, without a request", async ({ page }) => {
  await page.goto(`${origin}/play?action=join`);
  const face = page.getByTestId("player-tile").locator("img");
  await page.locator("#player-name-input").fill("Ann");
  await expect(face).toHaveAttribute("src", drawn);

  const requests: string[] = [];
  page.on("request", (request) => !request.url().startsWith("data:") && requests.push(request.url()));
  await page.locator("#player-name-input").fill("Aarab");
  await expect(face).toHaveAttribute("src", /^data:image\/jpeg/);
  await expect.poll(() => face.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(150);
  expect(requests).toEqual([]);
});

test("fonts are self-hosted and load under the content security policy", async ({ page }) => {
  const problems: string[] = [];
  const external: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) problems.push(m.text());
  });
  page.on("request", (r) => {
    if (!r.url().startsWith(origin) && !r.url().startsWith("data:")) external.push(r.url());
  });

  for (const route of ["/", "/play"]) {
    await page.goto(origin + route, { waitUntil: "load" });
    // A link on the landing page, a button in the /play menu.
    await expect(page.getByText("Host a Room", { exact: true })).toBeVisible();
    // Returns the families the page's own CSS stacks resolve to once loaded.
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      const root = getComputedStyle(document.documentElement);
      const wanted: [string, string][] = [
        ["--font-heading", "400"],
        ["--font-para", "400"],
        ["--font-para", "700"],
        ["--font-para", "900"],
        ["--font-mono", "500"],
        ["--font-mono", "700"],
      ];
      return Promise.all(
        wanted.map(async ([name, weight]) => {
          const family = root.getPropertyValue(name).split(",")[0].trim();
          const faces = await document.fonts.load(`${weight} 16px ${family}`);
          return `${name} ${weight} ${faces.length > 0 && faces.every((f) => f.status === "loaded")}`;
        })
      );
    });
    expect(loaded.filter((line) => !line.endsWith("true"))).toEqual([]);
  }
  expect(problems).toEqual([]);
  expect(external).toEqual([]);
});

test("/play has a skeleton the size of the menu before any script runs", async ({ browser, page }) => {
  const viewport = { width: 390, height: 844 };
  const context = await browser.newContext({ viewport, javaScriptEnabled: false });
  const still = await context.newPage();
  for (const route of ["/play", "/r/ABCDEF"]) {
    await still.goto(origin + route, { waitUntil: "load" });
    await expect(still.getByTestId("play-skeleton")).toBeVisible();
  }
  const skeleton = (await still.getByTestId("play-skeleton-card").boundingBox())!;
  await context.close();

  await page.setViewportSize(viewport);
  await page.goto(`${origin}/play`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const card = page.getByRole("button", { name: "Host a Room" }).locator("xpath=../..");
  const real = (await card.boundingBox())!;
  for (const side of ["x", "y", "width", "height"] as const) {
    expect(Math.abs(skeleton[side] - real[side]), side).toBeLessThanOrEqual(2);
  }
});

test("link previews get a small 1200x630 picture", async ({ page }) => {
  await page.goto(`${origin}/`);
  const meta = async (property: string) =>
    (await page.locator(`meta[property="${property}"]`).getAttribute("content"))!;
  expect(await meta("og:image:width")).toBe("1200");
  expect(await meta("og:image:height")).toBe("630");
  expect((await meta("og:image:alt")).length).toBeGreaterThan(10);

  const file = new URL(await meta("og:image")).pathname;
  expect(fs.statSync(path.join(dist, file)).size).toBeLessThan(300_000);
  const size = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  }, origin + file);
  expect(size).toEqual([1200, 630]);
});

test("the app can be added to a home screen", async ({ page }) => {
  for (const route of ["/", "/play"]) {
    await page.goto(origin + route);
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#FAF6EE");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/apple-touch-icon.png");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(dist, "manifest.webmanifest"), "utf8"));
  expect(manifest.start_url).toBe("/play");
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);

  const icons: { src: string; sizes: string }[] = [
    ...manifest.icons,
    { src: "/apple-touch-icon.png", sizes: "180x180" },
  ];
  expect(icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(["180x180", "192x192", "512x512"]));
  for (const icon of icons) {
    const png = fs.readFileSync(path.join(dist, icon.src));
    // Width and height sit at fixed offsets in the PNG header.
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.src).toBe(icon.sizes);
  }
});
