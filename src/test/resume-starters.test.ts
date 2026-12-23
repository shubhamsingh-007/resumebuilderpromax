import { describe, expect, it } from "vitest";

import { docxXmlToText, importedToContent } from "@/lib/resume-import";
import {
  ADD_CONTENT_OPTIONS,
  blankPersonal,
  buildSection,
  deleteResumeFromList,
  isEmptyResume,
  isUntouchedBlank,
  johnDoeContent,
} from "@/lib/resume-starters";

const option = (id: string) => {
  const found = ADD_CONTENT_OPTIONS.find((o) => o.id === id);
  if (!found) throw new Error(id);
  return found;
};

describe("add content options", () => {
  it("offers the fifteen sections in the owner's order", () => {
    expect(ADD_CONTENT_OPTIONS.map((o) => o.title)).toEqual([
      "Summary",
      "Education",
      "Professional Experience",
      "Skills",
      "Languages",
      "Certificates",
      "Interests",
      "Projects",
      "Courses",
      "Awards",
      "Organisations",
      "Publications",
      "References",
      "Declaration",
      "Custom",
    ]);
  });

  it("builds a text section, a list section and an entry section", () => {
    expect(buildSection(option("summary"), "1")).toMatchObject({
      type: "summary",
      summaryText: "",
      title: "Summary",
    });
    expect(buildSection(option("languages"), "1")).toMatchObject({
      type: "skills",
      kind: "languages",
      title: "Languages",
      skills: [{ group: "Languages", items: "" }],
    });
    const awards = buildSection(option("awards"), "1");
    expect(awards.type).toBe("awards");
    expect(awards.items).toHaveLength(1);
  });
});

describe("blank resume", () => {
  it("allows deleting every resume, including the last, leaving only the start-screen placeholder", () => {
    const placeholder = () => ({ id: "resume-new", personal: blankPersonal(), sections: [] });
    const first = { ...placeholder(), id: "first", started: true };
    const second = { ...placeholder(), id: "second", started: true };
    const afterFirst = deleteResumeFromList([first, second], "first", placeholder);
    expect(afterFirst).toEqual([second]);
    const afterLast = deleteResumeFromList(afterFirst, "second", placeholder);
    expect(afterLast.map((r) => r.id)).toEqual(["resume-new"]);
    expect(isUntouchedBlank(afterLast[0]!)).toBe(true);
  });

  it("a resume made from a template has only the title block and stays the person's own", () => {
    const placeholder = { personal: blankPersonal(), sections: [] };
    expect(isUntouchedBlank(placeholder)).toBe(true);
    expect(isUntouchedBlank({ ...placeholder, started: true })).toBe(false);
    expect(
      isUntouchedBlank({ personal: { ...blankPersonal(), fullName: "A" }, sections: [] }),
    ).toBe(false);
    expect(isUntouchedBlank({ personal: blankPersonal(), sections: [{}] })).toBe(false);
  });

  it("import only fills a resume that holds nothing the person wrote", () => {
    expect(
      isEmptyResume({
        started: true,
        personal: { ...blankPersonal(), photo: "data:x" },
        sections: [],
      }),
    ).toBe(true);
    expect(
      isEmptyResume({
        started: true,
        personal: { ...blankPersonal(), email: "a@b.c" },
        sections: [],
      }),
    ).toBe(false);
    expect(isEmptyResume({ started: true, personal: blankPersonal(), sections: [{}] })).toBe(false);
  });

  it("template previews are filled with John Doe", () => {
    const sample = johnDoeContent();
    expect(sample.personal.fullName).toBe("John Doe");
    expect(sample.sections.length).toBeGreaterThan(3);
  });
});

describe("resume import", () => {
  it("reads Word paragraphs as lines and ignores markup", () => {
    const xml =
      '<w:body><w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>Jane </w:t></w:r><w:r><w:t xml:space="preserve">Roe &amp; Co</w:t></w:r></w:p>' +
      "<w:p></w:p><w:p><w:r><w:t>Engineer</w:t><w:tab/><w:t>2020</w:t></w:r></w:p></w:body>";
    expect(docxXmlToText(xml)).toBe("Jane Roe & Co\nEngineer\t2020");
  });

  it("turns the reading of a file into personal details and sections", () => {
    const entry = {
      heading: "",
      subheading: "",
      location: "",
      startDate: "",
      endDate: "",
      current: false,
      description: "",
    };
    const { personal, sections } = importedToContent(
      {
        fullName: " Jane Roe ",
        title: "Engineer",
        email: "jane@example.com",
        phone: "",
        location: "",
        linkedin: "",
        website: "",
        summary: "Builds things.",
        sections: [
          {
            kind: "experience",
            title: "Work",
            groups: [],
            entries: [
              {
                ...entry,
                heading: "Engineer",
                subheading: "Acme",
                startDate: "2020-3",
                endDate: "2022-13",
                current: true,
                description: "• Did X",
              },
              entry,
            ],
          },
          {
            kind: "languages",
            title: "Languages",
            entries: [
              { ...entry, heading: "English" },
              { ...entry, heading: "French" },
            ],
            groups: [],
          },
          {
            kind: "hobbies",
            title: "Hobbies",
            groups: [],
            entries: [{ ...entry, heading: "Chess" }],
          },
          { kind: "awards", title: "Awards", groups: [], entries: [] },
        ],
      },
      "t",
    );
    expect(personal.fullName).toBe("Jane Roe");
    expect(sections.map((s) => [s.type, s.kind, s.title])).toEqual([
      ["summary", "summary", "Summary"],
      ["experience", "experience", "Work"],
      ["skills", "languages", "Languages"],
      ["custom", "custom", "Hobbies"],
    ]);
    expect(sections[1]?.items).toEqual([
      expect.objectContaining({
        role: "Engineer",
        org: "Acme",
        startDate: "2020-03",
        endDate: "",
        present: true,
      }),
    ]);
    expect(sections[2]?.skills?.[0]?.items).toBe("English, French");
  });

  it("survives an unreadable answer", () => {
    expect(importedToContent(null, "t").sections).toEqual([]);
  });
});
