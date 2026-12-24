import * as path from "node:path";
import { test as base, expect, chromium } from "@playwright/test";

export const test = base.extend({
  // In macOS sandboxed execution, Chromium runs with --single-process, which crashes
  // if a second context is created after closing the first in the same browser process.
  // Overriding the test-scoped `context` fixture launches a clean browser per test.
  context: async ({ baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }, use) => {
    const browser = await chromium.launch({
      headless: true,
      downloadsPath: path.resolve(process.cwd(), "qa/results/downloads"),
      args: ["--single-process", "--no-sandbox", "--disable-gpu"],
    });
    const context = await browser.newContext({
      baseURL,
      viewport,
      userAgent,
      deviceScaleFactor,
      isMobile,
      hasTouch,
      acceptDownloads: true,
    });
    await use(context);
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  },
});

export { expect };
