import http from "node:http";
import crypto from "node:crypto";
import { zonedDateTimeToUtc } from "../../../src/lib/date-time/yangon";

type Role = "patient" | "doctor" | "staff" | "admin";

interface StoreUser {
  id: string;
  email: string;
  password: string;
  user_metadata: Record<string, unknown>;
}

const PORT = Number(process.env.TEST_SUPABASE_PORT || 54321);
const SERVICE_KEY = "test-service-role-key";

const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const STAFF_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
const DOC1_UID = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";
const DOC2_UID = "cccccccc-cccc-4ccc-8ccc-ccccccccccc2";
const PAT1_UID = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
const PAT2_UID = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";

const SPEC1_ID = "11111111-1111-4111-8111-111111111101";
const SPEC2_ID = "11111111-1111-4111-8111-111111111102";
const DOC1_ID = "22222222-2222-4222-8222-222222222201";
const DOC2_ID = "22222222-2222-4222-8222-222222222202";
const PAT1_ID = "33333333-3333-4333-8333-333333333301";
const PAT2_ID = "33333333-3333-4333-8333-333333333302";

const nowIso = new Date().toISOString();

const db = {
  users: [
    {
      id: ADMIN_ID,
      email: "admin@royalcare-demo.example",
      password: "Password123!",
      user_metadata: { full_name: "U Min Htet (Owner)" },
    },
    {
      id: STAFF_ID,
      email: "staff@royalcare-demo.example",
      password: "Password123!",
      user_metadata: { full_name: "Daw Su Myat (Staff)" },
    },
    {
      id: DOC1_UID,
      email: "dr.kyaw@royalcare-demo.example",
      password: "Password123!",
      user_metadata: { full_name: "Dr. Kyaw Zin Win" },
    },
    {
      id: DOC2_UID,
      email: "dr.thida@royalcare-demo.example",
      password: "Password123!",
      user_metadata: { full_name: "Dr. Thida Aye" },
    },
    {
      id: PAT1_UID,
      email: "patient@royalcare-demo.example",
      password: "Password123!",
      user_metadata: { full_name: "Ko Aung Myo" },
    },
    {
      id: PAT2_UID,
      email: "patient2@royalcare-demo.example",
      password: "Password123!",
      user_metadata: { full_name: "Ma Aye Chan" },
    },
  ] as StoreUser[],

  tokens: new Map<string, string>(),

  profiles: [
    {
      id: ADMIN_ID,
      full_name: "U Min Htet (Owner)",
      email: "admin@royalcare-demo.example",
      phone: "+95-9-000-0001",
      role: "admin" as Role,
      preferred_language: "en",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: STAFF_ID,
      full_name: "Daw Su Myat (Staff)",
      email: "staff@royalcare-demo.example",
      phone: "+95-9-000-0002",
      role: "staff" as Role,
      preferred_language: "en",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: DOC1_UID,
      full_name: "Dr. Kyaw Zin Win",
      email: "dr.kyaw@royalcare-demo.example",
      phone: "+95-9-000-0003",
      role: "doctor" as Role,
      preferred_language: "en",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: DOC2_UID,
      full_name: "Dr. Thida Aye",
      email: "dr.thida@royalcare-demo.example",
      phone: "+95-9-000-0004",
      role: "doctor" as Role,
      preferred_language: "en",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: PAT1_UID,
      full_name: "Ko Aung Myo",
      email: "patient@royalcare-demo.example",
      phone: "+95-9-000-0006",
      role: "patient" as Role,
      preferred_language: "en",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: PAT2_UID,
      full_name: "Ma Aye Chan",
      email: "patient2@royalcare-demo.example",
      phone: "+95-9-000-0007",
      role: "patient" as Role,
      preferred_language: "en",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ] as Array<Record<string, unknown>>,

  patients: [
    {
      id: PAT1_ID,
      profile_id: PAT1_UID,
      patient_reference: "RCC-PT-001001",
      date_of_birth: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: PAT2_ID,
      profile_id: PAT2_UID,
      patient_reference: "RCC-PT-001002",
      date_of_birth: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ] as Array<Record<string, unknown>>,

  specialties: [
    {
      id: SPEC1_ID,
      slug: "general-medicine",
      name_en: "General Medicine",
      name_my: "အထွေထွေရောဂါကု",
      description_en: "Primary consultations and preventive wellness checks.",
      description_my: "အထွေထွေ ကျန်းမာရေး စစ်ဆေးခြင်းနှင့် ကာကွယ်ကုသခြင်း။",
      icon_name: "stethoscope",
      is_active: true,
      sort_order: 1,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: SPEC2_ID,
      slug: "cardiology",
      name_en: "Cardiology",
      name_my: "နှလုံးအထူးကု",
      description_en: "Cardiovascular and blood pressure evaluations.",
      description_my: "နှလုံးနှင့် သွေးတိုးရောဂါ စစ်ဆေးကုသမှု။",
      icon_name: "heart-pulse",
      is_active: true,
      sort_order: 2,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ] as Array<Record<string, unknown>>,

  doctors: [
    {
      id: DOC1_ID,
      profile_id: DOC1_UID,
      specialty_id: SPEC1_ID,
      slug: "dr-kyaw-zin-win",
      qualification_en: "MBBS, MMedSc",
      qualification_my: "MBBS, MMedSc (အထွေထွေရောဂါကု)",
      bio_en: "Attending general physician at Royal Care Clinic.",
      bio_my: "Royal Care ဆေးခန်းမှ အထွေထွေရောဂါကု ဆရာဝန်။",
      consultation_info_en: "20-minute consultations",
      consultation_info_my: "မိနစ် ၂၀ တိုင်ပင်ဆွေးနွေးမှု",
      languages_spoken: ["en", "my"],
      avatar_url: null,
      is_available: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: DOC2_ID,
      profile_id: DOC2_UID,
      specialty_id: SPEC2_ID,
      slug: "dr-thida-aye",
      qualification_en: "MBBS, MRCP",
      qualification_my: "MBBS, MRCP (နှလုံးအထူးကု)",
      bio_en: "Cardiology specialist at Royal Care Clinic.",
      bio_my: "Royal Care ဆေးခန်းမှ နှလုံးအထူးကုဆရာဝန်။",
      consultation_info_en: "20-minute cardiac evaluations",
      consultation_info_my: "မိနစ် ၂၀ နှလုံးစစ်ဆေးတိုင်ပင်မှု",
      languages_spoken: ["en", "my"],
      avatar_url: null,
      is_available: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ] as Array<Record<string, unknown>>,

  doctor_schedules: Array.from({ length: 7 }).flatMap((_, dow) => [
    {
      id: `sched-doc1-${dow}`,
      doctor_id: DOC1_ID,
      day_of_week: dow,
      start_time: "09:00:00",
      end_time: "17:00:00",
      break_start: "12:00:00",
      break_end: "13:00:00",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: `sched-doc2-${dow}`,
      doctor_id: DOC2_ID,
      day_of_week: dow,
      start_time: "10:00:00",
      end_time: "16:00:00",
      break_start: "12:30:00",
      break_end: "13:30:00",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ]) as Array<Record<string, unknown>>,

  schedule_exceptions: [] as Array<Record<string, unknown>>,
  appointments: [] as Array<Record<string, unknown>>,
  notifications: [] as Array<Record<string, unknown>>,
  clinic_settings: [
    {
      id: "44444444-4444-4444-8444-444444444401",
      singleton_key: true,
      clinic_name_en: "Royal Care Clinic",
      clinic_name_my: "Royal Care ဆေးခန်း",
      clinic_timezone: "Asia/Yangon",
      appointment_duration_minutes: 20,
      cancellation_deadline_hours: 2,
      booking_advance_days: 30,
      clinic_opening_hours: {
        monday: { open: "08:30", close: "18:00", closed: false },
        tuesday: { open: "08:30", close: "18:00", closed: false },
        wednesday: { open: "08:30", close: "18:00", closed: false },
        thursday: { open: "08:30", close: "18:00", closed: false },
        friday: { open: "08:30", close: "18:00", closed: false },
        saturday: { open: "09:00", close: "16:00", closed: false },
        sunday: { open: null, close: null, closed: true },
      },
      contact_address_en: "Demo Address (Configurable in Admin Settings)",
      contact_address_my: "စမ်းသပ်လိပ်စာ (Admin Settings တွင် ပြင်ဆင်နိုင်သည်)",
      contact_phone: "+95-00-000-0000",
      contact_email: "info@royalcare-demo.example",
      notifications_enabled: true,
      updated_by: null,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ] as Array<Record<string, unknown>>,
  staff_invitations: [] as Array<Record<string, unknown>>,
  audit_logs: [] as Array<Record<string, unknown>>,
  aptSeq: 10001,
  ptSeq: 1003,
};

function makeToken(userId: string): string {
  const token = `rcc-test-${crypto.randomBytes(16).toString("hex")}`;
  db.tokens.set(token, userId);
  return token;
}

function getActor(req: http.IncomingMessage): { userId: string | null; isService: boolean } {
  const authHeader = req.headers.authorization ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return { userId: null, isService: false };
  if (token === SERVICE_KEY) return { userId: ADMIN_ID, isService: true };
  return { userId: db.tokens.get(token) ?? null, isService: false };
}

function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8").trim();
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text) as Record<string, unknown>);
      } catch {
        resolve({});
      }
    });
  });
}

function enrichRow(table: string, row: Record<string, unknown>, selectParam: string) {
  const out = { ...row };
  if (table === "doctors") {
    if (selectParam.includes("profiles")) {
      out.profiles = db.profiles.find((p) => p.id === row.profile_id) ?? null;
    }
    if (selectParam.includes("specialties")) {
      out.specialties = db.specialties.find((s) => s.id === row.specialty_id) ?? null;
    }
    if (selectParam.includes("doctor_schedules")) {
      out.doctor_schedules = db.doctor_schedules.filter((s) => s.doctor_id === row.id);
    }
  } else if (table === "patients") {
    if (selectParam.includes("profiles")) {
      out.profile = db.profiles.find((p) => p.id === row.profile_id) ?? null;
    }
  } else if (table === "appointments") {
    if (selectParam.includes("doctor:")) {
      const doc = db.doctors.find((d) => d.id === row.doctor_id);
      if (doc) {
        out.doctor = {
          ...doc,
          profiles: db.profiles.find((p) => p.id === doc.profile_id) ?? null,
          specialties: db.specialties.find((s) => s.id === doc.specialty_id) ?? null,
        };
      }
    }
    if (selectParam.includes("patient:")) {
      const pat = db.patients.find((pt) => pt.id === row.patient_id);
      if (pat) {
        out.patient = {
          ...pat,
          profiles: db.profiles.find((p) => p.id === pat.profile_id) ?? null,
        };
      }
    }
  }
  return out;
}

function filterRows(
  rows: Array<Record<string, unknown>>,
  params: URLSearchParams
): Array<Record<string, unknown>> {
  return rows.filter((row) => {
    for (const [k, v] of params.entries()) {
      if (["select", "order", "limit", "offset", "on_conflict"].includes(k)) continue;
      if (k === "or" && v.startsWith("(") && v.endsWith(")")) {
        const parts = v.slice(1, -1).split(",");
        const matched = parts.some((part) => {
          const [col, opVal] = part.split(".");
          if (!col || !opVal) return false;
          if (part.endsWith(".is.null")) {
            return row[col] === null;
          }
          if (part.includes(".eq.")) {
            const target = part.split(".eq.")[1];
            return String(row[col]) === target;
          }
          return false;
        });
        if (!matched) return false;
        continue;
      }

      const dotIdx = v.indexOf(".");
      if (dotIdx === -1) continue;
      const op = v.slice(0, dotIdx);
      const val = v.slice(dotIdx + 1);
      const rawField = row[k];

      if (op === "eq") {
        if (val === "true" || val === "false") {
          if (Boolean(rawField) !== (val === "true")) return false;
        } else if (String(rawField ?? "") !== val) {
          return false;
        }
      } else if (op === "in" && val.startsWith("(") && val.endsWith(")")) {
        const list = val.slice(1, -1).split(",");
        if (!list.includes(String(rawField))) return false;
      } else if (op === "gte") {
        if (String(rawField ?? "") < val) return false;
      } else if (op === "lte") {
        if (String(rawField ?? "") > val) return false;
      } else if (op === "lt") {
        if (String(rawField ?? "") >= val) return false;
      }
    }
    return true;
  });
}

function applyOrderingAndLimit(
  rows: Array<Record<string, unknown>>,
  params: URLSearchParams
): Array<Record<string, unknown>> {
  const orderParam = params.get("order");
  const sorted = [...rows];
  if (orderParam) {
    const first = orderParam.split(",")[0] ?? "";
    const [col, dir] = first.split(".");
    if (col) {
      sorted.sort((a, b) => {
        const av = String(a[col] ?? "");
        const bv = String(b[col] ?? "");
        return dir === "desc" ? bv.localeCompare(av) : av.localeCompare(bv);
      });
    }
  }
  const limitParam = params.get("limit");
  if (limitParam) {
    return sorted.slice(0, Number(limitParam));
  }
  return sorted;
}

function sendJson(
  res: http.ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {}
) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname;
  const method = req.method ?? "GET";

  // Auth routes
  if (pathname === "/auth/v1/signup" && method === "POST") {
    const body = await readJsonBody(req);
    const email = String(body.email ?? "").toLowerCase();
    const password = String(body.password ?? "");
    const meta = (body.data as Record<string, unknown> | undefined) ?? {};
    if (db.users.some((u) => u.email === email)) {
      return sendJson(res, 400, { message: "User already registered" });
    }
    const userId = crypto.randomUUID();
    const user: StoreUser = { id: userId, email, password, user_metadata: meta };
    db.users.push(user);

    // ALWAYS assign 'patient' role regardless of client metadata
    db.profiles.push({
      id: userId,
      full_name: String(meta.full_name ?? "Patient"),
      email,
      phone: (meta.phone as string | null) ?? null,
      role: "patient",
      preferred_language: meta.preferred_language === "my" ? "my" : "en",
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    db.patients.push({
      id: crypto.randomUUID(),
      profile_id: userId,
      patient_reference: `RCC-PT-${String(db.ptSeq++).padStart(6, "0")}`,
      date_of_birth: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const accessToken = makeToken(userId);
    const sessionUser = { id: userId, email, user_metadata: meta, aud: "authenticated", role: "authenticated" };
    return sendJson(res, 200, {
      access_token: accessToken,
      refresh_token: accessToken,
      token_type: "bearer",
      expires_in: 3600,
      user: sessionUser,
    });
  }

  if (pathname === "/auth/v1/token" && method === "POST") {
    const body = await readJsonBody(req);
    const grantType = url.searchParams.get("grant_type");
    let user: StoreUser | undefined;
    if (grantType === "password") {
      const email = String(body.email ?? "").toLowerCase();
      const password = String(body.password ?? "");
      user = db.users.find((u) => u.email === email && u.password === password);
    } else if (grantType === "refresh_token") {
      const rt = String(body.refresh_token ?? "");
      const uid = db.tokens.get(rt);
      user = db.users.find((u) => u.id === uid);
    }

    if (!user) {
      return sendJson(res, 400, { error: "invalid_grant", error_description: "Invalid login credentials" });
    }
    const accessToken = makeToken(user.id);
    const sessionUser = {
      id: user.id,
      email: user.email,
      user_metadata: user.user_metadata,
      aud: "authenticated",
      role: "authenticated",
    };
    return sendJson(res, 200, {
      access_token: accessToken,
      refresh_token: accessToken,
      token_type: "bearer",
      expires_in: 3600,
      user: sessionUser,
    });
  }

  if (pathname === "/auth/v1/user" && method === "GET") {
    const actor = getActor(req);
    const user = db.users.find((u) => u.id === actor.userId);
    if (!user) {
      return sendJson(res, 401, { message: "Invalid JWT" });
    }
    return sendJson(res, 200, {
      id: user.id,
      email: user.email,
      user_metadata: user.user_metadata,
      aud: "authenticated",
      role: "authenticated",
    });
  }

  if (pathname === "/auth/v1/logout" && method === "POST") {
    const authHeader = req.headers.authorization ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    db.tokens.delete(token);
    res.writeHead(204);
    return res.end();
  }

  if (pathname === "/auth/v1/admin/users" && method === "POST") {
    const actor = getActor(req);
    if (!actor.isService) return sendJson(res, 403, { message: "Forbidden" });
    const body = await readJsonBody(req);
    const email = String(body.email ?? "").toLowerCase();
    const password = String(body.password ?? "");
    const meta = (body.user_metadata as Record<string, unknown> | undefined) ?? {};
    const userId = crypto.randomUUID();
    const user: StoreUser = { id: userId, email, password, user_metadata: meta };
    db.users.push(user);
    db.profiles.push({
      id: userId,
      full_name: String(meta.full_name ?? "Member"),
      email,
      phone: (meta.phone as string | null) ?? null,
      role: "patient",
      preferred_language: meta.preferred_language === "my" ? "my" : "en",
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    db.patients.push({
      id: crypto.randomUUID(),
      profile_id: userId,
      patient_reference: `RCC-PT-${String(db.ptSeq++).padStart(6, "0")}`,
      date_of_birth: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    return sendJson(res, 200, { user: { id: userId, email, user_metadata: meta } });
  }

  // RPC endpoints
  if (pathname.startsWith("/rest/v1/rpc/") && method === "POST") {
    const rpcName = pathname.replace("/rest/v1/rpc/", "");
    const body = await readJsonBody(req);
    const actor = getActor(req);
    const actorProfile = db.profiles.find((p) => p.id === actor.userId);

    if (rpcName === "get_doctor_booked_intervals") {
      const doctorId = String(body.p_doctor_id);
      const startAt = String(body.p_start_at);
      const endAt = String(body.p_end_at);
      const intervals = db.appointments
        .filter(
          (a) =>
            a.doctor_id === doctorId &&
            ["confirmed", "completed", "no_show"].includes(String(a.status)) &&
            String(a.starts_at) < endAt &&
            String(a.ends_at) > startAt
        )
        .map((a) => ({ starts_at: a.starts_at, ends_at: a.ends_at }));
      return sendJson(res, 200, intervals);
    }

    if (!actorProfile) {
      return sendJson(res, 401, { message: "AUTH_REQUIRED" });
    }

    if (rpcName === "book_appointment_atomic") {
      const doctorId = String(body.p_doctor_id);
      const patientId = String(body.p_patient_id);
      const startsAt = String(body.p_starts_at);
      const startsMs = new Date(startsAt).getTime();
      const endsAt = new Date(startsMs + 20 * 60_000).toISOString();

      if (startsMs <= Date.now()) {
        return sendJson(res, 400, { message: "PAST_SLOT: Cannot book in past" });
      }

      if (actorProfile.role === "patient") {
        const ownPat = db.patients.find((p) => p.profile_id === actorProfile.id);
        if (!ownPat || ownPat.id !== patientId) {
          return sendJson(res, 403, { message: "FORBIDDEN" });
        }
      }

      const conflict = db.appointments.some(
        (a) =>
          a.doctor_id === doctorId &&
          ["confirmed", "completed", "no_show"].includes(String(a.status)) &&
          String(a.starts_at) < endsAt &&
          String(a.ends_at) > startsAt
      );
      if (conflict) {
        return sendJson(res, 409, {
          code: "23P01",
          message: "SLOT_TAKEN: Selected appointment slot has already been booked",
        });
      }

      const apptId = crypto.randomUUID();
      const created = {
        id: apptId,
        booking_reference: `RCC-APT-${String(db.aptSeq++).padStart(6, "0")}`,
        patient_id: patientId,
        doctor_id: doctorId,
        starts_at: startsAt,
        ends_at: endsAt,
        status: "confirmed",
        booking_source: String(body.p_booking_source || "online"),
        reason: body.p_reason ?? null,
        cancellation_reason: null,
        cancelled_by: null,
        cancelled_at: null,
        checked_in_at: null,
        completed_at: null,
        rescheduled_from_id: body.p_rescheduled_from_id ?? null,
        created_by: actorProfile.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      db.appointments.push(created);

      const pat = db.patients.find((p) => p.id === patientId);
      const doc = db.doctors.find((d) => d.id === doctorId);
      if (pat) {
        db.notifications.push({
          id: crypto.randomUUID(),
          user_id: pat.profile_id,
          type: "appointment_confirmed",
          title_en: "Appointment Confirmed",
          title_my: "ရက်ချိန်း အတည်ပြုပြီးပါပြီ",
          message_en: `Booking ${created.booking_reference} confirmed.`,
          message_my: `ရက်ချိန်း (${created.booking_reference}) အတည်ပြုပြီးပါပြီ။`,
          related_appointment_id: apptId,
          is_read: false,
          created_at: new Date().toISOString(),
        });
      }
      if (doc) {
        db.notifications.push({
          id: crypto.randomUUID(),
          user_id: doc.profile_id,
          type: "appointment_confirmed",
          title_en: "New Patient Appointment",
          title_my: "လူနာ ရက်ချိန်းအသစ်",
          message_en: `Booking ${created.booking_reference} scheduled.`,
          message_my: `ရက်ချိန်း (${created.booking_reference}) စာရင်းသွင်းပြီးပါပြီ။`,
          related_appointment_id: apptId,
          is_read: false,
          created_at: new Date().toISOString(),
        });
      }
      db.audit_logs.push({
        id: crypto.randomUUID(),
        actor_id: actorProfile.id,
        actor_role: actorProfile.role,
        action: "appointment.created",
        entity_type: "appointment",
        entity_id: apptId,
        details: { booking_reference: created.booking_reference },
        created_at: new Date().toISOString(),
      });
      return sendJson(res, 200, created);
    }

    if (rpcName === "cancel_appointment_atomic") {
      const appt = db.appointments.find((a) => a.id === String(body.p_appointment_id));
      if (!appt) return sendJson(res, 404, { message: "APPOINTMENT_NOT_FOUND" });
      if (actorProfile.role === "patient") {
        const ownPat = db.patients.find((p) => p.profile_id === actorProfile.id);
        if (!ownPat || ownPat.id !== appt.patient_id) {
          return sendJson(res, 403, { message: "FORBIDDEN" });
        }
      }
      appt.status = "cancelled";
      appt.cancellation_reason = body.p_cancellation_reason ?? "Cancelled";
      appt.cancelled_by = actorProfile.id;
      appt.cancelled_at = new Date().toISOString();
      db.audit_logs.push({
        id: crypto.randomUUID(),
        actor_id: actorProfile.id,
        actor_role: actorProfile.role,
        action: "appointment.cancelled",
        entity_type: "appointment",
        entity_id: String(appt.id),
        details: { booking_reference: appt.booking_reference },
        created_at: new Date().toISOString(),
      });
      return sendJson(res, 200, appt);
    }

    if (rpcName === "update_appointment_status_atomic") {
      const appt = db.appointments.find((a) => a.id === String(body.p_appointment_id));
      if (!appt) return sendJson(res, 404, { message: "APPOINTMENT_NOT_FOUND" });
      appt.status = String(body.p_new_status);
      if (appt.status === "completed") appt.completed_at = new Date().toISOString();
      db.audit_logs.push({
        id: crypto.randomUUID(),
        actor_id: actorProfile.id,
        actor_role: actorProfile.role,
        action: "appointment.status_updated",
        entity_type: "appointment",
        entity_id: String(appt.id),
        details: { to_status: appt.status },
        created_at: new Date().toISOString(),
      });
      return sendJson(res, 200, appt);
    }
  }

  // PostgREST table routes
  if (pathname.startsWith("/rest/v1/")) {
    const table = pathname.replace("/rest/v1/", "");
    const tableRows = (db as unknown as Record<string, Array<Record<string, unknown>>>)[table];
    if (!Array.isArray(tableRows)) {
      return sendJson(res, 404, { message: `Table ${table} not found` });
    }

    const actor = getActor(req);
    const acceptHeader = req.headers.accept ?? "";
    const preferHeader = String(req.headers.prefer ?? "");
    const selectParam = url.searchParams.get("select") ?? "*";

    if (method === "GET" || method === "HEAD") {
      let filtered = filterRows(tableRows, url.searchParams);
      // Enforce RLS-like filtering for non-service calls
      if (!actor.isService && actor.userId) {
        const actorProfile = db.profiles.find((p) => p.id === actor.userId);
        if (table === "appointments" && actorProfile) {
          if (actorProfile.role === "patient") {
            const pt = db.patients.find((p) => p.profile_id === actorProfile.id);
            filtered = filtered.filter((a) => a.patient_id === pt?.id);
          } else if (actorProfile.role === "doctor") {
            const doc = db.doctors.find((d) => d.profile_id === actorProfile.id);
            filtered = filtered.filter((a) => a.doctor_id === doc?.id);
          }
        } else if (table === "notifications") {
          filtered = filtered.filter((n) => n.user_id === actor.userId);
        }
      }

      const ordered = applyOrderingAndLimit(filtered, url.searchParams).map((r) =>
        enrichRow(table, r, selectParam)
      );

      const headers: Record<string, string> = {};
      if (preferHeader.includes("count=exact")) {
        headers["Content-Range"] = `0-${Math.max(0, ordered.length - 1)}/${filtered.length}`;
      }

      if (method === "HEAD") {
        res.writeHead(200, { "Content-Type": "application/json", ...headers });
        return res.end();
      }

      if (acceptHeader.includes("application/vnd.pgrst.object+json")) {
        if (ordered.length === 0) {
          return sendJson(res, 406, { code: "PGRST116", message: "0 rows" });
        }
        return sendJson(res, 200, ordered[0]);
      }

      return sendJson(res, 200, ordered, headers);
    }

    if (method === "POST") {
      const body = await readJsonBody(req);
      const items = Array.isArray(body) ? (body as Array<Record<string, unknown>>) : [body];
      const inserted: Array<Record<string, unknown>> = [];

      for (const item of items) {
        if (preferHeader.includes("resolution=merge-duplicates")) {
          const conflictCol = url.searchParams.get("on_conflict") ?? "id";
          const conflictCols = conflictCol.split(",");
          const existing = tableRows.find((r) =>
            conflictCols.every((c) => String(r[c]) === String(item[c]))
          );
          if (existing) {
            Object.assign(existing, item, { updated_at: new Date().toISOString() });
            inserted.push(existing);
            continue;
          }
        }
        const row = {
          id: item.id ?? crypto.randomUUID(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...item,
        };
        tableRows.push(row);
        inserted.push(row);
      }

      if (acceptHeader.includes("application/vnd.pgrst.object+json")) {
        return sendJson(res, 201, inserted[0]);
      }
      return sendJson(res, 201, inserted);
    }

    if (method === "PATCH") {
      const body = await readJsonBody(req);
      const targets = filterRows(tableRows, url.searchParams);
      for (const t of targets) {
        Object.assign(t, body, { updated_at: new Date().toISOString() });
      }
      if (acceptHeader.includes("application/vnd.pgrst.object+json")) {
        return sendJson(res, 200, targets[0] ?? null);
      }
      return sendJson(res, 200, targets);
    }

    if (method === "DELETE") {
      const targets = new Set(filterRows(tableRows, url.searchParams));
      for (let i = tableRows.length - 1; i >= 0; i -= 1) {
        if (targets.has(tableRows[i]!)) {
          tableRows.splice(i, 1);
        }
      }
      return sendJson(res, 200, []);
    }
  }

  return sendJson(res, 404, { error: "Not found" });
});

// Touch reference helper so tsx keeps import check happy
void zonedDateTimeToUtc;

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Test Supabase server listening on http://127.0.0.1:${PORT}`);
});
