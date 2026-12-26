import { expect, type Page } from "@playwright/test";

export interface Telemetry {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: { url: string; status: number; method: string }[];
  requestFailures: { url: string; errorText: string }[];
}

export function attachTelemetry(page: Page): Telemetry {
  const telemetry: Telemetry = {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    requestFailures: [],
  };

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      telemetry.consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    telemetry.pageErrors.push(err.message);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      telemetry.failedRequests.push({
        url: res.url(),
        status: res.status(),
        method: res.request().method(),
      });
    }
  });
  page.on("requestfailed", (req) => {
    const errText = req.failure()?.errorText ?? "unknown";
    // Ignore intentionally aborted requests (e.g. blocked prod backend or cancelled navigations)
    if (errText === "net::ERR_FAILED" || errText === "net::ERR_ABORTED") return;
    telemetry.requestFailures.push({ url: req.url(), errorText: errText });
  });

  return telemetry;
}

/** Block outbound requests to the production Supabase host for offline/local-only tests. */
export async function blockProdSupabase(page: Page): Promise<void> {
  await page.route(/lovable\.cloud/i, (route) => route.abort());
}

/** Clear localStorage/sessionStorage and open the home page cleanly. */
export async function openFreshHome(page: Page, blockCloud = true): Promise<void> {
  if (blockCloud) {
    await blockProdSupabase(page);
  }
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("__qa_initialized")) {
      localStorage.clear();
      sessionStorage.clear();
      sessionStorage.setItem("__qa_initialized", "1");
    }
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect
    .poll(async () => (await page.locator("body").innerText()).trim().length, {
      timeout: 15_000,
    })
    .toBeGreaterThan(20);
}

/** Enter the studio by picking the first visible template on the Start Screen. */
export async function pickFirstTemplate(page: Page): Promise<string> {
  const firstTemplateBtn = page.getByRole("button", { name: /^Use the .+ template$/i }).first();
  await expect(firstTemplateBtn).toBeVisible({ timeout: 15_000 });
  const label = (await firstTemplateBtn.getAttribute("aria-label")) ?? "";
  await firstTemplateBtn.click();
  await expect(page.getByTestId("start-screen")).toBeHidden({ timeout: 10_000 });
  return label;
}

/** Verify no horizontal overflow on the current viewport. */
export async function assertNoHorizontalOverflow(page: Page, contextLabel: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected in ${contextLabel}: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`,
  ).toBeLessThanOrEqual(metrics.clientWidth + 2);
}

/** Run a lightweight accessibility check on the current DOM. */
export async function collectBasicA11yIssues(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = [];

    // 1. Images without alt attribute
    document.querySelectorAll("img").forEach((img) => {
      if (!img.hasAttribute("alt")) {
        issues.push(`<img> missing alt: ${img.outerHTML.slice(0, 100)}`);
      }
    });

    // 2. Visible buttons without accessible name
    document.querySelectorAll("button").forEach((btn) => {
      const style = window.getComputedStyle(btn);
      if (style.display === "none" || style.visibility === "hidden") return;
      const rect = btn.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const text = (btn.textContent || "").trim();
      const aria =
        btn.getAttribute("aria-label") ||
        btn.getAttribute("aria-labelledby") ||
        btn.getAttribute("title") ||
        "";
      if (!text && !aria) {
        issues.push(`Unlabeled button: ${btn.outerHTML.slice(0, 120)}`);
      }
    });

    // 3. Visible form inputs/textareas/selects without label or aria-label or placeholder
    document.querySelectorAll("input, textarea, select").forEach((el) => {
      const input = el as HTMLInputElement;
      if (input.type === "hidden" || input.type === "file") return;
      const style = window.getComputedStyle(input);
      if (style.display === "none" || style.visibility === "hidden") return;
      const rect = input.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const id = input.id;
      const hasLabel =
        Boolean(id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) ||
        Boolean(input.closest("label")) ||
        Boolean(input.getAttribute("aria-label")) ||
        Boolean(input.getAttribute("aria-labelledby"));
      if (!hasLabel) {
        issues.push(
          `Form control missing accessible label: <${input.tagName.toLowerCase()} type="${input.type || ""}" placeholder="${input.placeholder || ""}" data-testid="${input.getAttribute("data-testid") || ""}">`,
        );
      }
    });

    // 4. Missing lang attribute
    if (!document.documentElement.lang) {
      issues.push("<html> missing lang attribute");
    }

    return issues;
  });
}

/** Log in through the AccountDialog using env-provided test credentials. */
export async function loginWithTestAccount(page: Page): Promise<void> {
  const email = process.env["QA_TEST_EMAIL"];
  const password = process.env["QA_TEST_PASSWORD"];
  if (!email || !password) {
    throw new Error("QA_TEST_EMAIL and QA_TEST_PASSWORD env vars are required");
  }

  // Click Login or Log in or My account button
  const loginTrigger = page
    .getByRole("button", { name: /^(Login|Log in|My account|Sign in)$/i })
    .first();
  await expect(loginTrigger).toBeVisible({ timeout: 10_000 });
  await loginTrigger.click();

  await expect(page.getByLabel("Email")).toBeVisible({ timeout: 5_000 });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page
    .getByRole("button", { name: /^Log in$/i })
    .last()
    .click();

  // Wait for dialog to close
  await expect(page.getByRole("dialog")).toBeHidden({ timeout: 15_000 });
}
