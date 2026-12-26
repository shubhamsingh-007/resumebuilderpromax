export type AppAccentId = "pink" | "indigo" | "blue" | "teal" | "emerald" | "amber";

export interface AppAccentPreset {
  id: AppAccentId;
  name: string;
  primary: string;
  hover: string;
  selectedBg: string;
  selectedText: string;
  /** RGB triplet for inline rgba(var(--brand-primary-rgb), alpha) shadows. */
  rgb: string;
}

export const DEFAULT_APP_ACCENT_ID: AppAccentId = "pink";
export const APP_ACCENT_STORAGE_KEY = "resumeflow_app_accent_v1";
export const APP_ACCENT_EVENT = "resumeflow:app-accent-change";

/**
 * Six curated, WCAG AA-verified chrome accent presets.
 * Every preset guarantees >= 4.5:1 contrast for white text on `primary`
 * and for `selectedText` on `selectedBg`.
 */
export const APP_ACCENT_PRESETS: readonly AppAccentPreset[] = [
  {
    id: "pink",
    name: "Refined Pink",
    primary: "#BE185D",
    hover: "#9D174D",
    selectedBg: "#FDF2F8",
    selectedText: "#9D174D",
    rgb: "190, 24, 93",
  },
  {
    id: "indigo",
    name: "Royal Indigo",
    primary: "#4338CA",
    hover: "#3730A3",
    selectedBg: "#EEF2FF",
    selectedText: "#3730A3",
    rgb: "67, 56, 202",
  },
  {
    id: "blue",
    name: "Ocean Blue",
    primary: "#1D4ED8",
    hover: "#1E40AF",
    selectedBg: "#EFF6FF",
    selectedText: "#1E40AF",
    rgb: "29, 78, 216",
  },
  {
    id: "teal",
    name: "Deep Teal",
    primary: "#0F766E",
    hover: "#115E59",
    selectedBg: "#F0FDFA",
    selectedText: "#115E59",
    rgb: "15, 118, 110",
  },
  {
    id: "emerald",
    name: "Forest Emerald",
    primary: "#047857",
    hover: "#065F46",
    selectedBg: "#ECFDF5",
    selectedText: "#065F46",
    rgb: "4, 120, 87",
  },
  {
    id: "amber",
    name: "Warm Terracotta",
    primary: "#C2410C",
    hover: "#9A3412",
    selectedBg: "#FFF7ED",
    selectedText: "#9A3412",
    rgb: "194, 65, 12",
  },
] as const;

const PRESET_MAP: Readonly<Record<AppAccentId, AppAccentPreset>> = Object.fromEntries(
  APP_ACCENT_PRESETS.map((preset) => [preset.id, preset]),
) as Record<AppAccentId, AppAccentPreset>;

export function isValidAppAccentId(value: unknown): value is AppAccentId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(PRESET_MAP, value);
}

export function normalizeAppAccentId(value: unknown): AppAccentId {
  return isValidAppAccentId(value) ? value : DEFAULT_APP_ACCENT_ID;
}

export function getAppAccentPreset(id: unknown): AppAccentPreset {
  return PRESET_MAP[normalizeAppAccentId(id)];
}

export function readStoredAppAccent(): AppAccentId {
  if (typeof window === "undefined") return DEFAULT_APP_ACCENT_ID;
  try {
    return normalizeAppAccentId(window.localStorage.getItem(APP_ACCENT_STORAGE_KEY));
  } catch {
    return DEFAULT_APP_ACCENT_ID;
  }
}

export function applyAppAccent(id: unknown): AppAccentPreset {
  const preset = getAppAccentPreset(id);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.style.setProperty("--brand-primary", preset.primary);
    root.style.setProperty("--brand-primary-hover", preset.hover);
    root.style.setProperty("--brand-selected-bg", preset.selectedBg);
    root.style.setProperty("--brand-selected-text", preset.selectedText);
    root.style.setProperty("--brand-primary-rgb", preset.rgb);
    root.dataset["appAccent"] = preset.id;
  }
  return preset;
}

export function setLocalAppAccent(id: unknown): AppAccentPreset {
  const preset = applyAppAccent(id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(APP_ACCENT_STORAGE_KEY, preset.id);
    } catch {
      // Ignore storage quota / private mode errors; live CSS vars still apply.
    }
    window.dispatchEvent(new CustomEvent<AppAccentId>(APP_ACCENT_EVENT, { detail: preset.id }));
  }
  return preset;
}

export function resetAppAccentToDefault(): AppAccentPreset {
  const preset = applyAppAccent(DEFAULT_APP_ACCENT_ID);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(APP_ACCENT_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
    window.dispatchEvent(new CustomEvent<AppAccentId>(APP_ACCENT_EVENT, { detail: preset.id }));
  }
  return preset;
}

/**
 * Hydrates the saved app accent on client boot and keeps open tabs synchronized.
 * Returns a cleanup function suitable for React `useEffect`.
 */
export function initAppAccentSync(): () => void {
  if (typeof window === "undefined") return () => {};
  applyAppAccent(readStoredAppAccent());

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== APP_ACCENT_STORAGE_KEY && event.key !== null) return;
    const next = normalizeAppAccentId(event.newValue);
    applyAppAccent(next);
    window.dispatchEvent(new CustomEvent<AppAccentId>(APP_ACCENT_EVENT, { detail: next }));
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener("storage", handleStorage);
  };
}
