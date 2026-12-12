import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "royal-care-clinic",
      timezone: process.env.CLINIC_DEFAULT_TIMEZONE || "Asia/Yangon",
      supabaseConfigured: isSupabaseConfigured(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
