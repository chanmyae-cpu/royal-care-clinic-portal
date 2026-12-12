import type { Metadata } from "next";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { Inter, Noto_Sans_Myanmar } from "next/font/google";
import { notFound } from "next/navigation";
import { SetupNoticeBanner } from "@/components/shared/EmptyState";
import { ToastProvider } from "@/components/ui/toast";
import { routing } from "@/i18n/routing";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import "../globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansMyanmar = Noto_Sans_Myanmar({
  subsets: ["myanmar"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-myanmar",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Royal Care Clinic",
  description: "Bilingual clinic management and 20-minute appointment booking system",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const configured = isSupabaseConfigured();

  return (
    <html lang={locale} data-scroll-behavior="smooth" className={`${inter.variable} ${notoSansMyanmar.variable}`}>
      <body className="min-h-screen bg-[#F8FAFC] text-[#1E293B] antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ToastProvider>
            {!configured && <SetupNoticeBanner />}
            {children}
          </ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
