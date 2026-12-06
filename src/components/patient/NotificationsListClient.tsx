"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bell, CheckCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/features/notifications/actions";
import { formatClinicDateTime } from "@/lib/date-time/yangon";
import { useRouter } from "@/i18n/navigation";
import type { LocaleCode, NotificationRow } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export function NotificationsListClient({
  notifications,
  timeZone,
}: {
  notifications: NotificationRow[];
  timeZone: string;
}) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleMarkAll() {
    startTransition(async () => {
      await markAllNotificationsReadAction();
      router.refresh();
    });
  }

  function handleMarkOne(id: string) {
    startTransition(async () => {
      await markNotificationReadAction(id);
      router.refresh();
    });
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-4">
      {unreadCount > 0 && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={handleMarkAll} disabled={isPending}>
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            <span>{t("patientPortal.markAllRead")}</span>
          </Button>
        </div>
      )}

      {notifications.length === 0 ? (
        <EmptyState title={t("patientPortal.noNotifications")} />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <Card
              key={n.id}
              className={n.is_read ? "bg-white" : "border-[#159A91]/40 bg-[#159A91]/5"}
            >
              <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <Bell
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      n.is_read ? "text-[#64748B]" : "text-[#159A91]"
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#17324D]">
                      {pickLocalizedText(locale, n.title_en, n.title_my)}
                    </p>
                    <p className="mt-0.5 text-sm text-[#64748B]">
                      {pickLocalizedText(locale, n.message_en, n.message_my)}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {formatClinicDateTime(n.created_at, locale, timeZone)}
                    </p>
                  </div>
                </div>
                {!n.is_read && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleMarkOne(n.id)}
                  >
                    {t("patientPortal.markRead")}
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
