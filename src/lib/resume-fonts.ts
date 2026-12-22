export type FontCategory = "Sans serif" | "Serif" | "Monospace" | "Display" | "Handwriting";

export interface ResumeFont {
  name: string;
  category: FontCategory;
  /** Already loaded with the page, so no extra request is needed. */
  bundled?: boolean;
  /**
   * Google Fonts CSS2 axis/weight suffix (without leading `:`), e.g. `"wght@400"` or `"wght@400;700"`.
   * Defaults to regular + semibold + bold with italics for standard body fonts.
   */
  googleAxis?: string;
}

const DEFAULT_BODY_AXIS = "ital,wght@0,400;0,600;0,700;1,400;1,700";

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

/**
 * Curated display, editorial, and handwritten fonts specifically for the resume Full Name,
 * matching FlowCV's expressive Name Font catalog.
 */
export const NAME_FONTS: ResumeFont[] = [
  { name: "Comfortaa", category: "Display", googleAxis: "wght@400;700" },
  { name: "Abril Fatface", category: "Display", googleAxis: "wght@400" },
  { name: "Amatic SC", category: "Handwriting", googleAxis: "wght@400;700" },
  { name: "Bungee Shade", category: "Display", googleAxis: "wght@400" },
  { name: "Caveat", category: "Handwriting", googleAxis: "wght@400;700" },
  { name: "Caveat Brush", category: "Handwriting", googleAxis: "wght@400" },
  { name: "Elsie", category: "Display", googleAxis: "wght@400;900" },
  { name: "Lobster", category: "Handwriting", googleAxis: "wght@400" },
  { name: "Pacifico", category: "Handwriting", googleAxis: "wght@400" },
  { name: "Cinzel", category: "Display", googleAxis: "wght@400;700" },
  { name: "DM Serif Display", category: "Display", googleAxis: "wght@400" },
  { name: "Yeseva One", category: "Display", googleAxis: "wght@400" },
  { name: "Bebas Neue", category: "Display", googleAxis: "wght@400" },
  { name: "Righteous", category: "Display", googleAxis: "wght@400" },
  { name: "Poiret One", category: "Display", googleAxis: "wght@400" },
  { name: "Dancing Script", category: "Handwriting", googleAxis: "wght@400;700" },
  { name: "Great Vibes", category: "Handwriting", googleAxis: "wght@400" },
  { name: "Sacramento", category: "Handwriting", googleAxis: "wght@400" },
  { name: "Satisfy", category: "Handwriting", googleAxis: "wght@400" },
  { name: "Permanent Marker", category: "Handwriting", googleAxis: "wght@400" },
];

export const ALL_RESUME_FONTS: ResumeFont[] = [...RESUME_FONTS, ...NAME_FONTS];

export const FONT_CATEGORIES: FontCategory[] = ["Sans serif", "Serif", "Monospace"];

const FALLBACK: Record<FontCategory, string> = {
  "Sans serif": "system-ui, sans-serif",
  Serif: "Georgia, serif",
  Monospace: "ui-monospace, monospace",
  Display: "Georgia, serif",
  Handwriting: "cursive, sans-serif",
};

function findFont(name: string): ResumeFont | undefined {
  return ALL_RESUME_FONTS.find((font) => font.name === name);
}

/** CSS font-family value for a resume font, with a fallback of the same kind. */
export function fontStack(name: string): string {
  const font = findFont(name);
  return `'${name}', ${FALLBACK[font?.category ?? "Sans serif"]}`;
}

export function fontStylesheetUrl(name: string): string {
  const font = findFont(name);
  const family = name.trim().replace(/\s+/g, "+");
  const axis = font?.googleAxis ?? DEFAULT_BODY_AXIS;
  return `https://fonts.googleapis.com/css2?family=${family}:${axis}&display=swap`;
}

export function bundledFontsStylesheetUrl(): string {
  const families = RESUME_FONTS.filter((f) => f.bundled)
    .map((f) => `family=${f.name.trim().replace(/\s+/g, "+")}:${f.googleAxis ?? DEFAULT_BODY_AXIS}`)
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

export function ensureFontsLoaded(fonts: ResumeFont[]): void {
  fonts.forEach((font) => ensureFontLoaded(font.name));
}

export function ensureAllFontsLoaded(): void {
  ensureFontsLoaded(RESUME_FONTS);
}
