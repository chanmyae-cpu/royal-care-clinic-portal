import { cn } from "@/lib/utils/cn";

function getDoctorInitials(fullName: string): string {
  const cleaned = fullName
    .replace(/^(dr\.?|prof\.?|u|daw)\s+/i, "")
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "DR";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function DoctorAvatar({
  fullName,
  isAvailable = true,
  size = "md",
  className,
}: {
  fullName: string;
  isAvailable?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const initials = getDoctorInitials(fullName);
  const sizeClass =
    size === "lg"
      ? "h-14 w-14 text-base"
      : size === "sm"
        ? "h-9 w-9 text-xs"
        : "h-11 w-11 text-sm";

  return (
    <div className={cn("relative inline-flex shrink-0", className)}>
      <div
        className={cn(
          "flex items-center justify-center rounded-full border border-[#159A91]/25 bg-[#17324D] font-semibold tracking-wide text-white shadow-xs",
          sizeClass
        )}
        aria-hidden="true"
      >
        {initials}
      </div>
      <span
        className={cn(
          "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white",
          isAvailable ? "bg-[#159A91]" : "bg-slate-400"
        )}
        aria-hidden="true"
      />
    </div>
  );
}
