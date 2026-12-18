// Inline formatting for resume text. Text is stored with light markers
// (**bold**, *italic*, ***both***, <u>underline</u>); the editor shows formatting, not markers.

export type TextRun = { text: string; bold: boolean; italic: boolean; underline?: boolean };

const MARK_PATTERN = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*)/g;

export function parseInlineMarks(text: string): TextRun[] {
  if (text.includes("<u>")) {
    return text.split(/(<u>[\s\S]*?<\/u>)/g).flatMap((part) => {
      if (part.startsWith("<u>") && part.endsWith("</u>")) {
        return parseInlineMarks(part.slice(3, -4)).map((run) => ({ ...run, underline: true }));
      }
      return parsePlainMarks(part);
    });
  }
  return parsePlainMarks(text);
}

function parsePlainMarks(text: string): TextRun[] {
  const runs: TextRun[] = [];
  for (const token of text.split(MARK_PATTERN)) {
    if (token === "") continue;
    if (token.startsWith("***") && token.endsWith("***") && token.length > 6) {
      runs.push({ text: token.slice(3, -3), bold: true, italic: true });
    } else if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      runs.push({ text: token.slice(2, -2), bold: true, italic: false });
    } else if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      runs.push({ text: token.slice(1, -1), bold: false, italic: true });
    } else {
      runs.push({ text: token, bold: false, italic: false });
    }
  }
  return runs;
}

function markerFor(run: TextRun): string {
  if (run.bold && run.italic) return "***";
  if (run.bold) return "**";
  if (run.italic) return "*";
  return "";
}

export function runsToMarkdown(runs: TextRun[]): string {
  const merged: TextRun[] = [];
  for (const run of runs) {
    if (run.text === "") continue;
    const last = merged[merged.length - 1];
    if (last && last.bold === run.bold && last.italic === run.italic && !!last.underline === !!run.underline) last.text += run.text;
    else merged.push({ ...run });
  }
  let out = "";
  for (const run of merged) {
    const marker = markerFor(run);
    if (!marker && !run.underline) {
      out += run.text;
      continue;
    }
    // Markers never span a line break and never wrap surrounding spaces.
    out += run.text
      .split("\n")
      .map((line) => {
        const core = line.trim();
        if (core === "") return line;
        const lead = line.slice(0, line.length - line.trimStart().length);
        const tail = line.slice(line.trimEnd().length);
        const formatted = `${marker}${core}${marker}`;
        return `${lead}${run.underline ? `<u>${formatted}</u>` : formatted}${tail}`;
      })
      .join("\n");
  }
  return out;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function markdownToHtml(text: string): string {
  let html = "";
  for (const run of parseInlineMarks(text)) {
    let piece = escapeHtml(run.text).replace(/\n/g, "<br>");
    if (run.italic) piece = `<i>${piece}</i>`;
    if (run.bold) piece = `<b>${piece}</b>`;
    if (run.underline) piece = `<u>${piece}</u>`;
    html += piece;
  }
  // A trailing line break needs a second one to show as an empty last line.
  if (text.endsWith("\n")) html += "<br>";
  return html;
}

const BLOCK_TAGS = new Set(["DIV", "P", "LI"]);

function isBold(el: HTMLElement): boolean {
  if (el.tagName === "B" || el.tagName === "STRONG") return true;
  const weight = el.style.fontWeight;
  return weight === "bold" || Number(weight) >= 600;
}

function isItalic(el: HTMLElement): boolean {
  return el.tagName === "I" || el.tagName === "EM" || el.style.fontStyle === "italic";
}

function isUnderline(el: HTMLElement): boolean {
  return el.tagName === "U" || /\bunderline\b/.test(`${el.style.textDecoration} ${el.style.textDecorationLine}`);
}

export function domToRuns(root: Node): TextRun[] {
  const runs: TextRun[] = [];
  const endsWithBreak = () => {
    const last = runs[runs.length - 1];
    return !last || last.text.endsWith("\n");
  };
  const walk = (node: Node, bold: boolean, italic: boolean, underline: boolean) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = (child.textContent ?? "").replace(/\u00a0/g, " ");
        if (text) runs.push({ text, bold, italic, underline });
        return;
      }
      if (!(child instanceof HTMLElement)) return;
      if (child.tagName === "BR") {
        runs.push({ text: "\n", bold: false, italic: false });
        return;
      }
      const block = BLOCK_TAGS.has(child.tagName);
      if (block && !endsWithBreak()) runs.push({ text: "\n", bold: false, italic: false });
      walk(child, bold || isBold(child), italic || isItalic(child), underline || isUnderline(child));
    });
  };
  walk(root, false, false, false);
  return runs;
}

/** Editor contents as stored text; the browser's trailing placeholder break is dropped. */
export function domToMarkdown(root: Node): string {
  const text = runsToMarkdown(domToRuns(root));
  return text.endsWith("\n") ? text.slice(0, -1) : text;
}
