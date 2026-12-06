"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LocaleError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("common");

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t("unexpectedError")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="teal" onClick={() => reset()}>
            {t("back")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
