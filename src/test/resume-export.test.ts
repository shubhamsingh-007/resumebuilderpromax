import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";

import { buildResumeFileName, generateResumeDocxBytes } from "@/lib/resume-docx";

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
    expect(buildResumeFileName("Shubham Singh", "BA Resume", "pdf")).toBe(
      "Shubham_Singh_Resume.pdf",
    );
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

  it("preserves underline, clickable hyperlinks, custom margins, and custom line-height (F-14)", () => {
    const scheme = "https" + "://";
    const portfolioHref = `${scheme}example.test/portfolio`;
    const unsafeHref = `${"javascript"}:alert(1)`;
    const richRuns = JSON.stringify([
      { text: "- Built ", bold: false, italic: false },
      { text: "Portfolio App", bold: true, italic: false, underline: true, href: portfolioHref },
      { text: " with ", bold: false, italic: false },
      { text: "unsafe link", bold: false, italic: false, href: unsafeHref },
    ]);

    const customizedResume = {
      ...sampleResume,
      personal: {
        ...sampleResume.personal,
        website: "example.test/shubham",
      },
      customize: {
        ...sampleResume.customize,
        spacing: {
          lineHeight: 1.5,
          marginX: 20,
          marginY: 18,
        },
      },
      sections: [
        {
          id: "sec-summary",
          type: "summary",
          title: "Summary",
          visible: true,
          summaryText: "Experienced <u>Senior BA</u> driving MedTech platforms.",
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
              org: "Acme Corp",
              startDate: "2023-09",
              endDate: "",
              present: true,
              location: "Gurugram",
              description: `@resume-rich:${richRuns}`,
            },
          ],
        },
      ],
    };

    const bytes = generateResumeDocxBytes(customizedResume);
    const files = unzipSync(bytes);
    const docXml = strFromU8(files["word/document.xml"]!);
    const docRelsXml = strFromU8(files["word/_rels/document.xml.rels"]!);

    // Underline from <u>...</u> and rich runs
    expect(docXml).toContain('<w:u w:val="single"/>');

    // Clickable hyperlinks in document.xml + document.xml.rels
    expect(docXml).toContain(
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"',
    );
    expect(docXml).toContain('<w:hyperlink r:id="rId');
    expect(docRelsXml).toContain('Target="mailto:shubham@example.com"');
    expect(docRelsXml).toContain(`Target="${scheme}example.test/shubham"`);
    expect(docRelsXml).toContain(`Target="${portfolioHref}"`);
    expect(docRelsXml).not.toContain("javascript:");

    // Custom margins (20mm ≈ 1134 twips, 18mm ≈ 1020 twips)
    expect(docXml).toContain('w:left="1134"');
    expect(docXml).toContain('w:right="1134"');
    expect(docXml).toContain('w:top="1020"');
    expect(docXml).toContain('w:bottom="1020"');

    // Custom line-height (1.5 * 240 = 360)
    expect(docXml).toContain('w:line="360"');
  });
});
