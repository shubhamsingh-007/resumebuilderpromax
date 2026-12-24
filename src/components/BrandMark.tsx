export default function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-[26%] bg-[#292524] shadow-xs ${className}`}
    >
      <svg viewBox="0 0 48 48" className="h-[68%] w-[68%]" fill="none" aria-hidden="true">
        <rect x="8" y="10" width="32" height="5" rx="2.5" fill="#FFFFFF" />
        <rect x="8" y="19" width="24" height="5" rx="2.5" fill="#FFFFFF" opacity="0.75" />
        <rect x="8" y="28" width="32" height="5" rx="2.5" fill="#FFFFFF" />
        <rect x="8" y="37" width="16" height="5" rx="2.5" fill="#F27BA7" />
      </svg>
    </span>
  );
}
