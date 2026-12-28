import { describe, expect, it } from "vitest";

import { replaceWeakPhraseInDescription, runFreeAtsAudit } from "@/lib/free-ats-checker";
import { createBlankResume, type ResumeData } from "@/lib/resume-templates";

function makeStrongResume(): ResumeData {
  const base = createBlankResume();
  return {
    ...base,
    personal: {
      ...base.personal,
      fullName: "Aarav Sharma",
      title: "Senior Business Analyst",
      email: "aarav@example.com",
      phone: "+91 98765 43210",
      location: "Bengaluru, India",
    },
    sections: [
      {
        id: "exp-1",
        type: "experience",
        title: "Experience",
        visible: true,
        items: [
          {
            id: "i1",
            role: "Senior Business Analyst",
            org: "FinStack",
            location: "Bengaluru",
            startDate: "2022-01",
            endDate: "",
            present: true,
            visible: true,
            description:
              "• Built automated SQL and Power BI dashboards reducing weekly reporting time by 45%.\n" +
              "• Led payment reconciliation rollout across 120,000 monthly transactions with 99.8% accuracy.\n" +
              "• Partnered with 12 engineering and product leads to ship 4 self-serve analytics modules.\n" +
              "• Mentored 3 people on Jira backlog grooming, KPI modeling, and stakeholder demos, saving 6 hours weekly.",
          },
        ],
      },
      {
        id: "edu-1",
        type: "education",
        title: "Education",
        visible: true,
        items: [
          {
            id: "e1",
            role: "B.Tech in Computer Science",
            org: "NIT Karnataka",
            location: "Surathkal",
            startDate: "2016",
            endDate: "2020",
            present: false,
            visible: true,
            description: "Graduated with First Class Distinction. Relevant coursework in databases and statistics.",
          },
        ],
      },
      {
        id: "sk-1",
        type: "skills",
        title: "Skills",
        visible: true,
        skills: [
          {
            id: "s1",
            group: "Analytics",
            items: "SQL, Python, Power BI, Tableau, Jira, Agile, Stakeholder Management, Product Analytics",
            visible: true,
          },
        ],
      },
    ],
  };
}

describe("runFreeAtsAudit", () => {
  it("flags missing contact info and sections on a blank resume", () => {
    const blank = createBlankResume();
    const res = runFreeAtsAudit(blank);
    expect(res.score).toBeLessThan(50);
    expect(res.checks.some((c) => c.id === "contact" && c.severity === "fail")).toBe(true);
    expect(res.checks.some((c) => c.id === "metrics" && c.severity === "fail")).toBe(true);
  });

  it("scores a quantified, complete resume highly and matches JD keywords locally", () => {
    const resume = makeStrongResume();
    const jd =
      "We are hiring a Senior Business Analyst skilled in SQL, Python, Power BI, Snowflake, Jira, and Agile delivery to own executive KPI dashboards.";
    const res = runFreeAtsAudit(resume, jd, 1);

    expect(res.score).toBeGreaterThanOrEqual(80);
    expect(res.quantifiedBullets).toBe(4);
    expect(res.weakPhraseHits).toHaveLength(0);
    expect(res.jdMatch).not.toBeNull();
    expect(res.jdMatch!.matchedKeywords.map((k) => k.toLowerCase())).toContain("sql");
    expect(res.jdMatch!.matchedKeywords).toContain("Power BI");
    expect(res.jdMatch!.missingKeywords.map((k) => k.toLowerCase())).toContain("snowflake");
  });

  it("matches multi-word phrases and skill aliases/synonyms across JD and resume", () => {
    const resume = makeStrongResume();
    resume.sections[2]!.skills![0]!.items =
      "Postgres, React.js, K8s, Power BI, Stakeholder Management";
    const jd =
      "Looking for experience with PostgreSQL, React, Kubernetes, Power BI, Stakeholder Management, and Machine Learning.";
    const res = runFreeAtsAudit(resume, jd, 1);

    expect(res.jdMatch).not.toBeNull();
    const matchedLower = res.jdMatch!.matchedKeywords.map((k) => k.toLowerCase());
    const missingLower = res.jdMatch!.missingKeywords.map((k) => k.toLowerCase());
    expect(matchedLower).toContain("postgresql");
    expect(matchedLower).toContain("react");
    expect(matchedLower).toContain("kubernetes");
    expect(matchedLower).toContain("power bi");
    expect(matchedLower).toContain("stakeholder management");
    expect(missingLower).toContain("machine learning");
  });

  it("detects weak passive phrases, overly long bullets, and repeated opening verbs", () => {
    const resume = makeStrongResume();
    resume.sections[0]!.items![0]!.description =
      "• Responsible for reporting weekly metrics across regional finance teams.\n" +
      "• Worked on customer onboarding workflows for enterprise clients.\n" +
      "• Managed quarterly executive reporting packages and managed weekly cross-functional alignment sessions with engineering, design, legal, operations, finance, compliance, and regional sales teams to coordinate complex multi-region product launches across fourteen global enterprise markets every single quarter.\n" +
      "• Managed sprint ceremonies for two scrum squads.\n" +
      "• Managed vendor invoices and procurement tracking.";
    const res = runFreeAtsAudit(resume);

    expect(res.weakPhraseHits).toContain("responsible for");
    expect(res.weakPhraseHits).toContain("worked on");
    expect(res.checks.some((c) => c.id === "verbs" && c.severity === "warn")).toBe(true);
    expect(res.bulletDiagnostics.some((d) => d.kind === "weak_phrase" && d.matchedPhrase === "responsible for")).toBe(true);
    expect(res.bulletDiagnostics.some((d) => d.kind === "too_long")).toBe(true);
    expect(res.bulletDiagnostics.some((d) => d.kind === "repeated_verb")).toBe(true);
  });

  it("replaces a weak phrase in-place on the targeted bullet only", () => {
    const desc =
      "• Responsible for reporting weekly metrics.\n• Worked on customer onboarding tasks.";
    const updated = replaceWeakPhraseInDescription(desc, 0, "responsible for", "Owned");
    expect(updated).toBe(
      "• Owned reporting weekly metrics.\n• Worked on customer onboarding tasks.",
    );
  });

  it("flags out-of-order experience chronology and produces a plain-text ATS preview", () => {
    const resume = makeStrongResume();
    resume.sections[0]!.items!.push({
      id: "i2",
      role: "Business Analyst",
      org: "OlderCo",
      location: "Pune",
      startDate: "2024-01",
      endDate: "2024-12",
      present: false,
      visible: true,
      description: "• Automated 10 monthly KPI packs.",
    });
    const res = runFreeAtsAudit(resume);
    expect(res.checks.some((c) => c.id === "chronology" && c.severity === "warn")).toBe(true);
    expect(res.atsPlainText).toContain("Aarav Sharma");
    expect(res.atsPlainText).toContain("EXPERIENCE");
    expect(res.atsPlainText).toContain("Senior Business Analyst | FinStack");
  });
});
