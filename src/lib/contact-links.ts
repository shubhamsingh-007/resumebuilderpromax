import { safeLink, toSafeContactHref } from "@/lib/rich-text";

export interface CustomContactLink {
  id: string;
  label: string;
  url: string;
}

export interface ResolvedContactLink {
  /** Text rendered on the resume (either the custom short form or a cleaned URL). */
  displayText: string;
  /** Safe clickable href, or empty string when no valid URL is attached. */
  href: string;
}

const HAS_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;
const BARE_DOMAIN_RE = /^[^\s/]+\.[a-z]{2,}(\/|$)/i;

/**
 * Strips protocol (and optional www.) and trailing slash for readable URL display.
 */
export function cleanUrlDisplay(url: string | null | undefined, hideHttps = true): string {
  if (!url) return "";
  let out = String(url).trim();
  if (hideHttps) {
    out = out.replace(/^https?:\/\/(www\.)?/i, "");
  }
  return out.replace(/\/$/, "");
}

/**
 * Returns true when a string looks like a URL or domain (e.g. "linkedin.com/in/user")
 * rather than a plain short-form label (e.g. "LinkedIn", "Portfolio").
 */
export function looksLikeUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (HAS_SCHEME_RE.test(trimmed)) return true;
  return BARE_DOMAIN_RE.test(trimmed);
}

/**
 * Normalizes a user-entered link address for contact links or inline rich-text links.
 * Accepts https://, http://, mailto:, tel:, and bare domains like "linkedin.com/in/user".
 * Rejects unsafe schemes (javascript:, data:, vbscript:) and plain non-domain text.
 */
export function normalizeLinkAddress(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (HAS_SCHEME_RE.test(trimmed)) {
    return safeLink(trimmed) ?? "";
  }
  if (!looksLikeUrl(trimmed)) return "";
  return toSafeContactHref(trimmed, "url");
}

/**
 * Resolves a contact link field (LinkedIn, Website, or a custom link) into its
 * visible display text (short form or cleaned URL) and safe clickable href.
 */
export function resolveContactLink(
  rawUrl: string | null | undefined,
  rawLabel: string | null | undefined,
  hideHttps = true,
): ResolvedContactLink {
  const urlStr = typeof rawUrl === "string" ? rawUrl.trim() : "";
  const labelStr = typeof rawLabel === "string" ? rawLabel.trim() : "";

  if (labelStr) {
    const href = urlStr && looksLikeUrl(urlStr) ? toSafeContactHref(urlStr, "url") : "";
    return {
      displayText: labelStr,
      href,
    };
  }

  if (!urlStr) {
    return { displayText: "", href: "" };
  }

  if (looksLikeUrl(urlStr)) {
    return {
      displayText: cleanUrlDisplay(urlStr, hideHttps),
      href: toSafeContactHref(urlStr, "url"),
    };
  }

  // Plain label typed without an attached URL yet: show text without a broken href.
  return {
    displayText: urlStr,
    href: "",
  };
}

/**
 * Sanitizes an array of custom contact links stored on personal details.
 */
export function normalizeCustomLinks(raw: unknown): CustomContactLink[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomContactLink[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const id =
      typeof rec["id"] === "string" && rec["id"].trim() ? rec["id"].trim() : `link-${i + 1}`;
    const label = typeof rec["label"] === "string" ? rec["label"] : "";
    const url = typeof rec["url"] === "string" ? rec["url"] : "";
    out.push({ id, label, url });
  }
  return out;
}
