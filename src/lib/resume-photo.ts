/**
 * Client-side resume photo validation, high-resolution resizing/compression,
 * and safe localStorage persistence helpers.
 *
 * Keeps uploaded profile photos crisp (up to 1200x1200 px) while shrinking
 * multi-megabyte phone/camera originals to compact WebP/JPEG data URLs so
 * browser localStorage, cloud sync, and PDF/DOCX exports stay reliable.
 */

export const PHOTO_MAX_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB raw input cap
export const PHOTO_MAX_DIMENSION = 1200; // 1200x1200 px (~1000+ DPI at max 112px resume slot)
export const PHOTO_FALLBACK_DIMENSION = 900; // Secondary dimension if image is unusually high-entropy
export const PHOTO_MAX_OUTPUT_CHARS = 450_000; // ~450 KB max data URL payload
export const PHOTO_QUALITY_STEPS = [0.9, 0.82, 0.74, 0.65] as const;

export const STORAGE_QUOTA_WARNING_MESSAGE =
  "Browser storage is full — your latest changes may not be saved locally. Export a JSON backup or remove unused resumes or photos.";

export class ResumePhotoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResumePhotoError";
  }
}

export interface PhotoDimensions {
  width: number;
  height: number;
}

export interface ProcessedPhotoResult {
  dataUrl: string;
  width: number;
  height: number;
  originalBytes: number;
  dataUrlChars: number;
  mimeType: "image/webp" | "image/jpeg";
}

export interface ProcessResumePhotoOptions {
  maxDimension?: number;
  fallbackDimension?: number;
  maxDataUrlChars?: number;
  qualitySteps?: readonly number[];
}

export function validatePhotoFile(
  file: Pick<File, "type" | "size" | "name"> | null | undefined,
): { ok: true } | { ok: false; error: string } {
  if (!file) {
    return { ok: false, error: "No image file was selected." };
  }

  if (file.size <= 0) {
    return { ok: false, error: "That image file appears to be empty." };
  }

  const normalizedType = (file.type || "").toLowerCase();
  if (normalizedType === "image/svg+xml" || /\.svg$/i.test(file.name || "")) {
    return {
      ok: false,
      error:
        "SVG files are not supported for profile photos. Please choose a JPG, PNG, or WebP image.",
    };
  }

  if (normalizedType && !normalizedType.startsWith("image/")) {
    return {
      ok: false,
      error: "Please choose an image file (JPG, PNG, or WebP).",
    };
  }

  if (file.size > PHOTO_MAX_INPUT_BYTES) {
    const maxMb = Math.round(PHOTO_MAX_INPUT_BYTES / (1024 * 1024));
    return {
      ok: false,
      error: `That image is too large (over ${maxMb} MB). Please choose a smaller photo.`,
    };
  }

  return { ok: true };
}

const SAFE_RASTER_PHOTO_DATA_URL = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[a-z0-9+/=\s]+$/i;

/**
 * Accepts only safe raster image data URLs (JPEG, PNG, WebP, GIF) so imported
 * JSON backups or synced resumes cannot inject SVG payloads, javascript: URIs,
 * or remote tracking pixels into profile photo <img> tags.
 */
export function sanitizeResumePhotoUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  return SAFE_RASTER_PHOTO_DATA_URL.test(trimmed) ? trimmed : "";
}

/**
 * Scales dimensions down proportionally to fit within `maxDimension` on the
 * longest edge without ever upscaling smaller images.
 */
export function computePhotoDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxDimension: number = PHOTO_MAX_DIMENSION,
): PhotoDimensions {
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    throw new ResumePhotoError("Could not read the dimensions of that image.");
  }
  const safeMax = Math.max(1, Math.round(maxDimension));
  const longest = Math.max(naturalWidth, naturalHeight);
  if (longest <= safeMax) {
    return {
      width: Math.round(naturalWidth),
      height: Math.round(naturalHeight),
    };
  }
  const scale = safeMax / longest;
  return {
    width: Math.max(1, Math.round(naturalWidth * scale)),
    height: Math.max(1, Math.round(naturalHeight * scale)),
  };
}

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const urlApi = typeof URL !== "undefined" ? URL : null;
    const objectUrl =
      urlApi && typeof urlApi.createObjectURL === "function" ? urlApi.createObjectURL(file) : null;

    const cleanup = () => {
      if (objectUrl && urlApi && typeof urlApi.revokeObjectURL === "function") {
        urlApi.revokeObjectURL(objectUrl);
      }
    };

    const img = new Image();
    img.onload = () => {
      cleanup();
      resolve(img);
    };
    img.onerror = () => {
      cleanup();
      reject(
        new ResumePhotoError("Could not decode that image. Please try a JPG, PNG, or WebP photo."),
      );
    };

    if (objectUrl) {
      img.src = objectUrl;
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        img.src = reader.result;
      } else {
        reject(new ResumePhotoError("Could not read that image file."));
      }
    };
    reader.onerror = () => {
      reject(new ResumePhotoError("Could not read that image file."));
    };
    reader.readAsDataURL(file);
  });
}

function renderCompressedDataUrl(
  img: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
  qualitySteps: readonly number[],
  maxDataUrlChars: number,
): { dataUrl: string; mimeType: "image/webp" | "image/jpeg" } {
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new ResumePhotoError("Your browser could not initialize image processing.");
  }

  // Fill white behind transparent PNG/WebP cutouts so JPEG fallback never renders black corners.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = true;
  if ("imageSmoothingQuality" in ctx) {
    ctx.imageSmoothingQuality = "high";
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Prefer WebP when the browser genuinely encodes WebP; otherwise fall back to JPEG.
  const webpProbe = canvas.toDataURL("image/webp", qualitySteps[0] ?? 0.9);
  const preferredMime: "image/webp" | "image/jpeg" = webpProbe.startsWith("data:image/webp")
    ? "image/webp"
    : "image/jpeg";

  let bestUrl =
    preferredMime === "image/webp"
      ? webpProbe
      : canvas.toDataURL("image/jpeg", qualitySteps[0] ?? 0.9);

  if (bestUrl.length <= maxDataUrlChars) {
    return { dataUrl: bestUrl, mimeType: preferredMime };
  }

  for (let i = 1; i < qualitySteps.length; i += 1) {
    const candidate = canvas.toDataURL(preferredMime, qualitySteps[i]);
    bestUrl = candidate;
    if (candidate.length <= maxDataUrlChars) {
      return { dataUrl: candidate, mimeType: preferredMime };
    }
  }

  return { dataUrl: bestUrl, mimeType: preferredMime };
}

/**
 * Validates, resizes (up to 1200x1200 px by default), and compresses a user-selected
 * resume photo into a storage-safe WebP or JPEG data URL.
 */
export async function processResumePhoto(
  file: File,
  options: ProcessResumePhotoOptions = {},
): Promise<ProcessedPhotoResult> {
  const validation = validatePhotoFile(file);
  if (!validation.ok) {
    throw new ResumePhotoError(validation.error);
  }

  const maxDimension = options.maxDimension ?? PHOTO_MAX_DIMENSION;
  const fallbackDimension = options.fallbackDimension ?? PHOTO_FALLBACK_DIMENSION;
  const maxDataUrlChars = options.maxDataUrlChars ?? PHOTO_MAX_OUTPUT_CHARS;
  const qualitySteps = options.qualitySteps ?? PHOTO_QUALITY_STEPS;

  const img = await loadImageElement(file);
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;

  let dims = computePhotoDimensions(naturalWidth, naturalHeight, maxDimension);
  let encoded = renderCompressedDataUrl(
    img,
    dims.width,
    dims.height,
    qualitySteps,
    maxDataUrlChars,
  );

  // If a very noisy/detailed 1200px image still exceeds the target payload budget,
  // try one graceful step down to fallbackDimension (900px) before giving up.
  if (
    encoded.dataUrl.length > maxDataUrlChars &&
    Math.max(dims.width, dims.height) > fallbackDimension
  ) {
    dims = computePhotoDimensions(naturalWidth, naturalHeight, fallbackDimension);
    encoded = renderCompressedDataUrl(img, dims.width, dims.height, qualitySteps, maxDataUrlChars);
  }

  if (encoded.dataUrl.length > maxDataUrlChars) {
    throw new ResumePhotoError(
      "That photo is still too large after compression. Please try a simpler or smaller image.",
    );
  }

  return {
    dataUrl: encoded.dataUrl,
    width: dims.width,
    height: dims.height,
    originalBytes: file.size,
    dataUrlChars: encoded.dataUrl.length,
    mimeType: encoded.mimeType,
  };
}

export interface PersistResumesResult {
  ok: boolean;
  quotaExceeded: boolean;
  error?: unknown;
}

/**
 * Persists serialized resumes to browser storage without throwing, reporting
 * whether a QuotaExceededError (or other storage failure) occurred so the UI
 * can alert the user instead of silently dropping edits.
 */
export function persistResumesToStorage(
  storageKey: string,
  resumes: unknown,
  storage: Pick<Storage, "setItem"> | undefined = typeof localStorage !== "undefined"
    ? localStorage
    : undefined,
): PersistResumesResult {
  if (!storage) {
    return { ok: false, quotaExceeded: false, error: new Error("localStorage is unavailable") };
  }
  try {
    storage.setItem(storageKey, JSON.stringify(resumes));
    return { ok: true, quotaExceeded: false };
  } catch (error) {
    const errName = error instanceof Error ? error.name : "";
    const quotaExceeded =
      errName === "QuotaExceededError" ||
      errName === "NS_ERROR_DOM_QUOTA_REACHED" ||
      (typeof DOMException !== "undefined" &&
        error instanceof DOMException &&
        (error.code === 22 || error.code === 1014));
    return { ok: false, quotaExceeded, error };
  }
}
