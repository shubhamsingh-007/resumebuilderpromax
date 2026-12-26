import { test, expect } from "./fixtures";
import { attachTelemetry, openFreshHome, pickFirstTemplate } from "./helpers";

function geminiTextResponse(text: string) {
  return {
    candidates: [
      {
        content: {
          parts: [{ text }],
        },
      },
    ],
  };
}

test.describe("Group 6: AI Tools Hub & BYOK Settings (Mocked)", () => {
  test("6A [BUG-01 repro]: rejects invalid 401 API key and keeps AI tools locked until verified", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    await page
      .getByRole("button", { name: /AI Tools/i })
      .first()
      .click();

    // Unconfigured gate: banner visible, all 5 cards disabled
    await expect(page.getByTestId("byok-connect-banner")).toBeVisible();
    for (const id of ["audit", "jd-match", "bullets", "summary", "cover-letter"]) {
      await expect(page.getByTestId(`ai-hub-card-${id}`)).toBeDisabled();
      await expect(page.getByTestId(`ai-hub-lock-${id}`)).toBeVisible();
    }

    await page.getByTestId("byok-connect-toggle").click();
    await expect(page.getByTestId("byok-setup-gate")).toBeVisible();

    // Mock 401 invalid key
    await page.route(/generativelanguage\.googleapis\.com/i, async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: { message: "API key not valid." } }),
      });
    });

    await page.getByTestId("byok-api-key").fill("invalid-key");

    // Expected: typing an unverified key should NOT immediately unlock the AI hub or show "Gemini Active"
    await expect(
      page.getByTestId("ai-hub-card-audit"),
      "Typing an unverified key must not bypass the BYOK gate before Test & Connect succeeds",
    ).toBeDisabled();

    await page.getByTestId("byok-save-btn").click();
    await expect(page.getByTestId("byok-test-status")).toContainText(/API key not valid|401/i, {
      timeout: 10_000,
    });
    await expect(
      page.getByTestId("ai-hub-card-audit"),
      "AI tools must remain locked after a 401 Test & Connect failure",
    ).toBeDisabled();

    expect(telemetry.pageErrors).toEqual([]);
  });

  test("6B: unlocks with mocked valid key, runs all 5 AI tools + 500 error handling, and Clear Key re-locks hub", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);
    await openFreshHome(page, true);
    await pickFirstTemplate(page);

    // Add a quick Experience entry so Bullet Polisher has something to polish
    await page.getByRole("button", { name: /Add Content/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Professional Experience/i })
      .click();
    await page.locator('input[type="text"]').first().fill("Product Manager");
    await page.locator('input[type="text"]').nth(1).fill("CloudCo");
    const descBox = page.locator('[contenteditable="true"]').first();
    await descBox.click();
    await page.keyboard.insertText("• Managed roadmap for analytics product.");
    await page.getByRole("button", { name: /^Done$/i }).click();
    await page.getByRole("button", { name: /^Done$/i }).click();

    await page
      .getByRole("button", { name: /AI Tools/i })
      .first()
      .click();
    await page.getByTestId("byok-connect-toggle").click();

    let mockMode: "500" | "ok" = "ok";
    await page.route(/generativelanguage\.googleapis\.com/i, async (route) => {
      const reqBody = route.request().postData() || "";
      if (mockMode === "500") {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: { message: "Upstream model unavailable." } }),
        });
        return;
      }

      if (reqBody.includes("Audit this resume")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            geminiTextResponse(
              JSON.stringify({
                grade: "A-",
                verdict: "Strong impact orientation; add quantified revenue outcomes.",
                strengths: ["Clear role progression", "Concise bullet structure"],
                fixes: ["Quantify user adoption metrics", "Add a tailored summary"],
              }),
            ),
          ),
        });
        return;
      }
      if (reqBody.includes("JOB DESCRIPTION:")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            geminiTextResponse(
              JSON.stringify({
                score: 86,
                matchedKeywords: ["Product Manager", "Analytics"],
                missingKeywords: ["Kubernetes", "SQL"],
                recommendations: [
                  "Highlight SQL funnel analysis",
                  "Mention Kubernetes platform experience",
                ],
              }),
            ),
          ),
        });
        return;
      }
      if (reqBody.includes("Original Bullets:")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            geminiTextResponse(
              "• Spearheaded analytics roadmap, driving **+32% enterprise adoption** across 40+ accounts.",
            ),
          ),
        });
        return;
      }
      if (reqBody.includes("Return 3 variations")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            geminiTextResponse(
              JSON.stringify([
                {
                  style: "Concise",
                  text: "Product leader driving **32% YoY growth** in B2B analytics.",
                },
                {
                  style: "Impact-Driven",
                  text: "Data-focused PM scaling analytics platforms for enterprise teams.",
                },
                {
                  style: "Executive",
                  text: "Strategic product executive aligning engineering and GTM execution.",
                },
              ]),
            ),
          ),
        });
        return;
      }
      if (reqBody.includes("COMPANY:")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            geminiTextResponse(
              "Dear Hiring Team at Stripe,\n\nI am excited to apply for the Senior PM role...",
            ),
          ),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(geminiTextResponse("OK")),
      });
    });

    // Connect valid mocked key (note: due to BUG-01, typing switches to pill mode; open settings to click Test & Connect)
    await page.getByTestId("byok-api-key").fill("qa-mock-gemini-key-12345");
    const saveBtn = page.getByTestId("byok-save-btn");
    if (await saveBtn.isVisible().catch(() => false)) {
      await saveBtn.click();
    } else {
      await page.getByTestId("byok-settings-toggle").click();
      await page.getByTestId("byok-save-btn").click();
    }
    await expect(page.getByTestId("byok-status-badge")).toContainText(/Gemini Active/i, {
      timeout: 10_000,
    });
    await expect(page.getByTestId("ai-hub-card-audit")).toBeEnabled();

    // Tool 1: Resume Audit (+ 500 error recovery)
    await page.getByTestId("ai-hub-card-audit").click();
    mockMode = "500";
    await page.getByRole("button", { name: /Run Full Resume Audit/i }).click();
    await expect(page.getByText(/Upstream model unavailable|500|failed/i)).toBeVisible({
      timeout: 10_000,
    });

    mockMode = "ok";
    await page.getByRole("button", { name: /Run Full Resume Audit/i }).click();
    await expect(page.getByText("A-", { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Strong impact orientation/i)).toBeVisible();
    await page.getByTestId("ai-back-to-hub").click();

    // Tool 2: JD Matcher (empty validation + valid match + 1-click add missing keyword)
    await page.getByTestId("ai-hub-card-jd-match").click();
    await page.getByRole("button", { name: /Analyze Match/i }).click();
    await expect(page.getByText(/paste a job description first/i)).toBeVisible();

    await page
      .getByPlaceholder(/Paste the Job Description/i)
      .fill("Looking for a PM experienced in Analytics, SQL, and Kubernetes.");
    await page.getByRole("button", { name: /Analyze Match/i }).click();
    await expect(page.getByText("86%")).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: /Kubernetes/i }).click();
    await expect(page.getByRole("status")).toContainText(/Added "Kubernetes" to Skills/i);
    await page.getByTestId("ai-back-to-hub").click();

    // Tool 3: Bullet Polisher (rewrite -> diff -> apply -> undo)
    await page.getByTestId("ai-hub-card-bullets").click();
    await page.getByRole("button", { name: /Rewrite Bullets/i }).click();
    await expect(page.getByTestId("bullet-before-card")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("bullet-after-card")).toContainText("+32% enterprise adoption");
    await page.getByTestId("bullet-diff-toggle-after").click();
    await expect(page.getByTestId("bullet-before-card")).toBeHidden();
    await page.getByTestId("bullet-diff-toggle-compare").click();
    await expect(page.getByTestId("bullet-before-card")).toBeVisible();
    await page.getByRole("button", { name: /Apply to Resume/i }).click();
    await expect(page.getByTestId("bullet-undo-btn")).toBeVisible();
    await page.getByTestId("bullet-undo-btn").click();
    await expect(page.getByTestId("bullet-undo-btn")).toBeHidden();
    await page.getByTestId("ai-back-to-hub").click();

    // Tool 4: Summary Writer
    await page.getByTestId("ai-hub-card-summary").click();
    await page.getByRole("button", { name: /Generate 3 Variations/i }).click();
    await expect(page.getByText(/32% YoY growth/i)).toBeVisible({ timeout: 10_000 });
    await page
      .getByRole("button", { name: /Apply Summary/i })
      .first()
      .click();
    await expect(page.getByRole("status")).toContainText(/Summary updated/i);
    await page.getByTestId("ai-back-to-hub").click();

    // Tool 5: Cover Letter (empty validation + generation)
    await page.getByTestId("ai-hub-card-cover-letter").click();
    await page.getByRole("button", { name: /Generate Cover Letter/i }).click();
    await expect(page.getByText(/Enter a company name or paste/i)).toBeVisible();
    await page.getByPlaceholder(/Target Company Name/i).fill("Stripe");
    await page.getByRole("button", { name: /Generate Cover Letter/i }).click();
    await expect(page.locator("textarea").last()).toHaveValue(/Dear Hiring Team at Stripe/i, {
      timeout: 10_000,
    });
    await page.getByTestId("ai-back-to-hub").click();

    // Clear key re-locks hub
    await page.getByTestId("byok-settings-toggle").click();
    await page.getByTestId("byok-clear-btn").click();
    await expect(page.getByTestId("byok-connect-banner")).toBeVisible();
    await expect(page.getByTestId("ai-hub-card-audit")).toBeDisabled();

    expect(telemetry.pageErrors).toEqual([]);
  });
});
