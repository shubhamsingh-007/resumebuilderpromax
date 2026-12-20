export type DateFormatId =
  | "MMMM YYYY"
  | "MMM YYYY"
  | "MMM, YYYY"
  | "MMM 'YY"
  | "MM/YYYY"
  | "MM/YY"
  | "MM.YYYY"
  | "MM-YYYY"
  | "YYYY-MM"
  | "YYYY/MM"
  | "DD MMM YYYY"
  | "MMM DD, YYYY"
  | "DD/MM/YYYY"
  | "MM/DD/YYYY"
  | "YYYY";

export interface DateFormatOption {
  value: DateFormatId;
  example: string;
  label: string;
}

export const DEFAULT_DATE_FORMAT: DateFormatId = "MMM YYYY";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const DATE_FORMAT_IDS: readonly DateFormatId[] = [
  "MMMM YYYY",
  "MMM YYYY",
  "MMM, YYYY",
  "MMM 'YY",
  "MM/YYYY",
  "MM/YY",
  "MM.YYYY",
  "MM-YYYY",
  "YYYY-MM",
  "YYYY/MM",
  "DD MMM YYYY",
  "MMM DD, YYYY",
  "DD/MM/YYYY",
  "MM/DD/YYYY",
  "YYYY",
];

const EXAMPLE_DATE = "2023-09";

export function formatSingleDate(
  ym: string | null | undefined,
  format: string = DEFAULT_DATE_FORMAT,
): string {
  if (!ym) return "";
  const raw = String(ym).trim();
  if (!raw) return "";

  const parts = raw.split("-");
  const year = parts[0];
  if (!year) return raw;

  const monthNum = parts[1] ? Number.parseInt(parts[1], 10) : Number.NaN;
  const monthIdx = Number.isInteger(monthNum) ? monthNum - 1 : -1;

  if (format === "YYYY" || monthIdx < 0 || monthIdx > 11) {
    return year;
  }

  const mm = String(monthIdx + 1).padStart(2, "0");
  const yy = year.length >= 2 ? year.slice(-2) : year;
  const shortMonth = SHORT_MONTHS[monthIdx];
  const fullMonth = FULL_MONTHS[monthIdx];

  const dayNum = parts[2] ? Number.parseInt(parts[2], 10) : Number.NaN;
  const dd =
    Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31
      ? String(dayNum).padStart(2, "0")
      : "01";

  switch (format) {
    case "MMMM YYYY":
      return `${fullMonth} ${year}`;
    case "MMM YYYY":
      return `${shortMonth} ${year}`;
    case "MMM, YYYY":
      return `${shortMonth}, ${year}`;
    case "MMM 'YY":
      return `${shortMonth} '${yy}`;
    case "MM/YYYY":
      return `${mm}/${year}`;
    case "MM/YY":
      return `${mm}/${yy}`;
    case "MM.YYYY":
      return `${mm}.${year}`;
    case "MM-YYYY":
      return `${mm}-${year}`;
    case "YYYY-MM":
      return `${year}-${mm}`;
    case "YYYY/MM":
      return `${year}/${mm}`;
    case "DD MMM YYYY":
      return `${dd} ${shortMonth} ${year}`;
    case "MMM DD, YYYY":
      return `${shortMonth} ${dd}, ${year}`;
    case "DD/MM/YYYY":
      return `${dd}/${mm}/${year}`;
    case "MM/DD/YYYY":
      return `${mm}/${dd}/${year}`;
    default:
      return `${shortMonth} ${year}`;
  }
}

export function formatDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
  present?: boolean,
  format: string = DEFAULT_DATE_FORMAT,
): string {
  const s = formatSingleDate(start, format);
  const e = present ? "Present" : formatSingleDate(end, format);
  if (s && e) return `${s} – ${e}`;
  return s || e || "";
}

export const DATE_FORMAT_OPTIONS: readonly DateFormatOption[] = DATE_FORMAT_IDS.map((value) => {
  const example = formatSingleDate(EXAMPLE_DATE, value);
  return {
    value,
    example,
    label: `${value} (${example})`,
  };
});
