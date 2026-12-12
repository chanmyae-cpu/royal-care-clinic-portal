import { NextResponse, type NextRequest } from "next/server";
import { getAvailableSlotsForDoctorDate } from "@/features/appointments/queries";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { slotsQuerySchema } from "@/lib/validations/schemas";

export async function GET(request: NextRequest) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "local";

  const rl = checkRateLimit(`api:slots:${clientIp}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait before checking availability again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rl.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = slotsQuerySchema.safeParse({
    doctorId: searchParams.get("doctorId"),
    date: searchParams.get("date"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid doctorId or date parameter" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const slots = await getAvailableSlotsForDoctorDate(parsed.data.doctorId, parsed.data.date);
  return NextResponse.json(
    {
      doctorId: parsed.data.doctorId,
      date: parsed.data.date,
      slots,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
