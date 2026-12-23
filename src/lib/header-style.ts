export type HeaderAlignment = "left" | "center";
export type HeaderArrangement = "inline" | "stacked" | "two-col";
export type HeaderSeparator = "icon" | "bullet" | "bar" | "none";
export type HeaderIconStyle =
  | "plain"
  | "filled-circle"
  | "filled-rounded"
  | "filled-square"
  | "outline-circle"
  | "outline-rounded"
  | "outline-square";
export type HeaderNameStyle = "normal" | "bold";
export type HeaderTitleStyle = "normal" | "italic";

export interface HeaderIconStyleDef {
  id: HeaderIconStyle;
  label: string;
  variant: "plain" | "filled" | "outline";
  shape: "none" | "circle" | "rounded" | "square";
}

export const HEADER_ICON_STYLES: HeaderIconStyleDef[] = [
  { id: "plain", label: "Plain", variant: "plain", shape: "none" },
  { id: "filled-circle", label: "Filled Circle", variant: "filled", shape: "circle" },
  { id: "filled-rounded", label: "Filled Rounded", variant: "filled", shape: "rounded" },
  { id: "filled-square", label: "Filled Square", variant: "filled", shape: "square" },
  { id: "outline-circle", label: "Outlined Circle", variant: "outline", shape: "circle" },
  { id: "outline-rounded", label: "Outlined Rounded", variant: "outline", shape: "rounded" },
  { id: "outline-square", label: "Outlined Square", variant: "outline", shape: "square" },
];

const VALID_ICON_STYLES = new Set<string>(HEADER_ICON_STYLES.map((s) => s.id));

export interface NormalizedHeaderConfig {
  alignment: HeaderAlignment;
  arrangement: HeaderArrangement;
  separator: HeaderSeparator;
  iconStyle: HeaderIconStyle;
  nameStyle: HeaderNameStyle;
  titleStyle: HeaderTitleStyle;
  sameLineTitle: boolean;
  photoPos: string;
}

export function normalizeHeaderConfig(
  raw: Record<string, unknown> | null | undefined,
): NormalizedHeaderConfig {
  const src = raw && typeof raw === "object" ? raw : {};

  const rawAlignment = src["alignment"];
  const rawArrangement = src["arrangement"];
  const rawSeparator = src["separator"];
  const rawIconStyle = src["iconStyle"];
  const rawNameStyle = src["nameStyle"];
  const rawTitleStyle = src["titleStyle"];
  const rawSameLineTitle = src["sameLineTitle"];
  const rawPhotoPos = src["photoPos"];

  const alignment: HeaderAlignment = rawAlignment === "center" ? "center" : "left";
  const arrangement: HeaderArrangement =
    rawArrangement === "stacked" || rawArrangement === "two-col" ? rawArrangement : "inline";
  const separator: HeaderSeparator =
    rawSeparator === "icon" ||
    rawSeparator === "bullet" ||
    rawSeparator === "bar" ||
    rawSeparator === "none"
      ? rawSeparator
      : "bar";
  const iconStyle: HeaderIconStyle =
    typeof rawIconStyle === "string" && VALID_ICON_STYLES.has(rawIconStyle)
      ? (rawIconStyle as HeaderIconStyle)
      : "plain";
  const nameStyle: HeaderNameStyle = rawNameStyle === "normal" ? "normal" : "bold";
  const titleStyle: HeaderTitleStyle = rawTitleStyle === "normal" ? "normal" : "italic";
  const sameLineTitle = typeof rawSameLineTitle === "boolean" ? rawSameLineTitle : true;
  const photoPos = typeof rawPhotoPos === "string" && rawPhotoPos ? rawPhotoPos : "right";

  return {
    alignment,
    arrangement,
    separator,
    iconStyle,
    nameStyle,
    titleStyle,
    sameLineTitle,
    photoPos,
  };
}
