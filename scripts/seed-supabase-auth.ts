/**
 * Synthetic Supabase Auth Seeder for Royal Care Clinic (Development / Testing Only)
 * Provisions synthetic demo accounts across all 4 roles (admin, staff, doctor, patient)
 * along with sample weekly 20-minute schedules. Never run with real patient PII.
 */
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }

  const admin = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const demoPassword = process.env.DEMO_SEED_PASSWORD || "RoyalCareDemo2026!";

  const users = [
    {
      email: "admin@royalcare-demo.example",
      fullName: "U Min Htet (Clinic Owner)",
      phone: "+95-9-000-0001",
      role: "admin",
    },
    {
      email: "staff@royalcare-demo.example",
      fullName: "Daw Su Myat (Reception)",
      phone: "+95-9-000-0002",
      role: "staff",
    },
    {
      email: "dr.kyaw@royalcare-demo.example",
      fullName: "Dr. Kyaw Zin Win",
      phone: "+95-9-000-0003",
      role: "doctor",
      specialtySlug: "general-medicine",
      slug: "dr-kyaw-zin-win",
      qualEn: "MBBS, MMedSc (Internal Medicine)",
      qualMy: "MBBS, MMedSc (အထွေထွေရောဂါကု)",
      bioEn: "Senior general physician specializing in preventive care and chronic wellness.",
      bioMy: "ကာကွယ်ကုသရေးနှင့် အထွေထွေကျန်းမာရေးဆိုင်ရာ အတွေ့အကြုံရင့် ဆရာဝန်ကြီး။",
    },
    {
      email: "dr.thida@royalcare-demo.example",
      fullName: "Dr. Thida Aye",
      phone: "+95-9-000-0004",
      role: "doctor",
      specialtySlug: "cardiology",
      slug: "dr-thida-aye",
      qualEn: "MBBS, MRCP (Cardiology)",
      qualMy: "MBBS, MRCP (နှလုံးအထူးကု)",
      bioEn: "Cardiology specialist focused on hypertension and structured heart evaluations.",
      bioMy: "သွေးတိုးနှင့် နှလုံးကျန်းမာရေး စစ်ဆေးကုသမှု အထူးကုဆရာဝန်ကြီး။",
    },
    {
      email: "dr.naylin@royalcare-demo.example",
      fullName: "Dr. Nay Lin Tun",
      phone: "+95-9-000-0005",
      role: "doctor",
      specialtySlug: "pediatrics",
      slug: "dr-nay-lin-tun",
      qualEn: "MBBS, DCH (Pediatrics)",
      qualMy: "MBBS, DCH (ကလေးအထူးကု)",
      bioEn: "Pediatric clinician dedicated to child growth monitoring and family guidance.",
      bioMy: "ကလေးငယ်များ ကျန်းမာရေးနှင့် ဖွံ့ဖြိုးမှု စောင့်ရှောက်ရေး အထူးကုဆရာဝန်။",
    },
    {
      email: "patient@royalcare-demo.example",
      fullName: "Ko Aung Myo (Demo Patient)",
      phone: "+95-9-000-0006",
      role: "patient",
    },
  ];

  const { data: specialties } = await admin.from("specialties").select("id, slug");
  const specMap = new Map((specialties ?? []).map((s) => [s.slug as string, s.id as string]));

  for (const u of users) {
    const { data: created, error } = await admin.auth.admin.createUser({
      email: u.email,
      password: demoPassword,
      email_confirm: true,
      user_metadata: {
        full_name: u.fullName,
        phone: u.phone,
        preferred_language: "en",
      },
    });

    if (error && !error.message.includes("already")) {
      console.error(`Failed creating ${u.email}:`, error.message);
      continue;
    }

    const userId = created?.user?.id;
    if (!userId) continue;

    await admin
      .from("profiles")
      .update({ role: u.role, full_name: u.fullName, phone: u.phone })
      .eq("id", userId);

    if (u.role !== "patient") {
      await admin.from("patients").delete().eq("profile_id", userId);
    }

    if (u.role === "doctor" && u.specialtySlug) {
      const specialtyId = specMap.get(u.specialtySlug);
      if (!specialtyId) continue;

      const { data: docRow } = await admin
        .from("doctors")
        .upsert(
          {
            profile_id: userId,
            specialty_id: specialtyId,
            slug: u.slug,
            qualification_en: u.qualEn,
            qualification_my: u.qualMy,
            bio_en: u.bioEn,
            bio_my: u.bioMy,
            consultation_info_en: "20-minute outpatient consultation slots",
            consultation_info_my: "မိနစ် ၂၀ ကြိုတင်ရက်ချိန်းဖြင့် တိုင်ပင်ကုသပေးပါသည်",
            is_available: true,
          },
          { onConflict: "profile_id" }
        )
        .select("id")
        .single();

      if (docRow?.id) {
        for (const dow of [1, 2, 3, 4, 5, 6]) {
          await admin.from("doctor_schedules").upsert(
            {
              doctor_id: docRow.id,
              day_of_week: dow,
              start_time: "09:00",
              end_time: dow === 6 ? "13:00" : "16:00",
              break_start: dow === 6 ? null : "12:00",
              break_end: dow === 6 ? null : "13:00",
              is_active: true,
            },
            { onConflict: "doctor_id,day_of_week" }
          );
        }
      }
    }
  }

  console.log("Synthetic Royal Care Clinic seed complete.");
}

void main();
