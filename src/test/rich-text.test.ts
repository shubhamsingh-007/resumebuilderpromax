import { describe, expect, it } from "vitest";
import {
  domToMarkdown,
  markdownToHtml,
  parseInlineMarks,
  runsToMarkdown,
  safeLink,
  textParagraphs,
  toSafeContactHref,
} from "@/lib/rich-text";

const fromHtml = (html: string) => {
  const el = document.createElement("div");
  el.innerHTML = html;
  return domToMarkdown(el);
};

describe("resume text formatting", () => {
  it.each(["left", "center", "right", "justify"])(
    "preserves %s paragraph alignment through reload",
    (align) => {
      const stored = fromHtml(
        `<div style="text-align:${align}"><b>First</b> paragraph</div><div>Second</div>`,
      );
      const restored = document.createElement("div");
      restored.innerHTML = markdownToHtml(stored);
      const paragraphs = textParagraphs(parseInlineMarks(domToMarkdown(restored)));
      expect(paragraphs[0]?.align).toBe(align);
      expect(paragraphs[0]?.runs.map((r) => r.text).join("")).toBe("First paragraph");
      expect(paragraphs[1]?.align).toBe("left");
    },
  );

  it("preserves and edits links without losing text formatting", () => {
    const stored = fromHtml('<a href="https://example.com"><b>Portfolio</b></a> plain');
    expect(parseInlineMarks(stored)[0]).toMatchObject({
      text: "Portfolio",
      bold: true,
      href: "https://example.com/",
    });
    const restored = document.createElement("div");
    restored.innerHTML = markdownToHtml(stored);
    restored.querySelector("a")!.href = "https://example.org/new";
    expect(parseInlineMarks(domToMarkdown(restored))[0]?.href).toBe("https://example.org/new");
  });

  it("rejects unsafe link destinations and escapes imported text", () => {
    expect(safeLink("javascript:alert(1)")).toBeNull();
    expect(safeLink("data:text/html,hello")).toBeNull();
    expect(safeLink("mailto:person@example.com")).toBe("mailto:person@example.com");
    const html = markdownToHtml(
      runsToMarkdown([
        {
          text: "<img src=x onerror=alert(1)>",
          bold: false,
          italic: false,
          href: "https://example.com",
        },
      ]),
    );
    expect(html).not.toContain("<img");
  });
  it("stores selected underlined text and preserves it through reload with bold and italic", () => {
    const text = "Led <u>***12 releases***</u> successfully";
    expect(fromHtml("Led <u><b><i>12 releases</i></b></u> successfully")).toBe(text);
    expect(fromHtml(markdownToHtml(text))).toBe(text);
    expect(parseInlineMarks(text)[1]).toEqual({
      text: "12 releases",
      bold: true,
      italic: true,
      underline: true,
    });
  });

  it("keeps underline on for typed text until toggled off", () => {
    expect(
      fromHtml('<u>first<span style="text-decoration-line: underline"> next</span></u> plain'),
    ).toBe("<u>first next</u> plain");
    expect(fromHtml('<span style="text-decoration: underline">typed</span>')).toBe("<u>typed</u>");
  });

  it("reads bold, italic and bold-italic markers", () => {
    expect(parseInlineMarks("a **b** *c* ***d***")).toEqual([
      { text: "a ", bold: false, italic: false },
      { text: "b", bold: true, italic: false },
      { text: " ", bold: false, italic: false },
      { text: "c", bold: false, italic: true },
      { text: " ", bold: false, italic: false },
      { text: "d", bold: true, italic: true },
    ]);
  });

  it("stores formatted editor text with markers and keeps plain text untouched", () => {
    expect(fromHtml("Led <b>12 releases</b> for <i>EMA</i>")).toBe("Led **12 releases** for *EMA*");
    expect(fromHtml("plain text")).toBe("plain text");
  });

  it("keeps markers inside each line and outside surrounding spaces", () => {
    expect(fromHtml("<b>one <br>two</b> three")).toBe("**one** \n**two** three");
  });

  it("survives a round trip through the editor", () => {
    const text = "• Grew revenue **13x** in *10 months*\n• Led ***90+ people***\n";
    expect(fromHtml(markdownToHtml(text))).toBe(text);
  });

  it("merges neighbouring pieces with the same style", () => {
    expect(
      runsToMarkdown([
        { text: "zero ", bold: true, italic: false },
        { text: "findings", bold: true, italic: false },
      ]),
    ).toBe("**zero findings**");
  });
});

describe("toSafeContactHref", () => {
  it("normalizes safe web, email, and phone contact links", () => {
    expect(toSafeContactHref("example.com", "url")).toBe("https://example.com/");
    expect(toSafeContactHref("https://example.com", "url")).toBe("https://example.com/");
    expect(toSafeContactHref("alex@example.com", "email")).toBe("mailto:alex@example.com");
    expect(toSafeContactHref("+1 555-0100", "phone")).toBe("tel:+1 555-0100");
  });

  it("rejects javascript:, data:, and malformed contact links", () => {
    expect(toSafeContactHref("javascript:alert(1)", "url")).toBe("");
    expect(toSafeContactHref("data:text/html,<script>alert(1)</script>", "url")).toBe("");
    expect(toSafeContactHref("http:javascript:alert(1)", "url")).toBe("");
    expect(toSafeContactHref("alex@example.com\nBcc:evil@example.com", "email")).toBe("");
  });
});
