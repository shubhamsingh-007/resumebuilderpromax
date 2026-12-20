import type { JobType, ScrapedJobDraft, WorkMode } from "./types";
import { extractDomainName } from "./domain";

const FETCH_TIMEOUT_MS = 8000;
const MAX_RESPONSE_BYTES = 1_500_000; // 1.5 MB
const MAX_REDIRECTS = 3;

/** Returns true if an IPv4 address belongs to loopback, private, link-local, or reserved ranges. */
export function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const a = parts[0];
  const b = parts[1];
  if (a === undefined || b === undefined) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

/** Returns true if an IPv6 address is loopback, unique-local, link-local, or IPv4-mapped private. */
export function isPrivateIPv6(raw: string): boolean {
  const ip = raw.toLowerCase().replace(/^\[|\]$/g, "");
  if (ip === "::" || ip === "::1") return true;
  if (ip.startsWith("fe80:") || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("ff")) {
    return true;
  }
  const v4Mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4Mapped?.[1]) return isPrivateIPv4(v4Mapped[1]);
  return false;
}

export function isPrivateIpAddress(ip: string): boolean {
  if (ip.includes(":")) return isPrivateIPv6(ip);
  return isPrivateIPv4(ip);
}

/**
 * Validates that a user-supplied URL uses http(s) and does not point to
 * localhost, internal TLDs, or private/reserved IP addresses.
 */
export function validatePublicHttpUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2000) {
    throw new Error("Please enter a valid job posting URL.");
  }
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    throw new Error("Please enter a valid http:// or https:// URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are not allowed.");
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal" ||
    !host.includes(".")
  ) {
    throw new Error("Private or internal URLs cannot be fetched.");
  }

  if (/^(\d+\.){3}\d+$/.test(host) && isPrivateIPv4(host)) {
    throw new Error("Private or internal IP addresses cannot be fetched.");
  }
  if (host.includes(":") && isPrivateIPv6(host)) {
    throw new Error("Private or internal IP addresses cannot be fetched.");
  }

  return parsed;
}

async function assertResolvedHostIsPublic(hostname: string): Promise<void> {
  // Resolve DNS in Node runtimes; gracefully skip if running in an edge isolate without node:dns.
  try {
    const dns = await import("node:dns/promises");
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length) throw new Error("Could not resolve host.");
    for (const rec of records) {
      if (isPrivateIpAddress(rec.address)) {
        throw new Error("Blocked request to a private or internal network address.");
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Blocked request")) throw err;
    if (err instanceof Error && err.message === "Could not resolve host.") throw err;
    // Ignore module unavailable in non-Node runtimes
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function stripHtmlTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function inferWorkMode(text: string): WorkMode {
  const lower = text.toLowerCase();
  if (/\b(telecommute|fully remote|100% remote|work from home|remote)\b/.test(lower)) return "remote";
  if (/\bhybrid\b/.test(lower)) return "hybrid";
  if (/\b(on-?site|in-?office|in person)\b/.test(lower)) return "onsite";
  return "unspecified";
}

function inferJobType(raw: string): JobType {
  const lower = raw.toLowerCase();
  if (/intern/.test(lower)) return "internship";
  if (/part[\s_-]?time/.test(lower)) return "part_time";
  if (/contract|temp|consultant/.test(lower)) return "contract";
  if (/freelance/.test(lower)) return "freelance";
  if (/full[\s_-]?time/.test(lower)) return "full_time";
  return "full_time";
}

function normalizeIsoDate(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const match = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  if (match?.[1]) return match[1];
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

function extractMetaContent(html: string, nameOrProp: string): string {
  const escaped = nameOrProp.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeHtmlEntities(m[1]).trim();
  }
  return "";
}

function findJobPostingInJsonLd(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findJobPostingInJsonLd(item);
      if (found) return found;
    }
    return null;
  }
  const obj = node as Record<string, unknown>;
  const typeVal = obj["@type"];
  const isJobPosting =
    typeVal === "JobPosting" || (Array.isArray(typeVal) && typeVal.includes("JobPosting"));
  if (isJobPosting) return obj;
  if (obj["@graph"]) return findJobPostingInJsonLd(obj["@graph"]);
  return null;
}

function extractLocationFromJsonLd(posting: Record<string, unknown>): string {
  const loc = posting["jobLocation"];
  const firstLoc = Array.isArray(loc) ? loc[0] : loc;
  if (firstLoc && typeof firstLoc === "object") {
    const addr = (firstLoc as Record<string, unknown>)["address"];
    if (typeof addr === "string") return addr.trim();
    if (addr && typeof addr === "object") {
      const a = addr as Record<string, unknown>;
      return [a["addressLocality"], a["addressRegion"], a["addressCountry"]]
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .join(", ");
    }
  }
  return "";
}

/** Pure HTML parser: extracts JobPosting JSON-LD first, then OpenGraph/meta/title fallbacks. */
export function parseJobHtml(html: string, sourceUrl: string): ScrapedJobDraft {
  const sourceName = extractDomainName(sourceUrl);
  let title = "";
  let company = "";
  let location = "";
  let workMode: WorkMode = "unspecified";
  let jobType: JobType = "full_time";
  let description = "";
  let datePosted: string | null = null;

  // 1. Parse <script type="application/ld+json"> for schema.org JobPosting
  const ldRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = ldRegex.exec(html)) !== null) {
    try {
      const rawLd = match[1]?.trim();
      if (!rawLd) continue;
      const parsed: unknown = JSON.parse(rawLd);
      const posting = findJobPostingInJsonLd(parsed);
      if (!posting) continue;

      const rawTitle = posting["title"];
      if (typeof rawTitle === "string") title = decodeHtmlEntities(rawTitle).trim();
      const org = posting["hiringOrganization"];
      if (typeof org === "string") company = decodeHtmlEntities(org).trim();
      else if (org && typeof org === "object") {
        const orgName = (org as Record<string, unknown>)["name"];
        if (typeof orgName === "string") company = decodeHtmlEntities(orgName).trim();
      }
      location = extractLocationFromJsonLd(posting);
      if (posting["jobLocationType"] === "TELECOMMUTE") {
        workMode = "remote";
      } else if (typeof posting["applicantLocationRequirements"] === "object" && posting["applicantLocationRequirements"] !== null) {
        workMode = inferWorkMode(JSON.stringify(posting["applicantLocationRequirements"]));
      }
      const empType = posting["employmentType"];
      if (empType) {
        const empStr = Array.isArray(empType) ? empType.join(" ") : String(empType);
        jobType = inferJobType(empStr);
      }
      const rawDesc = posting["description"];
      if (typeof rawDesc === "string") {
        description = stripHtmlTags(rawDesc).slice(0, 12000);
      }
      datePosted = normalizeIsoDate(posting["datePosted"]);
      break;
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }

  // 2. Fallback to OpenGraph / meta / <title>
  if (!title) {
    const ogTitle = extractMetaContent(html, "og:title") || extractMetaContent(html, "twitter:title");
    const docTitle = decodeHtmlEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim();
    const rawTitle = ogTitle || docTitle;
    if (rawTitle) {
      // Split patterns like "Senior Engineer - Acme Corp | Lever" or "Engineer at Acme"
      const atMatch = rawTitle.match(/^(.+?)\s+at\s+([^|–—-]+)(?:[|–—-].*)?$/i);
      if (atMatch?.[1] && atMatch[2]) {
        title = atMatch[1].trim();
        if (!company) company = atMatch[2].trim();
      } else {
        const parts = rawTitle.split(/\s+[|–—-]\s+/).map((p) => p.trim()).filter(Boolean);
        title = parts[0] ?? rawTitle;
        const secondPart = parts[1];
        if (!company && secondPart) company = secondPart;
      }
    }
  }

  if (!company) {
    company = extractMetaContent(html, "og:site_name");
  }

  if (!description) {
    description = (
      extractMetaContent(html, "og:description") ||
      extractMetaContent(html, "description") ||
      ""
    ).slice(0, 8000);
  }

  if (workMode === "unspecified") {
    workMode = inferWorkMode(`${title} ${location} ${description.slice(0, 1200)}`);
  }

  const foundSomething = Boolean(title || company || description);
  const base: ScrapedJobDraft = {
    source_url: sourceUrl,
    source_name: sourceName,
    title: title.slice(0, 160),
    company: company.slice(0, 160),
    location: location.slice(0, 160),
    work_mode: workMode,
    job_type: jobType,
    description,
    date_posted: datePosted,
    fallbackToManual: !foundSomething,
  };
  if (!foundSomething) {
    base.notice =
      "We could not extract structured job details from this page. Review or fill in the fields manually.";
  }
  return base;
}

async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
  const contentLength = Number(response.headers.get("content-length") ?? "0");
  if (contentLength > maxBytes) {
    throw new Error("The job page was too large to fetch.");
  }
  const reader = response.body?.getReader();
  if (!reader) return (await response.text()).slice(0, maxBytes);

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(total > maxBytes ? maxBytes : total);
  let offset = 0;
  for (const chunk of chunks) {
    const slice = offset + chunk.byteLength > combined.byteLength
      ? chunk.subarray(0, combined.byteLength - offset)
      : chunk;
    combined.set(slice, offset);
    offset += slice.byteLength;
    if (offset >= combined.byteLength) break;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(combined);
}

/**
 * Fetches a public job URL server-side with SSRF protection, timeout,
 * redirect validation, and response size cap, returning an editable draft.
 */
export async function scrapeJobPostingUrl(rawUrl: string): Promise<ScrapedJobDraft> {
  const initialUrl = validatePublicHttpUrl(rawUrl);
  let currentUrl = initialUrl;

  const fallback = (notice: string): ScrapedJobDraft => ({
    source_url: initialUrl.toString(),
    source_name: extractDomainName(initialUrl.toString()),
    title: "",
    company: "",
    location: "",
    work_mode: "unspecified",
    job_type: "full_time",
    description: "",
    date_posted: null,
    fallbackToManual: true,
    notice,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let response: Response | null = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      await assertResolvedHostIsPublic(currentUrl.hostname);
      response = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; ResumeFlowJobBot/1.0)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const locationHeader = response.headers.get("location");
        if (!locationHeader || hop === MAX_REDIRECTS) {
          return fallback("The job page redirected too many times. You can fill in the details manually.");
        }
        currentUrl = validatePublicHttpUrl(new URL(locationHeader, currentUrl).toString());
        continue;
      }
      break;
    }

    if (!response || !response.ok) {
      return fallback(
        `This site blocked automatic fetching (HTTP ${response?.status ?? "error"}). Your link is prefilled below so you can enter the details manually.`,
      );
    }

    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return fallback("This URL does not appear to be an HTML job page. Enter the details manually below.");
    }

    const html = await readLimitedText(response, MAX_RESPONSE_BYTES);
    return parseJobHtml(html, initialUrl.toString());
  } catch (err) {
    if (err instanceof Error && (err.message.includes("Private") || err.message.includes("Blocked") || err.message.includes("valid"))) {
      throw err;
    }
    return fallback(
      "Could not fetch this job page (the site may block automated requests or timed out). Your URL is prefilled below.",
    );
  } finally {
    clearTimeout(timer);
  }
}
