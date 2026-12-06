import { cn } from "@/lib/utils/cn";

interface RoyalCareLogoProps {
  className?: string;
  showWordmark?: boolean;
  subtitle?: string;
  compact?: boolean;
}

export function RoyalCareLogo({
  className,
  showWordmark = true,
  subtitle,
  compact = false,
}: RoyalCareLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width={compact ? 34 : 40}
        height={compact ? 34 : 40}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="3" y="3" width="42" height="42" rx="12" fill="#17324D" />
        <rect
          x="4"
          y="4"
          width="40"
          height="40"
          rx="11"
          stroke="#C7A45D"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <path
          d="M14.5 18.5L18.5 13.5L24 17.5L29.5 13.5L33.5 18.5L31.5 22.5H16.5L14.5 18.5Z"
          fill="#C7A45D"
        />
        <path
          d="M22.25 24.5H25.75V28.75H30V32.25H25.75V36.5H22.25V32.25H18V28.75H22.25V24.5Z"
          fill="#159A91"
        />
        <rect x="22.8" y="25.1" width="2.4" height="10.8" rx="0.8" fill="#FFFFFF" fillOpacity="0.92" />
        <rect x="18.6" y="29.3" width="10.8" height="2.4" rx="0.8" fill="#FFFFFF" fillOpacity="0.92" />
      </svg>
      {showWordmark && (
        <div className="flex flex-col leading-tight">
          <span className="text-base font-semibold tracking-tight text-[#17324D]">
            Royal Care Clinic
          </span>
          {subtitle && <span className="text-xs text-[#64748B]">{subtitle}</span>}
        </div>
      )}
    </div>
  );
}
