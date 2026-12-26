import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { ByokSettingsCard } from "@/components/ByokSettingsCard";
import { AiToolsHub, AiToolHeaderBar, AI_TOOL_CARDS } from "@/components/AiToolsHub";
import { defaultByokConfig, getProviderPreset, type ByokConfig } from "@/lib/byok-ai";

describe("ByokSettingsCard (gate vs pill mode)", () => {
  it("starts collapsed as a compact connect banner when unconfigured and expands on click", () => {
    const onToggleOpen = vi.fn();
    const config = defaultByokConfig("gemini");
    render(
      <ByokSettingsCard
        mode="gate"
        config={config}
        open={false}
        onToggleOpen={onToggleOpen}
        onChange={() => {}}
        onSave={() => {}}
        onClear={() => {}}
      />,
    );

    expect(screen.getByTestId("byok-connect-banner")).toBeTruthy();
    expect(screen.getByTestId("byok-connect-toggle").textContent).toContain(
      "Connect your AI key to unlock AI tools",
    );
    expect(screen.queryByTestId("byok-setup-gate")).toBeNull();

    fireEvent.click(screen.getByTestId("byok-connect-toggle"));
    expect(onToggleOpen).toHaveBeenCalledTimes(1);
  });

  it("renders expanded setup form with Gemini free-tier note, Google AI Studio link, and no value tiles", () => {
    const config = defaultByokConfig("gemini");
    render(
      <ByokSettingsCard
        mode="gate"
        config={config}
        open={true}
        onToggleOpen={() => {}}
        onChange={() => {}}
        onSave={() => {}}
        onClear={() => {}}
      />,
    );

    expect(screen.getByTestId("byok-setup-gate")).toBeTruthy();
    expect(screen.getByTestId("byok-free-tier-note").textContent).toContain(
      "Google Gemini's free tier",
    );
    expect(screen.queryByText(/Audit & Score/i)).toBeNull();
    expect(screen.queryByText(/Rewrite Safely/i)).toBeNull();
    expect(screen.queryByText(/Outreach Ready/i)).toBeNull();

    const getKeyLink = screen.getByTestId("byok-get-key-link") as HTMLAnchorElement;
    expect(getKeyLink.href).toBe("https://aistudio.google.com/apikey");
    expect(getKeyLink.target).toBe("_blank");
    expect(screen.getByTestId("byok-save-btn").textContent).toContain("Test & Connect Gemini");
  });

  it("updates the Get API key link dynamically for non-Gemini providers", () => {
    const openaiConfig = defaultByokConfig("openai");
    const { rerender } = render(
      <ByokSettingsCard
        mode="gate"
        config={openaiConfig}
        open={true}
        onToggleOpen={() => {}}
        onChange={() => {}}
        onSave={() => {}}
        onClear={() => {}}
      />,
    );

    expect((screen.getByTestId("byok-get-key-link") as HTMLAnchorElement).href).toBe(
      getProviderPreset("openai").keyUrl,
    );

    const customConfig = defaultByokConfig("custom");
    rerender(
      <ByokSettingsCard
        mode="gate"
        config={customConfig}
        open={true}
        onToggleOpen={() => {}}
        onChange={() => {}}
        onSave={() => {}}
        onClear={() => {}}
      />,
    );

    expect(screen.queryByTestId("byok-get-key-link")).toBeNull();
  });

  it("renders compact status pill when configured and toggles settings drawer", () => {
    const onToggleOpen = vi.fn();
    const configured: ByokConfig = {
      ...defaultByokConfig("gemini"),
      apiKey: "AIza-test-key-123456",
    };

    render(
      <ByokSettingsCard
        mode="pill"
        config={configured}
        open={false}
        onToggleOpen={onToggleOpen}
        onChange={() => {}}
        onSave={() => {}}
        onClear={() => {}}
      />,
    );

    expect(screen.queryByTestId("byok-setup-gate")).toBeNull();
    expect(screen.getByTestId("byok-status-badge").textContent).toContain("Gemini Active");
    fireEvent.click(screen.getByTestId("byok-settings-toggle"));
    expect(onToggleOpen).toHaveBeenCalledTimes(1);
  });

  it("displays fallback badge in pill mode and lets users configure or remove a fallback key", () => {
    const onChange = vi.fn();
    const withFallback: ByokConfig = {
      ...defaultByokConfig("gemini"),
      apiKey: "AIza-primary",
      fallback: {
        ...defaultByokConfig("openai"),
        apiKey: "sk-backup",
      },
    };

    render(
      <ByokSettingsCard
        mode="pill"
        config={withFallback}
        open={true}
        onToggleOpen={() => {}}
        onChange={onChange}
        onSave={() => {}}
        onClear={() => {}}
      />,
    );

    expect(screen.getByTestId("byok-pill-fallback-badge").textContent).toContain(
      "+ OpenAI fallback",
    );
    expect(screen.getByTestId("byok-fallback-ready-badge").textContent).toContain("OpenAI ready");
    expect(screen.getByTestId("byok-fallback-panel")).toBeTruthy();

    fireEvent.click(screen.getByTestId("byok-fallback-remove-btn"));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ fallback: null }));
  });

  it("shows the simple auto-switch backup model toggle with dynamic chain and hides it for custom endpoints", () => {
    const onChange = vi.fn();
    const geminiConfig = defaultByokConfig("gemini");
    const { rerender } = render(
      <ByokSettingsCard
        mode="gate"
        config={geminiConfig}
        open={true}
        onToggleOpen={() => {}}
        onChange={onChange}
        onSave={() => {}}
        onClear={() => {}}
      />,
    );

    const checkbox = screen.getByTestId("byok-auto-model-fallback") as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(screen.getByTestId("byok-model-fallback-chain").textContent).toContain(
      "gemini-3.8-flash → gemini-3.5-flash-lite",
    );

    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ autoModelFallback: false }),
    );

    rerender(
      <ByokSettingsCard
        mode="gate"
        config={defaultByokConfig("custom")}
        open={true}
        onToggleOpen={() => {}}
        onChange={onChange}
        onSave={() => {}}
        onClear={() => {}}
      />,
    );
    expect(screen.queryByTestId("byok-auto-model-fallback")).toBeNull();
  });
});

describe("AiToolsHub & AiToolHeaderBar (Option A Guided Hub)", () => {
  it("renders all 5 AI tool cards locked and non-interactive when locked=true", () => {
    const onSelect = vi.fn();
    render(<AiToolsHub locked badges={{}} onSelectTool={onSelect} />);

    expect(screen.getByTestId("ai-tools-hub")).toBeTruthy();
    for (const card of AI_TOOL_CARDS) {
      const btn = screen.getByTestId(`ai-hub-card-${card.id}`) as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
      expect(screen.getByTestId(`ai-hub-lock-${card.id}`)).toBeTruthy();
      fireEvent.click(btn);
    }
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("renders all 5 AI tool cards in recommended order with live result badges when unlocked", () => {
    const onSelect = vi.fn();
    render(
      <AiToolsHub
        badges={{
          audit: { label: "Grade A-", tone: "emerald" },
          "jd-match": { label: "84% match", tone: "emerald" },
          bullets: { label: "Applied", tone: "emerald" },
          summary: { label: "3 drafts", tone: "indigo" },
        }}
        onSelectTool={onSelect}
      />,
    );

    expect(screen.getByTestId("ai-tools-hub")).toBeTruthy();
    const expectedOrder = ["audit", "jd-match", "bullets", "summary", "cover-letter"] as const;
    expect(AI_TOOL_CARDS.map((c) => c.id)).toEqual(expectedOrder);

    expect(screen.getByTestId("ai-hub-card-audit").textContent).toContain("Grade A-");
    expect(screen.getByTestId("ai-hub-card-jd-match").textContent).toContain("84% match");
    expect(screen.getByTestId("ai-hub-card-bullets").textContent).toContain("Applied");
    expect(screen.getByTestId("ai-hub-card-summary").textContent).toContain("3 drafts");

    fireEvent.click(screen.getByTestId("ai-hub-card-bullets"));
    expect(onSelect).toHaveBeenCalledWith("bullets");
  });

  it("renders step indicator and back button in AiToolHeaderBar", () => {
    const onBack = vi.fn();
    render(<AiToolHeaderBar toolId="bullets" onBack={onBack} />);

    expect(screen.getByText("Step 3 of 5 · Bullet Polisher")).toBeTruthy();
    fireEvent.click(screen.getByTestId("ai-back-to-hub"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
