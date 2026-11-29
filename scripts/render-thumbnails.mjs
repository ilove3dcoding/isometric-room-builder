/**
 * Renders gallery thumbnails for every visible catalog item into static/furniture/gallery/<id>.png
 *
 *   npm run thumbnails             # all items
 *   npm run thumbnails -- sofa bed # only these ids
 *
 * First run on a machine: `npx playwright install chromium`.
 * Uses the dev-only page src/thumbnails.html, served by a temporary Vite dev server.
 */
import { createServer } from "vite";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SIZE = 320;
const PORT = 5199;

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(projectRoot, "static", "furniture", "gallery");
process.chdir(projectRoot); // vite.config.js uses paths relative to the project root

const server = await createServer({
  configFile: path.join(projectRoot, "vite.config.js"),
  server: { port: PORT, strictPort: true, host: "127.0.0.1", open: false },
  logLevel: "error",
});
await server.listen();

const pageUrl = `http://127.0.0.1:${PORT}${server.config.base}thumbnails.html`;
// Software rendering: identical output on every machine, no GPU needed
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
let failed = 0;

try {
  const page = await browser.newPage({
    viewport: { width: SIZE, height: SIZE },
    deviceScaleFactor: 1,
  });
  page.on("pageerror", (error) => console.error("  page error:", error.message));

  await page.goto(pageUrl);
  await page.waitForFunction(() => Array.isArray(window.__thumbnailIds));
  const allIds = await page.evaluate(() => window.__thumbnailIds);
  const requested = process.argv.slice(2);
  const ids = requested.length ? allIds.filter((id) => requested.includes(id)) : allIds;

  await mkdir(outDir, { recursive: true });
  for (const id of ids) {
    try {
      await page.goto(`${pageUrl}?id=${encodeURIComponent(id)}`);
      await page.waitForFunction(
        () => window.__thumbnailReady === true || window.__thumbnailError,
        null,
        { timeout: 30_000 }
      );
      const error = await page.evaluate(() => window.__thumbnailError);
      if (error) throw new Error(error);
      await page
        .locator("canvas")
        .screenshot({ path: path.join(outDir, `${id}.png`), omitBackground: true });
      console.log(`✓ ${id}`);
    } catch (error) {
      failed++;
      console.error(`✗ ${id}: ${error instanceof Error ? error.message : error}`);
    }
  }
} finally {
  await browser.close();
  await server.close();
}

process.exitCode = failed ? 1 : 0;
