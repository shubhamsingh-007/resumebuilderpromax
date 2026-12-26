/**
 * FlowCV-inspired Link Styling and Footer customization models and normalizers.
 */

export interface HeaderLinkStyling {
  email: boolean;
  phone: boolean;
  linkedin: boolean;
  website: boolean;
}

export interface ResumeLinksConfig {
  clickable: boolean;
  hideHttps: boolean;
  showIcons: boolean;
  underline: boolean;
  blueColor: boolean;
  linkIcon: boolean;
  headerApply: HeaderLinkStyling;
}

export interface ResumeFooterConfig {
  showPageNumbers: boolean;
  showEmail: boolean;
  showName: boolean;
  showCustomFooter: boolean;
  customText: string;
}

export const DEFAULT_HEADER_LINK_STYLING: HeaderLinkStyling = {
  email: false,
  phone: false,
  linkedin: true,
  website: true,
};

export const DEFAULT_LINKS_CONFIG: ResumeLinksConfig = {
  clickable: true,
  hideHttps: true,
  showIcons: false,
  underline: false,
  blueColor: false,
  linkIcon: false,
  headerApply: { ...DEFAULT_HEADER_LINK_STYLING },
};

export const DEFAULT_FOOTER_CONFIG: ResumeFooterConfig = {
  showPageNumbers: false,
  showEmail: false,
  showName: false,
  showCustomFooter: false,
  customText: "",
};

export function normalizeLinksConfig(raw: unknown): ResumeLinksConfig {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Partial<ResumeLinksConfig>;
  const rawHeaderApply: Partial<HeaderLinkStyling> =
    obj.headerApply && typeof obj.headerApply === "object" ? obj.headerApply : {};

  return {
    clickable:
      obj.clickable !== undefined ? Boolean(obj.clickable) : DEFAULT_LINKS_CONFIG.clickable,
    hideHttps:
      obj.hideHttps !== undefined ? Boolean(obj.hideHttps) : DEFAULT_LINKS_CONFIG.hideHttps,
    showIcons:
      obj.showIcons !== undefined ? Boolean(obj.showIcons) : DEFAULT_LINKS_CONFIG.showIcons,
    underline:
      obj.underline !== undefined ? Boolean(obj.underline) : DEFAULT_LINKS_CONFIG.underline,
    blueColor:
      obj.blueColor !== undefined ? Boolean(obj.blueColor) : DEFAULT_LINKS_CONFIG.blueColor,
    linkIcon: obj.linkIcon !== undefined ? Boolean(obj.linkIcon) : DEFAULT_LINKS_CONFIG.linkIcon,
    headerApply: {
      email:
        rawHeaderApply.email !== undefined
          ? Boolean(rawHeaderApply.email)
          : DEFAULT_HEADER_LINK_STYLING.email,
      phone:
        rawHeaderApply.phone !== undefined
          ? Boolean(rawHeaderApply.phone)
          : DEFAULT_HEADER_LINK_STYLING.phone,
      linkedin:
        rawHeaderApply.linkedin !== undefined
          ? Boolean(rawHeaderApply.linkedin)
          : DEFAULT_HEADER_LINK_STYLING.linkedin,
      website:
        rawHeaderApply.website !== undefined
          ? Boolean(rawHeaderApply.website)
          : DEFAULT_HEADER_LINK_STYLING.website,
    },
  };
}

export function normalizeFooterConfig(raw: unknown): ResumeFooterConfig {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Partial<ResumeFooterConfig>;
  const customText = typeof obj.customText === "string" ? obj.customText : "";
  const showCustomFooter =
    obj.showCustomFooter !== undefined
      ? Boolean(obj.showCustomFooter)
      : customText.trim().length > 0;

  return {
    showPageNumbers: Boolean(obj.showPageNumbers),
    showEmail: Boolean(obj.showEmail),
    showName: Boolean(obj.showName),
    showCustomFooter,
    customText,
  };
}
