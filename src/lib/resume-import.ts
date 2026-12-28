// Importing an existing resume: read the text out of a PDF or Word file in the
// browser, then turn the local or AI structured reading of it into resume content.
import { blankPersonal, type StarterEntry, type StarterSection } from "./resume-starters";

export const IMPORT_ACCEPT =
  ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Shorter text than this means the file had nothing readable, such as a scanned page. */
export const IMPORT_MIN_TEXT_CHARS = 40;

export class ResumeImportError extends Error {}

const XML_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeXml(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (whole, code: string) => {
    if (code.startsWith("#x") || code.startsWith("#X"))
      return String.fromCodePoint(parseInt(code.slice(2), 16));
    if (code.startsWith("#")) return String.fromCodePoint(parseInt(code.slice(1), 10));
    return XML_ENTITIES[code] ?? whole;
  });
}

/** Extracts external HTTP(S) hyperlink targets keyed by relationship ID from a DOCX `.rels` XML file. */
export function extractDocxHyperlinks(relsXml: string): Map<string, string> {
  const map = new Map<string, string>();
  const relRe = /<Relationship\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = relRe.exec(relsXml)) !== null) {
    const tag = match[0];
    const idMatch = /\bId="([^"]+)"/i.exec(tag);
    const targetMatch = /\bTarget="([^"]+)"/i.exec(tag);
    if (!idMatch?.[1] || !targetMatch?.[1]) continue;
    const target = decodeXml(targetMatch[1]).trim();
    if (/^https?:\/\//i.test(target) || /^mailto:/i.test(target)) {
      map.set(idMatch[1], target.replace(/^mailto:/i, ""));
    }
  }
  return map;
}

/** Plain text of a Word document part, one line per paragraph, preserving embedded hyperlink URLs. */
export function docxXmlToText(xml: string, relsMap?: Map<string, string>): string {
  const lines: string[] = [];
  for (const paragraph of xml.split(/<\/w:p>/)) {
    const withLinks =
      relsMap && relsMap.size > 0
        ? paragraph.replace(
            /<w:hyperlink\b[^>]*r:id="([^"]+)"[^>]*>([\s\S]*?)<\/w:hyperlink>/gi,
            (_whole, rId: string, inner: string) => {
              const target = relsMap.get(rId);
              if (!target) return inner;
              const visible = inner
                .replace(/<w:t\b[^>]*>([^<]*)<\/w:t>/g, "$1")
                .replace(/<[^>]+>/g, "")
                .trim();
              if (!visible || visible.toLowerCase().includes(target.toLowerCase())) {
                return inner;
              }
              return `${inner}<w:t> (${target})</w:t>`;
            },
          )
        : paragraph;

    const text = withLinks
      .replace(/<w:tab\b[^>]*\/>/g, "\t")
      .replace(/<w:(br|cr)\b[^>]*\/>/g, "\n")
      .replace(/<w:t\b[^>]*>([^<]*)<\/w:t>/g, (_whole, inner: string) => `\uE000${inner}\uE001`)
      .replace(/<[^>]+>/g, "")
      .replace(/(^|\uE001)[^\uE000\uE001\t\n]*(\uE000|$)/g, "")
      .replace(/[\uE000\uE001]/g, "");
    const line = decodeXml(text)
      .replace(/[ \t]+\n/g, "\n")
      .trimEnd();
    if (line.trim()) lines.push(line);
  }
  return lines.join("\n");
}

export interface PdfTextItemLike {
  str: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

function groupItemsIntoLines(items: PdfTextItemLike[]): string[] {
  if (items.length === 0) return [];
  const sorted = [...items].sort((a, b) => (Math.abs(b.y - a.y) > 3 ? b.y - a.y : a.x - b.x));
  const lines: string[] = [];
  let currentY: number | null = null;
  let currentLine: string[] = [];
  for (const item of sorted) {
    if (currentY === null || Math.abs(item.y - currentY) <= 3) {
      currentLine.push(item.str);
      if (currentY === null) currentY = item.y;
    } else {
      lines.push(currentLine.join(" ").replace(/\s+/g, " ").trim());
      currentLine = [item.str];
      currentY = item.y;
    }
  }
  if (currentLine.length > 0) {
    lines.push(currentLine.join(" ").replace(/\s+/g, " ").trim());
  }
  return lines.filter(Boolean);
}

/**
 * Reconstructs reading-order lines for a single PDF page.
 * Automatically detects two-column layouts (e.g., sidebar + main column) so left and right
 * columns are read separately top-to-bottom instead of interleaving at the same Y coordinate.
 */
export function reconstructPdfPageLines(items: PdfTextItemLike[], pageWidth?: number): string[] {
  const clean = items.filter((it) => it.str.trim().length > 0);
  if (clean.length < 10) return groupItemsIntoLines(clean);

  const xs = clean.map((it) => it.x);
  const minX = Math.min(...xs);
  const maxRight = Math.max(...clean.map((it) => it.x + (it.width ?? it.str.length * 4.5)));
  const span = Math.max(pageWidth ?? 0, maxRight - minX);
  if (span < 300) return groupItemsIntoLines(clean);

  // Exclude top 14% of vertical span (often a full-width header/banner) when testing for a gutter
  const ys = clean.map((it) => it.y);
  const maxY = Math.max(...ys);
  const minY = Math.min(...ys);
  const bodyMaxY = maxY - (maxY - minY) * 0.14;
  const bodyItems = clean.filter((it) => it.y <= bodyMaxY);
  if (bodyItems.length < 8) return groupItemsIntoLines(clean);

  let bestGutter: number | null = null;
  let bestScore = -1;

  for (let ratio = 0.28; ratio <= 0.62; ratio += 0.02) {
    const gutterX = minX + span * ratio;
    let leftCount = 0;
    let rightCount = 0;
    let crossingCount = 0;

    for (const it of bodyItems) {
      const estW = it.width && it.width > 0 ? it.width : it.str.length * 4.5;
      const rightEdge = it.x + estW;
      if (rightEdge <= gutterX + 4) {
        leftCount += 1;
      } else if (it.x >= gutterX - 4) {
        rightCount += 1;
      } else {
        crossingCount += 1;
      }
    }

    if (leftCount >= 4 && rightCount >= 4) {
      const crossingRatio = crossingCount / bodyItems.length;
      if (crossingRatio <= 0.08) {
        const balance = Math.min(leftCount, rightCount) / Math.max(leftCount, rightCount);
        const score = 1 - crossingRatio * 5 + balance * 0.5;
        if (score > bestScore) {
          bestScore = score;
          bestGutter = gutterX;
        }
      }
    }
  }

  if (bestGutter === null) {
    return groupItemsIntoLines(clean);
  }

  const gutter = bestGutter;
  const headerItems: PdfTextItemLike[] = [];
  const leftCol: PdfTextItemLike[] = [];
  const rightCol: PdfTextItemLike[] = [];

  for (const it of clean) {
    const estW = it.width && it.width > 0 ? it.width : it.str.length * 4.5;
    const crossesGutter = it.x < gutter - 4 && it.x + estW > gutter + 4;
    if (it.y > bodyMaxY || crossesGutter) {
      headerItems.push(it);
    } else if (it.x < gutter) {
      leftCol.push(it);
    } else {
      rightCol.push(it);
    }
  }

  return [
    ...groupItemsIntoLines(headerItems),
    ...groupItemsIntoLines(leftCol),
    ...groupItemsIntoLines(rightCol),
  ];
}

async function pdfText(data: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await pdfjs.getDocument({ data }).promise;
  const pages: string[] = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const page = await pdf.getPage(n);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const positioned: PdfTextItemLike[] = [];
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const transform = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
      positioned.push({
        str: item.str,
        x: Number(transform[4] ?? 0),
        y: Number(transform[5] ?? 0),
        width: "width" in item ? Number(item.width ?? 0) : 0,
        height: "height" in item ? Number(item.height ?? 0) : 0,
      });
    }
    const lines = reconstructPdfPageLines(positioned, viewport.width);
    pages.push(lines.join("\n"));
  }
  return pages.join("\n");
}

async function docxText(data: ArrayBuffer): Promise<string> {
  const { unzipSync, strFromU8 } = await import("fflate");
  const files = unzipSync(new Uint8Array(data), {
    filter: (file) =>
      file.name === "word/document.xml" ||
      file.name === "word/_rels/document.xml.rels" ||
      /^word\/header\d*\.xml$/i.test(file.name) ||
      /^word\/_rels\/header\d*\.xml\.rels$/i.test(file.name),
  });
  const main = files["word/document.xml"];
  if (!main)
    throw new ResumeImportError(
      "This Word file could not be read. Save it as .docx or PDF and try again.",
    );

  const mainRels = files["word/_rels/document.xml.rels"]
    ? extractDocxHyperlinks(strFromU8(files["word/_rels/document.xml.rels"]!))
    : undefined;

  const headerParts: string[] = [];
  const headerNames = Object.keys(files)
    .filter((name) => /^word\/header\d*\.xml$/i.test(name))
    .sort();
  for (const headerName of headerNames) {
    const relsName = headerName.replace("word/", "word/_rels/") + ".rels";
    const headerRels = files[relsName]
      ? extractDocxHyperlinks(strFromU8(files[relsName]!))
      : mainRels;
    const hText = docxXmlToText(strFromU8(files[headerName]!), headerRels);
    if (hText.trim()) headerParts.push(hText);
  }

  const bodyText = docxXmlToText(strFromU8(main), mainRels);
  return [...headerParts, bodyText].filter(Boolean).join("\n");
}

/** Reads the text of a PDF or .docx file. Runs only in the browser. */
export async function extractResumeText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  let text: string;
  try {
    if (name.endsWith(".pdf") || file.type === "application/pdf")
      text = await pdfText(await file.arrayBuffer());
    else if (name.endsWith(".docx")) text = await docxText(await file.arrayBuffer());
    else if (name.endsWith(".doc")) {
      throw new ResumeImportError(
        "Older .doc files are not supported. Save it as .docx or PDF and try again.",
      );
    } else throw new ResumeImportError("Choose a PDF or Word (.docx) file.");
  } catch (error) {
    if (error instanceof ResumeImportError) throw error;
    throw new ResumeImportError(
      "This file could not be opened. Check that it is a PDF or Word (.docx) file.",
    );
  }
  if (text.replace(/\s/g, "").length < IMPORT_MIN_TEXT_CHARS) {
    throw new ResumeImportError(
      "No text was found in this file. Scanned or image-only resumes cannot be imported.",
    );
  }
  return text;
}

export interface ImportedEntry {
  heading: string;
  subheading: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface ImportedSection {
  kind: string;
  title: string;
  entries: ImportedEntry[];
  groups: { name: string; items: string }[];
}

export interface ImportedResume {
  fullName: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  website: string;
  summary: string;
  sections: ImportedSection[];
}

/** Kinds the AI may label a section with; anything else becomes a custom section. */
export const IMPORT_KINDS = [
  "experience",
  "education",
  "skills",
  "languages",
  "interests",
  "certifications",
  "projects",
  "courses",
  "awards",
  "organisations",
  "publications",
  "references",
  "declaration",
  "custom",
] as const;

const LIST_KINDS = new Set(["skills", "languages", "interests"]);

const str = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** Dates are kept only as year or year-month, which is what the editor's date fields hold. */
function cleanDate(value: unknown): string {
  const match = /^(\d{4})(?:-(\d{1,2}))?/.exec(str(value));
  if (!match) return "";
  const month = match[2] ? Number(match[2]) : 0;
  return month >= 1 && month <= 12
    ? `${match[1]}-${String(month).padStart(2, "0")}`
    : (match[1] ?? "");
}

/** Turns the local or AI reading of a resume file into the personal details and sections of a resume. */
export function importedToContent(raw: unknown, stamp: string) {
  const data = (raw && typeof raw === "object" ? raw : {}) as Partial<ImportedResume>;
  const personal = {
    ...blankPersonal(),
    fullName: str(data.fullName),
    title: str(data.title),
    email: str(data.email),
    phone: str(data.phone),
    location: str(data.location),
    linkedin: str(data.linkedin),
    website: str(data.website),
  };

  const sections: StarterSection[] = [];
  const base = (index: number, type: string, kind: string, title: string) => ({
    id: `sec-${stamp}-${index}`,
    type,
    kind,
    title,
    visible: true,
    column: "main" as const,
  });

  const summary = str(data.summary);
  if (summary)
    sections.push({
      ...base(0, "summary", "summary", "Summary"),
      summaryText: summary,
      summaryVisible: true,
    });

  (Array.isArray(data.sections) ? data.sections : []).forEach((section, position) => {
    const index = position + 1;
    const known = (IMPORT_KINDS as readonly string[]).includes(section?.kind);
    const kind = known ? section.kind : "custom";
    const title = str(section?.title) || "Section";
    const entries = Array.isArray(section?.entries) ? section.entries : [];
    const groups = Array.isArray(section?.groups) ? section.groups : [];

    if (LIST_KINDS.has(kind)) {
      const skills = groups
        .map((group, g) => ({
          id: `sk-${stamp}-${index}-${g}`,
          group: str(group?.name) || title,
          items: str(group?.items),
          visible: true,
        }))
        .filter((group) => group.items);
      const loose = entries
        .map((entry) => str(entry?.heading))
        .filter(Boolean)
        .join(", ");
      if (loose)
        skills.push({ id: `sk-${stamp}-${index}-e`, group: title, items: loose, visible: true });
      if (skills.length > 0) sections.push({ ...base(index, "skills", kind, title), skills });
      return;
    }

    const items: StarterEntry[] = entries
      .map((entry, e) => ({
        id: `item-${stamp}-${index}-${e}`,
        role: str(entry?.heading),
        org: str(entry?.subheading),
        location: str(entry?.location),
        startDate: cleanDate(entry?.startDate),
        endDate: entry?.current === true ? "" : cleanDate(entry?.endDate),
        present: entry?.current === true,
        description: str(entry?.description),
        visible: true,
      }))
      .filter((item) => item.role || item.org || item.description);
    if (items.length > 0) sections.push({ ...base(index, kind, kind, title), items });
  });

  return { personal, sections };
}
