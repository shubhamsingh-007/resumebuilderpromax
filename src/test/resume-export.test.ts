import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";

import { buildResumeFileName, generateResumeDocxBytes } from "@/lib/resume-docx";
import { renderResumePdfServer } from "@/lib/resume-pdf.server";

const sampleResume = {
  id: "test-1",
  name: "Senior BA Resume",
  personal: {
    fullName: "Shubham Singh",
    title: "Senior Business Analyst",
    email: "shubham@example.com",
    phone: "+91 98765 43210",
    location: "Gurugram, India",
    linkedin: "https://linkedin.com/in/shubham",
  },
  customize: {
    document: { paperSize: "A4", dateFormat: "MMM YYYY" },
    font: { body: "Inter" },
    colors: { primary: "#18152B" },
    headings: { capitalization: "uppercase", centered: false },
    entries: {
      structure: "full",
      datePos: "right",
      subtitleStyle: "italic",
      dateStyle: "regular",
      locationStyle: "bold-italic",
      indentBody: true,
      listStyle: "hyphen",
      dateLocationOrder: "date-location",
      separator: " | ",
    },
  },
  sections: [
    {
      id: "sec-summary",
      type: "summary",
      title: "Summary",
      visible: true,
      summaryText: "Experienced **Senior BA** driving MedTech platforms.",
    },
    {
      id: "sec-exp",
      type: "experience",
      title: "Work Experience",
      visible: true,
      items: [
        {
          id: "exp-1",
          role: "Business Analyst",
          org: "Cognizant Technology Solutions",
          startDate: "2023-09",
          endDate: "",
          present: true,
          location: "Gurugram",
          description: "- Led **EMA & MHRA** compliance releases.\n- Coordinated 25+ team members.",
        },
      ],
    },
    {
      id: "sec-skills",
      type: "skills",
      title: "Skills",
      visible: true,
      skills: [
        {
          id: "sk-1",
          group: "Product & Agile",
          items: "Roadmap Prioritization, Jira, SQL",
        },
      ],
    },
  ],
};

describe("resume-docx export", () => {
  it("builds clean sanitized filenames", () => {
    expect(buildResumeFileName("Shubham Singh", "BA Resume", "pdf")).toBe("Shubham_Singh_Resume.pdf");
    expect(buildResumeFileName("", "Senior BA / PM", "docx")).toBe("Senior_BA_PM_Resume.docx");
    expect(buildResumeFileName("", "My Resume", "docx")).toBe("My_Resume.docx");
    expect(buildResumeFileName("", "", "docx")).toBe("Resume.docx");
  });

  it("generates a valid OOXML .docx archive with resume content and formatting", () => {
    const bytes = generateResumeDocxBytes(sampleResume);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBeGreaterThan(1000);

    // Verify ZIP signature ("PK")
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);

    const files = unzipSync(bytes);
    expect(files["[Content_Types].xml"]).toBeDefined();
    expect(files["_rels/.rels"]).toBeDefined();
    expect(files["word/document.xml"]).toBeDefined();
    expect(files["word/styles.xml"]).toBeDefined();

    const docXml = strFromU8(files["word/document.xml"]!);
    expect(docXml).toContain("Shubham Singh");
    expect(docXml).toContain("Senior Business Analyst");
    expect(docXml).toContain("WORK EXPERIENCE");
    expect(docXml).toContain("Cognizant Technology Solutions");
    expect(docXml).toContain("EMA &amp; MHRA");
    expect(docXml).toContain("Sep 2023");
    expect(docXml).toContain("Present");
    // Hyphen list style + bold-italic runs should be reflected in OOXML
    expect(docXml).toContain("– ");
    expect(docXml).toContain("<w:b/><w:i/>");
  });
});

describe("resume-pdf.server fallback", () => {
  it("falls back cleanly to native print when no PDF renderer env vars are set", async () => {
    const prevCfAcc = process.env["CLOUDFLARE_ACCOUNT_ID"];
    const prevCfTok = process.env["CLOUDFLARE_API_TOKEN"];
    const prevUrl = process.env["PDF_RENDERER_URL"];
    delete process.env["CLOUDFLARE_ACCOUNT_ID"];
    delete process.env["CLOUDFLARE_API_TOKEN"];
    delete process.env["PDF_RENDERER_URL"];

    try {
      const res = await renderResumePdfServer({
        html: "<!DOCTYPE html><html><body>Hello</body></html>",
        paperSize: "A4",
        fileName: "Shubham_Singh_Resume.pdf",
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.fallback).toBe("print");
      }
    } finally {
      if (prevCfAcc !== undefined) process.env["CLOUDFLARE_ACCOUNT_ID"] = prevCfAcc;
      if (prevCfTok !== undefined) process.env["CLOUDFLARE_API_TOKEN"] = prevCfTok;
      if (prevUrl !== undefined) process.env["PDF_RENDERER_URL"] = prevUrl;
    }
  });
});
