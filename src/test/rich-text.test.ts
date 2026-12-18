import { describe, expect, it } from "vitest";
import { domToMarkdown, markdownToHtml, parseInlineMarks, runsToMarkdown } from "@/lib/rich-text";

const fromHtml = (html: string) => {
  const el = document.createElement("div");
  el.innerHTML = html;
  return domToMarkdown(el);
};

describe("resume text formatting", () => {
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
