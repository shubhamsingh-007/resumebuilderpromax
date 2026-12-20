import { strToU8, zipSync } from "fflate";

import { normalizeEntryLayoutConfig, entryListGlyph, type EntryTextStyle } from "@/lib/entry-layout";
import { formatDateRange } from "@/lib/resume-dates";
import { parseInlineMarks, textParagraphs } from "@/lib/rich-text";
import { isSectionVisible, isSubheadingVisible } from "@/lib/resume-content";

export function buildResumeFileName(fullName?: string, resumeName?: string, ext: "pdf" | "docx" = "pdf"): string {
  const base = (fullName || resumeName || "Resume")
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]+/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 64);
  const safeBase = base || "Resume";
  const suffix = /resume/i.test(safeBase) ? "" : "_Resume";
  return `${safeBase}${suffix}.${ext}`;
}

function escapeXml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function styleFlags(style: EntryTextStyle): { bold: boolean; italic: boolean } {
  return {
    bold: style === "bold" || style === "bold-italic",
    italic: style === "italic" || style === "bold-italic",
  };
}

function makeRunXml(
  text: string,
  opts: { bold?: boolean; italic?: boolean; sizeHalfPt?: number; colorHex?: string | undefined; font?: string } = {},
): string {
  if (!text) return "";
  const rPr: string[] = [];
  if (opts.font) {
    const f = escapeXml(opts.font);
    rPr.push(`<w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/>`);
  }
  if (opts.bold) rPr.push("<w:b/>");
  if (opts.italic) rPr.push("<w:i/>");
  if (opts.colorHex) {
    const cleanHex = opts.colorHex.replace(/^#/, "").toUpperCase();
    if (/^[0-9A-F]{6}$/.test(cleanHex)) {
      rPr.push(`<w:color w:val="${cleanHex}"/>`);
    }
  }
  if (opts.sizeHalfPt) {
    rPr.push(`<w:sz w:val="${Math.round(opts.sizeHalfPt)}"/><w:szCs w:val="${Math.round(opts.sizeHalfPt)}"/>`);
  }
  const rPrXml = rPr.length > 0 ? `<w:rPr>${rPr.join("")}</w:rPr>` : "";
  return `<w:r>${rPrXml}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
}

function richRunsToXml(
  rawText: string,
  opts: { sizeHalfPt: number; font: string; colorHex?: string },
): string {
  const runs = parseInlineMarks(rawText || "");
  return runs
    .map((run) =>
      makeRunXml(run.text, {
        bold: run.bold,
        italic: run.italic,
        sizeHalfPt: opts.sizeHalfPt,
        font: opts.font,
        colorHex: opts.colorHex,
      }),
    )
    .join("");
}

function makeParagraph(
  innerXml: string,
  opts: {
    align?: "left" | "center" | "right";
    spaceBefore?: number;
    spaceAfter?: number;
    leftIndentTwips?: number;
    hangingTwips?: number;
    bottomBorderHex?: string;
    rightTabTwips?: number;
  } = {},
): string {
  const pPr: string[] = [];
  if (opts.align && opts.align !== "left") {
    pPr.push(`<w:jc w:val="${opts.align}"/>`);
  }
  if (opts.rightTabTwips) {
    pPr.push(`<w:tabs><w:tab w:val="right" w:pos="${opts.rightTabTwips}"/></w:tabs>`);
  }
  if (opts.bottomBorderHex) {
    const hex = opts.bottomBorderHex.replace(/^#/, "").toUpperCase();
    pPr.push(`<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="3" w:color="${hex}"/></w:pBdr>`);
  }
  if (opts.spaceBefore !== undefined || opts.spaceAfter !== undefined) {
    const before = opts.spaceBefore !== undefined ? ` w:before="${Math.round(opts.spaceBefore)}"` : "";
    const after = opts.spaceAfter !== undefined ? ` w:after="${Math.round(opts.spaceAfter)}"` : "";
    pPr.push(`<w:spacing${before}${after} w:line="264" w:lineRule="auto"/>`);
  }
  if (opts.leftIndentTwips || opts.hangingTwips) {
    const left = opts.leftIndentTwips ? ` w:left="${Math.round(opts.leftIndentTwips)}"` : "";
    const hanging = opts.hangingTwips ? ` w:hanging="${Math.round(opts.hangingTwips)}"` : "";
    pPr.push(`<w:ind${left}${hanging}/>`);
  }
  const pPrXml = pPr.length > 0 ? `<w:pPr>${pPr.join("")}</w:pPr>` : "";
  return `<w:p>${pPrXml}${innerXml}</w:p>`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function generateResumeDocxBytes(resume: any): Uint8Array {
  const personal = resume?.personal || {};
  const customize = resume?.customize || {};
  const docCfg = customize.document || {};
  const fontCfg = customize.font || {};
  const sizeCfg = customize.fontSize || {};
  const colorCfg = customize.colors || {};
  const headingCfg = customize.headings || {};
  const entryCfg = normalizeEntryLayoutConfig(customize.entries);
  const bulletGlyph = entryListGlyph(entryCfg.listStyle, customize.sections?.bulletStyle || "•");

  const bodyFont = fontCfg.body || "Calibri";
  const primaryHex = (colorCfg.primary || "#1B365D").replace(/^#/, "").toUpperCase();
  const bodySizeHalfPt = Math.max(16, Math.round((Number(sizeCfg.base) || 10) * 2));
  const nameSizeHalfPt = bodySizeHalfPt + Math.round((Number(sizeCfg.fullNameOffset) || 10) * 2);
  const titleSizeHalfPt = bodySizeHalfPt + Math.round((Number(sizeCfg.titleOffset) || 2) * 2);
  const headingSizeHalfPt = bodySizeHalfPt + Math.round((Number(sizeCfg.headingOffset) || 2) * 2);
  const entrySizeHalfPt = bodySizeHalfPt + Math.round((Number(sizeCfg.entryHeaderOffset) || 0.5) * 2);

  const isLetter = (docCfg.pageFormat || docCfg.paperSize) === "Letter";
  // Page dimensions in twips (1 inch = 1440 twips)
  const pageW = isLetter ? 12240 : 11906; // 8.5in or 210mm
  const pageH = isLetter ? 15840 : 16838; // 11in or 297mm
  const marginX = 864; // 0.6in
  const marginY = 720; // 0.5in
  const contentWidthTwips = pageW - marginX * 2;

  const headerAlign: "left" | "center" | "right" =
    customize.header?.alignment === "center"
      ? "center"
      : customize.header?.alignment === "right"
        ? "right"
        : "left";

  const paragraphs: string[] = [];

  // 1. Personal Header
  if (personal.fullName) {
    paragraphs.push(
      makeParagraph(
        makeRunXml(personal.fullName, {
          bold: true,
          sizeHalfPt: nameSizeHalfPt,
          colorHex: primaryHex,
          font: bodyFont,
        }),
        { align: headerAlign, spaceAfter: 40 },
      ),
    );
  }
  if (personal.title) {
    paragraphs.push(
      makeParagraph(
        makeRunXml(personal.title, {
          italic: true,
          sizeHalfPt: titleSizeHalfPt,
          colorHex: "334155",
          font: bodyFont,
        }),
        { align: headerAlign, spaceAfter: 80 },
      ),
    );
  }

  const contactValues = [
    personal.email,
    personal.phone,
    personal.location,
    personal.linkedin,
    personal.website,
    personal.github,
  ].filter((v) => typeof v === "string" && v.trim() !== "");

  if (contactValues.length > 0) {
    paragraphs.push(
      makeParagraph(
        makeRunXml(contactValues.join("  |  "), {
          sizeHalfPt: Math.max(16, bodySizeHalfPt - 2),
          colorHex: "475569",
          font: bodyFont,
        }),
        { align: headerAlign, spaceAfter: 160 },
      ),
    );
  }

  // 2. Sections
  const sections = Array.isArray(resume?.sections) ? resume.sections : [];
  const subStyle = styleFlags(entryCfg.subtitleStyle);
  const dateStyle = styleFlags(entryCfg.dateStyle);
  const locStyle = styleFlags(entryCfg.locationStyle);

  const appendDescriptionParagraphs = (desc: string, indent: boolean) => {
    if (!desc) return;
    const baseIndent = indent ? 260 : 0;
    const rawStr = String(desc);

    if (rawStr.startsWith("@resume-rich:")) {
      const richParas = textParagraphs(parseInlineMarks(rawStr));
      for (const p of richParas) {
        const runs = p.runs.map((r) => ({ ...r }));
        const first = runs[0];
        const isBullet = Boolean(first && /^[-•▪–▸*]\s+/.test(first.text));
        if (isBullet && first) first.text = first.text.replace(/^[-•▪–▸*]\s+/, "");
        const runsXml = runs
          .map((r) =>
            makeRunXml(r.text, {
              bold: r.bold,
              italic: r.italic,
              sizeHalfPt: bodySizeHalfPt,
              font: bodyFont,
              colorHex: "1E293B",
            }),
          )
          .join("");
        if (isBullet) {
          const bulletRun = makeRunXml(`${bulletGlyph} `, {
            sizeHalfPt: bodySizeHalfPt,
            font: bodyFont,
            colorHex: primaryHex,
          });
          paragraphs.push(
            makeParagraph(bulletRun + runsXml, {
              spaceBefore: 20,
              spaceAfter: 30,
              leftIndentTwips: baseIndent + 260,
              hangingTwips: 180,
            }),
          );
        } else {
          paragraphs.push(
            makeParagraph(runsXml, {
              spaceBefore: 20,
              spaceAfter: 40,
              leftIndentTwips: baseIndent,
            }),
          );
        }
      }
      return;
    }

    const lines = rawStr.split("\n").filter((l) => l.trim() !== "");
    for (const line of lines) {
      const trimmed = line.trim();
      const isBullet = /^[-•▪–▸*]\s+/.test(trimmed);
      const content = isBullet ? trimmed.replace(/^[-•▪–▸*]\s+/, "") : trimmed;
      const runsXml = richRunsToXml(content, {
        sizeHalfPt: bodySizeHalfPt,
        font: bodyFont,
        colorHex: "1E293B",
      });
      if (isBullet) {
        const bulletRun = makeRunXml(`${bulletGlyph} `, {
          sizeHalfPt: bodySizeHalfPt,
          font: bodyFont,
          colorHex: primaryHex,
        });
        paragraphs.push(
          makeParagraph(bulletRun + runsXml, {
            spaceBefore: 20,
            spaceAfter: 30,
            leftIndentTwips: baseIndent + 260,
            hangingTwips: 180,
          }),
        );
      } else {
        paragraphs.push(
          makeParagraph(runsXml, {
            spaceBefore: 20,
            spaceAfter: 40,
            leftIndentTwips: baseIndent,
          }),
        );
      }
    }
  };

  for (const sec of sections) {
    if (!isSectionVisible(sec)) continue;
    const opts = {
      showHeading: sec.options?.showHeading !== false,
      order: sec.options?.order === "org-first" ? "org-first" : "role-first",
    };

    // Heading
    const rawHeading = String(sec.title || "").trim();
    const headingText =
      headingCfg.capitalization === "uppercase" ? rawHeading.toUpperCase() : rawHeading;

    if (sec.type === "summary") {
      if (!sec.summaryText || !String(sec.summaryText).trim()) continue;
      if (opts.showHeading && headingText) {
        paragraphs.push(
          makeParagraph(
            makeRunXml(headingText, {
              bold: true,
              sizeHalfPt: headingSizeHalfPt,
              colorHex: primaryHex,
              font: bodyFont,
            }),
            {
              align: headingCfg.centered ? "center" : "left",
              spaceBefore: 160,
              spaceAfter: 80,
              bottomBorderHex: primaryHex,
            },
          ),
        );
      }
      // Summary is intentionally NEVER indented by Description Indentation
      paragraphs.push(
        makeParagraph(
          richRunsToXml(String(sec.summaryText), {
            sizeHalfPt: bodySizeHalfPt,
            font: bodyFont,
            colorHex: "1E293B",
          }),
          { spaceAfter: 100 },
        ),
      );
      continue;
    }

    if (sec.type === "skills") {
      const groups = (sec.skills || []).filter(isSubheadingVisible);
      if (groups.length === 0) continue;
      if (headingText) {
        paragraphs.push(
          makeParagraph(
            makeRunXml(headingText, {
              bold: true,
              sizeHalfPt: headingSizeHalfPt,
              colorHex: primaryHex,
              font: bodyFont,
            }),
            {
              align: headingCfg.centered ? "center" : "left",
              spaceBefore: 160,
              spaceAfter: 80,
              bottomBorderHex: primaryHex,
            },
          ),
        );
      }
      for (const g of groups) {
        const label = g.group ? makeRunXml(`${g.group}: `, { bold: true, sizeHalfPt: bodySizeHalfPt, font: bodyFont, colorHex: "0F172A" }) : "";
        const vals = richRunsToXml(String(g.items || ""), {
          sizeHalfPt: bodySizeHalfPt,
          font: bodyFont,
          colorHex: "334155",
        });
        paragraphs.push(
          makeParagraph(label + vals, {
            spaceBefore: 20,
            spaceAfter: 40,
            leftIndentTwips: entryCfg.indentBody ? 260 : 0,
          }),
        );
      }
      continue;
    }

    const items = (sec.items || []).filter(isSubheadingVisible);
    if (items.length === 0) continue;

    if (headingText) {
      paragraphs.push(
        makeParagraph(
          makeRunXml(headingText, {
            bold: true,
            sizeHalfPt: headingSizeHalfPt,
            colorHex: primaryHex,
            font: bodyFont,
          }),
          {
            align: headingCfg.centered ? "center" : "left",
            spaceBefore: 160,
            spaceAfter: 80,
            bottomBorderHex: primaryHex,
          },
        ),
      );
    }

    for (const item of items) {
      const firstTitle = opts.order === "org-first" ? item.org : item.role;
      const secondTitle = opts.order === "org-first" ? item.role : item.org;
      const dateText = formatDateRange(item.startDate, item.endDate, item.present, docCfg.dateFormat || "MMM YYYY");
      const locText = item.location || "";

      const isLocFirst = entryCfg.dateLocationOrder === "location-date";
      const metaParts = isLocFirst
        ? [
            locText ? { text: locText, ...locStyle } : null,
            dateText ? { text: dateText, ...dateStyle } : null,
          ].filter(Boolean)
        : [
            dateText ? { text: dateText, ...dateStyle } : null,
            locText ? { text: locText, ...locStyle } : null,
          ].filter(Boolean);

      const metaRunsXml = (metaParts as { text: string; bold: boolean; italic: boolean }[])
        .map((m, idx) => {
          const sep =
            idx > 0
              ? makeRunXml(entryCfg.separator || " | ", {
                  sizeHalfPt: Math.max(16, bodySizeHalfPt - 1),
                  colorHex: "475569",
                  font: bodyFont,
                })
              : "";
          const part = makeRunXml(m.text, {
            bold: m.bold,
            italic: m.italic,
            sizeHalfPt: Math.max(16, bodySizeHalfPt - 1),
            colorHex: "475569",
            font: bodyFont,
          });
          return sep + part;
        })
        .join("");

      const titleRun = firstTitle
        ? makeRunXml(firstTitle, {
            bold: true,
            sizeHalfPt: entrySizeHalfPt,
            colorHex: "0F172A",
            font: bodyFont,
          })
        : "";
      const subtitleSameLine =
        secondTitle && entryCfg.subtitlePlacement !== "below"
          ? makeRunXml(`${firstTitle ? ", " : ""}${secondTitle}`, {
              bold: subStyle.bold,
              italic: subStyle.italic,
              sizeHalfPt: entrySizeHalfPt,
              colorHex: "334155",
              font: bodyFont,
            })
          : "";

      const placeMetaRight = entryCfg.structure === "columns" || entryCfg.datePos === "right";
      if (placeMetaRight && metaRunsXml) {
        paragraphs.push(
          makeParagraph(`${titleRun}${subtitleSameLine}<w:r><w:tab/></w:r>${metaRunsXml}`, {
            spaceBefore: 100,
            spaceAfter: secondTitle && entryCfg.subtitlePlacement === "below" ? 20 : 40,
            rightTabTwips: contentWidthTwips,
          }),
        );
      } else {
        paragraphs.push(
          makeParagraph(`${titleRun}${subtitleSameLine}`, {
            spaceBefore: 100,
            spaceAfter: 20,
          }),
        );
      }

      if (secondTitle && entryCfg.subtitlePlacement === "below") {
        paragraphs.push(
          makeParagraph(
            makeRunXml(secondTitle, {
              bold: subStyle.bold,
              italic: subStyle.italic,
              sizeHalfPt: entrySizeHalfPt,
              colorHex: "334155",
              font: bodyFont,
            }),
            { spaceAfter: placeMetaRight ? 40 : 20 },
          ),
        );
      }

      if (!placeMetaRight && metaRunsXml) {
        paragraphs.push(makeParagraph(metaRunsXml, { spaceAfter: 40 }));
      }

      appendDescriptionParagraphs(item.description, entryCfg.indentBody);
    }
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.join("\n    ")}
    <w:sectPr>
      <w:pgSz w:w="${pageW}" w:h="${pageH}"/>
      <w:pgMar w:top="${marginY}" w:right="${marginX}" w:bottom="${marginY}" w:left="${marginX}" w:header="360" w:footer="360" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="${escapeXml(bodyFont)}" w:hAnsi="${escapeXml(bodyFont)}" w:cs="${escapeXml(bodyFont)}"/>
        <w:sz w:val="${bodySizeHalfPt}"/>
        <w:szCs w:val="${bodySizeHalfPt}"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
</w:styles>`;

  return zipSync(
    {
      "[Content_Types].xml": strToU8(contentTypesXml),
      "_rels/.rels": strToU8(relsXml),
      "word/_rels/document.xml.rels": strToU8(docRelsXml),
      "word/document.xml": strToU8(documentXml),
      "word/styles.xml": strToU8(stylesXml),
    },
    { level: 6 },
  );
}

export function triggerBlobDownload(bytes: Uint8Array, fileName: string, mimeType: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
