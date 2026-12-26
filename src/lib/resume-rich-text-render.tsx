import React from "react";
import { ExternalLink, Link2 } from "lucide-react";
import { parseInlineMarks, textParagraphs, type TextRun } from "@/lib/rich-text";

export interface InlineLinkStyleOptions {
  underline?: boolean;
  blueColor?: boolean;
  linkIcon?: boolean;
  linkIconColor?: string;
}

export function renderInlineRichText(
  text: string | null | undefined,
  linkOpts?: InlineLinkStyleOptions,
): React.ReactNode {
  if (!text) return null;
  const runs = parseInlineMarks(String(text));
  const useUnderline = linkOpts?.underline !== false;
  const useBlue = Boolean(linkOpts?.blueColor);
  const useIcon = Boolean(linkOpts?.linkIcon);
  const iconColor = useBlue ? "#2563EB" : linkOpts?.linkIconColor;
  const renderRuns = (items: TextRun[]) =>
    items.map((run, idx) => {
      let node: React.ReactNode = run.text.split("\n").map((line, i) => (
        <React.Fragment key={i}>
          {i > 0 && <br />}
          {line}
        </React.Fragment>
      ));
      if (run.italic) node = <em className="italic">{node}</em>;
      if (run.bold) node = <strong className="font-bold">{node}</strong>;
      if (run.underline) node = <u>{node}</u>;
      if (run.href)
        node = (
          <a
            href={run.href}
            target="_blank"
            rel="noopener noreferrer"
            className={useUnderline ? "underline" : "hover:underline"}
            style={useBlue ? { color: "#2563EB" } : undefined}
          >
            {node}
            {useIcon && (
              <ExternalLink
                className="inline-block w-[0.8em] h-[0.8em] ml-0.5 align-baseline"
                style={iconColor ? { color: iconColor } : undefined}
                aria-hidden="true"
              />
            )}
          </a>
        );
      return <React.Fragment key={idx}>{node}</React.Fragment>;
    });
  if (runs.some((run) => run.align && run.align !== "left")) {
    return textParagraphs(runs).map((paragraph, idx) => (
      <span key={idx} style={{ display: "block", textAlign: paragraph.align }}>
        {renderRuns(paragraph.runs)}
      </span>
    ));
  }
  return renderRuns(runs);
}
