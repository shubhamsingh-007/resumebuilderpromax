import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AccountSettingsDialog } from "@/components/ResumeAccount";
import {
  APP_ACCENT_PRESETS,
  APP_ACCENT_STORAGE_KEY,
  DEFAULT_APP_ACCENT_ID,
  applyAppAccent,
  normalizeAppAccentId,
  readStoredAppAccent,
  resetAppAccentToDefault,
  setLocalAppAccent,
} from "@/lib/app-accent";

vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => vi.fn(),
}));

vi.mock("@/lib/account.functions", () => ({
  deleteAccount: vi.fn(),
}));

function installMemoryStorage(): Map<string, string> {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: mockStorage,
  });
  return store;
}

describe("app accent theme engine", () => {
  beforeEach(() => {
    installMemoryStorage();
    resetAppAccentToDefault();
  });

  afterEach(() => {
    resetAppAccentToDefault();
  });

  it("ships exactly 6 curated presets and falls back to default on unknown values", () => {
    expect(APP_ACCENT_PRESETS).toHaveLength(6);
    expect(normalizeAppAccentId("indigo")).toBe("indigo");
    expect(normalizeAppAccentId("custom-#123456")).toBe(DEFAULT_APP_ACCENT_ID);
    expect(normalizeAppAccentId(undefined)).toBe(DEFAULT_APP_ACCENT_ID);
  });

  it("applies CSS variables to :root, persists to localStorage, and resets cleanly", () => {
    const preset = setLocalAppAccent("teal");
    expect(preset.id).toBe("teal");
    expect(window.localStorage.getItem(APP_ACCENT_STORAGE_KEY)).toBe("teal");
    expect(readStoredAppAccent()).toBe("teal");
    expect(document.documentElement.style.getPropertyValue("--brand-primary")).toBe("#0F766E");
    expect(document.documentElement.style.getPropertyValue("--brand-selected-bg")).toBe("#F0FDFA");
    expect(document.documentElement.style.getPropertyValue("--brand-primary-rgb")).toBe(
      "15, 118, 110",
    );

    resetAppAccentToDefault();
    expect(window.localStorage.getItem(APP_ACCENT_STORAGE_KEY)).toBeNull();
    expect(document.documentElement.style.getPropertyValue("--brand-primary")).toBe("#BE185D");
    expect(applyAppAccent("invalid").id).toBe("pink");
  });
});

describe("AccountSettingsDialog Appearance picker", () => {
  beforeEach(() => {
    installMemoryStorage();
    resetAppAccentToDefault();
  });

  afterEach(() => {
    resetAppAccentToDefault();
  });

  it("renders exactly 6 curated swatches with no custom color picker and applies live", () => {
    render(
      <AccountSettingsDialog
        open
        onOpenChange={() => {}}
        user={{
          id: "dev-test-user",
          email: "dev-tester@resumetypeset.local",
          name: "Dev Tester",
          isDevTest: true,
        }}
        status="saved"
        onUpdateName={async () => {}}
        onLogout={() => {}}
        onAccountDeleted={() => {}}
      />,
    );

    const section = screen.getByTestId("account-appearance-section");
    expect(section).toBeTruthy();

    // No custom color input allowed
    expect(document.querySelector('input[type="color"]')).toBeNull();

    // Exactly 6 radio options
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(6);

    // Default Refined Pink is checked; Reset button hidden
    expect(screen.getByTestId("app-accent-pink").getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByRole("button", { name: /reset to default/i })).toBeNull();

    // Clicking Royal Indigo applies live and shows Reset to default
    fireEvent.click(screen.getByTestId("app-accent-indigo"));
    expect(screen.getByTestId("app-accent-indigo").getAttribute("aria-checked")).toBe("true");
    expect(document.documentElement.style.getPropertyValue("--brand-primary")).toBe("#4338CA");
    expect(window.localStorage.getItem(APP_ACCENT_STORAGE_KEY)).toBe("indigo");

    const resetBtn = screen.getByRole("button", { name: /reset to default/i });
    fireEvent.click(resetBtn);
    expect(screen.getByTestId("app-accent-pink").getAttribute("aria-checked")).toBe("true");
    expect(document.documentElement.style.getPropertyValue("--brand-primary")).toBe("#BE185D");
  });
});
