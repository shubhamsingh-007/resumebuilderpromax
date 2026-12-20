export type FontCategory = "Sans serif" | "Serif" | "Monospace";

export interface ResumeFont {
  name: string;
  category: FontCategory;
  /** Already loaded with the page, so no extra request is needed. */
  bundled?: boolean;
}

export const RESUME_FONTS: ResumeFont[] = [
  { name: "Source Sans 3", category: "Sans serif", bundled: true },
  { name: "Inter", category: "Sans serif", bundled: true },
  { name: "Lato", category: "Sans serif", bundled: true },
  { name: "Roboto", category: "Sans serif", bundled: true },
  { name: "Plus Jakarta Sans", category: "Sans serif", bundled: true },
  { name: "Open Sans", category: "Sans serif" },
  { name: "Montserrat", category: "Sans serif" },
  { name: "Poppins", category: "Sans serif" },
  { name: "Nunito", category: "Sans serif" },
  { name: "Raleway", category: "Sans serif" },
  { name: "Work Sans", category: "Sans serif" },
  { name: "DM Sans", category: "Sans serif" },
  { name: "Rubik", category: "Sans serif" },
  { name: "Karla", category: "Sans serif" },
  { name: "Barlow", category: "Sans serif" },
  { name: "Fira Sans", category: "Sans serif" },
  { name: "IBM Plex Sans", category: "Sans serif" },
  { name: "Manrope", category: "Sans serif" },
  { name: "Mulish", category: "Sans serif" },
  { name: "Merriweather", category: "Serif", bundled: true },
  { name: "Playfair Display", category: "Serif", bundled: true },
  { name: "Lora", category: "Serif" },
  { name: "EB Garamond", category: "Serif" },
  { name: "Libre Baskerville", category: "Serif" },
  { name: "Crimson Text", category: "Serif" },
  { name: "PT Serif", category: "Serif" },
  { name: "Source Serif 4", category: "Serif" },
  { name: "Roboto Slab", category: "Serif" },
  { name: "Bitter", category: "Serif" },
  { name: "Cormorant Garamond", category: "Serif" },
  { name: "Roboto Mono", category: "Monospace" },
  { name: "IBM Plex Mono", category: "Monospace" },
  { name: "Source Code Pro", category: "Monospace" },
];

export const FONT_CATEGORIES: FontCategory[] = ["Sans serif", "Serif", "Monospace"];

const FALLBACK: Record<FontCategory, string> = {
  "Sans serif": "system-ui, sans-serif",
  Serif: "Georgia, serif",
  Monospace: "ui-monospace, monospace",
};

function findFont(name: string): ResumeFont | undefined {
  return RESUME_FONTS.find((font) => font.name === name);
}

/** CSS font-family value for a resume font, with a fallback of the same kind. */
export function fontStack(name: string): string {
  const font = findFont(name);
  return `'${name}', ${FALLBACK[font?.category ?? "Sans serif"]}`;
}

export function fontStylesheetUrl(name: string): string {
  const family = name.trim().replace(/\s+/g, "+");
  return `https://fonts.googleapis.com/css2?family=${family}:ital,wght@0,400;0,600;0,700;1,400;1,700&display=swap`;
}

export function bundledFontsStylesheetUrl(): string {
  const families = RESUME_FONTS.filter((f) => f.bundled)
    .map((f) => `family=${f.name.trim().replace(/\s+/g, "+")}:ital,wght@0,400;0,600;0,700;1,400;1,700`)
    .join("&");
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

/** Loads a font the first time it is needed; safe to call repeatedly. */
export function ensureFontLoaded(name: string | null | undefined): void {
  if (!name || name === "same" || typeof document === "undefined") return;
  const font = findFont(name);
  if (!font || font.bundled) return;
  const href = fontStylesheetUrl(name);
  if (document.head.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

export function ensureAllFontsLoaded(): void {
  RESUME_FONTS.forEach((font) => ensureFontLoaded(font.name));
}
