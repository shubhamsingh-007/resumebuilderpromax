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
  jdMatch: FreeJdMatchResult | null;
}

const WEAK_PHRASES = [
  "responsible for",
  "worked on",
  "helped with",
  "assisted in",
  "assisted with",
  "duties included",
  "tasked with",
  "involved in",
  "participated in",
  "handled various",
];

const METRIC_REGEX = /(\d[\d,.]*\s*(%|x|k|m|b|lakh|lakhs|cr|crore|hrs?|hours?|days?|weeks?|months?|years?|users?|clients?|customers?|projects?|teams?|people)|\$\s*\d|₹\s*\d|€\s*\d|£\s*\d|\b\d{2,}\+?)/i;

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

function collectResumePlainText(resume: ResumeData): {
  fullText: string;
  bullets: string[];
  wordCount: number;
} {
  const parts: string[] = [];
  const bullets: string[] = [];

  const p = resume.personal;
  if (p) {
    parts.push(p.fullName || "", p.title || "", p.location || "");
  }

  for (const sec of resume.sections || []) {
    if (sec.visible === false) continue;
    parts.push(sec.title || "");
    if (sec.type === "summary" && sec.summaryText) {
      parts.push(stripRich(sec.summaryText));
    }
    if (sec.type === "skills" && sec.skills) {
      for (const g of sec.skills) {
        if (g.visible === false) continue;
        parts.push(g.group || "", stripRich(g.items));
      }
    }
    if (sec.items) {
      for (const it of sec.items) {
        if (it.visible === false) continue;
        parts.push(it.role || "", it.org || "", it.location || "");
        const desc = stripRich(it.description);
        if (desc.trim()) {
          parts.push(desc);
          const lines = desc
            .split(/\r?\n/)
            .map((l) => l.replace(/^[\s•\-*–—]+/, "").trim())
            .filter((l) => l.length >= 12);
          if (sec.type === "experience" || sec.type === "projects" || sec.kind === "experience" || sec.kind === "projects") {
            bullets.push(...lines);
          }
        }
      }
    }
  }

  const fullText = parts.filter(Boolean).join(" \n ");
  const wordCount = fullText
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1).length;

  return { fullText, bullets, wordCount };
}

function normalizeToken(raw: string): string {
  return raw.toLowerCase().replace(/^[^a-z0-9+#.]+|[^a-z0-9+#.]+$/g, "");
}

function extractJdKeywords(jdText: string): string[] {
  const freq = new Map<string, { display: string; count: number }>();

  // Capture tech terms with symbols (C++, C#, Node.js, Next.js, CI/CD, SQL, AWS, Power BI, etc.)
  const rawTokens = jdText.match(/[A-Za-z][A-Za-z0-9+#./-]{1,28}/g) || [];
  for (const raw of rawTokens) {
    const clean = raw.replace(/[.,;:!?()[\]]+$/g, "");
    const norm = normalizeToken(clean);
    if (norm.length < 2 || STOPWORDS.has(norm)) continue;
    if (/^\d+$/.test(norm)) continue;
    // Skip very short lowercase non-tech words (keep "go", "r", "ai", "ml", "qa", "bi", "ui", "ux", "ba", "pm")
    const shortAllow = new Set(["ai", "ml", "qa", "bi", "ui", "ux", "ba", "pm", "go", "ts", "js", "c#", "c++"]);
    if (norm.length <= 2 && !shortAllow.has(norm)) continue;

    const existing = freq.get(norm);
    // Boost capitalized / technical-looking terms slightly
    const isLikelySkill = /[A-Z+#./]/.test(clean);
    const weight = isLikelySkill ? 2 : 1;
    if (existing) {
      existing.count += weight;
    } else {
      freq.set(norm, { display: clean, count: weight });
    }
  }

  return Array.from(freq.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 24)
    .map(([, v]) => v.display);
}

export function runFreeAtsAudit(
  resume: ResumeData,
  jdText = "",
  pageCount = 1,
): FreeResumeAuditResult {
  const { fullText, bullets, wordCount } = collectResumePlainText(resume);
  const checks: ResumeHealthCheck[] = [];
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
      (s.type === "experience" || s.type === "projects" || s.kind === "experience" || s.kind === "projects") &&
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
  const quantifiedBullets = bullets.filter((b) => METRIC_REGEX.test(b)).length;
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

  // 4. Passive / weak phrasing check (15 pts)
  const lowerFull = fullText.toLowerCase();
  const weakPhraseHits = WEAK_PHRASES.filter((phrase) => lowerFull.includes(phrase));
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
      detail: "Start bullets with direct action verbs like Built, Led, Reduced, Automated, or Shipped.",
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
      detail: "Most recruiters prefer 1 page (under 7 years experience) or 2 pages max. Try Compact density in Customize.",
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
      detail: "Great for human readers; for strict ATS portals, switch to 1 Column or download the ATS Single-Column Word (.docx) file.",
    });
  }

  // 6. Optional deterministic JD keyword overlap
  let jdMatch: FreeJdMatchResult | null = null;
  if (jdText.trim().length >= 30) {
    const jdKeywords = extractJdKeywords(jdText);
    const matchedKeywords: string[] = [];
    const missingKeywords: string[] = [];

    for (const kw of jdKeywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
      if (pattern.test(fullText)) {
        matchedKeywords.push(kw);
      } else {
        missingKeywords.push(kw);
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
    jdMatch,
  };
}
