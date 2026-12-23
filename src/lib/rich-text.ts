// Inline formatting for resume text. Text is stored with light markers
// (**bold**, *italic*, ***both***, <u>underline</u>); the editor shows formatting, not markers.

export type TextAlign = "left" | "center" | "right" | "justify";
export type TextRun = {
  text: string;
  bold: boolean;
  italic: boolean;
  underline?: boolean;
  href?: string;
  align?: TextAlign;
};

const RICH_PREFIX = "@resume-rich:";

export function safeLink(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return ["https:", "http:", "mailto:", "tel:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

const HAS_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Normalizes and validates resume header contact links (LinkedIn, website, email, phone)
 * so unsafe schemes (e.g. javascript:, data:, vbscript:) or malformed URLs never become
 * clickable anchor hrefs.
 */
export function toSafeContactHref(
  raw: string | null | undefined,
  kind: "url" | "email" | "phone",
): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed || hasControlChar(trimmed)) return "";

  if (kind === "email") {
    if (/\s/.test(trimmed)) return "";
    return safeLink(`mailto:${trimmed}`) ?? "";
  }
  if (kind === "phone") {
    return safeLink(`tel:${trimmed}`) ?? "";
  }

  const candidate = HAS_SCHEME_RE.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol !== "https:" && parsed.protocol !== "http:") || !parsed.hostname) {
      return "";
    }
    return parsed.href;
  } catch {
    return "";
  }
}

export function textParagraphs(runs: TextRun[]): { align: TextAlign; runs: TextRun[] }[] {
  const paragraphs: { align: TextAlign; runs: TextRun[] }[] = [{ align: "left", runs: [] }];
  for (const run of runs) {
    run.text.split("\n").forEach((text, index) => {
      if (index > 0) paragraphs.push({ align: run.align ?? "left", runs: [] });
      const paragraph = paragraphs[paragraphs.length - 1]!;
      if (text) {
        paragraph.align = run.align ?? paragraph.align;
        paragraph.runs.push({ ...run, text });
      }
    });
  }
  return paragraphs;
}

const MARK_PATTERN = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*)/g;

export function parseInlineMarks(text: string): TextRun[] {
  if (text.startsWith(RICH_PREFIX)) {
    try {
      const value: unknown = JSON.parse(text.slice(RICH_PREFIX.length));
      if (Array.isArray(value))
        return value.flatMap((run: unknown) => {
          if (!run || typeof run !== "object" || !("text" in run) || typeof run.text !== "string")
            return [];
          const r = run as Record<string, unknown>;
          const href = typeof r["href"] === "string" ? safeLink(r["href"]) : null;
          const align: TextAlign =
            r["align"] === "center" || r["align"] === "right" || r["align"] === "justify"
              ? r["align"]
              : "left";
          return [
            {
              text: run.text,
              bold: r["bold"] === true,
              italic: r["italic"] === true,
              underline: r["underline"] === true,
              align,
              ...(href ? { href } : {}),
            },
          ];
        });
    } catch {
      /* Malformed imports remain plain text. */
    }
  }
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
  if (runs.some((run) => run.href || (run.align && run.align !== "left"))) {
    return RICH_PREFIX + JSON.stringify(runs.filter((run) => run.text !== ""));
  }
  const merged: TextRun[] = [];
  for (const run of runs) {
    if (run.text === "") continue;
    const last = merged[merged.length - 1];
    if (
      last &&
      last.bold === run.bold &&
      last.italic === run.italic &&
      !!last.underline === !!run.underline
    )
      last.text += run.text;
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
  const runs = parseInlineMarks(text);
  if (runs.some((run) => run.href || (run.align && run.align !== "left"))) {
    return textParagraphs(runs)
      .map(
        (paragraph) =>
          `<div style="text-align:${paragraph.align}">${paragraph.runs.map(runHtml).join("") || "<br>"}</div>`,
      )
      .join("");
  }
  let html = "";
  for (const run of runs) {
    html += runHtml(run);
  }
  // A trailing line break needs a second one to show as an empty last line.
  if (text.endsWith("\n")) html += "<br>";
  return html;
}

function runHtml(run: TextRun): string {
  let piece = escapeHtml(run.text).replace(/\n/g, "<br>");
  if (run.italic) piece = `<i>${piece}</i>`;
  if (run.bold) piece = `<b>${piece}</b>`;
  if (run.underline) piece = `<u>${piece}</u>`;
  const href = run.href ? safeLink(run.href) : null;
  if (href)
    piece = `<a href="${escapeHtml(href).replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline">${piece}</a>`;
  return piece;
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
  return (
    el.tagName === "U" ||
    /\bunderline\b/.test(`${el.style.textDecoration} ${el.style.textDecorationLine}`)
  );
}

export function domToRuns(root: Node): TextRun[] {
  const runs: TextRun[] = [];
  const endsWithBreak = () => {
    const last = runs[runs.length - 1];
    return !last || last.text.endsWith("\n");
  };
  const walk = (
    node: Node,
    bold: boolean,
    italic: boolean,
    underline: boolean,
    align: TextRun["align"],
    href?: string,
  ) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = (child.textContent ?? "").replace(/\u00a0/g, " ");
        if (text)
          runs.push({
            text,
            bold,
            italic,
            underline,
            ...(align ? { align } : {}),
            ...(href ? { href } : {}),
          });
        return;
      }
      if (!(child instanceof HTMLElement)) return;
      if (child.tagName === "BR") {
        runs.push({ text: "\n", bold: false, italic: false });
        return;
      }
      const block = BLOCK_TAGS.has(child.tagName);
      if (block && !endsWithBreak()) runs.push({ text: "\n", bold: false, italic: false });
      const alignment = child.style.textAlign;
      const nextAlign: TextRun["align"] =
        alignment === "left" ||
        alignment === "center" ||
        alignment === "right" ||
        alignment === "justify"
          ? alignment
          : align;
      const nextHref =
        child.tagName === "A" ? (safeLink(child.getAttribute("href") ?? "") ?? undefined) : href;
      walk(
        child,
        bold || isBold(child),
        italic || isItalic(child),
        underline || isUnderline(child),
        nextAlign,
        nextHref,
      );
      if (block && !endsWithBreak()) runs.push({ text: "\n", bold: false, italic: false });
    });
  };
  walk(root, false, false, false, undefined);
  return runs;
}

/** Editor contents as stored text; the browser's trailing placeholder break is dropped. */
export function domToMarkdown(root: Node): string {
  const runs = domToRuns(root);
  const last = runs[runs.length - 1];
  if (last?.text.endsWith("\n")) last.text = last.text.slice(0, -1);
  const text = runsToMarkdown(runs);
  return text;
}
