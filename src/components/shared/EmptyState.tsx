import { AlertTriangle, CalendarX2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="border-dashed bg-slate-50/50">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-3 rounded-full bg-white p-3 shadow-xs border border-slate-200">
          <CalendarX2 className="h-6 w-6 text-[#64748B]" aria-hidden="true" />
        </div>
        <p className="text-base font-semibold text-[#17324D]">{title}</p>
        {description && <p className="mt-1 max-w-md text-sm text-[#64748B]">{description}</p>}
        {action && <div className="mt-4">{action}</div>}
      </CardContent>
    </Card>
  );
}

export function SetupNoticeBanner() {
  const t = useTranslations("common");
  return (
    <div
      role="status"
      className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-amber-950"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-2.5 text-xs sm:text-sm">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <div>
          <span className="font-semibold">{t("setupNoticeTitle")}: </span>
          <span>{t("setupNoticeDescription")}</span>
        </div>
      </div>
    </div>
  );
}
