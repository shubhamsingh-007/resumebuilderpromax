import { describe, expect, it } from "vitest";

import {
  docxXmlToText,
  extractDocxHyperlinks,
  reconstructPdfPageLines,
  type PdfTextItemLike,
} from "@/lib/resume-import";
import { isLocalParseWeak, parseResumeTextLocally } from "@/lib/resume-local-parser";

describe("Phase A: upgraded local resume parsing", () => {
  it("reads two-column PDF layouts left-to-right per column without interleaving lines", () => {
    const items: PdfTextItemLike[] = [
      // Full-width top header
      { str: "PRIYA NAIR", x: 40, y: 780, width: 120 },
      { str: "priya.nair@example.com | +91 98111 22334", x: 40, y: 760, width: 240 },
      // Left sidebar column (x ~ 40, width < 140)
      { str: "SKILLS", x: 40, y: 660, width: 50 },
      { str: "SQL, Python, Power BI", x: 40, y: 640, width: 110 },
      { str: "EDUCATION", x: 40, y: 600, width: 70 },
      { str: "B.Tech, IIT Delhi", x: 40, y: 580, width: 90 },
      { str: "2016 - 2020", x: 40, y: 560, width: 70 },
      // Right main column (x ~ 240)
      { str: "EXPERIENCE", x: 240, y: 660, width: 80 },
      { str: "Senior Analyst | FinEdge", x: 240, y: 640, width: 140 },
      { str: "Jan 2022 - Present", x: 240, y: 620, width: 100 },
      { str: "• Automated 15 KPI reports", x: 240, y: 600, width: 150 },
      { str: "• Reduced close time by 40%", x: 240, y: 580, width: 150 },
    ];

    const lines = reconstructPdfPageLines(items, 595);
    const parsed = parseResumeTextLocally(lines.join("\n"));

    expect(parsed.fullName).toBe("PRIYA NAIR");
    expect(parsed.email).toBe("priya.nair@example.com");
    expect(parsed.sections.map((s) => s.kind)).toEqual(["skills", "education", "experience"]);
    const exp = parsed.sections.find((s) => s.kind === "experience");
    expect(exp?.entries).toHaveLength(1);
    expect(exp?.entries[0]?.description).toContain("Automated 15 KPI reports");
  });

  it("preserves embedded DOCX hyperlinks from word/_rels/document.xml.rels", () => {
    const relsXml = `
      <Relationships>
        <Relationship Id="rId4" Target="https://linkedin.com/in/rohan-mehta" TargetMode="External"/>
        <Relationship Id="rId5" Target="https://github.com/rohanmehta" TargetMode="External"/>
      </Relationships>
    `;
    const docXml = `
      <w:body>
        <w:p><w:r><w:t>Rohan Mehta</w:t></w:r></w:p>
        <w:p>
          <w:r><w:t>rohan@example.com | </w:t></w:r>
          <w:hyperlink r:id="rId4"><w:r><w:t>LinkedIn</w:t></w:r></w:hyperlink>
          <w:r><w:t> | </w:t></w:r>
          <w:hyperlink r:id="rId5"><w:r><w:t>GitHub</w:t></w:r></w:hyperlink>
        </w:p>
      </w:body>
    `;

    const relsMap = extractDocxHyperlinks(relsXml);
    const text = docxXmlToText(docXml, relsMap);
    const parsed = parseResumeTextLocally(text);

    expect(parsed.fullName).toBe("Rohan Mehta");
    expect(parsed.linkedin).toBe("https://linkedin.com/in/rohan-mehta");
    expect(parsed.website).toBe("https://github.com/rohanmehta");
  });

  it("merges wrapped multi-line bullets and keeps Education CGPA lines attached", () => {
    const sample = `
Ananya Verma
Product Manager
ananya@example.com | +91 98765 00001 | Bengaluru

EXPERIENCE
PayWave | Product Manager | Jun '22 – Present
• Led UPI checkout redesign across 2M monthly users
and increased payment conversion by 14%
• Partnered with risk engineering to launch automated fraud alerts
reducing chargebacks by 22%.

EDUCATION
B.Tech Computer Science, NIT Trichy | 2018 – 2022
CGPA: 8.9/10
Relevant Coursework: Distributed Systems, DBMS

CERTIFICATIONS
AWS Solutions Architect Associate | May 2024
`;

    const parsed = parseResumeTextLocally(sample);
    const exp = parsed.sections.find((s) => s.kind === "experience");
    expect(exp?.entries).toHaveLength(1);
    expect(exp?.entries[0]?.startDate).toBe("2022-06");
    expect(exp?.entries[0]?.current).toBe(true);
    expect(exp?.entries[0]?.description).toContain(
      "Led UPI checkout redesign across 2M monthly users and increased payment conversion by 14%",
    );
    expect(exp?.entries[0]?.description).toContain(
      "launch automated fraud alerts reducing chargebacks by 22%.",
    );

    const edu = parsed.sections.find((s) => s.kind === "education");
    expect(edu?.entries).toHaveLength(1);
    expect(edu?.entries[0]?.description).toContain("CGPA: 8.9/10");

    const certs = parsed.sections.find((s) => s.kind === "certifications");
    expect(certs?.entries).toHaveLength(1);
    expect(certs?.entries[0]?.startDate).toBe("2024-05");
  });

  it("detects mangled parses with giant unsplit blobs as weak", () => {
    const giantText = "EXPERIENCE\nEngineer | Corp | 2021 - 2024\n• " + "word ".repeat(450);
    const parsed = parseResumeTextLocally(giantText);
    expect(isLocalParseWeak(parsed)).toBe(true);
  });
});
