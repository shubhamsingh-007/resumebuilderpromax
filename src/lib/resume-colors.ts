/**
 * FlowCV-inspired Colors customization model, presets, curated background
 * textures, luminance/contrast helpers, and color resolution for ResumePreview
 * and DOCX export.
 */

export type ColorApplyTo = "full" | "header" | "border";
export type ColorPaletteMode = "single" | "multi" | "image";
export type BorderSize = "s" | "m" | "l";

export interface BorderSides {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

export interface AccentTargets {
  name: boolean;
  jobTitle: boolean;
  headings: boolean;
  headingsLine: boolean;
  headerIcons: boolean;
  dotsBarsBubbles: boolean;
  dates: boolean;
  entryTitle: boolean;
  entrySubtitle: boolean;
  linkIcons: boolean;
}

export interface ColorTriplet {
  text: string;
  background: string;
  accent: string;
}

export interface ResumeColorsConfig {
  applyTo: ColorApplyTo;
  mode: ColorPaletteMode;
  primary: string;
  secondary: string;
  /** Whether the user selected the "None" (neutral) swatch in Single mode */
  accentNone: boolean;
  /** Multi-color palette for Full Page (also serves as Body palette in Header mode) */
  bodyPalette: ColorTriplet;
  /** Multi-color palette for Header banner when applyTo === "header" & mode === "multi" */
  headerPalette: ColorTriplet;
  /** Whether the Custom pickers panel is expanded in Multi mode */
  multiCustom: boolean;
  /** Border thickness when applyTo === "border" */
  borderSize: BorderSize;
  /** Which edges show the border when applyTo === "border" */
  borderSides: BorderSides;
  /** Selected curated image ID or "custom" when mode === "image" */
  imageId: string;
  /** Optional user-uploaded data URL when imageId === "custom" */
  customImageUrl: string;
  /** Suggested accent colors extracted from a user-uploaded image */
  customSuggestedColors: string[];
  /** Granular accent color targets */
  applyAccent: AccentTargets;
}

export interface ColorSwatch {
  hex: string;
  name: string;
}

export interface FullPageMultiPreset {
  id: string;
  name: string;
  body: ColorTriplet;
}

export interface HeaderMultiPreset {
  id: string;
  name: string;
  header: ColorTriplet;
  body: ColorTriplet;
}

export interface CuratedColorImage {
  id: string;
  title: string;
  credit: string;
  dataUrl: string;
  isDark: boolean;
  suggestedColors: string[];
}

export const SINGLE_COLOR_SWATCHES: ColorSwatch[] = [
  { hex: "#3F474F", name: "Charcoal Slate" },
  { hex: "#4E6E75", name: "Deep Slate Teal" },
  { hex: "#8FAAB3", name: "Muted Blue Gray" },
  { hex: "#2F849A", name: "Ocean Teal" },
  { hex: "#1E4363", name: "Classic Navy" },
  { hex: "#2E649E", name: "Cobalt Blue" },
  { hex: "#5A87B0", name: "Steel Blue" },
  { hex: "#4FA3DC", name: "Sky Blue" },
  { hex: "#74D1F6", name: "Ice Cyan" },
  { hex: "#3C1A78", name: "Deep Violet" },
  { hex: "#6E2448", name: "Burgundy Plum" },
  { hex: "#BA6D83", name: "Dusty Rose" },
  { hex: "#CA3B82", name: "Berry Magenta" },
  { hex: "#F25464", name: "Coral Red" },
];

export const FULL_PAGE_MULTI_PRESETS: FullPageMultiPreset[] = [
  {
    id: "fp-coral",
    name: "Crisp Coral",
    body: { text: "#18181B", background: "#FFFFFF", accent: "#F25464" },
  },
  {
    id: "fp-sky",
    name: "Fresh Sky",
    body: { text: "#18181B", background: "#FFFFFF", accent: "#6CCFF6" },
  },
  {
    id: "fp-teal",
    name: "Clean Teal",
    body: { text: "#18181B", background: "#FFFFFF", accent: "#2F849A" },
  },
  {
    id: "fp-plum",
    name: "Editorial Plum",
    body: { text: "#18181B", background: "#FFFFFF", accent: "#B84A8D" },
  },
];

export const HEADER_MULTI_PRESETS: HeaderMultiPreset[] = [
  {
    id: "hdr-navy-coral",
    name: "Navy & Coral",
    header: { text: "#FFFFFF", background: "#1A3045", accent: "#F25464" },
    body: { text: "#1E293B", background: "#FFFFFF", accent: "#F25464" },
  },
  {
    id: "hdr-sage-teal",
    name: "Sage & Teal",
    header: { text: "#1E293B", background: "#F0F4F2", accent: "#2F849A" },
    body: { text: "#1E293B", background: "#FFFFFF", accent: "#2F849A" },
  },
  {
    id: "hdr-slate-navy",
    name: "Deep Slate",
    header: { text: "#FFFFFF", background: "#162A3A", accent: "#74C7E5" },
    body: { text: "#1E293B", background: "#FFFFFF", accent: "#162A3A" },
  },
  {
    id: "hdr-taupe-umber",
    name: "Warm Taupe",
    header: { text: "#1E293B", background: "#E5E0D8", accent: "#6B5647" },
    body: { text: "#1E293B", background: "#FFFFFF", accent: "#6B5647" },
  },
  {
    id: "hdr-mist-slate",
    name: "Cool Mist",
    header: { text: "#1E293B", background: "#DCE3E8", accent: "#3B5266" },
    body: { text: "#1E293B", background: "#FFFFFF", accent: "#3B5266" },
  },
  {
    id: "hdr-indigo-sky",
    name: "Midnight Indigo",
    header: { text: "#FFFFFF", background: "#243554", accent: "#8EB8E5" },
    body: { text: "#1E293B", background: "#FFFFFF", accent: "#243554" },
  },
  {
    id: "hdr-sky-sand",
    name: "Sky & Sand",
    header: { text: "#1E293B", background: "#F4F6F9", accent: "#4FA3DC" },
    body: { text: "#1E293B", background: "#F2ECE4", accent: "#2E649E" },
  },
  {
    id: "hdr-burgundy-rose",
    name: "Burgundy & Rose",
    header: { text: "#FFFFFF", background: "#6E2448", accent: "#F0A6C4" },
    body: { text: "#1E293B", background: "#FFFFFF", accent: "#6E2448" },
  },
];

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, " ").trim())}`;
}

export const CURATED_COLOR_IMAGES: CuratedColorImage[] = [
  {
    id: "img-corridor",
    title: "Architectural Perspective",
    credit: "Studio Horizon",
    isDark: false,
    suggestedColors: [
      "#D9D9E3",
      "#6B8EC2",
      "#9CB2D6",
      "#235A97",
      "#9BC5DF",
      "#1E3554",
      "#47556B",
      "#365D8F",
      "#7C9CD0",
      "#2D3E52",
    ],
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#F6D5C8"/>
            <stop offset="45%" stop-color="#A6C1DF"/>
            <stop offset="100%" stop-color="#3C68A0"/>
          </linearGradient>
          <linearGradient id="g2" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#5D84BA" stop-opacity="0.75"/>
            <stop offset="50%" stop-color="#DCE8F6" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#5D84BA" stop-opacity="0.75"/>
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#g1)"/>
        <polygon points="0,0 300,180 0,400" fill="url(#g2)"/>
        <polygon points="600,0 300,180 600,400" fill="url(#g2)"/>
        <g stroke="#FFFFFF" stroke-opacity="0.32" stroke-width="1.5">
          <line x1="0" y1="25" x2="300" y2="180"/><line x1="0" y1="80" x2="300" y2="180"/>
          <line x1="0" y1="140" x2="300" y2="180"/><line x1="0" y1="220" x2="300" y2="180"/>
          <line x1="0" y1="310" x2="300" y2="180"/><line x1="600" y1="25" x2="300" y2="180"/>
          <line x1="600" y1="80" x2="300" y2="180"/><line x1="600" y1="140" x2="300" y2="180"/>
          <line x1="600" y1="220" x2="300" y2="180"/><line x1="600" y1="310" x2="300" y2="180"/>
        </g>
        <rect x="275" y="155" width="50" height="55" fill="#FDE6DA" fill-opacity="0.55"/>
      </svg>
    `),
  },
  {
    id: "img-teal-gold",
    title: "Teal & Gold Fluid",
    credit: "Atelier Chroma",
    isDark: false,
    suggestedColors: [
      "#139CB8",
      "#2DC7DE",
      "#0F6F8C",
      "#E8C547",
      "#F3DE8A",
      "#1B4D66",
      "#5AD2E0",
      "#B89A32",
      "#0B3D52",
      "#D9EEF2",
    ],
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#F6E394"/>
            <stop offset="45%" stop-color="#53D0E0"/>
            <stop offset="100%" stop-color="#0E7C99"/>
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#tg)"/>
        <path d="M-40,120 C120,40 220,260 400,140 C520,60 580,180 640,120 L640,420 L-40,420 Z" fill="#189AB4" fill-opacity="0.55"/>
        <path d="M-20,260 C160,180 280,340 460,210 C540,150 580,240 640,200 L640,420 L-20,420 Z" fill="#0D5C75" fill-opacity="0.45"/>
        <path d="M60,-20 C190,120 110,250 280,320 C390,365 480,260 610,330" fill="none" stroke="#F4D35E" stroke-width="26" stroke-opacity="0.7" stroke-linecap="round"/>
        <path d="M120,-10 C230,130 170,220 340,270 C450,305 510,200 620,260" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-opacity="0.45" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: "img-mosaic",
    title: "Geometric Mosaic",
    credit: "Nordic Pattern Lab",
    isDark: true,
    suggestedColors: [
      "#2A3D5E",
      "#47618A",
      "#8EA3BF",
      "#C9D4E3",
      "#1B2840",
      "#607AA3",
      "#364D73",
      "#A7B7CC",
      "#1F314D",
      "#E3E9F0",
    ],
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="mos" width="60" height="60" patternUnits="userSpaceOnUse">
            <rect width="60" height="60" fill="#2A3D5E"/>
            <polygon points="0,0 30,15 0,30" fill="#46608A"/>
            <polygon points="60,0 30,15 60,30" fill="#354C73"/>
            <polygon points="30,15 60,30 30,45 0,30" fill="#D4DCE8" fill-opacity="0.82"/>
            <polygon points="30,22 48,30 30,38 12,30" fill="#2A3D5E"/>
            <polygon points="0,30 30,45 0,60" fill="#1F304D"/>
            <polygon points="60,30 30,45 60,60" fill="#4E6A96"/>
          </pattern>
        </defs>
        <rect width="600" height="400" fill="url(#mos)"/>
      </svg>
    `),
  },
  {
    id: "img-marble",
    title: "Slate Marble",
    credit: "Monolith Press",
    isDark: true,
    suggestedColors: [
      "#4A5A6A",
      "#2D3A47",
      "#7C8C9C",
      "#B8C3CE",
      "#1E2934",
      "#637485",
      "#99A7B5",
      "#3B4957",
      "#CFD7DF",
      "#556677",
    ],
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="mb" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#8A99A8"/>
            <stop offset="48%" stop-color="#3C4B5A"/>
            <stop offset="100%" stop-color="#1E2934"/>
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#mb)"/>
        <path d="M-20,60 C130,90 210,10 380,120 C490,190 540,140 630,180" fill="none" stroke="#E2E8F0" stroke-width="18" stroke-opacity="0.28"/>
        <path d="M-30,220 C140,170 260,290 420,230 C520,195 570,270 630,250" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-opacity="0.32"/>
        <path d="M40,410 C180,290 280,140 520,20" fill="none" stroke="#CBD5E1" stroke-width="3" stroke-opacity="0.45"/>
        <path d="M180,410 C310,300 410,200 610,90" fill="none" stroke="#1E293B" stroke-width="12" stroke-opacity="0.35"/>
      </svg>
    `),
  },
  {
    id: "img-violet-waves",
    title: "Violet Prism",
    credit: "Lumina Studio",
    isDark: true,
    suggestedColors: [
      "#5B3FD9",
      "#7C5CFF",
      "#3B25A3",
      "#4895EF",
      "#A78BFA",
      "#2E1B7A",
      "#6366F1",
      "#C4B5FD",
      "#3A57E8",
      "#1E1454",
    ],
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="vw" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#3B25A3"/>
            <stop offset="50%" stop-color="#6C4DF6"/>
            <stop offset="100%" stop-color="#3A86FF"/>
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#vw)"/>
        <circle cx="140" cy="120" r="170" fill="#A78BFA" fill-opacity="0.32"/>
        <circle cx="470" cy="290" r="210" fill="#4CC9F0" fill-opacity="0.28"/>
        <path d="M-20,290 Q150,150 320,250 T620,160" fill="none" stroke="#E0E7FF" stroke-width="14" stroke-opacity="0.3"/>
        <path d="M-20,340 Q180,210 350,300 T620,220" fill="none" stroke="#C4B5FD" stroke-width="8" stroke-opacity="0.35"/>
      </svg>
    `),
  },
  {
    id: "img-terracotta",
    title: "Warm Terracotta",
    credit: "Sienna Works",
    isDark: false,
    suggestedColors: [
      "#B85D43",
      "#D98A6C",
      "#8C3F2B",
      "#E8C3B0",
      "#662E20",
      "#C97254",
      "#F2DFD3",
      "#A14D36",
      "#7A4B3A",
      "#4F2419",
    ],
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="tc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#F2DFD3"/>
            <stop offset="55%" stop-color="#D98A6C"/>
            <stop offset="100%" stop-color="#9B4730"/>
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#tc)"/>
        <circle cx="480" cy="90" r="140" fill="#B85D43" fill-opacity="0.45"/>
        <path d="M0,260 C180,190 360,330 600,220 L600,400 L0,400 Z" fill="#7D3725" fill-opacity="0.45"/>
        <path d="M0,320 C220,270 390,370 600,300 L600,400 L0,400 Z" fill="#F7ECE4" fill-opacity="0.3"/>
      </svg>
    `),
  },
];

export const DEFAULT_ACCENT_TARGETS: AccentTargets = {
  name: true,
  jobTitle: false,
  headings: true,
  headingsLine: true,
  headerIcons: false,
  dotsBarsBubbles: true,
  dates: false,
  entryTitle: false,
  entrySubtitle: true,
  linkIcons: true,
};

export const DEFAULT_BORDER_SIDES: BorderSides = {
  top: true,
  right: true,
  bottom: true,
  left: true,
};

export const DEFAULT_COLORS_CONFIG: ResumeColorsConfig = {
  applyTo: "full",
  mode: "single",
  primary: "#1E4363",
  secondary: "#475569",
  accentNone: false,
  bodyPalette: { text: "#18181B", background: "#FFFFFF", accent: "#1E4363" },
  headerPalette: { text: "#FFFFFF", background: "#162A3A", accent: "#74C7E5" },
  multiCustom: false,
  borderSize: "m",
  borderSides: { ...DEFAULT_BORDER_SIDES },
  imageId: "img-corridor",
  customImageUrl: "",
  customSuggestedColors: [],
  applyAccent: { ...DEFAULT_ACCENT_TARGETS },
};

const VALID_HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function normalizeHex(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!VALID_HEX_RE.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function normalizeColorsConfig(raw: unknown): ResumeColorsConfig {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Partial<ResumeColorsConfig> & {
    mode?: string;
    applyTo?: string;
    borderSize?: string;
  };

  const applyTo: ColorApplyTo =
    obj.applyTo === "header" || obj.applyTo === "border" || obj.applyTo === "full"
      ? obj.applyTo
      : "full";

  // Legacy mode "twotone" maps cleanly to "single" so older saved resumes still work seamlessly
  let mode: ColorPaletteMode =
    obj.mode === "multi" || obj.mode === "image" || obj.mode === "single" ? obj.mode : "single";
  // Border placement only supports Single and Image modes
  if (applyTo === "border" && mode === "multi") {
    mode = "single";
  }

  const primary = normalizeHex(obj.primary, DEFAULT_COLORS_CONFIG.primary);
  const secondary = normalizeHex(obj.secondary, DEFAULT_COLORS_CONFIG.secondary);
  const accentNone = Boolean(obj.accentNone);

  const rawBody: Partial<ColorTriplet> =
    obj.bodyPalette && typeof obj.bodyPalette === "object" ? obj.bodyPalette : {};
  const bodyPalette: ColorTriplet = {
    text: normalizeHex(rawBody.text, DEFAULT_COLORS_CONFIG.bodyPalette.text),
    background: normalizeHex(rawBody.background, DEFAULT_COLORS_CONFIG.bodyPalette.background),
    accent: normalizeHex(rawBody.accent, primary),
  };

  const rawHeader: Partial<ColorTriplet> =
    obj.headerPalette && typeof obj.headerPalette === "object" ? obj.headerPalette : {};
  const headerPalette: ColorTriplet = {
    text: normalizeHex(rawHeader.text, DEFAULT_COLORS_CONFIG.headerPalette.text),
    background: normalizeHex(rawHeader.background, DEFAULT_COLORS_CONFIG.headerPalette.background),
    accent: normalizeHex(rawHeader.accent, DEFAULT_COLORS_CONFIG.headerPalette.accent),
  };

  const borderSize: BorderSize =
    obj.borderSize === "s" || obj.borderSize === "m" || obj.borderSize === "l"
      ? obj.borderSize
      : DEFAULT_COLORS_CONFIG.borderSize;

  const rawSides: Partial<BorderSides> =
    obj.borderSides && typeof obj.borderSides === "object" ? obj.borderSides : {};
  const borderSides: BorderSides = {
    top: rawSides.top !== false,
    right: rawSides.right !== false,
    bottom: rawSides.bottom !== false,
    left: rawSides.left !== false,
  };

  const rawAccent: Partial<AccentTargets> =
    obj.applyAccent && typeof obj.applyAccent === "object" ? obj.applyAccent : {};
  const applyAccent: AccentTargets = {
    name: rawAccent.name !== undefined ? Boolean(rawAccent.name) : DEFAULT_ACCENT_TARGETS.name,
    jobTitle:
      rawAccent.jobTitle !== undefined
        ? Boolean(rawAccent.jobTitle)
        : DEFAULT_ACCENT_TARGETS.jobTitle,
    headings:
      rawAccent.headings !== undefined
        ? Boolean(rawAccent.headings)
        : DEFAULT_ACCENT_TARGETS.headings,
    headingsLine:
      rawAccent.headingsLine !== undefined
        ? Boolean(rawAccent.headingsLine)
        : DEFAULT_ACCENT_TARGETS.headingsLine,
    headerIcons:
      rawAccent.headerIcons !== undefined
        ? Boolean(rawAccent.headerIcons)
        : DEFAULT_ACCENT_TARGETS.headerIcons,
    dotsBarsBubbles:
      rawAccent.dotsBarsBubbles !== undefined
        ? Boolean(rawAccent.dotsBarsBubbles)
        : DEFAULT_ACCENT_TARGETS.dotsBarsBubbles,
    dates: rawAccent.dates !== undefined ? Boolean(rawAccent.dates) : DEFAULT_ACCENT_TARGETS.dates,
    entryTitle:
      rawAccent.entryTitle !== undefined
        ? Boolean(rawAccent.entryTitle)
        : DEFAULT_ACCENT_TARGETS.entryTitle,
    entrySubtitle:
      rawAccent.entrySubtitle !== undefined
        ? Boolean(rawAccent.entrySubtitle)
        : DEFAULT_ACCENT_TARGETS.entrySubtitle,
    linkIcons:
      rawAccent.linkIcons !== undefined
        ? Boolean(rawAccent.linkIcons)
        : DEFAULT_ACCENT_TARGETS.linkIcons,
  };

  const imageId =
    typeof obj.imageId === "string" && obj.imageId.trim()
      ? obj.imageId.trim()
      : DEFAULT_COLORS_CONFIG.imageId;

  const customImageUrl =
    typeof obj.customImageUrl === "string" &&
    (obj.customImageUrl.startsWith("data:image/") || obj.customImageUrl.startsWith("https://"))
      ? obj.customImageUrl
      : "";

  const customSuggestedColors = Array.isArray(obj.customSuggestedColors)
    ? obj.customSuggestedColors
        .filter((c): c is string => typeof c === "string" && VALID_HEX_RE.test(c.trim()))
        .map((c) => normalizeHex(c, primary))
        .slice(0, 10)
    : [];

  return {
    applyTo,
    mode,
    primary,
    secondary,
    accentNone,
    bodyPalette,
    headerPalette,
    multiCustom: Boolean(obj.multiCustom),
    borderSize,
    borderSides,
    imageId,
    customImageUrl,
    customSuggestedColors,
    applyAccent,
  };
}

/**
 * Relative luminance (0 = black, 1 = white) for WCAG-style contrast checks.
 */
export function hexLuminance(hex: string): number {
  const clean = normalizeHex(hex, "#1E293B").slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function isColorDark(hex: string): boolean {
  return hexLuminance(hex) < 0.42;
}

export function getActiveColorImage(cfg: ResumeColorsConfig): CuratedColorImage {
  if (cfg.imageId === "custom" && cfg.customImageUrl) {
    return {
      id: "custom",
      title: "Custom Image",
      credit: "Uploaded image",
      dataUrl: cfg.customImageUrl,
      isDark: false,
      suggestedColors:
        cfg.customSuggestedColors.length > 0
          ? cfg.customSuggestedColors
          : SINGLE_COLOR_SWATCHES.slice(0, 8).map((s) => s.hex),
    };
  }
  return CURATED_COLOR_IMAGES.find((img) => img.id === cfg.imageId) ?? CURATED_COLOR_IMAGES[0]!;
}

export function borderThicknessPx(size: BorderSize): number {
  if (size === "s") return 8;
  if (size === "l") return 22;
  return 14;
}

export interface ResolvedResumeColors {
  config: ResumeColorsConfig;
  /** Effective accent color for body elements (or neutral charcoal when accentNone is true) */
  accentColor: string;
  /** Effective accent color for header elements */
  headerAccentColor: string;
  /** Page background color */
  pageBgColor: string;
  /** Optional full-page background image URL (when applyTo === "full" && mode === "image") */
  pageBgImage: string | null;
  /** Primary body text color */
  bodyTextColor: string;
  /** Secondary muted body text color */
  bodyMutedColor: string;
  /** Whether a colored/imaged top header banner is active */
  hasHeaderBanner: boolean;
  /** Header banner background color (or "transparent") */
  headerBgColor: string;
  /** Optional header banner background image URL */
  headerBgImage: string | null;
  /** Header text color */
  headerTextColor: string;
  /** Whether header uses light/inverted text */
  headerIsDark: boolean;
  /** Whether page border frame is active */
  hasBorder: boolean;
  /** Border thickness in pixels */
  borderPx: number;
  /** Border color (when solid) */
  borderColor: string;
  /** Optional border image URL (when applyTo === "border" && mode === "image") */
  borderImage: string | null;
  /** Individual element colors honoring Apply Accent Color toggles */
  nameColor: string;
  jobTitleColor: string;
  headingTextColor: string;
  headingLineColor: string;
  headerIconColor: string;
  dotsBarsBubblesColor: string;
  datesColor: string;
  entryTitleColor: string;
  entrySubtitleColor: string;
  linkIconColor: string;
}

export function resolveResumeColors(
  rawColors: unknown,
  opts: {
    templateVariant?: string;
    bannerBg?: string;
  } = {},
): ResolvedResumeColors {
  const cfg = normalizeColorsConfig(rawColors);
  const variant = opts.templateVariant || "standard";
  const isTemplateDarkBanner = variant === "banner-dark";
  const isTemplateSoftBanner = variant === "banner-soft";
  const activeImg = getActiveColorImage(cfg);

  // Neutral dark text fallback when "None" swatch is picked
  const neutralText = "#0F172A";
  const neutralMuted = "#475569";

  // 1. Resolve body palette (text, background, accent)
  const isMulti = cfg.mode === "multi" && cfg.applyTo !== "border";
  const isImage = cfg.mode === "image";

  const bodyTextColor = isMulti ? cfg.bodyPalette.text : "#1E293B";
  const bodyMutedColor = isMulti
    ? isColorDark(cfg.bodyPalette.background)
      ? "rgba(255,255,255,0.72)"
      : "#475569"
    : neutralMuted;

  const pageBgColor = isMulti ? cfg.bodyPalette.background : "#FFFFFF";
  const pageBgImage = cfg.applyTo === "full" && isImage ? activeImg.dataUrl : null;

  const rawBodyAccent = isMulti
    ? cfg.bodyPalette.accent
    : cfg.accentNone
      ? neutralText
      : cfg.primary;
  const accentColor = rawBodyAccent;

  // 2. Resolve header banner
  const hasHeaderBanner = cfg.applyTo === "header" || isTemplateDarkBanner || isTemplateSoftBanner;

  let headerBgColor = "transparent";
  let headerBgImage: string | null = null;
  let headerTextColor = bodyTextColor;
  let headerAccentColor = accentColor;
  let headerIsDark = false;

  if (cfg.applyTo === "header") {
    if (isMulti) {
      headerBgColor = cfg.headerPalette.background;
      headerTextColor = cfg.headerPalette.text;
      headerAccentColor = cfg.headerPalette.accent;
      headerIsDark = isColorDark(headerBgColor);
    } else if (isImage) {
      headerBgColor = "#1E293B";
      headerBgImage = activeImg.dataUrl;
      headerIsDark = activeImg.isDark;
      headerTextColor = headerIsDark ? "#FFFFFF" : "#0F172A";
      headerAccentColor = cfg.accentNone ? headerTextColor : cfg.primary;
    } else {
      // Single color header banner
      headerBgColor = cfg.accentNone ? "#1E293B" : cfg.primary;
      headerIsDark = isColorDark(headerBgColor);
      headerTextColor = headerIsDark ? "#FFFFFF" : "#0F172A";
      headerAccentColor = headerIsDark ? "#FFFFFF" : accentColor;
    }
  } else if (isTemplateDarkBanner) {
    headerBgColor = opts.bannerBg || accentColor;
    headerIsDark = isColorDark(headerBgColor);
    headerTextColor = headerIsDark ? "#FFFFFF" : "#0F172A";
    headerAccentColor = headerIsDark ? "#FFFFFF" : accentColor;
  } else if (isTemplateSoftBanner) {
    headerBgColor = opts.bannerBg || "#F3F4F6";
    headerIsDark = isColorDark(headerBgColor);
    headerTextColor = headerIsDark ? "#FFFFFF" : "#0F172A";
    headerAccentColor = accentColor;
  }

  // 3. Resolve border frame
  const hasBorder = cfg.applyTo === "border";
  const borderPx = borderThicknessPx(cfg.borderSize);
  const borderColor = cfg.accentNone ? "#1E293B" : cfg.primary;
  const borderImage = hasBorder && isImage ? activeImg.dataUrl : null;

  // 4. Resolve the 10 granular Apply Accent Color targets
  const aa = cfg.applyAccent;
  const bodyHeadingNeutral = isMulti && isColorDark(pageBgColor) ? "#FFFFFF" : neutralText;
  const bodyLineNeutral =
    isMulti && isColorDark(pageBgColor) ? "rgba(255,255,255,0.35)" : "#CBD5E1";

  const nameColor = aa.name
    ? hasHeaderBanner
      ? headerAccentColor
      : accentColor
    : hasHeaderBanner
      ? headerTextColor
      : bodyHeadingNeutral;

  const jobTitleColor = aa.jobTitle
    ? hasHeaderBanner
      ? headerAccentColor
      : accentColor
    : hasHeaderBanner
      ? headerIsDark
        ? "rgba(255,255,255,0.88)"
        : "#334155"
      : bodyTextColor;

  const headerIconColor = aa.headerIcons
    ? hasHeaderBanner
      ? headerAccentColor
      : accentColor
    : hasHeaderBanner
      ? headerTextColor
      : bodyTextColor;

  const headingTextColor = aa.headings ? accentColor : bodyHeadingNeutral;
  const headingLineColor = aa.headingsLine ? accentColor : bodyLineNeutral;
  const dotsBarsBubblesColor = aa.dotsBarsBubbles ? accentColor : bodyMutedColor;
  const datesColor = aa.dates ? accentColor : bodyMutedColor;
  const entryTitleColor = aa.entryTitle ? accentColor : bodyHeadingNeutral;
  const entrySubtitleColor = aa.entrySubtitle ? accentColor : "#334155";
  const linkIconColor = aa.linkIcons ? accentColor : bodyTextColor;

  return {
    config: cfg,
    accentColor,
    headerAccentColor,
    pageBgColor,
    pageBgImage,
    bodyTextColor,
    bodyMutedColor,
    hasHeaderBanner,
    headerBgColor,
    headerBgImage,
    headerTextColor,
    headerIsDark,
    hasBorder,
    borderPx,
    borderColor,
    borderImage,
    nameColor,
    jobTitleColor,
    headingTextColor,
    headingLineColor,
    headerIconColor,
    dotsBarsBubblesColor,
    datesColor,
    entryTitleColor,
    entrySubtitleColor,
    linkIconColor,
  };
}

/**
 * Extracts up to 8 distinct dominant colors from an uploaded image data URL
 * using an offscreen HTMLCanvasElement. Falls back gracefully in non-DOM envs.
 */
export async function extractSuggestedColorsFromImage(dataUrl: string): Promise<string[]> {
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return [];
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve([]);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        const buckets = new Map<string, number>();
        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3] ?? 0;
          if (alpha < 128) continue;
          // Quantize to 24-step buckets to group nearby shades
          const r = Math.min(255, Math.round((data[i] ?? 0) / 24) * 24);
          const g = Math.min(255, Math.round((data[i + 1] ?? 0) / 24) * 24);
          const b = Math.min(255, Math.round((data[i + 2] ?? 0) / 24) * 24);
          const hex =
            `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`.toUpperCase();
          buckets.set(hex, (buckets.get(hex) || 0) + 1);
        }
        const sorted = [...buckets.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([hex]) => hex)
          .slice(0, 8);
        resolve(sorted);
      } catch {
        resolve([]);
      }
    };
    img.onerror = () => resolve([]);
    img.src = dataUrl;
  });
}
