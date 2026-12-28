/**
 * 100% client-side, deterministic ATS & Resume Quality Checker.
 * Runs locally in the browser with zero API keys and zero server calls.
 */

import { parseInlineMarks } from "@/lib/rich-text";
import type { ResumeData } from "@/lib/resume-templates";

export type CheckSeverity = "pass" | "warn" | "fail";

export interface ResumeHealthCheck {
  id: string;
  label: string;
  severity: CheckSeverity;
  detail: string;
}

export type BulletDiagnosticKind = "weak_phrase" | "too_long" | "too_short" | "repeated_verb";

export interface BulletDiagnostic {
  id: string;
  secId: string;
  itemId: string;
  bulletIndex: number;
  roleLabel: string;
  text: string;
  kind: BulletDiagnosticKind;
  reason: string;
  matchedPhrase?: string;
  suggestedSwaps?: string[];
}

export interface FreeJdMatchResult {
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  totalJdKeywords: number;
}

export interface FreeResumeAuditResult {
  score: number;
  grade: "Strong" | "Good" | "Needs Polish" | "Early Draft";
  wordCount: number;
  bulletCount: number;
  quantifiedBullets: number;
  weakPhraseHits: string[];
  checks: ResumeHealthCheck[];
  bulletDiagnostics: BulletDiagnostic[];
  atsPlainText: string;
  jdMatch: FreeJdMatchResult | null;
}

interface WeakPhraseRule {
  phrase: string;
  swaps: string[];
}

const WEAK_PHRASE_RULES: WeakPhraseRule[] = [
  { phrase: "responsible for", swaps: ["Owned", "Led", "Delivered"] },
  { phrase: "worked on", swaps: ["Built", "Implemented", "Shipped"] },
  { phrase: "helped with", swaps: ["Partnered to deliver", "Accelerated", "Contributed to"] },
  { phrase: "assisted in", swaps: ["Supported", "Co-led", "Executed"] },
  { phrase: "assisted with", swaps: ["Supported", "Co-led", "Executed"] },
  { phrase: "duties included", swaps: ["Delivered", "Managed", "Executed"] },
  { phrase: "tasked with", swaps: ["Owned", "Drove", "Delivered"] },
  { phrase: "involved in", swaps: ["Collaborated on", "Built", "Contributed to"] },
  { phrase: "participated in", swaps: ["Contributed to", "Partnered on", "Co-led"] },
  { phrase: "handled various", swaps: ["Managed", "Resolved", "Streamlined"] },
];

const METRIC_REGEX =
  /(\d[\d,.]*\s*(%|x|k|m|b|lakh|lakhs|cr|crore|hrs?|hours?|days?|weeks?|months?|years?|users?|clients?|customers?|projects?|teams?|people)|\$\s*\d|₹\s*\d|€\s*\d|£\s*\d|\b\d{2,}\+?)/i;

/**
 * Curated multi-word skills and common synonym/alias groups so local JD matching
 * recognizes "Power BI", "PostgreSQL" <-> "Postgres", "React.js" <-> "React", etc.
 */
interface PhraseAliasEntry {
  canonical: string;
  aliases: string[];
}

const PHRASE_AND_ALIAS_CATALOG: PhraseAliasEntry[] = [
  { canonical: "Power BI", aliases: ["power bi", "powerbi"] },
  { canonical: "Google Analytics", aliases: ["google analytics", "ga4"] },
  { canonical: "Product Management", aliases: ["product management"] },
  { canonical: "Stakeholder Management", aliases: ["stakeholder management"] },
  { canonical: "Requirements Elicitation", aliases: ["requirements elicitation", "requirement gathering", "requirements gathering"] },
  { canonical: "Business Analysis", aliases: ["business analysis"] },
  { canonical: "Data Analysis", aliases: ["data analysis", "data analytics"] },
  { canonical: "Product Analytics", aliases: ["product analytics"] },
  { canonical: "Machine Learning", aliases: ["machine learning"] },
  { canonical: "Deep Learning", aliases: ["deep learning"] },
  { canonical: "Natural Language Processing", aliases: ["natural language processing", "nlp"] },
  { canonical: "A/B Testing", aliases: ["a/b testing", "ab testing", "split testing"] },
  { canonical: "Root Cause Analysis", aliases: ["root cause analysis", "rca"] },
  { canonical: "User Research", aliases: ["user research", "ux research"] },
  { canonical: "Agile Delivery", aliases: ["agile delivery", "agile methodology", "scrum"] },
  { canonical: "CI/CD", aliases: ["ci/cd", "cicd", "continuous integration", "continuous delivery"] },
  { canonical: "REST API", aliases: ["rest api", "restful api", "rest apis"] },
  { canonical: "GraphQL", aliases: ["graphql"] },
  { canonical: "Microservices", aliases: ["microservices", "micro-services"] },
  { canonical: "System Design", aliases: ["system design"] },
  { canonical: "Unit Testing", aliases: ["unit testing"] },
  { canonical: "Test Automation", aliases: ["test automation", "automated testing"] },
  { canonical: "PostgreSQL", aliases: ["postgresql", "postgres"] },
  { canonical: "MySQL", aliases: ["mysql"] },
  { canonical: "MongoDB", aliases: ["mongodb", "mongo"] },
  { canonical: "Snowflake", aliases: ["snowflake"] },
  { canonical: "BigQuery", aliases: ["bigquery", "big query"] },
  { canonical: "Redshift", aliases: ["redshift", "amazon redshift"] },
  { canonical: "SQL", aliases: ["sql"] },
  { canonical: "Python", aliases: ["python"] },
  { canonical: "TypeScript", aliases: ["typescript"] },
  { canonical: "JavaScript", aliases: ["javascript"] },
  { canonical: "React", aliases: ["react", "react.js", "reactjs"] },
  { canonical: "Next.js", aliases: ["next.js", "nextjs"] },
  { canonical: "Node.js", aliases: ["node.js", "nodejs"] },
  { canonical: "Tailwind CSS", aliases: ["tailwind css", "tailwindcss", "tailwind"] },
  { canonical: "Java", aliases: ["java"] },
  { canonical: "Spring Boot", aliases: ["spring boot", "springboot"] },
  { canonical: "FastAPI", aliases: ["fastapi"] },
  { canonical: "Docker", aliases: ["docker"] },
  { canonical: "Kubernetes", aliases: ["kubernetes", "k8s"] },
  { canonical: "Terraform", aliases: ["terraform"] },
  { canonical: "AWS", aliases: ["aws", "amazon web services"] },
  { canonical: "Google Cloud", aliases: ["google cloud", "gcp"] },
  { canonical: "Azure", aliases: ["azure", "microsoft azure"] },
  { canonical: "GitHub Actions", aliases: ["github actions"] },
  { canonical: "Tableau", aliases: ["tableau"] },
  { canonical: "Looker", aliases: ["looker", "looker studio"] },
  { canonical: "Excel", aliases: ["excel", "ms excel", "microsoft excel"] },
  { canonical: "Jira", aliases: ["jira"] },
  { canonical: "Confluence", aliases: ["confluence"] },
  { canonical: "Figma", aliases: ["figma"] },
  { canonical: "Salesforce", aliases: ["salesforce", "sfdc"] },
  { canonical: "SAP", aliases: ["sap"] },
  { canonical: "UAT", aliases: ["uat", "user acceptance testing"] },
  { canonical: "PRD", aliases: ["prd", "product requirements document"] },
  { canonical: "SDLC", aliases: ["sdlc"] },
  { canonical: "KPI Dashboards", aliases: ["kpi dashboard", "kpi dashboards", "executive dashboards"] },
  { canonical: "Roadmap Prioritization", aliases: ["roadmap prioritization", "product roadmap"] },
  { canonical: "Cross-functional Collaboration", aliases: ["cross-functional", "cross functional"] },
  { canonical: "Financial Modeling", aliases: ["financial modeling", "financial modelling"] },
  { canonical: "Supply Chain", aliases: ["supply chain"] },
  { canonical: "Customer Success", aliases: ["customer success"] },
];

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "will", "are", "our",
  "have", "has", "had", "not", "but", "all", "can", "who", "what", "when", "where", "how",
  "about", "into", "over", "after", "under", "more", "most", "other", "some", "such", "than",
  "too", "very", "just", "should", "must", "may", "might", "could", "would", "also", "been",
  "being", "their", "them", "they", "were", "which", "while", "within", "without", "across",
  "using", "used", "work", "working", "role", "team", "teams", "company", "experience",
  "years", "year", "strong", "skills", "skill", "ability", "knowledge", "good", "great",
  "excellent", "preferred", "required", "requirements", "responsibilities", "qualifications",
  "including", "include", "related", "relevant", "plus", "bonus", "looking", "seeking",
  "join", "help", "make", "build", "create", "develop", "manage", "support", "ensure",
  "drive", "deliver", "collaborate", "partner", "stakeholders", "business", "solutions",
  "projects", "project", "based", "level", "high", "new", "well", "both", "through", "between",
  "during", "before", "each", "every", "per", "etc", "via", "day", "time", "full", "part",
  "remote", "hybrid", "onsite", "india", "location", "apply", "position", "candidate",
  "candidates", "ideal", "opportunity", "benefits", "salary", "equal", "employer",
  "senior", "junior", "lead", "staff", "principal", "analyst", "engineer", "manager",
]);

function stripRich(raw: string | null | undefined): string {
  if (!raw) return "";
  if (raw.startsWith("@resume-rich:")) {
    return parseInlineMarks(raw)
      .map((r) => r.text)
      .join("");
  }
  return raw.replace(/\*\*(.*?)\*\*/g, "$1").replace(/\*(.*?)\*/g, "$1");
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesTerm(text: string, term: string): boolean {
  const escaped = escapeRegExp(term);
  const pattern = new RegExp(`(^|[^a-z0-9+#])${escaped}([^a-z0-9+#]|$)`, "i");
  return pattern.test(text);
}

interface ExtractedBullet {
  secId: string;
  itemId: string;
  bulletIndex: number;
  roleLabel: string;
  text: string;
}

function parseYearMonthValue(raw: string | undefined): number | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{4})(?:-(\d{1,2}))?/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = m[2] ? Number(m[2]) : 1;
  return year * 12 + month;
}

function collectResumeData(resume: ResumeData): {
  fullText: string;
  atsPlainText: string;
  bullets: ExtractedBullet[];
  wordCount: number;
} {
  const parts: string[] = [];
  const plainLines: string[] = [];
  const bullets: ExtractedBullet[] = [];

  const p = resume.personal;
  if (p) {
    const headerLine = [p.fullName, p.title].filter(Boolean).join(" — ");
    if (headerLine) plainLines.push(headerLine);
    const contactLine = [p.email, p.phone, p.location, p.linkedin, p.website]
      .filter(Boolean)
      .join(" | ");
    if (contactLine) plainLines.push(contactLine);
    parts.push(p.fullName || "", p.title || "", p.location || "");
  }

  for (const sec of resume.sections || []) {
    if (sec.visible === false) continue;
    const secTitle = (sec.title || sec.type || "Section").trim();
    parts.push(secTitle);
    plainLines.push("", secTitle.toUpperCase());

    if (sec.type === "summary" && sec.summaryText) {
      const cleanSummary = stripRich(sec.summaryText).trim();
      if (cleanSummary) {
        parts.push(cleanSummary);
        plainLines.push(cleanSummary);
      }
    }

    if (sec.type === "skills" && sec.skills) {
      for (const g of sec.skills) {
        if (g.visible === false) continue;
        const itemsText = stripRich(g.items).trim();
        if (!itemsText) continue;
        parts.push(g.group || "", itemsText);
        plainLines.push(g.group ? `${g.group}: ${itemsText}` : itemsText);
      }
    }

    if (sec.items) {
      const isBulletSection =
        sec.type === "experience" ||
        sec.type === "projects" ||
        sec.kind === "experience" ||
        sec.kind === "projects";

      for (const it of sec.items) {
        if (it.visible === false) continue;
        const roleLabel = [it.role, it.org].filter(Boolean).join(" · ") || secTitle;
        const dateSpan = it.startDate
          ? `${it.startDate} – ${it.present ? "Present" : it.endDate || ""}`.trim()
          : "";
        const entryHead = [it.role, it.org, it.location, dateSpan].filter(Boolean).join(" | ");
        if (entryHead) plainLines.push(entryHead);
        parts.push(it.role || "", it.org || "", it.location || "");

        const desc = stripRich(it.description);
        if (desc.trim()) {
          parts.push(desc);
          const rawLines = desc.split(/\r?\n/);
          rawLines.forEach((rawLine, idx) => {
            const clean = rawLine.replace(/^[\s•\-*–—]+/, "").trim();
            if (!clean) return;
            plainLines.push(`- ${clean}`);
            if (isBulletSection && clean.length >= 6) {
              bullets.push({
                secId: sec.id,
                itemId: it.id,
                bulletIndex: idx,
                roleLabel,
                text: clean,
              });
            }
          });
        }
      }
    }
  }

  const fullText = parts.filter(Boolean).join(" \n ");
  const atsPlainText = plainLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const wordCount = fullText
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1).length;

  return { fullText, atsPlainText, bullets, wordCount };
}

function normalizeToken(raw: string): string {
  return raw.toLowerCase().replace(/^[^a-z0-9+#.]+|[^a-z0-9+#.]+$/g, "");
}

function extractJdKeywords(jdText: string): { display: string; aliases: string[] }[] {
  const results: { display: string; aliases: string[] }[] = [];
  const coveredWords = new Set<string>();

  // 1. Match curated multi-word phrases & alias groups first
  for (const entry of PHRASE_AND_ALIAS_CATALOG) {
    if (entry.aliases.some((alias) => matchesTerm(jdText, alias))) {
      results.push({ display: entry.canonical, aliases: entry.aliases });
      for (const alias of entry.aliases) {
        for (const w of alias.split(/[^a-z0-9+#.]+/)) {
          if (w) coveredWords.add(w.toLowerCase());
        }
      }
    }
  }

  // 2. Supplement with top remaining single-word technical/domain tokens
  const freq = new Map<string, { display: string; count: number }>();
  const rawTokens = jdText.match(/[A-Za-z][A-Za-z0-9+#./-]{1,28}/g) || [];
  const shortAllow = new Set([
    "ai", "ml", "qa", "bi", "ui", "ux", "ba", "pm", "go", "ts", "js", "c#", "c++",
  ]);

  for (const raw of rawTokens) {
    const clean = raw.replace(/[.,;:!?()[\]]+$/g, "");
    const norm = normalizeToken(clean);
    if (norm.length < 2 || STOPWORDS.has(norm) || coveredWords.has(norm)) continue;
    if (/^\d+$/.test(norm)) continue;
    if (norm.length <= 2 && !shortAllow.has(norm)) continue;

    const existing = freq.get(norm);
    const isLikelySkill = /[A-Z+#./]/.test(clean);
    const weight = isLikelySkill ? 2 : 1;
    if (existing) {
      existing.count += weight;
    } else {
      freq.set(norm, { display: clean, count: weight });
    }
  }

  const remainingSlots = Math.max(0, 24 - results.length);
  const singleWords = Array.from(freq.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, remainingSlots)
    .map(([, v]) => ({ display: v.display, aliases: [v.display.toLowerCase()] }));

  return [...results, ...singleWords];
}

/**
 * Replaces a detected weak phrase on a specific bullet line inside a resume entry description
 * with a stronger action verb while preserving any leading bullet glyph.
 */
export function replaceWeakPhraseInDescription(
  description: string,
  bulletIndex: number,
  weakPhrase: string,
  replacementVerb: string,
): string {
  const lines = description.split(/\r?\n/);
  const target = lines[bulletIndex];
  if (target === undefined) return description;

  const escaped = escapeRegExp(weakPhrase);
  const re = new RegExp(`(^|[\\s•\\-*–—])${escaped}\\b`, "i");
  const updated = target.replace(re, (_match, prefix: string) => `${prefix}${replacementVerb}`);
  lines[bulletIndex] = updated;
  return lines.join("\n");
}

export function runFreeAtsAudit(
  resume: ResumeData,
  jdText = "",
  pageCount = 1,
): FreeResumeAuditResult {
  const { fullText, atsPlainText, bullets, wordCount } = collectResumeData(resume);
  const checks: ResumeHealthCheck[] = [];
  const bulletDiagnostics: BulletDiagnostic[] = [];
  let points = 0;

  // 1. Contact basics (20 pts)
  const p = resume.personal;
  const missingContact: string[] = [];
  if (!p?.fullName?.trim()) missingContact.push("Full name");
  if (!p?.email?.trim()) missingContact.push("Email");
  if (!p?.phone?.trim()) missingContact.push("Phone");
  if (missingContact.length === 0) {
    points += 20;
    checks.push({
      id: "contact",
      label: "Contact details complete",
      severity: "pass",
      detail: "Name, email, and phone are present for recruiters.",
    });
  } else {
    points += Math.max(0, 20 - missingContact.length * 7);
    checks.push({
      id: "contact",
      label: `Missing ${missingContact.join(", ")}`,
      severity: "fail",
      detail: "Add core contact details in Personal Details so recruiters can reach you.",
    });
  }

  // 2. Core sections present (20 pts)
  const visibleSections = (resume.sections || []).filter((s) => s.visible !== false);
  const hasExperienceOrProjects = visibleSections.some(
    (s) =>
      (s.type === "experience" ||
        s.type === "projects" ||
        s.kind === "experience" ||
        s.kind === "projects") &&
      (s.items || []).some((it) => it.visible !== false && (it.role?.trim() || it.org?.trim())),
  );
  const hasEducation = visibleSections.some(
    (s) =>
      (s.type === "education" || s.kind === "education") &&
      (s.items || []).some((it) => it.visible !== false && (it.role?.trim() || it.org?.trim())),
  );
  const hasSkills = visibleSections.some(
    (s) =>
      s.type === "skills" &&
      (s.skills || []).some((g) => g.visible !== false && stripRich(g.items).trim().length > 0),
  );

  const missingSections: string[] = [];
  if (!hasExperienceOrProjects) missingSections.push("Experience or Projects");
  if (!hasEducation) missingSections.push("Education");
  if (!hasSkills) missingSections.push("Skills");

  if (missingSections.length === 0) {
    points += 20;
    checks.push({
      id: "sections",
      label: "Core sections present",
      severity: "pass",
      detail: "Experience/Projects, Education, and Skills are all filled in.",
    });
  } else {
    points += Math.max(0, 20 - missingSections.length * 7);
    checks.push({
      id: "sections",
      label: `Add ${missingSections.join(", ")}`,
      severity: missingSections.length >= 2 ? "fail" : "warn",
      detail: "ATS parsers look for standard Experience, Education, and Skills sections.",
    });
  }

  // 3. Quantified impact bullets (25 pts)
  const quantifiedBullets = bullets.filter((b) => METRIC_REGEX.test(b.text)).length;
  const quantRatio = bullets.length > 0 ? quantifiedBullets / bullets.length : 0;
  if (bullets.length === 0) {
    checks.push({
      id: "metrics",
      label: "No experience bullets yet",
      severity: "fail",
      detail: "Add 3–5 concise bullet points per role describing what you built and the outcome.",
    });
  } else if (quantRatio >= 0.4) {
    points += 25;
    checks.push({
      id: "metrics",
      label: `${quantifiedBullets} of ${bullets.length} bullets include metrics`,
      severity: "pass",
      detail: "Good use of concrete numbers, percentages, or scale.",
    });
  } else {
    points += Math.round(quantRatio * 45);
    checks.push({
      id: "metrics",
      label: `Only ${quantifiedBullets} of ${bullets.length} bullets have numbers`,
      severity: "warn",
      detail: "Add real metrics (%, ₹/$, team size, time saved) to at least 40% of your bullets.",
    });
  }

  // 4. Passive / weak phrasing check + exact bullet diagnostics (15 pts)
  const weakPhraseSet = new Set<string>();
  const verbCounts = new Map<string, ExtractedBullet[]>();

  for (const b of bullets) {
    const lower = b.text.toLowerCase();
    for (const rule of WEAK_PHRASE_RULES) {
      if (lower.includes(rule.phrase)) {
        weakPhraseSet.add(rule.phrase);
        bulletDiagnostics.push({
          id: `weak-${b.secId}-${b.itemId}-${b.bulletIndex}-${rule.phrase}`,
          secId: b.secId,
          itemId: b.itemId,
          bulletIndex: b.bulletIndex,
          roleLabel: b.roleLabel,
          text: b.text,
          kind: "weak_phrase",
          reason: `Uses passive phrase "${rule.phrase}"`,
          matchedPhrase: rule.phrase,
          suggestedSwaps: rule.swaps,
        });
      }
    }

    const words = b.text.split(/\s+/).filter(Boolean);
    if (words.length > 35) {
      bulletDiagnostics.push({
        id: `long-${b.secId}-${b.itemId}-${b.bulletIndex}`,
        secId: b.secId,
        itemId: b.itemId,
        bulletIndex: b.bulletIndex,
        roleLabel: b.roleLabel,
        text: b.text,
        kind: "too_long",
        reason: `Long bullet (${words.length} words) — trim to 1–2 crisp lines`,
      });
    } else if (words.length < 6) {
      bulletDiagnostics.push({
        id: `short-${b.secId}-${b.itemId}-${b.bulletIndex}`,
        secId: b.secId,
        itemId: b.itemId,
        bulletIndex: b.bulletIndex,
        roleLabel: b.roleLabel,
        text: b.text,
        kind: "too_short",
        reason: `Very brief (${words.length} words) — add scope or outcome`,
      });
    }

    const firstWord = words[0]?.toLowerCase().replace(/[^a-z]/g, "") ?? "";
    if (firstWord.length >= 4 && !STOPWORDS.has(firstWord)) {
      const list = verbCounts.get(firstWord) ?? [];
      list.push(b);
      verbCounts.set(firstWord, list);
    }
  }

  // Also check non-bullet text (like summary) for weak phrases
  const lowerFull = fullText.toLowerCase();
  for (const rule of WEAK_PHRASE_RULES) {
    if (lowerFull.includes(rule.phrase)) {
      weakPhraseSet.add(rule.phrase);
    }
  }

  const weakPhraseHits = Array.from(weakPhraseSet);
  if (weakPhraseHits.length === 0) {
    points += 15;
    checks.push({
      id: "verbs",
      label: "No weak passive phrases detected",
      severity: "pass",
      detail: "No filler phrases like 'Responsible for' or 'Worked on' found.",
    });
  } else {
    points += Math.max(3, 15 - weakPhraseHits.length * 4);
    checks.push({
      id: "verbs",
      label: `Replace weak phrasing (${weakPhraseHits.slice(0, 3).join(", ")})`,
      severity: "warn",
      detail: "Use the 1-click verb swaps below to start bullets with direct action verbs.",
    });
  }

  // Repeated opening verb check (informational warning)
  const repeatedVerbs: string[] = [];
  for (const [verb, list] of verbCounts.entries()) {
    if (list.length >= 3) {
      repeatedVerbs.push(`${verb} (${list.length}×)`);
      const sample = list[list.length - 1]!;
      bulletDiagnostics.push({
        id: `rep-${verb}`,
        secId: sample.secId,
        itemId: sample.itemId,
        bulletIndex: sample.bulletIndex,
        roleLabel: sample.roleLabel,
        text: sample.text,
        kind: "repeated_verb",
        reason: `"${verb}" starts ${list.length} bullets — vary your opening action verbs`,
      });
    }
  }
  if (repeatedVerbs.length > 0) {
    checks.push({
      id: "repeated-verbs",
      label: `Repeated opening verb: ${repeatedVerbs.slice(0, 2).join(", ")}`,
      severity: "warn",
      detail: "Varying verbs (Built, Led, Automated, Streamlined) keeps recruiters scanning.",
    });
  }

  // Experience chronology & date hygiene check (informational)
  const expSections = visibleSections.filter(
    (s) => s.type === "experience" || s.kind === "experience",
  );
  let missingDateRoles = 0;
  let outOfOrderRoles = 0;
  for (const sec of expSections) {
    const visibleItems = (sec.items || []).filter(
      (it) => it.visible !== false && (it.role?.trim() || it.org?.trim()),
    );
    let prevStart: number | null = null;
    for (const it of visibleItems) {
      const startVal = parseYearMonthValue(it.startDate);
      if (startVal === null) {
        missingDateRoles += 1;
      } else {
        if (prevStart !== null && startVal > prevStart) {
          outOfOrderRoles += 1;
        }
        prevStart = startVal;
      }
    }
  }
  if (missingDateRoles > 0 || outOfOrderRoles > 0) {
    const issues: string[] = [];
    if (missingDateRoles > 0) issues.push(`${missingDateRoles} role(s) missing start dates`);
    if (outOfOrderRoles > 0) issues.push("roles not in reverse-chronological order");
    checks.push({
      id: "chronology",
      label: `Check experience dates (${issues.join(", ")})`,
      severity: "warn",
      detail: "ATS parsers expect most-recent-first ordering with clear start/end dates.",
    });
  }

  // 5. Length & page budget (20 pts)
  if (wordCount < 150) {
    points += 5;
    checks.push({
      id: "length",
      label: `Resume is very short (${wordCount} words)`,
      severity: "warn",
      detail: "Aim for 350–700 words so recruiters and ATS have enough signal.",
    });
  } else if (pageCount > 2) {
    points += 10;
    checks.push({
      id: "length",
      label: `Spans ${pageCount} pages (${wordCount} words)`,
      severity: "warn",
      detail:
        "Most recruiters prefer 1 page (under 7 years experience) or 2 pages max. Try Compact density in Customize.",
    });
  } else {
    points += 20;
    checks.push({
      id: "length",
      label: `Good length (${wordCount} words · ${pageCount} ${pageCount === 1 ? "page" : "pages"})`,
      severity: "pass",
      detail: "Fits comfortably within standard recruiter scanning length.",
    });
  }

  // Optional 2-column ATS note (informational, no score penalty)
  const columns = resume.customize?.layout?.columns;
  if (columns === "two") {
    checks.push({
      id: "layout-ats",
      label: "2-column layout active",
      severity: "warn",
      detail:
        "Great for human readers; for strict ATS portals, switch to 1 Column or download the ATS Single-Column Word (.docx) file.",
    });
  }

  // 6. Optional deterministic multi-word & alias JD keyword overlap
  let jdMatch: FreeJdMatchResult | null = null;
  if (jdText.trim().length >= 30) {
    const jdKeywords = extractJdKeywords(jdText);
    const matchedKeywords: string[] = [];
    const missingKeywords: string[] = [];

    for (const kw of jdKeywords) {
      if (kw.aliases.some((alias) => matchesTerm(fullText, alias))) {
        matchedKeywords.push(kw.display);
      } else {
        missingKeywords.push(kw.display);
      }
    }

    const total = jdKeywords.length;
    const matchScore = total > 0 ? Math.round((matchedKeywords.length / total) * 100) : 0;
    jdMatch = {
      score: matchScore,
      matchedKeywords: matchedKeywords.slice(0, 15),
      missingKeywords: missingKeywords.slice(0, 15),
      totalJdKeywords: total,
    };
  }

  const score = Math.max(0, Math.min(100, Math.round(points)));
  const grade =
    score >= 85 ? "Strong" : score >= 70 ? "Good" : score >= 50 ? "Needs Polish" : "Early Draft";

  return {
    score,
    grade,
    wordCount,
    bulletCount: bullets.length,
    quantifiedBullets,
    weakPhraseHits,
    checks,
    bulletDiagnostics: bulletDiagnostics.slice(0, 12),
    atsPlainText,
    jdMatch,
  };
}
