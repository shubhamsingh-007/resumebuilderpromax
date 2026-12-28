import type { ImportedEntry, ImportedResume, ImportedSection } from "./resume-import";

// ---------------------------------------------------------------------------
// Offline Local Resume Parser (Zero AI / Zero Credits)
// ---------------------------------------------------------------------------

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9\-_%]+/i;
const URL_RE =
  /(?:https?:\/\/)?(?:www\.)?(?:github\.com\/[a-zA-Z0-9\-_]+|[a-zA-Z0-9-]+\.(?:com|io|dev|org|net|co|in|me)(?:\/[^\s|,•)]*)?)/i;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}\b/;

const MONTHS: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

const MONTH_PATTERN =
  "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const YEAR_TOKEN = "(?:\\d{4}|['’]\\d{2})";
const SINGLE_DATE = `(?:${MONTH_PATTERN}[.,]?\\s+${YEAR_TOKEN}|\\d{1,2}\\/\\d{4}|\\d{4})`;
const END_DATE = `(?:Present|Current|Ongoing|Now|Till\\s+Date|${SINGLE_DATE})`;
const DATE_RANGE_RE = new RegExp(`(${SINGLE_DATE})\\s*(?:[-–—~]|\\bto\\b)\\s*(${END_DATE})`, "i");
const SINGLE_MONTH_YEAR_RE = new RegExp(`\\b(${MONTH_PATTERN}[.,]?\\s+${YEAR_TOKEN})\\b`, "i");

const BULLET_PREFIX_RE = /^(?:[•●▪▫▸►‣◦·*-]|\d+[.)])\s+/;
const EDUCATION_DETAIL_RE =
  /^(?:cgpa|gpa|percentage|grade|score|relevant\s+coursework|coursework|honors?|distinction|minor|major|thesis|dissertation)\b/i;
const CONTINUATION_START_RE =
  /^(?:[a-z]|(?:and|or|with|to|for|of|in|on|at|by|from|across|using|via|including|resulting|enabling|improving|reducing|saving)\b)/;

const SECTION_HEADING_RULES: { kind: string; patterns: RegExp[] }[] = [
  {
    kind: "summary",
    patterns: [
      /^(?:professional\s+|executive\s+|career\s+)?(?:summary|profile|objective|about(?:\s+me)?|overview)$/i,
    ],
  },
  {
    kind: "experience",
    patterns: [
      /^(?:work\s+|professional\s+|relevant\s+|career\s+)?(?:experience|employment(?:\s+history)?|work\s+history|career\s+history)$/i,
      /^internships?(?:\s+experience)?$/i,
    ],
  },
  {
    kind: "education",
    patterns: [
      /^(?:education(?:al)?(?:\s+background|\s+qualifications)?|academics?|academic\s+qualifications)$/i,
    ],
  },
  {
    kind: "skills",
    patterns: [
      /^(?:technical\s+|core\s+|key\s+|professional\s+)?(?:skills|competencies|expertise|technologies|tech\s+stack|tools(?:\s*&\s*|\s+and\s+)technologies)$/i,
    ],
  },
  {
    kind: "projects",
    patterns: [/^(?:academic\s+|personal\s+|key\s+|selected\s+)?projects?$/i],
  },
  {
    kind: "certifications",
    patterns: [
      /^(?:certifications?|licenses?(?:\s*&\s*|\s+and\s+)certifications?|certificates?)$/i,
    ],
  },
  {
    kind: "awards",
    patterns: [
      /^(?:awards?|honors?(?:\s*&\s*|\s+and\s+)awards?|achievements?(?:\s*&\s*|\s+and\s+awards?)?|accomplishments?)$/i,
    ],
  },
  {
    kind: "languages",
    patterns: [/^languages?$/i],
  },
  {
    kind: "interests",
    patterns: [
      /^(?:interests?|hobbies(?:\s*&\s*|\s+and\s+interests?)?|extracurricular(?:s|\s+activities)?)$/i,
    ],
  },
  {
    kind: "courses",
    patterns: [/^(?:courses?|coursework|relevant\s+coursework|training)$/i],
  },
  {
    kind: "organisations",
    patterns: [
      /^(?:organi[sz]ations?|positions?\s+of\s+responsibility|leadership(?:\s+experience)?|volunteer(?:ing|\s+experience)?|memberships?)$/i,
    ],
  },
  {
    kind: "publications",
    patterns: [/^(?:publications?|research(?:\s+papers)?|papers?)$/i],
  },
  {
    kind: "references",
    patterns: [/^references?$/i],
  },
  {
    kind: "declaration",
    patterns: [/^declaration$/i],
  },
];

const LIST_KINDS = new Set(["skills", "languages", "interests"]);
const SINGLE_DATE_KINDS = new Set(["certifications", "awards", "courses", "publications"]);

function normalizeYearToken(rawYear: string): string {
  const digits = rawYear.replace(/[^0-9]/g, "");
  if (digits.length === 4) return digits;
  if (digits.length === 2) {
    const n = Number(digits);
    return n >= 50 ? `19${digits}` : `20${digits}`;
  }
  return "";
}

function parseSingleDate(token: string): string {
  const clean = token.trim().replace(/[.,]/g, "");
  const mYear = clean.match(/^([a-zA-Z]+)\s+(['’]?\d{2,4})$/);
  if (mYear) {
    const mm = MONTHS[mYear[1]!.toLowerCase()];
    const yyyy = normalizeYearToken(mYear[2]!);
    if (!yyyy) return "";
    return mm ? `${yyyy}-${mm}` : yyyy;
  }
  const slash = clean.match(/^(\d{1,2})\/(\d{4})$/);
  if (slash) {
    const m = Number(slash[1]);
    return m >= 1 && m <= 12 ? `${slash[2]}-${String(m).padStart(2, "0")}` : slash[2]!;
  }
  const yr = clean.match(/^(\d{4})$/);
  return yr ? yr[1]! : "";
}

function extractDateRange(
  line: string,
  allowSingleDate = false,
): {
  startDate: string;
  endDate: string;
  current: boolean;
  remainder: string;
  afterDate: string;
} | null {
  const match = DATE_RANGE_RE.exec(line);
  if (match) {
    const startDate = parseSingleDate(match[1]!);
    const rawEnd = match[2]!.trim();
    const current = /^(?:present|current|ongoing|now|till\s+date)$/i.test(rawEnd);
    const endDate = current ? "" : parseSingleDate(rawEnd);
    const before = line
      .slice(0, match.index)
      .replace(/[|,–—-]\s*$/, "")
      .trim();
    const after = line
      .slice(match.index + match[0].length)
      .replace(/^\s*[|,–—-]\s*/, "")
      .trim();
    return { startDate, endDate, current, remainder: before, afterDate: after };
  }

  if (allowSingleDate) {
    const single = SINGLE_MONTH_YEAR_RE.exec(line);
    if (single?.[1]) {
      const startDate = parseSingleDate(single[1]);
      if (startDate) {
        const before = line
          .slice(0, single.index)
          .replace(/[|,–—-]\s*$/, "")
          .trim();
        const after = line
          .slice(single.index + single[0].length)
          .replace(/^\s*[|,–—-]\s*/, "")
          .trim();
        return { startDate, endDate: "", current: false, remainder: before, afterDate: after };
      }
    }
  }
  return null;
}

function detectSectionHeading(line: string): { kind: string; title: string } | null {
  const clean = line.replace(/[:_]+$/, "").trim();
  if (!clean || clean.length > 52 || BULLET_PREFIX_RE.test(line)) return null;
  if (EMAIL_RE.test(clean) || DATE_RANGE_RE.test(clean)) return null;

  for (const rule of SECTION_HEADING_RULES) {
    if (rule.patterns.some((p) => p.test(clean))) {
      return { kind: rule.kind, title: clean };
    }
  }
  // Handle combined headings like "ACHIEVEMENTS & INTERESTS"
  if (/^[A-Z][A-Z0-9\s&/]{3,42}$/.test(clean) && clean.split(/\s+/).length <= 5) {
    const lower = clean.toLowerCase();
    if (lower.includes("experience") || lower.includes("internship"))
      return { kind: "experience", title: clean };
    if (lower.includes("education")) return { kind: "education", title: clean };
    if (lower.includes("skill")) return { kind: "skills", title: clean };
    if (lower.includes("project")) return { kind: "projects", title: clean };
    if (lower.includes("certif")) return { kind: "certifications", title: clean };
    if (lower.includes("award") || lower.includes("achieve"))
      return { kind: "awards", title: clean };
    if (lower.includes("interest")) return { kind: "interests", title: clean };
    if (lower.includes("responsibility") || lower.includes("leadership"))
      return { kind: "organisations", title: clean };
  }
  return null;
}

function parseHeaderBlock(lines: string[]) {
  const joined = lines.join(" | ");
  const emailMatch = EMAIL_RE.exec(joined);
  const email = emailMatch?.[0] ?? "";

  const linkedinMatch = LINKEDIN_RE.exec(joined);
  let linkedin = linkedinMatch?.[0] ?? "";
  if (linkedin && !/^https?:\/\//i.test(linkedin)) linkedin = `https://${linkedin}`;

  // Strip email and linkedin before looking for website and phone
  const withoutKnown = joined.replace(EMAIL_RE, " ").replace(LINKEDIN_RE, " ");

  const urlMatch = URL_RE.exec(withoutKnown);
  let website = urlMatch?.[0] ?? "";
  if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;

  const phoneMatch = PHONE_RE.exec(withoutKnown.replace(URL_RE, " "));
  const phone =
    phoneMatch && phoneMatch[0].replace(/\D/g, "").length >= 7 ? phoneMatch[0].trim() : "";

  let fullName = "";
  let title = "";
  let location = "";

  const isContactLine = (l: string) =>
    EMAIL_RE.test(l) || LINKEDIN_RE.test(l) || (phone !== "" && l.includes(phone));

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (isContactLine(line)) {
      const tokens = line
        .split(/\s*[|•·]\s*/)
        .map((t) => t.replace(/\([^)]*https?:\/\/[^)]*\)/gi, "").trim())
        .filter(Boolean);
      for (const tok of tokens) {
        if (
          !location &&
          !EMAIL_RE.test(tok) &&
          !LINKEDIN_RE.test(tok) &&
          !URL_RE.test(tok) &&
          !(phone && tok.includes(phone)) &&
          !/^(?:linkedin|github|portfolio|website)$/i.test(tok) &&
          tok.length <= 45 &&
          /[A-Za-z]{2,}/.test(tok)
        ) {
          location = tok;
        }
      }
      continue;
    }

    if (!fullName && line.length <= 60 && !BULLET_PREFIX_RE.test(line)) {
      fullName = line;
    } else if (!title && line.length <= 80 && !BULLET_PREFIX_RE.test(line)) {
      if (/^[A-Za-z\s]+,\s*[A-Za-z]{2,20}$/.test(line) && !location) {
        location = line;
      } else {
        title = line;
      }
    } else if (!location && line.length <= 50 && /,/.test(line)) {
      location = line;
    }
  }

  return { fullName, title, email, phone, location, linkedin, website };
}

function parseListSection(kind: string, title: string, lines: string[]): ImportedSection {
  const groups: { name: string; items: string }[] = [];
  const loose: string[] = [];

  for (const raw of lines) {
    const line = raw.replace(BULLET_PREFIX_RE, "").trim();
    if (!line) continue;
    const colonIdx = line.indexOf(":");
    if (colonIdx > 1 && colonIdx < 42) {
      const name = line.slice(0, colonIdx).trim();
      const items = line.slice(colonIdx + 1).trim();
      if (name && items) {
        groups.push({ name, items });
        continue;
      }
    }
    loose.push(line);
  }

  if (loose.length > 0) {
    groups.push({ name: groups.length === 0 ? title : "Other", items: loose.join(", ") });
  }

  return { kind, title, entries: [], groups };
}

function splitHeadingAndSubheading(text: string): {
  heading: string;
  subheading: string;
  location: string;
} {
  const clean = text.trim();
  if (!clean) return { heading: "", subheading: "", location: "" };

  if (clean.includes(" | ")) {
    const parts = clean
      .split(/\s*\|\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    return {
      heading: parts[0] ?? "",
      subheading: parts[1] ?? "",
      location: parts[2] ?? "",
    };
  }
  const dashSplit = clean.split(/\s+[–—-]\s+/);
  if (dashSplit.length >= 2) {
    return {
      heading: dashSplit[0]!.trim(),
      subheading: dashSplit[1]!.trim(),
      location: dashSplit[2]?.trim() ?? "",
    };
  }
  const commaIdx = clean.indexOf(",");
  if (commaIdx > 1 && commaIdx < clean.length - 2) {
    return {
      heading: clean.slice(0, commaIdx).trim(),
      subheading: clean.slice(commaIdx + 1).trim(),
      location: "",
    };
  }
  return { heading: clean, subheading: "", location: "" };
}

function isLikelyBulletContinuation(line: string, prevBullet: string): boolean {
  if (CONTINUATION_START_RE.test(line)) return true;
  if (prevBullet && !/[.!?:;]$/.test(prevBullet.trim())) {
    if (!line.includes(" | ") && !/\s+[–—-]\s+/.test(line)) {
      return true;
    }
  }
  return false;
}

function parseEntrySection(kind: string, title: string, lines: string[]): ImportedSection {
  const entries: ImportedEntry[] = [];
  let current: ImportedEntry | null = null;
  const bullets: string[] = [];
  const allowSingleDate = SINGLE_DATE_KINDS.has(kind);

  const flush = () => {
    if (!current) return;
    current.description = bullets.join("\n").trim();
    if (current.heading || current.subheading || current.description) {
      entries.push(current);
    }
    current = null;
    bullets.length = 0;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]!;
    const line = raw.trim();
    if (!line) continue;

    const isBullet = BULLET_PREFIX_RE.test(line);
    const dateInfo = !isBullet ? extractDateRange(line, allowSingleDate) : null;

    if (dateInfo) {
      if (
        current &&
        (bullets.length > 0 || current.startDate || current.endDate || current.current)
      ) {
        flush();
      }
      if (!current) {
        const split = splitHeadingAndSubheading(dateInfo.remainder);
        current = {
          heading: split.heading,
          subheading: split.subheading,
          location: dateInfo.afterDate || split.location,
          startDate: dateInfo.startDate,
          endDate: dateInfo.endDate,
          current: dateInfo.current,
          description: "",
        };
      } else {
        current.startDate = dateInfo.startDate;
        current.endDate = dateInfo.endDate;
        current.current = dateInfo.current;
        if (dateInfo.remainder && !current.subheading) {
          current.subheading = dateInfo.remainder;
        }
        if (dateInfo.afterDate && !current.location) {
          current.location = dateInfo.afterDate;
        }
      }
      continue;
    }

    if (isBullet) {
      const cleanedBullet = `• ${line.replace(BULLET_PREFIX_RE, "").trim()}`;
      if (!current) {
        current = {
          heading: line.replace(BULLET_PREFIX_RE, "").trim(),
          subheading: "",
          location: "",
          startDate: "",
          endDate: "",
          current: false,
          description: "",
        };
      } else {
        bullets.push(cleanedBullet);
      }
      continue;
    }

    // Education details like CGPA / Percentage / Coursework stay attached to the active entry
    if (kind === "education" && current && EDUCATION_DETAIL_RE.test(line)) {
      bullets.push(line);
      continue;
    }

    // Merge wrapped bullet continuation lines instead of creating fake new entries
    if (current && bullets.length > 0) {
      const prev = bullets[bullets.length - 1]!;
      if (isLikelyBulletContinuation(line, prev)) {
        bullets[bullets.length - 1] = `${prev} ${line}`;
        continue;
      }
    }

    // Non-bullet, non-date line
    if (!current) {
      const split = splitHeadingAndSubheading(line);
      current = {
        heading: split.heading,
        subheading: split.subheading,
        location: split.location,
        startDate: "",
        endDate: "",
        current: false,
        description: "",
      };
    } else if (bullets.length === 0 && !current.subheading && line.length <= 90) {
      current.subheading = line;
    } else if (bullets.length > 0 && line.length <= 85 && !/[.;]$/.test(line)) {
      flush();
      const split = splitHeadingAndSubheading(line);
      current = {
        heading: split.heading,
        subheading: split.subheading,
        location: split.location,
        startDate: "",
        endDate: "",
        current: false,
        description: "",
      };
    } else {
      bullets.push(line);
    }
  }

  flush();
  return { kind, title, entries, groups: [] };
}

/**
 * Parses extracted plain text of a resume completely offline (no AI calls).
 */
export function parseResumeTextLocally(text: string): ImportedResume {
  const rawLines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const headerLines: string[] = [];
  const rawSections: { kind: string; title: string; lines: string[] }[] = [];
  let activeSection: { kind: string; title: string; lines: string[] } | null = null;

  for (const line of rawLines) {
    const heading = detectSectionHeading(line);
    if (heading) {
      activeSection = { kind: heading.kind, title: heading.title, lines: [] };
      rawSections.push(activeSection);
      continue;
    }
    if (!activeSection) {
      headerLines.push(line);
    } else {
      activeSection.lines.push(line);
    }
  }

  const personal = parseHeaderBlock(headerLines);
  let summary = "";
  const sections: ImportedSection[] = [];

  for (const sec of rawSections) {
    if (sec.lines.length === 0) continue;
    if (sec.kind === "summary") {
      summary = summary ? `${summary}\n${sec.lines.join(" ")}` : sec.lines.join(" ");
      continue;
    }
    if (LIST_KINDS.has(sec.kind)) {
      const parsed = parseListSection(sec.kind, sec.title, sec.lines);
      if (parsed.groups.length > 0) sections.push(parsed);
      continue;
    }
    const parsed = parseEntrySection(sec.kind, sec.title, sec.lines);
    if (parsed.entries.length > 0) sections.push(parsed);
  }

  return {
    fullName: personal.fullName,
    title: personal.title,
    email: personal.email,
    phone: personal.phone,
    location: personal.location,
    linkedin: personal.linkedin,
    website: personal.website,
    summary,
    sections,
  };
}

/** Returns true when offline parsing extracted too little or mangled structure and could benefit from AI refinement. */
export function isLocalParseWeak(parsed: ImportedResume): boolean {
  const totalItems = parsed.sections.reduce(
    (sum, s) => sum + s.entries.length + s.groups.length,
    0,
  );
  if (parsed.sections.length === 0 && !parsed.summary && totalItems === 0) {
    return true;
  }
  if (!parsed.fullName && !parsed.email && parsed.sections.length <= 1) {
    return true;
  }
  const hasGiantBlob = parsed.sections.some((s) =>
    s.entries.some((e) => e.description.length > 1800),
  );
  if (hasGiantBlob) return true;

  const exp = parsed.sections.find((s) => s.kind === "experience");
  if (
    exp &&
    exp.entries.length >= 2 &&
    exp.entries.every(
      (e) => !e.startDate && !e.endDate && !e.current && !e.description.includes("•"),
    )
  ) {
    return true;
  }
  return false;
}
