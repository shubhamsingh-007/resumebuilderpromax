import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { strFromU8, unzipSync } from "fflate";

import {
  cleanUrlDisplay,
  looksLikeUrl,
  normalizeCustomLinks,
  normalizeLinkAddress,
  resolveContactLink,
} from "@/lib/contact-links";
import { RichTextField } from "@/components/RichTextField";
import { generateResumeDocxBytes } from "@/lib/resume-docx";
import { parseInlineMarks } from "@/lib/rich-text";

const HTTPS = "https" + "://";

describe("contact-links short-form helpers", () => {
  it("resolves short form + URL into display label and clickable href", () => {
    const linkedinFull = `${HTTPS}linkedin.test/in/shubham`;
    expect(resolveContactLink(linkedinFull, "LinkedIn")).toEqual({
      displayText: "LinkedIn",
      href: linkedinFull,
    });

    // Supports bare domain without protocol
    expect(resolveContactLink("linkedin.test/in/shubham", "LinkedIn")).toEqual({
      displayText: "LinkedIn",
      href: linkedinFull,
    });
  });

  it("preserves legacy URL-only behavior with hideHttps toggle", () => {
    const raw = `${HTTPS}www.linkedin.test/in/john-doe/`;
    expect(resolveContactLink(raw, "", true)).toEqual({
      displayText: "linkedin.test/in/john-doe",
      href: raw,
    });

    expect(resolveContactLink(raw, "", false)).toEqual({
      displayText: `${HTTPS}www.linkedin.test/in/john-doe`,
      href: raw,
    });
  });

  it("renders plain short-form text without creating a broken href when URL is missing", () => {
    expect(resolveContactLink("", "LinkedIn")).toEqual({
      displayText: "LinkedIn",
      href: "",
    });
    expect(resolveContactLink("LinkedIn", "")).toEqual({
      displayText: "LinkedIn",
      href: "",
    });
  });

  it("blocks unsafe URL schemes while keeping safe display text", () => {
    const jsUrl = `${"javascript"}:alert(1)`;
    expect(resolveContactLink(jsUrl, "LinkedIn")).toEqual({
      displayText: "LinkedIn",
      href: "",
    });
    expect(normalizeLinkAddress(jsUrl)).toBe("");
    expect(normalizeLinkAddress("data:text/html,hello")).toBe("");
    expect(normalizeLinkAddress("LinkedIn")).toBe("");
    expect(normalizeLinkAddress("linkedin.test/in/shubham")).toBe(
      `${HTTPS}linkedin.test/in/shubham`,
    );
    expect(normalizeLinkAddress("mailto:hello@shubham.test")).toBe("mailto:hello@shubham.test");
  });

  it("normalizes custom links and detects URLs cleanly", () => {
    const site = `${HTTPS}shubham.test`;
    expect(looksLikeUrl("LinkedIn")).toBe(false);
    expect(looksLikeUrl("My Portfolio")).toBe(false);
    expect(looksLikeUrl("github.test/shubham")).toBe(true);
    expect(looksLikeUrl(site)).toBe(true);
    expect(cleanUrlDisplay(`${HTTPS}www.shubham.test/`, true)).toBe("shubham.test");

    expect(
      normalizeCustomLinks([
        { id: "c1", label: "GitHub", url: "github.test/shubham" },
        { label: "Portfolio", url: site },
        null,
      ]),
    ).toEqual([
      { id: "c1", label: "GitHub", url: "github.test/shubham" },
      { id: "link-2", label: "Portfolio", url: site },
    ]);
  });
});

describe("RichTextField short-form link insertion", () => {
  it("inserts a short-form link with Display text + bare domain URL without requiring pre-selected text", () => {
    const onChange = vi.fn();
    render(<RichTextField value="" onChange={onChange} label="Summary" />);

    fireEvent.click(screen.getByRole("button", { name: "Insert or edit link" }));

    const textInput = screen.getByLabelText("Display text");
    const urlInput = screen.getByLabelText("Link address");

    fireEvent.change(textInput, { target: { value: "LinkedIn" } });
    fireEvent.change(urlInput, { target: { value: "linkedin.test/in/shubham" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply link" }));

    expect(onChange).toHaveBeenCalled();
    const emitted = onChange.mock.calls[onChange.mock.calls.length - 1]?.[0] as string;
    const runs = parseInlineMarks(emitted);
    expect(runs).toContainEqual(
      expect.objectContaining({
        text: "LinkedIn",
        href: `${HTTPS}linkedin.test/in/shubham`,
      }),
    );
  });

  it("shows a validation error when an invalid link address is submitted", () => {
    const onChange = vi.fn();
    render(<RichTextField value="" onChange={onChange} label="Summary" />);

    fireEvent.click(screen.getByRole("button", { name: "Insert or edit link" }));
    fireEvent.change(screen.getByLabelText("Display text"), { target: { value: "LinkedIn" } });
    fireEvent.change(screen.getByLabelText("Link address"), { target: { value: "not a url" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply link" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/valid website address/i);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("DOCX export with link short forms and custom links", () => {
  it("renders short-form display labels in document.xml and full URLs in document.xml.rels", () => {
    const linkedinFull = `${HTTPS}linkedin.test/in/shubham-singh`;
    const bytes = generateResumeDocxBytes({
      id: "short-links-1",
      name: "Short Links Resume",
      personal: {
        fullName: "Shubham Singh",
        title: "Product Analyst",
        email: "shubham@test.local",
        linkedin: linkedinFull,
        linkedinLabel: "LinkedIn",
        website: "shubham.test/work",
        websiteLabel: "Portfolio",
        customLinks: [
          { id: "cl-1", label: "GitHub", url: "github.test/shubham" },
          { id: "cl-2", label: "Behance", url: "" },
        ],
      },
      sections: [],
    });

    const files = unzipSync(bytes);
    const docXml = strFromU8(files["word/document.xml"]!);
    const relsXml = strFromU8(files["word/_rels/document.xml.rels"]!);

    expect(docXml).toContain(">LinkedIn<");
    expect(docXml).toContain(">Portfolio<");
    expect(docXml).toContain(">GitHub<");
    expect(docXml).toContain(">Behance<");
    // Raw long LinkedIn URL should not be printed as visible text when short form is set
    expect(docXml).not.toContain("linkedin.test/in/shubham-singh");

    // Hyperlink targets preserve the full normalized URLs
    expect(relsXml).toContain(`Target="${linkedinFull}"`);
    expect(relsXml).toContain(`Target="${HTTPS}shubham.test/work"`);
    expect(relsXml).toContain(`Target="${HTTPS}github.test/shubham"`);
    // Label-only custom link without URL does not emit a broken hyperlink
    expect(relsXml).not.toContain("Behance");
  });
});
