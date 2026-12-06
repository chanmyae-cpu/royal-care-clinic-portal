import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAvailableSlotsForDoctorDate } from "@/features/appointments/queries";

const querySchema = z.object({
  doctorId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    doctorId: searchParams.get("doctorId"),
    date: searchParams.get("date"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid doctorId or date parameter" },
      { status: 400 }
    );
  }

  const slots = await getAvailableSlotsForDoctorDate(parsed.data.doctorId, parsed.data.date);
  return NextResponse.json({
    doctorId: parsed.data.doctorId,
    date: parsed.data.date,
    slots,
  });
}
