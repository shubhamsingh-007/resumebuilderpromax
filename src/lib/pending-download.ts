export type PendingDownloadFormat = "pdf" | "docx";

export interface PendingDownloadIntent {
  format: PendingDownloadFormat;
  resumeId?: string;
  createdAt: number;
}

const PENDING_DOWNLOAD_KEY = "resumeflow_pending_download";
const OAUTH_PENDING_PROVIDER_KEY = "resumeflow_oauth_pending_provider";
export const PENDING_DOWNLOAD_TTL_MS = 5 * 60 * 1000;

export function savePendingDownload(format: PendingDownloadFormat, resumeId?: string): void {
  try {
    const payload: PendingDownloadIntent = {
      format,
      ...(resumeId ? { resumeId } : {}),
      createdAt: Date.now(),
    };
    window.sessionStorage.setItem(PENDING_DOWNLOAD_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function clearPendingDownload(): void {
  try {
    window.sessionStorage.removeItem(PENDING_DOWNLOAD_KEY);
  } catch {
    // Ignore storage restrictions.
  }
}

export function consumePendingDownload(now = Date.now()): PendingDownloadIntent | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_DOWNLOAD_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_DOWNLOAD_KEY);
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const obj = parsed as Partial<PendingDownloadIntent>;
    if (obj.format !== "pdf" && obj.format !== "docx") return null;
    if (typeof obj.createdAt !== "number" || now - obj.createdAt > PENDING_DOWNLOAD_TTL_MS) {
      return null;
    }
    return {
      format: obj.format,
      ...(typeof obj.resumeId === "string" && obj.resumeId ? { resumeId: obj.resumeId } : {}),
      createdAt: obj.createdAt,
    };
  } catch {
    clearPendingDownload();
    return null;
  }
}

export function markOAuthSignInStarted(provider: "google" | "linkedin_oidc"): void {
  try {
    window.sessionStorage.setItem(OAUTH_PENDING_PROVIDER_KEY, provider);
  } catch {
    // Ignore storage restrictions.
  }
}

export function consumeOAuthSignInStarted(): "google" | "linkedin_oidc" | null {
  try {
    const value = window.sessionStorage.getItem(OAUTH_PENDING_PROVIDER_KEY);
    if (!value) return null;
    window.sessionStorage.removeItem(OAUTH_PENDING_PROVIDER_KEY);
    return value === "google" || value === "linkedin_oidc" ? value : null;
  } catch {
    return null;
  }
}

/**
 * Extracts a human-readable OAuth callback error from URL search/hash params
 * (for example, when a user cancels Google or LinkedIn consent).
 */
export function readAuthRedirectError(search: string, hash: string): string | null {
  const searchParams = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const hashParams = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);

  const errorCode = searchParams.get("error") || hashParams.get("error");
  const description = searchParams.get("error_description") || hashParams.get("error_description");

  if (!errorCode && !description) return null;
  if (errorCode === "access_denied") {
    return "Sign-in was cancelled. You can try again anytime.";
  }
  const cleaned = (description || errorCode || "").replace(/\+/g, " ").trim();
  if (!cleaned) return "Sign-in could not be completed. Please try again.";
  return cleaned;
}
