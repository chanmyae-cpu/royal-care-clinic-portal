import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { zonedDateTimeToUtc } from "@/lib/date-time/yangon";

const MIGRATIONS_DIR = path.resolve(process.cwd(), "supabase/migrations");
const SEED_PATH = path.resolve(process.cwd(), "supabase/seed.sql");

const ADMIN_UID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const STAFF_UID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
const DOC1_UID = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";
const DOC2_UID = "cccccccc-cccc-4ccc-8ccc-ccccccccccc2";
const PAT1_UID = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
const PAT2_UID = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";

describe("PostgreSQL schema, triggers, exclusion constraints, and atomic booking RPCs", () => {
  let db: PGlite;
  let doc1Id = "";
  let _doc2Id = "";
  let pat1Id = "";
  let pat2Id = "";

  async function asUser<T>(userId: string, fn: () => Promise<T>): Promise<T> {
    await db.exec(`SELECT set_config('request.jwt.claim.sub', '${userId}', false);`);
    try {
      return await fn();
    } finally {
      await db.exec(`SELECT set_config('request.jwt.claim.sub', '', false);`);
    }
  }

  beforeAll(async () => {
    db = new PGlite({ extensions: { pgcrypto, btree_gist } });

    // Minimal Supabase auth schema shim for local PostgreSQL execution
    await db.exec(`
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE TABLE IF NOT EXISTS auth.users (
        id uuid PRIMARY KEY,
        email text NOT NULL UNIQUE,
        raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
      );
      CREATE OR REPLACE FUNCTION auth.uid()
      RETURNS uuid
      LANGUAGE sql
      STABLE
      AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
    `);

    const migrationFiles = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of migrationFiles) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
      await db.exec(sql);
    }

    const seedSql = fs.readFileSync(SEED_PATH, "utf8");
    await db.exec(seedSql);

    // Register synthetic auth users (note PAT1 passes malicious role='admin' in metadata)
    await db.exec(`
      INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
        ('${ADMIN_UID}', 'admin@test.local', '{"full_name":"Admin Owner","preferred_language":"en"}'::jsonb),
        ('${STAFF_UID}', 'staff@test.local', '{"full_name":"Staff Desk","preferred_language":"en"}'::jsonb),
        ('${DOC1_UID}', 'doc1@test.local', '{"full_name":"Dr. Kyaw","preferred_language":"en"}'::jsonb),
        ('${DOC2_UID}', 'doc2@test.local', '{"full_name":"Dr. Thida","preferred_language":"my"}'::jsonb),
        ('${PAT1_UID}', 'pat1@test.local', '{"full_name":"Patient One","role":"admin","preferred_language":"en"}'::jsonb),
        ('${PAT2_UID}', 'pat2@test.local', '{"full_name":"Patient Two","preferred_language":"my"}'::jsonb);
    `);

    // Elevate staff/doctor/admin roles as privileged server admin (mirroring seed script)
    await db.exec(`
      UPDATE public.profiles SET role = 'admin' WHERE id = '${ADMIN_UID}';
      UPDATE public.profiles SET role = 'staff' WHERE id = '${STAFF_UID}';
      UPDATE public.profiles SET role = 'doctor' WHERE id IN ('${DOC1_UID}', '${DOC2_UID}');
      DELETE FROM public.patients WHERE profile_id IN ('${ADMIN_UID}', '${STAFF_UID}', '${DOC1_UID}', '${DOC2_UID}');
    `);

    const d1 = await db.query<{ id: string }>(
      `INSERT INTO public.doctors (profile_id, specialty_id, slug, qualification_en, qualification_my, bio_en, bio_my)
       VALUES ($1, '11111111-1111-4111-8111-111111111101', 'dr-kyaw', 'MBBS', 'MBBS', 'Bio', 'Bio')
       RETURNING id;`,
      [DOC1_UID]
    );
    const d2 = await db.query<{ id: string }>(
      `INSERT INTO public.doctors (profile_id, specialty_id, slug, qualification_en, qualification_my, bio_en, bio_my)
       VALUES ($1, '11111111-1111-4111-8111-111111111102', 'dr-thida', 'MRCP', 'MRCP', 'Bio', 'Bio')
       RETURNING id;`,
      [DOC2_UID]
    );
    doc1Id = d1.rows[0]!.id;
    _doc2Id = d2.rows[0]!.id;

    // Schedule for Dr. Kyaw across all 7 days 09:00-17:00 with 12:00-13:00 break
    for (let dow = 0; dow <= 6; dow += 1) {
      await db.query(
        `INSERT INTO public.doctor_schedules (doctor_id, day_of_week, start_time, end_time, break_start, break_end, is_active)
         VALUES ($1, $2, '09:00', '17:00', '12:00', '13:00', true);`,
        [doc1Id, dow]
      );
    }

    const p1 = await db.query<{ id: string }>(
      `SELECT id FROM public.patients WHERE profile_id = $1;`,
      [PAT1_UID]
    );
    const p2 = await db.query<{ id: string }>(
      `SELECT id FROM public.patients WHERE profile_id = $1;`,
      [PAT2_UID]
    );
    pat1Id = p1.rows[0]!.id;
    pat2Id = p2.rows[0]!.id;
  });

  afterAll(async () => {
    await db.close();
  });

  it("forces public signup role to patient and blocks non-admin privilege escalation", async () => {
    const profileRes = await db.query<{ role: string }>(
      `SELECT role FROM public.profiles WHERE id = $1;`,
      [PAT1_UID]
    );
    expect(profileRes.rows[0]?.role).toBe("patient");

    await expect(
      asUser(PAT1_UID, () =>
        db.query(`UPDATE public.profiles SET role = 'admin' WHERE id = $1;`, [PAT1_UID])
      )
    ).rejects.toThrow(/administrators/i);
  });

  it("books a 20-minute slot, prevents double booking, and releases the slot upon cancellation", async () => {
    // Pick a deterministic future date (10 days from today)
    const futureDate = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    const slot0900 = zonedDateTimeToUtc(futureDate, "09:00", "Asia/Yangon").toISOString();
    const slot0920 = zonedDateTimeToUtc(futureDate, "09:20", "Asia/Yangon").toISOString();

    const booked = await asUser(PAT1_UID, () =>
      db.query<{ id: string; status: string; starts_at: Date; ends_at: Date }>(
        `SELECT * FROM public.book_appointment_atomic($1, $2, $3::timestamptz, 'Checkup', 'online', NULL);`,
        [pat1Id, doc1Id, slot0900]
      )
    );
    const appt = booked.rows[0]!;
    expect(appt.status).toBe("confirmed");
    expect(new Date(appt.ends_at).getTime() - new Date(appt.starts_at).getTime()).toBe(20 * 60_000);

    // Verify bilingual notifications created
    const notifRes = await db.query<{ title_en: string; title_my: string }>(
      `SELECT title_en, title_my FROM public.notifications WHERE related_appointment_id = $1;`,
      [appt.id]
    );
    expect(notifRes.rows.length).toBe(2);
    expect(notifRes.rows[0]?.title_my.length).toBeGreaterThan(0);

    // Patient 2 tries to book exact same slot -> rejected!
    await expect(
      asUser(PAT2_UID, () =>
        db.query(
          `SELECT * FROM public.book_appointment_atomic($1, $2, $3::timestamptz, 'Race', 'online', NULL);`,
          [pat2Id, doc1Id, slot0900]
        )
      )
    ).rejects.toThrow(/SLOT_TAKEN/);

    // Direct raw SQL overlapping insert is ALSO blocked by PostgreSQL GiST exclusion constraint!
    await expect(
      db.query(
        `INSERT INTO public.appointments (patient_id, doctor_id, starts_at, ends_at, status, created_by)
         VALUES ($1, $2, $3::timestamptz, ($3::timestamptz + interval '20 minutes'), 'confirmed', $4);`,
        [pat2Id, doc1Id, slot0900, PAT2_UID]
      )
    ).rejects.toThrow(/no_overlapping_doctor_appointments/);

    // Patient 2 cannot cancel Patient 1's appointment
    await expect(
      asUser(PAT2_UID, () =>
        db.query(`SELECT * FROM public.cancel_appointment_atomic($1, 'Malicious');`, [appt.id])
      )
    ).rejects.toThrow(/FORBIDDEN/);

    // Patient 1 cancels -> status becomes cancelled and slot opens again for Patient 2
    const cancelled = await asUser(PAT1_UID, () =>
      db.query<{ status: string }>(
        `SELECT * FROM public.cancel_appointment_atomic($1, 'Schedule changed');`,
        [appt.id]
      )
    );
    expect(cancelled.rows[0]?.status).toBe("cancelled");

    const rebooked = await asUser(PAT2_UID, () =>
      db.query<{ id: string; status: string }>(
        `SELECT * FROM public.book_appointment_atomic($1, $2, $3::timestamptz, 'Rebooked', 'online', NULL);`,
        [pat2Id, doc1Id, slot0900]
      )
    );
    expect(rebooked.rows[0]?.status).toBe("confirmed");

    // Doctor 2 cannot complete Doctor 1's appointment; Doctor 1 CAN
    await expect(
      asUser(DOC2_UID, () =>
        db.query(
          `SELECT * FROM public.update_appointment_status_atomic($1, 'completed', 'Done');`,
          [rebooked.rows[0]!.id]
        )
      )
    ).rejects.toThrow(/FORBIDDEN/);

    // Reschedule roll-back safety check: book 09:20 for pat1, try rescheduling pat2 -> 09:20 fails and leaves pat2 intact
    const pat1Appt = await asUser(PAT1_UID, () =>
      db.query<{ id: string }>(
        `SELECT * FROM public.book_appointment_atomic($1, $2, $3::timestamptz, 'Hold', 'online', NULL);`,
        [pat1Id, doc1Id, slot0920]
      )
    );
    await expect(
      asUser(PAT2_UID, () =>
        db.query(`SELECT * FROM public.reschedule_appointment_atomic($1, $2::timestamptz, 'Move');`, [
          rebooked.rows[0]!.id,
          slot0920,
        ])
      )
    ).rejects.toThrow(/SLOT_TAKEN/);

    const stillConfirmed = await db.query<{ status: string }>(
      `SELECT status FROM public.appointments WHERE id = $1;`,
      [rebooked.rows[0]!.id]
    );
    expect(stillConfirmed.rows[0]?.status).toBe("confirmed");

    // Break window & clinic closure enforcement
    const breakSlot = zonedDateTimeToUtc(futureDate, "12:00", "Asia/Yangon").toISOString();
    await expect(
      asUser(PAT1_UID, () =>
        db.query(
          `SELECT * FROM public.book_appointment_atomic($1, $2, $3::timestamptz, 'Break', 'online', NULL);`,
          [pat1Id, doc1Id, breakSlot]
        )
      )
    ).rejects.toThrow(/DURING_BREAK/);

    // Doctor 1 marks pat1's 09:20 appointment completed
    const completed = await asUser(DOC1_UID, () =>
      db.query<{ status: string }>(
        `SELECT * FROM public.update_appointment_status_atomic($1, 'completed', 'Finished');`,
        [pat1Appt.rows[0]!.id]
      )
    );
    expect(completed.rows[0]?.status).toBe("completed");
  });

  it("enforces PostgreSQL Row Level Security across patient, doctor, staff, and admin roles", async () => {
    await db.exec(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
          CREATE ROLE authenticated NOLOGIN;
        END IF;
      END
      $$;
      GRANT USAGE ON SCHEMA public TO authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
      GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
    `);

    async function queryAsAuthenticated<T>(userId: string, sql: string): Promise<T[]> {
      await db.exec("BEGIN;");
      try {
        await db.exec("SET LOCAL ROLE authenticated;");
        await db.exec(`SELECT set_config('request.jwt.claim.sub', '${userId}', true);`);
        const res = await db.query<T>(sql);
        await db.exec("COMMIT;");
        return res.rows;
      } catch (err) {
        await db.exec("ROLLBACK;");
        throw err;
      }
    }

    // Patient 1 only sees Patient 1's own appointments, never Patient 2's
    const pat1Appts = await queryAsAuthenticated<{ patient_id: string }>(
      PAT1_UID,
      `SELECT patient_id FROM public.appointments;`
    );
    expect(pat1Appts.length).toBeGreaterThan(0);
    expect(pat1Appts.every((row) => row.patient_id === pat1Id)).toBe(true);

    // Doctor 2 has 0 appointments and must NOT see Doctor 1's appointments
    const doc2Appts = await queryAsAuthenticated<{ doctor_id: string }>(
      DOC2_UID,
      `SELECT doctor_id FROM public.appointments;`
    );
    expect(doc2Appts).toEqual([]);

    // Staff sees clinic-wide appointments, but cannot read admin-only audit_logs or staff_invitations
    const staffAppts = await queryAsAuthenticated<{ id: string }>(
      STAFF_UID,
      `SELECT id FROM public.appointments;`
    );
    expect(staffAppts.length).toBeGreaterThanOrEqual(2);

    const staffAuditLogs = await queryAsAuthenticated<{ id: string }>(
      STAFF_UID,
      `SELECT id FROM public.audit_logs;`
    );
    expect(staffAuditLogs).toEqual([]);

    // Admin sees all audit logs
    const adminAuditLogs = await queryAsAuthenticated<{ id: string }>(
      ADMIN_UID,
      `SELECT id FROM public.audit_logs;`
    );
    expect(adminAuditLogs.length).toBeGreaterThan(0);

    // SECURITY REGRESSION 1: Patient cannot directly INSERT into appointments bypassing RPC
    await expect(
      queryAsAuthenticated(
        PAT1_UID,
        `INSERT INTO public.appointments (patient_id, doctor_id, starts_at, ends_at, created_by)
         VALUES ('${pat1Id}', '${doc1Id}', '2027-01-10T03:00:00Z', '2027-01-10T03:20:00Z', '${PAT1_UID}');`
      )
    ).rejects.toThrow(/row-level security/i);

    // SECURITY REGRESSION 2: Patient cannot forge entries directly into audit_logs
    await expect(
      queryAsAuthenticated(
        PAT1_UID,
        `INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type)
         VALUES ('${ADMIN_UID}', 'admin', 'forged.event', 'system');`
      )
    ).rejects.toThrow(/row-level security/i);

    // SECURITY REGRESSION 3: Patient cannot tamper with patient_reference directly
    await expect(
      queryAsAuthenticated(
        PAT1_UID,
        `UPDATE public.patients SET patient_reference = 'FORGED-999' WHERE id = '${pat1Id}';`
      )
    ).rejects.toThrow(/alter patient identity fields/i);

    // SECURITY REGRESSION 4: Doctor cannot alter their own slug or specialty_id directly
    await expect(
      queryAsAuthenticated(
        DOC1_UID,
        `UPDATE public.doctors SET slug = 'hijacked-slug' WHERE id = '${doc1Id}';`
      )
    ).rejects.toThrow(/alter doctor identity, specialty, or slug/i);

    // SECURITY REGRESSION 5: Deactivated user cannot bypass update_appointment_status_atomic via SQL NULL logic
    await db.exec(`UPDATE public.profiles SET is_active = false WHERE id = '${PAT2_UID}';`);
    const anyAppt = await db.query<{ id: string }>(`SELECT id FROM public.appointments LIMIT 1;`);
    const targetApptId = anyAppt.rows[0]!.id;
    await expect(
      asUser(PAT2_UID, () =>
        db.query(
          `SELECT public.update_appointment_status_atomic($1::uuid, 'completed'::public.appointment_status, 'bypass');`,
          [targetApptId]
        )
      )
    ).rejects.toThrow(/ACCOUNT_INACTIVE/);
    await db.exec(`UPDATE public.profiles SET is_active = true WHERE id = '${PAT2_UID}';`);
  });

  it("executes combined supabase/setup_all.sql idempotently in one shot", async () => {
    const setupSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/setup_all.sql"),
      "utf8"
    );
    await db.exec(setupSql);
    await db.exec(setupSql);
    const specialties = await db.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM public.specialties;`
    );
    expect(Number(specialties.rows[0]?.count)).toBeGreaterThanOrEqual(5);
  });
});
