import { useRef } from "react";
import { Camera, Check, Upload } from "lucide-react";

import {
  CURATED_COLOR_IMAGES,
  FULL_PAGE_MULTI_PRESETS,
  HEADER_MULTI_PRESETS,
  SINGLE_COLOR_SWATCHES,
  extractSuggestedColorsFromImage,
  getActiveColorImage,
  normalizeColorsConfig,
  type AccentTargets,
  type BorderSides,
  type BorderSize,
  type ColorApplyTo,
  type ColorPaletteMode,
  type ColorTriplet,
  type ResumeColorsConfig,
} from "@/lib/resume-colors";

interface ColorsCustomizerProps {
  id?: string | null;
  colors: Record<string, unknown>;
  onPatchColors: (patch: Partial<ResumeColorsConfig>) => void;
}

const ACCENT_CHECKBOXES: Array<{ key: keyof AccentTargets; label: string }> = [
  { key: "name", label: "Name" },
  { key: "dotsBarsBubbles", label: "Dots/bars/bubbles" },
  { key: "jobTitle", label: "Job title" },
  { key: "dates", label: "Dates" },
  { key: "headings", label: "Headings" },
  { key: "entryTitle", label: "Entry title" },
  { key: "headingsLine", label: "Headings line" },
  { key: "entrySubtitle", label: "Entry subtitle" },
  { key: "headerIcons", label: "Header icons" },
  { key: "linkIcons", label: "Link icons" },
];

const BORDER_SIDE_ITEMS: Array<{ key: keyof BorderSides; label: string }> = [
  { key: "top", label: "Top" },
  { key: "bottom", label: "Bottom" },
  { key: "right", label: "Right" },
  { key: "left", label: "Left" },
];

const BORDER_SIZE_ITEMS: Array<{ id: BorderSize; label: string }> = [
  { id: "s", label: "S" },
  { id: "m", label: "M" },
  { id: "l", label: "L" },
];

function isSameHex(a: string, b: string): boolean {
  return a.trim().toUpperCase() === b.trim().toUpperCase();
}

export function ColorsCustomizer({
  id = "cust-colors",
  colors,
  onPatchColors,
}: ColorsCustomizerProps) {
  const cfg = normalizeColorsConfig(colors);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeImg = getActiveColorImage(cfg);

  const isPresetSwatch =
    !cfg.accentNone && SINGLE_COLOR_SWATCHES.some((sw) => isSameHex(sw.hex, cfg.primary));
  const isCustomSingleColor = !cfg.accentNone && !isPresetSwatch;

  const handleSelectPlacement = (applyTo: ColorApplyTo) => {
    const nextPatch: Partial<ResumeColorsConfig> = { applyTo };
    if (applyTo === "border" && cfg.mode === "multi") {
      nextPatch.mode = "single";
    }
    onPatchColors(nextPatch);
  };

  const handleSelectMode = (mode: ColorPaletteMode) => {
    onPatchColors({ mode });
  };

  const handleSelectSingleSwatch = (hex: string) => {
    onPatchColors({
      primary: hex,
      accentNone: false,
      bodyPalette: { ...cfg.bodyPalette, accent: hex },
    });
  };

  const handleSelectNone = () => {
    onPatchColors({ accentNone: true });
  };

  const handleToggleAccent = (key: keyof AccentTargets) => {
    onPatchColors({
      applyAccent: {
        ...cfg.applyAccent,
        [key]: !cfg.applyAccent[key],
      },
    });
  };

  const handleToggleBorderSide = (key: keyof BorderSides) => {
    onPatchColors({
      borderSides: {
        ...cfg.borderSides,
        [key]: !cfg.borderSides[key],
      },
    });
  };

  const handlePatchBodyPalette = (patch: Partial<ColorTriplet>) => {
    const nextBody = { ...cfg.bodyPalette, ...patch };
    onPatchColors({
      bodyPalette: nextBody,
      ...(patch.accent ? { primary: patch.accent, accentNone: false } : {}),
    });
  };

  const handlePatchHeaderPalette = (patch: Partial<ColorTriplet>) => {
    onPatchColors({
      headerPalette: { ...cfg.headerPalette, ...patch },
    });
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      const suggested = await extractSuggestedColorsFromImage(dataUrl);
      onPatchColors({
        mode: "image",
        imageId: "custom",
        customImageUrl: dataUrl,
        customSuggestedColors: suggested,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const renderSwatchGrid = () => (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Accent color swatches"
    >
      {/* None / neutral swatch */}
      <button
        type="button"
        onClick={handleSelectNone}
        aria-label="No accent color"
        aria-pressed={cfg.accentNone}
        title="None (neutral)"
        className={`relative w-7 h-7 rounded-full border transition cursor-pointer bg-white overflow-hidden ${
          cfg.accentNone
            ? "border-brand-primary ring-2 ring-offset-2 ring-brand-primary"
            : "border-slate-300 hover:border-slate-400"
        }`}
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 block"
          style={{
            background:
              "linear-gradient(135deg, transparent 46%, #94A3B8 46%, #94A3B8 54%, transparent 54%)",
          }}
        />
      </button>

      {/* 14 curated single swatches */}
      {SINGLE_COLOR_SWATCHES.map((sw) => {
        const active = !cfg.accentNone && isSameHex(cfg.primary, sw.hex);
        return (
          <button
            key={sw.hex}
            type="button"
            onClick={() => handleSelectSingleSwatch(sw.hex)}
            aria-label={sw.name}
            aria-pressed={active}
            title={sw.name}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer ${
              active ? "ring-2 ring-offset-2 ring-brand-primary" : "hover:scale-105"
            }`}
            style={{ backgroundColor: sw.hex }}
          >
            {active && <Check className="w-3.5 h-3.5 text-white drop-shadow-xs" strokeWidth={3} />}
          </button>
        );
      })}

      {/* Rainbow custom color picker */}
      <label
        title="Custom accent color"
        className={`relative w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition ${
          isCustomSingleColor ? "ring-2 ring-offset-2 ring-brand-primary" : "hover:scale-105"
        }`}
        style={{
          background:
            "conic-gradient(from 0deg, #EF4444, #F59E0B, #10B981, #3B82F6, #8B5CF6, #EC4899, #EF4444)",
        }}
      >
        <input
          type="color"
          value={cfg.primary}
          onChange={(e) => handleSelectSingleSwatch(e.target.value)}
          aria-label="Custom accent color"
          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
        />
        {isCustomSingleColor && (
          <Check
            className="w-3.5 h-3.5 text-white drop-shadow-xs pointer-events-none"
            strokeWidth={3}
          />
        )}
      </label>
    </div>
  );

  const renderTripletPickers = (
    labelPrefix: string,
    triplet: ColorTriplet,
    onChange: (patch: Partial<ColorTriplet>) => void,
    showRowTitle?: string,
  ) => (
    <div className="space-y-1.5">
      {showRowTitle && (
        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {showRowTitle}
        </span>
      )}
      <div className="grid grid-cols-3 gap-3 text-center">
        {(
          [
            { key: "text", label: "Text" },
            { key: "background", label: "Background" },
            { key: "accent", label: "Accent" },
          ] as const
        ).map((item) => (
          <label key={item.key} className="flex flex-col items-center gap-1.5 cursor-pointer group">
            <span className="text-xs font-medium text-slate-700">{item.label}</span>
            <span
              className="relative w-9 h-9 rounded-full border border-slate-200 shadow-xs group-hover:scale-105 transition block"
              style={{ backgroundColor: triplet[item.key] }}
            >
              <input
                type="color"
                value={triplet[item.key]}
                onChange={(e) => onChange({ [item.key]: e.target.value })}
                aria-label={`${labelPrefix} ${item.label} color`}
                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
              />
            </span>
          </label>
        ))}
      </div>
    </div>
  );

  const modeOptions: Array<{ id: ColorPaletteMode; label: string }> =
    cfg.applyTo === "border"
      ? [
          { id: "single", label: "Single" },
          { id: "image", label: "Image" },
        ]
      : [
          { id: "single", label: "Single" },
          { id: "multi", label: "Multi" },
          { id: "image", label: "Image" },
        ];

  return (
    <div
      id={id ?? undefined}
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-5"
    >
      <h2 className="text-lg font-extrabold text-[#18152B]">Colors</h2>

      {/* 1. Placement wireframe cards: Full Page / Header / Border */}
      <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Color placement">
        {(
          [
            { id: "full", label: "Full Page" },
            { id: "header", label: "Header" },
            { id: "border", label: "Border" },
          ] as const
        ).map((opt) => {
          const active = cfg.applyTo === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => handleSelectPlacement(opt.id)}
              className="flex flex-col items-center gap-1.5 cursor-pointer group focus:outline-hidden"
            >
              <span
                className={`w-14 h-16 rounded-lg border-2 overflow-hidden transition flex flex-col ${
                  active
                    ? "border-brand-primary bg-brand-selected-bg"
                    : "border-slate-300 bg-white group-hover:border-slate-400"
                }`}
              >
                {opt.id === "full" && (
                  <span
                    className={`w-full h-full block ${active ? "bg-brand-selected-bg" : "bg-white"}`}
                  />
                )}
                {opt.id === "header" && (
                  <>
                    <span
                      className={`h-5 w-full block ${active ? "bg-brand-primary" : "bg-slate-300"}`}
                    />
                    <span className="flex-1 w-full bg-white block" />
                  </>
                )}
                {opt.id === "border" && (
                  <span
                    className={`w-full h-full p-1.5 block ${
                      active ? "bg-brand-primary" : "bg-slate-300"
                    }`}
                  >
                    <span className="w-full h-full bg-white rounded-[2px] block" />
                  </span>
                )}
              </span>
              <span
                className={`text-xs font-semibold ${
                  active ? "text-brand-primary" : "text-slate-600"
                }`}
              >
                {opt.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* 2. Color Mode cards: Single / Multi / Image */}
      <div
        className={`grid gap-2.5 ${modeOptions.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}
        role="radiogroup"
        aria-label="Color mode"
      >
        {modeOptions.map((opt) => {
          const active = cfg.mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={opt.label}
              onClick={() => handleSelectMode(opt.id)}
              className="flex flex-col items-center gap-1.5 cursor-pointer group focus:outline-hidden"
            >
              <span
                aria-hidden="true"
                className={`w-full h-11 rounded-xl border-2 overflow-hidden flex items-center justify-center transition ${
                  active
                    ? "border-brand-primary ring-2 ring-brand-primary/15"
                    : "border-slate-200 group-hover:border-slate-300"
                }`}
              >
                {opt.id === "single" && (
                  <span
                    className="w-full h-full flex items-center justify-center"
                    style={{
                      backgroundColor: active
                        ? cfg.accentNone
                          ? "#1E293B"
                          : cfg.primary
                        : "#CBD5E1",
                    }}
                  >
                    {active && <Check className="w-4 h-4 text-white" strokeWidth={2.75} />}
                  </span>
                )}

                {opt.id === "multi" && cfg.applyTo === "full" && (
                  <span className="w-full h-full grid grid-cols-2">
                    <span
                      className="flex flex-col items-center justify-center"
                      style={{
                        backgroundColor: active ? cfg.bodyPalette.background : "#F8FAFC",
                      }}
                    >
                      <span
                        className="text-xs font-extrabold leading-none"
                        style={{ color: active ? cfg.bodyPalette.text : "#475569" }}
                      >
                        T
                      </span>
                      <span
                        className="w-3.5 h-[2px] mt-0.5 rounded-full"
                        style={{
                          color: active ? cfg.bodyPalette.accent : "#94A3B8",
                          backgroundColor: active ? cfg.bodyPalette.accent : "#94A3B8",
                        }}
                      />
                    </span>
                    <span
                      className="flex items-center justify-center"
                      style={{
                        backgroundColor: active ? cfg.bodyPalette.accent : "#B8C4CE",
                      }}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-white" strokeWidth={2.75} />}
                    </span>
                  </span>
                )}

                {opt.id === "multi" && cfg.applyTo === "header" && (
                  <span className="w-full h-full grid grid-cols-2">
                    <span
                      className="flex flex-col items-center justify-center"
                      style={{
                        backgroundColor: active ? cfg.headerPalette.background : "#1E293B",
                      }}
                    >
                      <span
                        className="text-xs font-extrabold leading-none"
                        style={{ color: active ? cfg.headerPalette.text : "#FFFFFF" }}
                      >
                        T
                      </span>
                      <span
                        className="w-3.5 h-[2px] mt-0.5 rounded-full"
                        style={{ backgroundColor: active ? cfg.headerPalette.accent : "#94A3B8" }}
                      />
                    </span>
                    <span
                      className="flex flex-col items-center justify-center"
                      style={{
                        backgroundColor: active ? cfg.bodyPalette.background : "#FFFFFF",
                      }}
                    >
                      <span
                        className="text-xs font-extrabold leading-none"
                        style={{ color: active ? cfg.bodyPalette.text : "#1E293B" }}
                      >
                        T
                      </span>
                      <span
                        className="w-3.5 h-[2px] mt-0.5 rounded-full"
                        style={{ backgroundColor: active ? cfg.bodyPalette.accent : "#475569" }}
                      />
                    </span>
                  </span>
                )}

                {opt.id === "image" && (
                  <span
                    className="w-full h-full bg-cover bg-center block relative"
                    style={{ backgroundImage: `url("${activeImg.dataUrl}")` }}
                  >
                    {active && (
                      <span className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <Check className="w-4 h-4 text-white drop-shadow-xs" strokeWidth={2.75} />
                      </span>
                    )}
                  </span>
                )}
              </span>
              <span
                className={`text-xs font-semibold ${
                  active ? "text-brand-primary" : "text-slate-600"
                }`}
              >
                {opt.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3A. SINGLE MODE SWATCHES */}
      {cfg.mode === "single" && renderSwatchGrid()}

      {/* 3B. MULTI MODE PRESETS & CUSTOM PICKERS */}
      {cfg.mode === "multi" && cfg.applyTo === "full" && (
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Multi-color presets">
            {FULL_PAGE_MULTI_PRESETS.map((preset) => {
              const active =
                !cfg.multiCustom &&
                isSameHex(cfg.bodyPalette.accent, preset.body.accent) &&
                isSameHex(cfg.bodyPalette.background, preset.body.background);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onPatchColors({
                      bodyPalette: { ...preset.body },
                      primary: preset.body.accent,
                      accentNone: false,
                      multiCustom: false,
                    })
                  }
                  title={preset.name}
                  aria-label={preset.name}
                  aria-pressed={active}
                  className={`h-10 rounded-xl border-2 overflow-hidden grid grid-cols-2 transition cursor-pointer ${
                    active
                      ? "border-brand-primary ring-2 ring-brand-primary/15"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <span
                    className="flex flex-col items-center justify-center"
                    style={{ backgroundColor: preset.body.background }}
                  >
                    <span
                      className="text-xs font-extrabold leading-none"
                      style={{ color: preset.body.text }}
                    >
                      T
                    </span>
                    <span
                      className="w-3 h-[2px] mt-0.5 rounded-full"
                      style={{ backgroundColor: preset.body.accent }}
                    />
                  </span>
                  <span style={{ backgroundColor: preset.body.accent }} />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onPatchColors({ multiCustom: !cfg.multiCustom })}
            aria-pressed={cfg.multiCustom}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              cfg.multiCustom
                ? "bg-[#3F474F] text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Custom
          </button>

          {cfg.multiCustom && renderTripletPickers("Page", cfg.bodyPalette, handlePatchBodyPalette)}
        </div>
      )}

      {cfg.mode === "multi" && cfg.applyTo === "header" && (
        <div className="space-y-3">
          <div
            className="grid grid-cols-4 gap-2"
            role="group"
            aria-label="Header multi-color presets"
          >
            {HEADER_MULTI_PRESETS.map((preset) => {
              const active =
                !cfg.multiCustom &&
                isSameHex(cfg.headerPalette.background, preset.header.background) &&
                isSameHex(cfg.headerPalette.accent, preset.header.accent) &&
                isSameHex(cfg.bodyPalette.background, preset.body.background);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onPatchColors({
                      headerPalette: { ...preset.header },
                      bodyPalette: { ...preset.body },
                      primary: preset.body.accent,
                      accentNone: false,
                      multiCustom: false,
                    })
                  }
                  title={preset.name}
                  aria-label={preset.name}
                  aria-pressed={active}
                  className={`h-10 rounded-xl border-2 overflow-hidden grid grid-cols-2 transition cursor-pointer ${
                    active
                      ? "border-brand-primary ring-2 ring-brand-primary/15"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <span
                    className="flex flex-col items-center justify-center"
                    style={{ backgroundColor: preset.header.background }}
                  >
                    <span
                      className="text-xs font-extrabold leading-none"
                      style={{ color: preset.header.text }}
                    >
                      T
                    </span>
                    <span
                      className="w-3 h-[2px] mt-0.5 rounded-full"
                      style={{ backgroundColor: preset.header.accent }}
                    />
                  </span>
                  <span
                    className="flex flex-col items-center justify-center"
                    style={{ backgroundColor: preset.body.background }}
                  >
                    <span
                      className="text-xs font-extrabold leading-none"
                      style={{ color: preset.body.text }}
                    >
                      T
                    </span>
                    <span
                      className="w-3 h-[2px] mt-0.5 rounded-full"
                      style={{ backgroundColor: preset.body.accent }}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onPatchColors({ multiCustom: !cfg.multiCustom })}
            aria-pressed={cfg.multiCustom}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              cfg.multiCustom
                ? "bg-[#3F474F] text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Custom
          </button>

          {cfg.multiCustom && (
            <div className="space-y-4 pt-1">
              {renderTripletPickers(
                "Header",
                cfg.headerPalette,
                handlePatchHeaderPalette,
                "Header",
              )}
              {renderTripletPickers("Body", cfg.bodyPalette, handlePatchBodyPalette, "Body")}
            </div>
          )}
        </div>
      )}

      {/* 3C. IMAGE MODE CONTROLS */}
      {cfg.mode === "image" && (
        <div className="space-y-4">
          {renderSwatchGrid()}

          {/* Colors suggested based on your image */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700">
              Colors suggested based on your image
            </span>
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Colors suggested based on your image"
            >
              {activeImg.suggestedColors.map((hex, idx) => {
                const active = !cfg.accentNone && isSameHex(cfg.primary, hex);
                return (
                  <button
                    key={`${hex}-${idx}`}
                    type="button"
                    onClick={() => handleSelectSingleSwatch(hex)}
                    aria-label={`Suggested color ${hex}`}
                    aria-pressed={active}
                    title={hex}
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer border border-black/10 ${
                      active ? "ring-2 ring-offset-2 ring-brand-primary" : "hover:scale-105"
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {active && (
                      <Check className="w-3.5 h-3.5 text-white drop-shadow-xs" strokeWidth={3} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Curated Images + Upload */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#18152B]">Images</span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                Upload image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadImage}
                className="hidden"
                aria-label="Upload custom background image"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Background images">
              {cfg.customImageUrl && (
                <button
                  type="button"
                  onClick={() => onPatchColors({ imageId: "custom", mode: "image" })}
                  aria-pressed={cfg.imageId === "custom"}
                  className="text-left group cursor-pointer focus:outline-hidden"
                >
                  <span
                    className={`block w-full h-24 rounded-xl bg-cover bg-center border-2 transition ${
                      cfg.imageId === "custom"
                        ? "border-brand-primary ring-2 ring-brand-primary/15"
                        : "border-slate-200 group-hover:border-slate-300"
                    }`}
                    style={{ backgroundImage: `url("${cfg.customImageUrl}")` }}
                  />
                  <span className="mt-1 flex items-center gap-1 text-[11px] text-slate-500 truncate">
                    <Camera className="w-3 h-3 shrink-0" />
                    <span className="truncate">Custom upload</span>
                  </span>
                </button>
              )}

              {CURATED_COLOR_IMAGES.map((img) => {
                const active = cfg.imageId === img.id;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => onPatchColors({ imageId: img.id, mode: "image" })}
                    aria-label={img.title}
                    aria-pressed={active}
                    className="text-left group cursor-pointer focus:outline-hidden"
                  >
                    <span
                      className={`block w-full h-24 rounded-xl bg-cover bg-center border-2 transition ${
                        active
                          ? "border-brand-primary ring-2 ring-brand-primary/15"
                          : "border-slate-200 group-hover:border-slate-300"
                      }`}
                      style={{ backgroundImage: `url("${img.dataUrl}")` }}
                    />
                    <span className="mt-1 flex items-center gap-1 text-[11px] text-slate-500 truncate">
                      <Camera className="w-3 h-3 shrink-0" />
                      <span className="truncate">{img.credit}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. BORDER SIZE & SHOW BORDER (when applyTo === "border") */}
      {cfg.applyTo === "border" && (
        <div className="space-y-4 pt-1">
          <div>
            <span className="block text-xs font-bold text-[#18152B] mb-2">Size</span>
            <div className="flex items-center gap-2" role="radiogroup" aria-label="Border size">
              {BORDER_SIZE_ITEMS.map((item) => {
                const active = cfg.borderSize === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onPatchColors({ borderSize: item.id })}
                    className={`w-10 h-10 rounded-xl border-2 text-xs font-bold transition cursor-pointer ${
                      active
                        ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-[#18152B] mb-2">Show Border</span>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {BORDER_SIDE_ITEMS.map((side) => {
                const checked = cfg.borderSides[side.key];
                return (
                  <label
                    key={side.key}
                    className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleBorderSide(side.key)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`w-5 h-5 rounded-md border flex items-center justify-center transition ${
                        checked
                          ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                          : "border-slate-300 bg-white text-transparent"
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
                    </span>
                    <span>{side.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. APPLY ACCENT COLOR (10 granular targets) */}
      <div className="space-y-2.5 pt-1">
        <span className="block text-xs font-bold text-[#18152B]">Apply Accent Color</span>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          {ACCENT_CHECKBOXES.map((item) => {
            const checked = cfg.applyAccent[item.key];
            return (
              <label
                key={item.key}
                className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => handleToggleAccent(item.key)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                    checked
                      ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                      : "border-slate-300 bg-white text-transparent"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
                </span>
                <span className="truncate">{item.label}</span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
