import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PHOTO_FALLBACK_DIMENSION,
  PHOTO_MAX_DIMENSION,
  PHOTO_MAX_INPUT_BYTES,
  ResumePhotoError,
  computePhotoDimensions,
  persistResumesToStorage,
  processResumePhoto,
  validatePhotoFile,
  sanitizeResumePhotoUrl,
} from "@/lib/resume-photo";

describe("validatePhotoFile", () => {
  it("accepts standard raster images within the input size cap", () => {
    expect(
      validatePhotoFile({ name: "headshot.jpg", type: "image/jpeg", size: 2 * 1024 * 1024 }),
    ).toEqual({
      ok: true,
    });
    expect(validatePhotoFile({ name: "avatar.png", type: "image/png", size: 512_000 })).toEqual({
      ok: true,
    });
    expect(validatePhotoFile({ name: "portrait.webp", type: "image/webp", size: 180_000 })).toEqual(
      {
        ok: true,
      },
    );
  });

  it("rejects missing or empty files", () => {
    expect(validatePhotoFile(null).ok).toBe(false);
    expect(validatePhotoFile({ name: "empty.jpg", type: "image/jpeg", size: 0 }).ok).toBe(false);
  });

  it("rejects SVG and non-image files", () => {
    const svgByMime = validatePhotoFile({ name: "icon.svg", type: "image/svg+xml", size: 1200 });
    expect(svgByMime.ok).toBe(false);
    const svgByExt = validatePhotoFile({ name: "vector.SVG", type: "", size: 1200 });
    expect(svgByExt.ok).toBe(false);
    const pdf = validatePhotoFile({ name: "resume.pdf", type: "application/pdf", size: 12_000 });
    expect(pdf.ok).toBe(false);
  });

  it("rejects files larger than PHOTO_MAX_INPUT_BYTES", () => {
    const res = validatePhotoFile({
      name: "huge.png",
      type: "image/png",
      size: PHOTO_MAX_INPUT_BYTES + 1,
    });
    expect(res.ok).toBe(false);
  });
});

describe("computePhotoDimensions", () => {
  it("scales landscape and portrait images down to 1200px max while preserving aspect ratio", () => {
    expect(computePhotoDimensions(4000, 3000)).toEqual({ width: 1200, height: 900 });
    expect(computePhotoDimensions(3000, 4000)).toEqual({ width: 900, height: 1200 });
    expect(computePhotoDimensions(2400, 2400)).toEqual({ width: 1200, height: 1200 });
  });

  it("never upscales images already within the max dimension", () => {
    expect(computePhotoDimensions(640, 480)).toEqual({ width: 640, height: 480 });
    expect(computePhotoDimensions(1200, 1200)).toEqual({ width: 1200, height: 1200 });
  });

  it("throws ResumePhotoError for invalid dimensions", () => {
    expect(() => computePhotoDimensions(0, 100)).toThrow(ResumePhotoError);
    expect(() => computePhotoDimensions(100, -5)).toThrow(ResumePhotoError);
  });
});

describe("processResumePhoto", () => {
  const OriginalImage = globalThis.Image;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    globalThis.Image = OriginalImage;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    vi.restoreAllMocks();
  });

  function mockImageAndCanvas(opts: {
    naturalWidth: number;
    naturalHeight: number;
    toDataURL: (canvas: HTMLCanvasElement, mime?: string, quality?: number) => string;
  }) {
    const revokeSpy = vi.fn();
    URL.createObjectURL = vi.fn(() => "blob:mock-photo");
    URL.revokeObjectURL = revokeSpy;

    class MockImage {
      naturalWidth = opts.naturalWidth;
      naturalHeight = opts.naturalHeight;
      width = opts.naturalWidth;
      height = opts.naturalHeight;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      set src(_val: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    globalThis.Image = MockImage as unknown as typeof Image;

    const origCreateElement = document.createElement.bind(document);
    const drawnSizes: Array<{ width: number; height: number }> = [];
    const calls: Array<{
      mime: string | undefined;
      quality: number | undefined;
      width: number;
      height: number;
    }> = [];

    vi.spyOn(document, "createElement").mockImplementation(((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName.toLowerCase() === "canvas") {
        const canvas = el as HTMLCanvasElement;
        vi.spyOn(canvas, "getContext").mockReturnValue({
          fillStyle: "",
          fillRect: vi.fn(),
          imageSmoothingEnabled: false,
          imageSmoothingQuality: "low",
          drawImage: vi.fn((_img, _x, _y, w, h) => {
            drawnSizes.push({ width: w, height: h });
          }),
        } as unknown as CanvasRenderingContext2D);
        vi.spyOn(canvas, "toDataURL").mockImplementation((mime?: string, quality?: number) => {
          calls.push({ mime, quality, width: canvas.width, height: canvas.height });
          return opts.toDataURL(canvas, mime, quality);
        });
      }
      return el;
    }) as typeof document.createElement);

    return { revokeSpy, drawnSizes, calls };
  }

  it("resizes a 4000x3000 photo to 1200x900 and prefers WebP when supported", async () => {
    const { revokeSpy, drawnSizes } = mockImageAndCanvas({
      naturalWidth: 4000,
      naturalHeight: 3000,
      toDataURL: (_canvas, mime) =>
        `${mime === "image/webp" ? "data:image/webp;base64," : "data:image/jpeg;base64,"}AAAA`,
    });

    const file = new File([new Uint8Array(256)], "portrait.jpg", { type: "image/jpeg" });
    const result = await processResumePhoto(file);

    expect(result.width).toBe(PHOTO_MAX_DIMENSION);
    expect(result.height).toBe(900);
    expect(result.mimeType).toBe("image/webp");
    expect(result.dataUrl.startsWith("data:image/webp;base64,")).toBe(true);
    expect(drawnSizes).toEqual([{ width: 1200, height: 900 }]);
    expect(revokeSpy).toHaveBeenCalledWith("blob:mock-photo");
  });

  it("falls back to JPEG when browser canvas does not encode WebP", async () => {
    mockImageAndCanvas({
      naturalWidth: 1600,
      naturalHeight: 1600,
      toDataURL: (_canvas, mime) =>
        mime === "image/webp"
          ? "data:image/png;base64,FALLBACK"
          : "data:image/jpeg;base64,JPEGDATA",
    });

    const file = new File([new Uint8Array(128)], "portrait.png", { type: "image/png" });
    const result = await processResumePhoto(file);

    expect(result.mimeType).toBe("image/jpeg");
    expect(result.dataUrl).toBe("data:image/jpeg;base64,JPEGDATA");
    expect(result.width).toBe(1200);
    expect(result.height).toBe(1200);
  });

  it("steps down quality and falls back to 900px if a noisy image exceeds the byte budget", async () => {
    const { drawnSizes } = mockImageAndCanvas({
      naturalWidth: 2400,
      naturalHeight: 2400,
      toDataURL: (canvas, mime, quality) => {
        if (mime !== "image/webp") return "data:image/jpeg;base64,X";
        // Oversized at 1200px for all qualities; compact once stepped down to 900px at 0.82
        if (canvas.width > PHOTO_FALLBACK_DIMENSION) {
          return `data:image/webp;base64,${"A".repeat(2000)}`;
        }
        if ((quality ?? 1) > 0.85) {
          return `data:image/webp;base64,${"B".repeat(2000)}`;
        }
        return `data:image/webp;base64,${"C".repeat(200)}`;
      },
    });

    const file = new File([new Uint8Array(512)], "noisy.jpg", { type: "image/jpeg" });
    const result = await processResumePhoto(file, { maxDataUrlChars: 500 });

    expect(drawnSizes).toEqual([
      { width: 1200, height: 1200 },
      { width: 900, height: 900 },
    ]);
    expect(result.width).toBe(900);
    expect(result.height).toBe(900);
    expect(result.dataUrlChars).toBeLessThanOrEqual(500);
  });

  it("throws ResumePhotoError if SVG is passed", async () => {
    const svg = new File(["<svg></svg>"], "avatar.svg", { type: "image/svg+xml" });
    await expect(processResumePhoto(svg)).rejects.toThrow(ResumePhotoError);
  });
});

describe("persistResumesToStorage", () => {
  it("returns ok=true when localStorage.setItem succeeds", () => {
    const setItem = vi.fn();
    const res = persistResumesToStorage("test_key", [{ id: "1" }], { setItem });
    expect(res).toEqual({ ok: true, quotaExceeded: false });
    expect(setItem).toHaveBeenCalledWith("test_key", '[{"id":"1"}]');
  });

  it("detects QuotaExceededError cleanly without throwing", () => {
    const quotaError = new DOMException("Quota exceeded", "QuotaExceededError");
    const setItem = vi.fn(() => {
      throw quotaError;
    });
    const res = persistResumesToStorage("test_key", [{ id: "1" }], { setItem });
    expect(res.ok).toBe(false);
    expect(res.quotaExceeded).toBe(true);
    expect(res.error).toBe(quotaError);
  });

  it("reports generic storage errors without throwing", () => {
    const err = new Error("Storage disabled");
    const setItem = vi.fn(() => {
      throw err;
    });
    const res = persistResumesToStorage("test_key", [{ id: "1" }], { setItem });
    expect(res.ok).toBe(false);
    expect(res.quotaExceeded).toBe(false);
  });
});

describe("sanitizeResumePhotoUrl", () => {
  it("accepts safe raster base64 data URLs", () => {
    const jpeg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==";
    const webp = "data:image/webp;base64,UklGRh4AAABXRUJQVlA4";
    const png = "data:image/png;base64,iVBORw0KGgo=";
    expect(sanitizeResumePhotoUrl(jpeg)).toBe(jpeg);
    expect(sanitizeResumePhotoUrl(webp)).toBe(webp);
    expect(sanitizeResumePhotoUrl(png)).toBe(png);
  });

  it("rejects SVG data URLs, javascript URIs, and remote URLs", () => {
    expect(sanitizeResumePhotoUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")).toBe("");
    expect(sanitizeResumePhotoUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeResumePhotoUrl("https://example.com")).toBe("");
    expect(sanitizeResumePhotoUrl(null)).toBe("");
  });
});
