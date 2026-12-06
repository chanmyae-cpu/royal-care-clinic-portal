import { getTranslations, setRequestLocale } from "next-intl/server";
import { AcceptInviteForm } from "@/components/shared/AcceptInviteForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale } = await params;
  const { token } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("auth");

  if (!token) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t("inviteTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-[#B91C1C]">{t("inviteInvalid")}</CardContent>
      </Card>
    );
  }

  return <AcceptInviteForm token={token} />;
}
