import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { AppointmentStatus } from "@/types/database";

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const t = useTranslations("statuses");

  const variantMap: Record<
    AppointmentStatus,
    "teal" | "destructive" | "success" | "warning"
  > = {
    confirmed: "teal",
    cancelled: "destructive",
    completed: "success",
    no_show: "warning",
  };

  return <Badge variant={variantMap[status]}>{t(status)}</Badge>;
}
