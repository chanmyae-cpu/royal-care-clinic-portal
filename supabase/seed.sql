-- Royal Care Clinic — Synthetic Development & Testing Seed Data
-- All names, emails, phones, and booking references below are 100% synthetic.
-- Safe to re-run (idempotent ON CONFLICT clauses).

-- 1. Clinic Settings (synthetic placeholder contact details; configure real clinic info in Admin Settings)
UPDATE public.clinic_settings
SET
  clinic_name_en = 'Royal Care Clinic',
  clinic_name_my = 'Royal Care ဆေးခန်း',
  clinic_timezone = 'Asia/Yangon',
  appointment_duration_minutes = 20,
  cancellation_deadline_hours = 2,
  booking_advance_days = 30,
  contact_address_en = 'Clinic Address Placeholder (Update in Admin Settings)',
  contact_address_my = 'ဆေးခန်းလိပ်စာ နမူနာ (Admin Settings တွင် ပြင်ဆင်ပါ)',
  contact_phone = '+95-00-000-0000',
  contact_email = 'info@royalcare-demo.example'
WHERE singleton_key = true;

-- 2. Medical Specialties
INSERT INTO public.specialties (id, slug, name_en, name_my, description_en, description_my, icon_name, is_active, sort_order)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'general-medicine',
    'General Medicine',
    'အထွေထွေရောဂါကု',
    'Primary care consultations, preventive health checks, and acute symptom evaluation.',
    'အထွေထွေ ကျန်းမာရေး စစ်ဆေးခြင်း၊ ကာကွယ်ကုသခြင်းနှင့် နေ့စဉ် ကျန်းမာရေး ဆွေးနွေးတိုင်ပင်ခြင်း။',
    'stethoscope',
    true,
    1
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'cardiology',
    'Cardiology',
    'နှလုံးအထူးကု',
    'Heart health evaluations, blood pressure management, and cardiovascular follow-up care.',
    'နှလုံးကျန်းမာရေး စစ်ဆေးခြင်း၊ သွေးတိုးရောဂါ ထိန်းညှိခြင်းနှင့် နှလုံးဆိုင်ရာ နောက်ဆက်တွဲ စောင့်ရှောက်မှု။',
    'heart-pulse',
    true,
    2
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'pediatrics',
    'Pediatrics',
    'ကလေးအထူးကု',
    'Child wellness visits, developmental monitoring, and family-friendly pediatric consultations.',
    'ကလေးငယ်များ ကျန်းမာရေး စစ်ဆေးခြင်း၊ ကြီးထွားဖွံ့ဖြိုးမှု စောင့်ကြည့်ခြင်းနှင့် မိသားစုနှင့်အတူ ဆွေးနွေးတိုင်ပင်ခြင်း။',
    'baby',
    true,
    3
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'dermatology',
    'Dermatology',
    'အရေပြားအထူးကု',
    'Skin, hair, and allergy consultations with clear care guidance.',
    'အရေပြား၊ ဆံပင်နှင့် ဓာတ်မတည့်မှုဆိုင်ရာ ပြဿနာများကို စနစ်တကျ ဆွေးနွေးကုသခြင်း။',
    'sparkles',
    true,
    4
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'orthopedics',
    'Orthopedics',
    'အရိုးအကြောအဆစ်အထူးကု',
    'Bone, joint, posture, and mobility assessment for everyday recovery.',
    'အရိုး၊ အဆစ်နှင့် ကြွက်သားဆိုင်ရာ နာကျင်မှုများနှင့် လှုပ်ရှားနိုင်စွမ်း ပြန်လည်ကောင်းမွန်ရေး စစ်ဆေးခြင်း။',
    'bone',
    true,
    5
  )
ON CONFLICT (slug) DO UPDATE SET
  name_en = EXCLUDED.name_en,
  name_my = EXCLUDED.name_my,
  description_en = EXCLUDED.description_en,
  description_my = EXCLUDED.description_my,
  icon_name = EXCLUDED.icon_name,
  sort_order = EXCLUDED.sort_order;

-- Note: Synthetic users in auth.users (admin, staff, doctors, patients) are provisioned
-- via scripts/seed-supabase-auth.ts using the Supabase Auth Admin API so password hashes
-- and JWT auth identities remain 100% compatible with Supabase Auth.
