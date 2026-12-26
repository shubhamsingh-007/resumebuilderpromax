import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import {
  FooterCustomizerCard,
  LinksCustomizerCard,
} from "@/components/customizers/SectionCustomizerCards";
import {
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_LINKS_CONFIG,
  normalizeFooterConfig,
  normalizeLinksConfig,
} from "@/lib/link-footer-style";

describe("link-footer-style normalization", () => {
  it("normalizes legacy links config with FlowCV Link Styling defaults", () => {
    const cfg = normalizeLinksConfig({
      clickable: true,
      hideHttps: false,
      showIcons: true,
    });

    expect(cfg.clickable).toBe(true);
    expect(cfg.hideHttps).toBe(false);
    expect(cfg.showIcons).toBe(true);
    expect(cfg.underline).toBe(false);
    expect(cfg.blueColor).toBe(false);
    expect(cfg.linkIcon).toBe(false);
    expect(cfg.headerApply).toEqual({
      email: false,
      phone: false,
      linkedin: true,
      website: true,
    });
  });

  it("normalizes legacy footer config and auto-enables showCustomFooter when customText exists", () => {
    const legacyWithText = normalizeFooterConfig({
      showPageNumbers: true,
      customText: "Confidential Resume",
    });
    expect(legacyWithText.showPageNumbers).toBe(true);
    expect(legacyWithText.showEmail).toBe(false);
    expect(legacyWithText.showName).toBe(false);
    expect(legacyWithText.showCustomFooter).toBe(true);
    expect(legacyWithText.customText).toBe("Confidential Resume");

    const legacyEmpty = normalizeFooterConfig({ showPageNumbers: false, customText: "" });
    expect(legacyEmpty.showCustomFooter).toBe(false);
  });
});

describe("LinksCustomizerCard (Link Styling)", () => {
  it("renders Underline, Blue color, Link icon, and Advanced Settings header toggles", () => {
    const onPatchLinks = vi.fn();
    render(
      <LinksCustomizerCard
        links={DEFAULT_LINKS_CONFIG}
        hasWebsite={true}
        onPatchLinks={onPatchLinks}
      />,
    );

    expect(screen.getByText("Link Styling")).toBeInTheDocument();
    expect(screen.getByText("Apply underline and blue color to header")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Underline"));
    expect(onPatchLinks).toHaveBeenCalledWith({ underline: true });

    fireEvent.click(screen.getByLabelText("Blue color"));
    expect(onPatchLinks).toHaveBeenCalledWith({ blueColor: true });

    fireEvent.click(screen.getByLabelText("Link icon"));
    expect(onPatchLinks).toHaveBeenCalledWith({ linkIcon: true });

    fireEvent.click(screen.getByLabelText("Email"));
    expect(onPatchLinks).toHaveBeenCalledWith({
      headerApply: expect.objectContaining({ email: true, linkedin: true }),
    });
  });
});

describe("FooterCustomizerCard (Footer)", () => {
  it("renders Page numbers, Email, Name, and Custom footer toggle with text input", () => {
    const onPatchFooter = vi.fn();
    const { rerender } = render(
      <FooterCustomizerCard footer={DEFAULT_FOOTER_CONFIG} onPatchFooter={onPatchFooter} />,
    );

    expect(screen.getByText("Footer")).toBeInTheDocument();
    expect(screen.queryByLabelText("Custom footer text")).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Page numbers"));
    expect(onPatchFooter).toHaveBeenCalledWith({ showPageNumbers: true });

    fireEvent.click(screen.getByLabelText("Email"));
    expect(onPatchFooter).toHaveBeenCalledWith({ showEmail: true });

    fireEvent.click(screen.getByLabelText("Name"));
    expect(onPatchFooter).toHaveBeenCalledWith({ showName: true });

    fireEvent.click(screen.getByLabelText("Custom footer"));
    expect(onPatchFooter).toHaveBeenCalledWith({ showCustomFooter: true });

    rerender(
      <FooterCustomizerCard
        footer={{ ...DEFAULT_FOOTER_CONFIG, showCustomFooter: true, customText: "" }}
        onPatchFooter={onPatchFooter}
      />,
    );

    const input = screen.getByLabelText("Custom footer text");
    fireEvent.change(input, { target: { value: "Shubham Singh — Portfolio" } });
    expect(onPatchFooter).toHaveBeenCalledWith({ customText: "Shubham Singh — Portfolio" });
  });
});
