import { DESIGN_TEMPLATES, type DesignTemplate } from "@/lib/resume-templates";

export interface RoleGuide {
  slug: string;
  roleTitle: string;
  headline: string;
  metaDescription: string;
  recommendedTemplateId: string;
  bestFor: string;
  keySkills: string[];
  atsTips: string[];
  sampleBullets: string[];
}

export const ROLE_GUIDES: RoleGuide[] = [
  {
    slug: "software-engineer",
    roleTitle: "Software Engineer",
    headline: "Free ATS Resume Builder for Software Engineers",
    metaDescription:
      "Build a clean, single-column ATS software engineer resume in minutes. Zero watermarks, no login to download PDF or Word (.docx).",
    recommendedTemplateId: "classic-clear",
    bestFor: "SDE-1, SDE-2, Senior Backend, Frontend, and Full-Stack Engineers",
    keySkills: [
      "TypeScript / JavaScript",
      "Python / Java / Go",
      "React / Next.js",
      "Node.js / Distributed Systems",
      "PostgreSQL / Redis",
      "AWS / Docker / CI-CD",
      "System Design",
      "Unit & Integration Testing",
    ],
    atsTips: [
      "Stick to a 1-column layout so ATS parsers read experience dates, titles, and tech stacks cleanly.",
      "Group skills by category (Languages, Frameworks, Cloud/Infra) instead of rating them with star bars.",
      "Quantify system scale: latency cut (ms), requests/sec, uptime %, or build time saved.",
    ],
    sampleBullets: [
      "Reduced p95 checkout API latency from 420ms to 140ms by introducing Redis read-through caching and query indexing.",
      "Migrated 18 legacy REST endpoints to typed TypeScript services, cutting production schema bugs by 38%.",
      "Automated CI/CD test pipelines in GitHub Actions, shrinking release cycles from 2 days to 25 minutes.",
    ],
  },
  {
    slug: "business-analyst",
    roleTitle: "Business Analyst",
    headline: "Free ATS Resume Builder for Business Analysts",
    metaDescription:
      "Create a recruiter-ready Business Analyst resume with clean typography, KPI-focused bullets, and instant watermark-free PDF & Word export.",
    recommendedTemplateId: "precision-line",
    bestFor: "Business Analysts, Senior BAs, Product Analysts, and Strategy Analysts",
    keySkills: [
      "SQL & Data Modeling",
      "Power BI / Tableau",
      "Excel (Pivot, Power Query)",
      "BRD / FRD & User Stories",
      "Jira & Confluence",
      "Stakeholder Management",
      "UAT & Process Mapping",
      "Agile / Scrum",
    ],
    atsTips: [
      "Highlight both domain context (BFSI, SaaS, Healthcare, E-commerce) and analytical tools (SQL, Power BI, Jira).",
      "Show measurable business outcomes—hours saved, revenue protected, conversion lift, or defect reduction.",
      "Keep to 1 page if under 6 years of experience; use A4 format for India & UK applications.",
    ],
    sampleBullets: [
      "Authored BRDs and 45+ Jira user stories for a B2B billing migration impacting 12,000 enterprise accounts.",
      "Built automated SQL + Power BI KPI dashboards, cutting weekly executive reporting prep by 6 hours.",
      "Led UAT across 4 cross-functional squads, resolving 28 edge-case defects prior to production launch.",
    ],
  },
  {
    slug: "product-manager",
    roleTitle: "Product Manager",
    headline: "Free ATS Resume Builder for Product Managers",
    metaDescription:
      "Build an executive-ready Product Manager resume focused on shipping impact, metrics, and roadmap ownership. Free PDF & Word download with no sign-up.",
    recommendedTemplateId: "atlantic-blue",
    bestFor: "APMs, Product Managers, Senior PMs, and Technical PMs",
    keySkills: [
      "Product Strategy & Roadmaps",
      "PRDs & Discovery",
      "A/B Testing & Experimentation",
      "Funnel & Cohort Analytics",
      "SQL / Mixpanel / Amplitude",
      "Pricing & Monetization",
      "Cross-Functional Execution",
      "B2B SaaS / Consumer Growth",
    ],
    atsTips: [
      "Lead every role with product scope (users, ARR, or market segment) before listing individual launches.",
      "Tie launches to real product metrics: activation %, retention, NPS, or revenue impact.",
      "Export an ATS Single-Column Word (.docx) copy when applying through enterprise Workday or Taleo portals.",
    ],
    sampleBullets: [
      "Redesigned self-serve onboarding funnel across 40K monthly sign-ups, lifting Day-7 activation from 24% to 34%.",
      "Launched tiered usage pricing for mid-market B2B customers, expanding net dollar retention by 9 points.",
      "Prioritized Q3–Q4 roadmap with Engineering and Design, shipping 3 core workflow integrations 2 weeks ahead of schedule.",
    ],
  },
  {
    slug: "fresher",
    roleTitle: "Fresher & Graduate",
    headline: "Free ATS Resume Builder for Freshers & Campus Placements",
    metaDescription:
      "Build a clean 1-page fresher resume for campus placements and off-campus jobs in India. No watermarks, no sign-up required.",
    recommendedTemplateId: "true-blue",
    bestFor: "Final-year B.Tech / MBA / B.Com students, interns, and entry-level graduates",
    keySkills: [
      "Academic Projects & GitHub",
      "Internships & Practical Work",
      "Core Programming / Domain Tools",
      "Problem Solving & DSA",
      "SQL / Excel",
      "Communication & Teamwork",
    ],
    atsTips: [
      "Keep your resume strictly 1 page—use Compact density in Customize if content spills onto page 2.",
      "Place Education and 2–3 strong Projects above extracurriculars; link live demos or GitHub repos.",
      "Avoid generic objectives like 'Seeking a challenging role'; use a crisp 2-line summary of your skills and target role.",
    ],
    sampleBullets: [
      "Built a full-stack campus placement tracker in React and PostgreSQL used by 180+ final-year students.",
      "Completed 8-week software internship automating invoice CSV validation in Python, saving 4 hours/week.",
      "Ranked top 5% in university hackathon by shipping an offline-first expense splitter in 24 hours.",
    ],
  },
  {
    slug: "data-analyst",
    roleTitle: "Data Analyst",
    headline: "Free ATS Resume Builder for Data Analysts",
    metaDescription:
      "Create an ATS-friendly Data Analyst resume showcasing SQL, Python, Power BI, and measurable business insights. Download PDF or Word free.",
    recommendedTemplateId: "mercury-flow",
    bestFor: "Data Analysts, BI Developers, Marketing Analysts, and Operations Analysts",
    keySkills: [
      "SQL (CTEs, Window Functions)",
      "Python (Pandas, NumPy)",
      "Power BI / Tableau / Looker",
      "Excel & Financial Modeling",
      "ETL & Data Cleaning",
      "A/B Testing & Statistics",
      "BigQuery / Snowflake",
    ],
    atsTips: [
      "Name the exact datasets, scale (rows/transactions), and BI tools you used in each bullet.",
      "Focus on the business decision your analysis unlocked—not just 'created dashboards'.",
      "Use our free local JD Keyword Checker in the AI Tools tab to compare your skills against any job post.",
    ],
    sampleBullets: [
      "Analyzed 2.4M checkout events in SQL and Python to pinpoint mobile drop-off, informing a fix that lifted conversion by 6.2%.",
      "Built 5 self-serve Power BI executive dashboards replacing 14 manual Excel sheets across Finance and Ops.",
      "Designed automated data-quality checks catching 99% of upstream ETL schema anomalies before morning refresh.",
    ],
  },
];

export function getTemplateBySlug(slug: string): DesignTemplate | undefined {
  return DESIGN_TEMPLATES.find((t) => t.id === slug);
}

export function getRoleGuideBySlug(slug: string): RoleGuide | undefined {
  return ROLE_GUIDES.find((r) => r.slug === slug);
}

export function describeTemplateForSeo(template: DesignTemplate): {
  title: string;
  summary: string;
  atsNote: string;
} {
  const isTwoCol = template.patch.layout?.columns === "two";
  const font = template.patch.font?.body || "Inter";
  const prettyName = template.name
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

  return {
    title: `${prettyName} Resume Template — Free ATS Builder | Resume Typeset`,
    summary: isTwoCol
      ? `${prettyName} uses a crisp 2-column layout typeset in ${font} to keep contact details and skills scannable alongside your work history.`
      : `${prettyName} uses a clean, single-column ATS-safe layout typeset in ${font} with generous readability and zero visual clutter.`,
    atsNote: isTwoCol
      ? "Supports 1-click switching to 1 Column anytime, plus single-column ATS Word (.docx) export."
      : "Single-column reading order ensures reliable parsing across Workday, Greenhouse, Lever, and Naukri ATS portals.",
  };
}
