import React from "react";

interface DarkSectionIconProps {
  type: string;
  className?: string;
}

/**
 * Solid dark-filled section icons matching the clean high-contrast FlowCV aesthetic.
 * Inherits color via `currentColor` (default `#18152B` in Content cards & Layout pills).
 */
export function DarkSectionIcon({ type, className = "w-5 h-5" }: DarkSectionIconProps) {
  const key = (type || "").toLowerCase();

  switch (key) {
    case "summary":
    case "profile":
      // ID card / profile badge
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M3 5.75C3 4.7835 3.7835 4 4.75 4H19.25C20.2165 4 21 4.7835 21 5.75V18.25C21 19.2165 20.2165 20 19.25 20H4.75C3.7835 20 3 19.2165 3 18.25V5.75ZM8.5 11.25C9.60457 11.25 10.5 10.3546 10.5 9.25C10.5 8.14543 9.60457 7.25 8.5 7.25C7.39543 7.25 6.5 8.14543 6.5 9.25C6.5 10.3546 7.39543 11.25 8.5 11.25ZM5.5 16.25C5.5 14.4551 6.84315 13 8.5 13C10.1569 13 11.5 14.4551 11.5 16.25V16.75H5.5V16.25ZM13.5 8.5C13.5 8.08579 13.8358 7.75 14.25 7.75H17.75C18.1642 7.75 18.5 8.08579 18.5 8.5C18.5 8.91421 18.1642 9.25 17.75 9.25H14.25C13.8358 9.25 13.5 8.91421 13.5 8.5ZM13.5 12C13.5 11.5858 13.8358 11.25 14.25 11.25H17.75C18.1642 11.25 18.5 11.5858 18.5 12C18.5 12.4142 18.1642 12.75 17.75 12.75H14.25C13.8358 12.75 13.5 12.4142 13.5 12ZM14.25 14.75C13.8358 14.75 13.5 15.0858 13.5 15.5C13.5 15.9142 13.8358 16.25 14.25 16.25H16.75C17.1642 16.25 17.5 15.9142 17.5 15.5C17.5 15.0858 17.1642 14.75 16.75 14.75H14.25Z"
          />
        </svg>
      );

    case "experience":
    case "work":
      // Solid briefcase
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M9 4.5C9 3.67157 9.67157 3 10.5 3H13.5C14.3284 3 15 3.67157 15 4.5V6H19.25C20.2165 6 21 6.7835 21 7.75V11.5H13.5V10.75C13.5 10.3358 13.1642 10 12.75 10H11.25C10.8358 10 10.5 10.3358 10.5 10.75V11.5H3V7.75C3 6.7835 3.7835 6 4.75 6H9V4.5ZM10.5 6H13.5V4.5H10.5V6Z" />
          <path d="M3 13V18.25C3 19.2165 3.7835 20 4.75 20H19.25C20.2165 20 21 19.2165 21 18.25V13H13.5V13.75C13.5 14.1642 13.1642 14.5 12.75 14.5H11.25C10.8358 14.5 10.5 14.1642 10.5 13.75V13H3Z" />
        </svg>
      );

    case "internship":
      // Solid 5-point star
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2.75L14.87 8.56L21.28 9.49L16.64 14.01L17.74 20.4L12 17.38L6.26 20.4L7.36 14.01L2.72 9.49L9.13 8.56L12 2.75Z" />
        </svg>
      );

    case "education":
      // Solid graduation cap
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 3.5L1.75 8.75L12 14L20.5 9.65V15.5H22.25V8.75L12 3.5Z" />
          <path d="M5.5 12.1V16.4C5.5 18.35 8.41 20 12 20C15.59 20 18.5 18.35 18.5 16.4V12.1L12 15.42L5.5 12.1Z" />
        </svg>
      );

    case "skills":
      // Solid head/mind with brain/bulb motif
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M12 2.5C7.86 2.5 4.5 5.69 4.5 9.63C4.5 11.79 5.52 13.72 7.12 15.02V18.75C7.12 19.44 7.68 20 8.37 20H14.13C14.82 20 15.38 19.44 15.38 18.75V17.25H16.75C17.85 17.25 18.75 16.35 18.75 15.25V13.45L20.14 12.68C20.58 12.44 20.72 11.87 20.44 11.45L18.92 9.22C18.69 5.47 15.69 2.5 12 2.5ZM11.5 6.75C12.74 6.75 13.75 7.76 13.75 9C13.75 10.24 12.74 11.25 11.5 11.25C10.26 11.25 9.25 10.24 9.25 9C9.25 7.76 10.26 6.75 11.5 6.75Z"
          />
        </svg>
      );

    case "certifications":
    case "certificates":
      // Solid certificate / ribbon badge
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M12 2.75C8.55 2.75 5.75 5.55 5.75 9C5.75 11.12 6.81 12.99 8.43 14.12L7.5 21.25L12 19L16.5 21.25L15.57 14.12C17.19 12.99 18.25 11.12 18.25 9C18.25 5.55 15.45 2.75 12 2.75ZM12 6.5C13.38 6.5 14.5 7.62 14.5 9C14.5 10.38 13.38 11.5 12 11.5C10.62 11.5 9.5 10.38 9.5 9C9.5 7.62 10.62 6.5 12 6.5Z"
          />
        </svg>
      );

    case "awards":
    case "achievements":
      // Solid trophy / rosette medal
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M7.5 3.5H16.5V5.25H20V8.25C20 10.35 18.45 12.08 16.41 12.42C15.72 13.86 14.37 14.92 12.75 15.2V18H16V20H8V18H11.25V15.2C9.63 14.92 8.28 13.86 7.59 12.42C5.55 12.08 4 10.35 4 8.25V5.25H7.5V3.5ZM5.75 7V8.25C5.75 9.29 6.45 10.17 7.41 10.43C7.35 10.01 7.31 9.58 7.31 9.14V7H5.75ZM18.25 7H16.69V9.14C16.69 9.58 16.65 10.01 16.59 10.43C17.55 10.17 18.25 9.29 18.25 8.25V7Z" />
        </svg>
      );

    case "projects":
      // Solid folder
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M3 6.25C3 5.00736 4.00736 4 5.25 4H9.17C9.77 4 10.34 4.24 10.76 4.66L12.1 6H18.75C19.9926 6 21 7.00736 21 8.25V17.75C21 18.9926 19.9926 20 18.75 20H5.25C4.00736 20 3 18.9926 3 17.75V6.25Z" />
        </svg>
      );

    case "interests":
    case "hobbies":
      // Solid paintbrush / creative interest icon
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19.71 3.29C19.04 2.62 17.96 2.62 17.29 3.29L10.37 10.21C11.61 10.75 12.63 11.77 13.17 13.01L20.09 6.09C20.76 5.42 20.76 4.34 20.09 3.67L19.71 3.29Z" />
          <path d="M8.75 11.75C6.82 11.75 5.25 13.32 5.25 15.25C5.25 16.53 4.39 17.64 3.16 18.01C4.14 19.55 5.88 20.5 7.85 20.5C10.83 20.5 13.25 18.08 13.25 15.1C13.25 13.25 11.24 11.75 8.75 11.75Z" />
        </svg>
      );

    case "languages":
      // Solid globe
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M12 2.5C6.75 2.5 2.5 6.75 2.5 12C2.5 17.25 6.75 21.5 12 21.5C17.25 21.5 21.5 17.25 21.5 12C21.5 6.75 17.25 2.5 12 2.5ZM4.63 11.25H7.78C7.92 9.15 8.56 7.26 9.54 5.84C6.91 6.71 4.94 8.76 4.63 11.25ZM9.3 11.25H14.7C14.54 8.95 13.68 6.84 12 5.14C10.32 6.84 9.46 8.95 9.3 11.25ZM16.22 11.25H19.37C19.06 8.76 17.09 6.71 14.46 5.84C15.44 7.26 16.08 9.15 16.22 11.25ZM19.37 12.75H16.22C16.08 14.85 15.44 16.74 14.46 18.16C17.09 17.29 19.06 15.24 19.37 12.75ZM14.7 12.75H9.3C9.46 15.05 10.32 17.16 12 18.86C13.68 17.16 14.54 15.05 14.7 12.75ZM7.78 12.75H4.63C4.94 15.24 6.91 17.29 9.54 18.16C8.56 16.74 7.92 14.85 7.78 12.75Z"
          />
        </svg>
      );

    case "courses":
      // Solid open book
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M11.25 5.25C9.5 4.25 7 3.75 4.25 4.25C3.56 4.38 3 4.99 3 5.7V17.75C3 18.61 3.76 19.27 4.61 19.14C7.05 18.76 9.32 19.14 11.25 20.25V5.25Z" />
          <path d="M12.75 5.25C14.5 4.25 17 3.75 19.75 4.25C20.44 4.38 21 4.99 21 5.7V17.75C21 18.61 20.24 19.27 19.39 19.14C16.95 18.76 14.68 19.14 12.75 20.25V5.25Z" />
        </svg>
      );

    case "organisations":
    case "organizations":
    case "positions":
    case "volunteering":
      // Solid building / organization
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M4.5 20.5V5.25C4.5 4.28 5.28 3.5 6.25 3.5H17.75C18.72 3.5 19.5 4.28 19.5 5.25V20.5H14V16.5H10V20.5H4.5ZM8.5 7.25H10.5V9.25H8.5V7.25ZM13.5 7.25H15.5V9.25H13.5V7.25ZM8.5 11.25H10.5V13.25H8.5V11.25ZM13.5 11.25H15.5V13.25H13.5V11.25Z"
          />
        </svg>
      );

    case "publications":
      // Solid document
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M5.75 3C4.78 3 4 3.78 4 4.75V19.25C4 20.22 4.78 21 5.75 21H18.25C19.22 21 20 20.22 20 19.25V8.5L14.5 3H5.75ZM8 11.5C8 11.09 8.34 10.75 8.75 10.75H15.25C15.66 10.75 16 11.09 16 11.5C16 11.91 15.66 12.25 15.25 12.25H8.75C8.34 12.25 8 11.91 8 11.5ZM8.75 14.75C8.34 14.75 8 15.09 8 15.5C8 15.91 8.34 16.25 8.75 16.25H13.25C13.66 16.25 14 15.91 14 15.5C14 15.09 13.66 14.75 13.25 14.75H8.75Z"
          />
        </svg>
      );

    case "references":
      // Solid people group
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M9 11.5C11.07 11.5 12.75 9.82 12.75 7.75C12.75 5.68 11.07 4 9 4C6.93 4 5.25 5.68 5.25 7.75C5.25 9.82 6.93 11.5 9 11.5Z" />
          <path d="M16.5 12C18.02 12 19.25 10.77 19.25 9.25C19.25 7.73 18.02 6.5 16.5 6.5C14.98 6.5 13.75 7.73 13.75 9.25C13.75 10.77 14.98 12 16.5 12Z" />
          <path d="M3.25 18.5C3.25 15.46 5.82 13 9 13C12.18 13 14.75 15.46 14.75 18.5V19.75H3.25V18.5Z" />
          <path d="M15.88 13.57C16.08 13.52 16.29 13.5 16.5 13.5C18.85 13.5 20.75 15.3 20.75 17.5V19.75H16.25V18.5C16.25 16.62 16.12 14.92 15.88 13.57Z" />
        </svg>
      );

    case "declaration":
      // Solid pen / signature
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M16.86 3.49L20.51 7.14L9.38 18.27L4.5 19.5L5.73 14.62L16.86 3.49Z" />
          <path d="M4 20.5H20V22H4V20.5Z" />
        </svg>
      );

    default:
      // Solid layers / custom section
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 3.25L2.75 8.25L12 13.25L21.25 8.25L12 3.25Z" />
          <path d="M2.75 12.5L12 17.5L21.25 12.5L19.6 11.6L12 15.72L4.4 11.6L2.75 12.5Z" />
          <path d="M2.75 16.5L12 21.5L21.25 16.5L19.6 15.6L12 19.72L4.4 15.6L2.75 16.5Z" />
        </svg>
      );
  }
}

export function DarkAccountIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="12" cy="8" r="4.25" />
      <path d="M4.25 19.25C4.25 15.66 7.72 13.5 12 13.5C16.28 13.5 19.75 15.66 19.75 19.25C19.75 20.08 19.08 20.75 18.25 20.75H5.75C4.92 20.75 4.25 20.08 4.25 19.25Z" />
    </svg>
  );
}

export function DarkLogOutIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M5.75 3.5C4.51 3.5 3.5 4.51 3.5 5.75V18.25C3.5 19.49 4.51 20.5 5.75 20.5H11.5C12.33 20.5 13 19.83 13 19V16.75C13 16.2 12.55 15.75 12 15.75C11.45 15.75 11 16.2 11 16.75V18H6V6H11V7.25C11 7.8 11.45 8.25 12 8.25C12.55 8.25 13 7.8 13 7.25V5C13 4.17 12.33 3.5 11.5 3.5H5.75Z" />
      <path d="M16 7.75C16 7.12 16.74 6.79 17.21 7.21L21.02 11.44C21.33 11.76 21.33 12.24 21.02 12.56L17.21 16.79C16.74 17.21 16 16.88 16 16.25V13.5H10C9.31 13.5 8.75 12.94 8.75 12.25V11.75C8.75 11.06 9.31 10.5 10 10.5H16V7.75Z" />
    </svg>
  );
}

export function PersonalDetailsIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="8.5" cy="9" r="3" />
      <path d="M3.5 18c0-2.6 2.2-4.5 5-4.5s5 1.9 5 4.5" />
      <line x1="15" y1="9" x2="20.5" y2="9" />
      <line x1="15" y1="13" x2="20.5" y2="13" />
      <line x1="15" y1="17" x2="18.5" y2="17" />
    </svg>
  );
}
