import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Stethoscope,
  Tags,
  Users,
} from 'lucide-react';
import { ApiError, clinicApi, formatMmk } from '../../lib/api';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type {
  AdminOverviewResponse,
  ClinicSettingsOut,
  DoctorOut,
  RoleType,
  SpecialtyOut,
  UserProfile,
} from '../../types/clinic';
import { AnimatedCounter, SPRING_CALM, SpotlightBorderCard } from '../motion/Primitives';
import { AuditLogDrawer } from '../staff/AuditLogDrawer';
import { PatientAccessDrawer } from '../staff/PatientAccessDrawer';
import { motion } from 'framer-motion';

interface AdminWorkspaceProps {
  user: UserProfile;
  onDirectoryMutated: () => void;
  onOpenManual: () => void;
}

type AdminTab = 'overview' | 'doctors' | 'users' | 'specialties' | 'settings';

export const AdminWorkspace: React.FC<AdminWorkspaceProps> = ({
  user,
  onDirectoryMutated,
  onOpenManual,
}) => {
  const { t, tSpecialty } = useAppSettings();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [doctors, setDoctors] = useState<DoctorOut[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [specialties, setSpecialties] = useState<SpecialtyOut[]>([]);
  const [settings, setSettings] = useState<ClinicSettingsOut | null>(null);

  const [auditOpen, setAuditOpen] = useState(false);
  const [patientAccessOpen, setPatientAccessOpen] = useState(false);

  // Add Doctor form
  const [docName, setDocName] = useState('');
  const [docSpecialty, setDocSpecialty] = useState('Cardiology');
  const [docCreds, setDocCreds] = useState('');
  const [docExp, setDocExp] = useState('8');
  const [docFee, setDocFee] = useState('35000');
  const [docBio, setDocBio] = useState('');
  const [docStart, setDocStart] = useState('09:00');
  const [docEnd, setDocEnd] = useState('18:00');
  const [docBreakStart, setDocBreakStart] = useState('12:00');
  const [docBreakEnd, setDocBreakEnd] = useState('13:00');

  // Add Staff/Doctor/Admin User form
  const [usrName, setUsrName] = useState('');
  const [usrEmail, setUsrEmail] = useState('');
  const [usrPhone, setUsrPhone] = useState('');
  const [usrPassword, setUsrPassword] = useState('');
  const [usrRole, setUsrRole] = useState<RoleType>('STAFF');
  const [usrDoctorId, setUsrDoctorId] = useState('');

  // Add Specialty form
  const [specEn, setSpecEn] = useState('');
  const [specMy, setSpecMy] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, docs, usrs, specs, cfg] = await Promise.all([
        clinicApi.adminOverview(),
        clinicApi.adminListDoctors(),
        clinicApi.adminListUsers(),
        clinicApi.adminListSpecialties(),
        clinicApi.adminGetSettings(),
      ]);
      setOverview(ov);
      setDoctors(docs);
      setUsers(usrs);
      setSpecialties(specs);
      setSettings(cfg);
      if (!usrDoctorId && docs.length > 0) setUsrDoctorId(docs[0].id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load clinic administration data.');
    } finally {
      setLoading(false);
    }
  }, [usrDoctorId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const showNotice = (msg: string) => {
    setSuccessMsg(msg);
    window.setTimeout(() => setSuccessMsg(null), 3500);
  };

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await clinicApi.adminCreateDoctor({
        name: docName,
        specialty: docSpecialty,
        credentials: docCreds,
        experience_years: Number(docExp) || 5,
        languages: ['Burmese', 'English'],
        supports_in_clinic: true,
        supports_video: false,
        fee_mmk: Number(docFee) || 35000,
        bio: docBio,
        work_start: docStart,
        work_end: docEnd,
        break_start: docBreakStart || null,
        break_end: docBreakEnd || null,
        working_days: [0, 1, 2, 3, 4, 5, 6],
      });
      setDocName('');
      setDocCreds('');
      setDocBio('');
      await loadAll();
      onDirectoryMutated();
      showNotice('New specialist added cleanly.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add specialist.');
    }
  };

  const handleToggleDoctorActive = async (doc: DoctorOut) => {
    setError(null);
    try {
      await clinicApi.adminUpdateDoctor(doc.id, {
        name: doc.name,
        specialty: doc.specialty,
        credentials: doc.credentials,
        experience_years: doc.experience_years,
        languages: doc.languages,
        supports_in_clinic: doc.supports_in_clinic,
        supports_video: doc.supports_video,
        fee_mmk: doc.fee_mmk,
        bio: doc.bio,
        work_start: doc.work_start || '09:00',
        work_end: doc.work_end || '18:00',
        break_start: doc.break_start || null,
        break_end: doc.break_end || null,
        working_days: doc.working_days || [0, 1, 2, 3, 4, 5, 6],
        is_active: !(doc.is_active ?? true),
      });
      await loadAll();
      onDirectoryMutated();
      showNotice('Updated specialist status.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update doctor status.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await clinicApi.adminCreateUser({
        full_name: usrName,
        email: usrEmail,
        phone: usrPhone,
        password: usrPassword,
        role: usrRole,
        doctor_id: usrRole === 'DOCTOR' ? usrDoctorId || null : null,
      });
      setUsrName('');
      setUsrEmail('');
      setUsrPhone('');
      setUsrPassword('');
      await loadAll();
      showNotice('Account created cleanly.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account.');
    }
  };

  const handleToggleUserStatus = async (u: UserProfile) => {
    setError(null);
    try {
      await clinicApi.adminUpdateUserStatus(u.id, {
        is_active: !(u.is_active ?? true),
      });
      await loadAll();
      showNotice('Account access updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update account status.');
    }
  };

  const handleCreateSpecialty = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await clinicApi.adminCreateSpecialty({ name_en: specEn, name_my: specMy });
      setSpecEn('');
      setSpecMy('');
      await loadAll();
      showNotice('Medical specialty added.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add specialty.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setError(null);
    try {
      const updated = await clinicApi.adminUpdateSettings({
        clinic_name: settings.clinic_name,
        address: settings.address,
        reception_hotline: settings.reception_hotline,
        opening_time: settings.opening_time,
        closing_time: settings.closing_time,
        slot_duration_minutes: settings.slot_duration_minutes,
        cancel_cutoff_hours: settings.cancel_cutoff_hours,
        notifications_default_on: settings.notifications_default_on,
      });
      setSettings(updated);
      onDirectoryMutated();
      showNotice('Clinic operating settings saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save clinic settings.');
    }
  };

  const tabs: Array<{ key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'overview', label: 'Analytics', icon: BarChart3 },
    { key: 'doctors', label: 'Doctors', icon: Stethoscope },
    { key: 'users', label: 'Staff & Users', icon: Users },
    { key: 'specialties', label: 'Specialties', icon: Tags },
    { key: 'settings', label: 'Clinic Settings', icon: Settings },
  ];

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 pb-24 pt-28 sm:px-6 lg:px-10 lg:pt-32">
      {/* Header */}
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <span className="inline-flex rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
            {t('adminTag')}
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl">
            {t('adminTitle')}
          </h1>
          <p className="mt-1.5 text-sm text-clinic-slate dark:text-[#9BB2A9]">
            {user.full_name} · {t('adminSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenManual}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-hairline bg-white px-4 text-xs font-semibold text-clinic-ink shadow-sm hover:border-clinic-teal dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1]"
          >
            <BookOpen className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
            {t('staffManualBtn')}
          </button>

          <button
            type="button"
            onClick={() => setPatientAccessOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-hairline bg-white px-4 text-xs font-semibold text-clinic-ink shadow-sm hover:border-clinic-teal dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1]"
          >
            <Users className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
            {t('staffAccessBtn')}
          </button>

          <button
            type="button"
            onClick={() => setAuditOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-hairline bg-white px-4 text-xs font-semibold text-clinic-ink shadow-sm hover:border-clinic-teal dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1]"
          >
            <ShieldCheck className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
            {t('staffSecBtn')}
          </button>

          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-hairline bg-white px-4 text-xs font-semibold text-clinic-ink shadow-sm hover:border-clinic-teal dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t('staffRefresh')}
          </button>
        </div>
      </div>

      {/* Sub-navigation Pills */}
      <div className="atelier-scroll relative isolate mt-7 flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`relative inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors ${
                active
                  ? 'text-white'
                  : 'text-clinic-slate hover:text-clinic-ink dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]'
              }`}
            >
              {!active && (
                <span className="absolute inset-0 z-0 rounded-full border border-hairline bg-white dark:border-white/10 dark:bg-[#12211C]" />
              )}
              {active && (
                <motion.span
                  layoutId="admin-tab-pill"
                  transition={SPRING_CALM}
                  className="absolute inset-0 z-0 rounded-full bg-clinic-teal"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mt-5 rounded-2xl border border-clinic-terracotta/30 bg-clinic-terracotta/10 px-4 py-3 text-xs font-semibold text-clinic-terracotta">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="mt-5 rounded-2xl border border-clinic-teal/30 bg-clinic-sage/70 px-4 py-3 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/60 dark:text-emerald-200">
          {successMsg}
        </div>
      )}

      {/* TAB: ANALYTICS */}
      {tab === 'overview' && overview && (
        <div className="mt-7 space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <SpotlightBorderCard className="bg-white p-5 dark:bg-[#12211C]">
              <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Active Doctors
              </span>
              <AnimatedCounter
                value={overview.active_doctors}
                className="mt-2 block text-3xl font-bold text-clinic-ink dark:text-[#EEF4F1]"
              />
            </SpotlightBorderCard>
            <SpotlightBorderCard className="bg-white p-5 dark:bg-[#12211C]">
              <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Registered Patients
              </span>
              <AnimatedCounter
                value={overview.total_patients}
                className="mt-2 block text-3xl font-bold text-clinic-teal dark:text-emerald-400"
              />
            </SpotlightBorderCard>
            <SpotlightBorderCard className="bg-white p-5 dark:bg-[#12211C]">
              <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Total Appointments
              </span>
              <AnimatedCounter
                value={overview.total_appointments}
                className="mt-2 block text-3xl font-bold text-clinic-ink dark:text-[#EEF4F1]"
              />
            </SpotlightBorderCard>
            <SpotlightBorderCard className="bg-white p-5 dark:bg-[#12211C]">
              <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Completed Visits
              </span>
              <AnimatedCounter
                value={overview.completed_count}
                className="mt-2 block text-3xl font-bold text-clinic-sage-ink dark:text-emerald-300"
              />
            </SpotlightBorderCard>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-hairline bg-white p-6 shadow-atelier dark:border-white/10 dark:bg-[#12211C]">
              <h2 className="font-display text-lg font-bold text-clinic-ink dark:text-[#EEF4F1]">
                Department Breakdown
              </h2>
              <div className="mt-4 space-y-2.5">
                {overview.by_specialty.map((row) => (
                  <div
                    key={row.specialty}
                    className="flex items-center justify-between rounded-2xl border border-hairline bg-clinic-canvas/60 px-4 py-3 text-xs dark:border-white/10 dark:bg-[#0B1411]"
                  >
                    <span className="font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                      {tSpecialty(row.specialty)}
                    </span>
                    <span className="font-mono tabular-nums text-clinic-slate dark:text-[#9BB2A9]">
                      {row.total} total · {row.completed} done · {row.cancelled} cancelled
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-hairline bg-white p-6 shadow-atelier dark:border-white/10 dark:bg-[#12211C]">
              <h2 className="font-display text-lg font-bold text-clinic-ink dark:text-[#EEF4F1]">
                Doctor Activity
              </h2>
              <div className="mt-4 space-y-2.5">
                {overview.by_doctor.map((row) => (
                  <div
                    key={row.doctor_id}
                    className="flex items-center justify-between rounded-2xl border border-hairline bg-clinic-canvas/60 px-4 py-3 text-xs dark:border-white/10 dark:bg-[#0B1411]"
                  >
                    <div>
                      <p className="font-semibold text-clinic-ink dark:text-[#EEF4F1]">{row.name}</p>
                      <p className="text-[11px] text-clinic-slate dark:text-[#9BB2A9]">
                        {tSpecialty(row.specialty)}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-clinic-slate dark:text-[#9BB2A9]">
                      {row.total} total · {row.completed} done
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: DOCTORS */}
      {tab === 'doctors' && (
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateDoctor}
            className="space-y-3.5 rounded-3xl border border-hairline bg-white p-6 shadow-atelier dark:border-white/10 dark:bg-[#12211C] lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
              <Plus className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
              Add Specialist Doctor
            </h2>
            <input
              required
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              placeholder="Doctor full name"
              className="min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={docSpecialty}
                onChange={(e) => setDocSpecialty(e.target.value)}
                className="min-h-[42px] rounded-xl border border-hairline bg-clinic-canvas px-3 text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
              >
                {specialties.map((sp) => (
                  <option key={sp.id} value={sp.name_en}>
                    {sp.name_en}
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                value={docFee}
                onChange={(e) => setDocFee(e.target.value)}
                placeholder="Fee (MMK)"
                className="min-h-[42px] rounded-xl border border-hairline bg-clinic-canvas px-3.5 font-mono text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={docCreds}
                onChange={(e) => setDocCreds(e.target.value)}
                placeholder="Qualifications (e.g. MBBS, MRCP)"
                className="min-h-[42px] rounded-xl border border-hairline bg-clinic-canvas px-3.5 text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
              />
              <input
                required
                type="number"
                value={docExp}
                onChange={(e) => setDocExp(e.target.value)}
                placeholder="Years experience"
                className="min-h-[42px] rounded-xl border border-hairline bg-clinic-canvas px-3.5 font-mono text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Work Start
                <input
                  type="time"
                  value={docStart}
                  onChange={(e) => setDocStart(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
                />
              </label>
              <label className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Work End
                <input
                  type="time"
                  value={docEnd}
                  onChange={(e) => setDocEnd(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Break Start
                <input
                  type="time"
                  value={docBreakStart}
                  onChange={(e) => setDocBreakStart(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
                />
              </label>
              <label className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Break End
                <input
                  type="time"
                  value={docBreakEnd}
                  onChange={(e) => setDocBreakEnd(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
                />
              </label>
            </div>
            <textarea
              required
              rows={2}
              value={docBio}
              onChange={(e) => setDocBio(e.target.value)}
              placeholder="Clinical summary..."
              className="w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 py-2.5 text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
            />
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-full bg-clinic-teal text-xs font-semibold text-white hover:bg-clinic-teal-hover"
            >
              Save Doctor Profile
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {doctors.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-hairline bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#12211C]"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-lg font-bold text-clinic-ink dark:text-[#EEF4F1]">
                      {doc.name}
                    </span>
                    <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 text-[11px] font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                      {tSpecialty(doc.specialty)}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-clinic-slate dark:text-[#9BB2A9]">
                    {doc.work_start} – {doc.work_end} (Break {doc.break_start || '—'}–{doc.break_end || '—'}) · {formatMmk(doc.fee_mmk)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleDoctorActive(doc)}
                  className={`min-h-[38px] rounded-full px-4 text-xs font-semibold transition-colors ${
                    doc.is_active ?? true
                      ? 'border border-clinic-teal/35 bg-clinic-sage text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'border border-clinic-terracotta/35 bg-clinic-terracotta/10 text-clinic-terracotta'
                  }`}
                >
                  {(doc.is_active ?? true) ? 'Active · Deactivate' : 'Inactive · Activate'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: USERS & STAFF */}
      {tab === 'users' && (
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateUser}
            className="space-y-3.5 rounded-3xl border border-hairline bg-white p-6 shadow-atelier dark:border-white/10 dark:bg-[#12211C] lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
              <Plus className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
              Create Staff or Doctor Account
            </h2>
            <input
              required
              value={usrName}
              onChange={(e) => setUsrName(e.target.value)}
              placeholder="Full name"
              className="min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
            />
            <input
              required
              type="email"
              value={usrEmail}
              onChange={(e) => setUsrEmail(e.target.value)}
              placeholder="Work email address"
              className="min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
            />
            <input
              required
              type="tel"
              value={usrPhone}
              onChange={(e) => setUsrPhone(e.target.value)}
              placeholder="09123456789"
              className="min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 font-mono text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
            />
            <input
              required
              type="password"
              minLength={8}
              value={usrPassword}
              onChange={(e) => setUsrPassword(e.target.value)}
              placeholder="Initial password (min 8 chars)"
              className="min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={usrRole}
                onChange={(e) => setUsrRole(e.target.value as RoleType)}
                className="min-h-[42px] rounded-xl border border-hairline bg-clinic-canvas px-3 text-sm dark:border-white/15 dark:bg-[#0B1411]"
              >
                <option value="STAFF">Reception Staff</option>
                <option value="DOCTOR">Specialist Doctor</option>
                <option value="ADMIN">Administrator</option>
              </select>
              {usrRole === 'DOCTOR' && (
                <select
                  value={usrDoctorId}
                  onChange={(e) => setUsrDoctorId(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-hairline bg-clinic-canvas px-3 text-sm dark:border-white/15 dark:bg-[#0B1411]"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-full bg-clinic-teal text-xs font-semibold text-white hover:bg-clinic-teal-hover"
            >
              Provision Account
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-hairline bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#12211C]"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-clinic-ink dark:text-[#EEF4F1]">
                      {u.full_name}
                    </span>
                    <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 font-mono text-[11px] font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                      {u.role}
                    </span>
                    {u.patient_number && (
                      <span className="font-mono text-xs text-clinic-slate dark:text-[#9BB2A9]">
                        {u.patient_number}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-clinic-slate dark:text-[#9BB2A9]">{u.email}</p>
                </div>
                {u.id !== user.id && (
                  <button
                    type="button"
                    onClick={() => void handleToggleUserStatus(u)}
                    className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold ${
                      u.is_active ?? true
                        ? 'border border-hairline bg-clinic-canvas text-clinic-ink hover:border-clinic-terracotta hover:text-clinic-terracotta dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]'
                        : 'bg-clinic-teal text-white'
                    }`}
                  >
                    {(u.is_active ?? true) ? 'Deactivate' : 'Reactivate'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: SPECIALTIES */}
      {tab === 'specialties' && (
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateSpecialty}
            className="space-y-3.5 rounded-3xl border border-hairline bg-white p-6 shadow-atelier dark:border-white/10 dark:bg-[#12211C] lg:col-span-5"
          >
            <h2 className="font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
              Add Medical Specialty
            </h2>
            <input
              required
              value={specEn}
              onChange={(e) => setSpecEn(e.target.value)}
              placeholder="English label (e.g. ENT)"
              className="min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
            />
            <input
              required
              value={specMy}
              onChange={(e) => setSpecMy(e.target.value)}
              placeholder="Myanmar label (e.g. နား၊ နှာခေါင်း၊ လည်ချောင်း)"
              className="min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 text-sm outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411]"
            />
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-full bg-clinic-teal text-xs font-semibold text-white hover:bg-clinic-teal-hover"
            >
              Add Specialty
            </button>
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
            {specialties.map((sp) => (
              <div
                key={sp.id}
                className="flex items-center justify-between rounded-2xl border border-hairline bg-white p-4 dark:border-white/10 dark:bg-[#12211C]"
              >
                <div>
                  <p className="font-display text-base font-bold text-clinic-ink dark:text-[#EEF4F1]">
                    {sp.name_en}
                  </p>
                  <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">{sp.name_my}</p>
                </div>
                <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 text-[11px] font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                  {sp.is_active ? 'Active' : 'Archived'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: CLINIC SETTINGS */}
      {tab === 'settings' && settings && (
        <form
          onSubmit={handleSaveSettings}
          className="mt-7 max-w-2xl space-y-4 rounded-3xl border border-hairline bg-white p-7 shadow-atelier dark:border-white/10 dark:bg-[#12211C]"
        >
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
            <Building2 className="h-5 w-5 text-clinic-teal dark:text-emerald-400" />
            Clinic Hours &amp; Scheduling Policies
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
              Clinic Name
              <input
                value={settings.clinic_name}
                onChange={(e) => setSettings({ ...settings, clinic_name: e.target.value })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 text-sm text-clinic-ink dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
              />
            </label>
            <label className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
              Reception Hotline
              <input
                value={settings.reception_hotline}
                onChange={(e) => setSettings({ ...settings, reception_hotline: e.target.value })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 font-mono text-sm text-clinic-ink dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
            Address
            <input
              value={settings.address}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3.5 text-sm text-clinic-ink dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
            />
          </label>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <label className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
              Opens
              <input
                type="time"
                value={settings.opening_time}
                onChange={(e) => setSettings({ ...settings, opening_time: e.target.value })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
              />
            </label>
            <label className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
              Closes
              <input
                type="time"
                value={settings.closing_time}
                onChange={(e) => setSettings({ ...settings, closing_time: e.target.value })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
              />
            </label>
            <label className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
              Slot Length (min)
              <input
                type="number"
                min={15}
                max={60}
                value={settings.slot_duration_minutes}
                onChange={(e) =>
                  setSettings({ ...settings, slot_duration_minutes: Number(e.target.value) || 20 })
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
              />
            </label>
            <label className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
              Cancel Cutoff (hrs)
              <input
                type="number"
                min={0}
                max={72}
                value={settings.cancel_cutoff_hours}
                onChange={(e) =>
                  setSettings({ ...settings, cancel_cutoff_hours: Number(e.target.value) || 0 })
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-hairline bg-clinic-canvas px-3 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
              />
            </label>
          </div>

          <label className="flex items-center gap-3 pt-2 text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]">
            <input
              type="checkbox"
              checked={settings.notifications_default_on}
              onChange={(e) =>
                setSettings({ ...settings, notifications_default_on: e.target.checked })
              }
              className="h-4 w-4 accent-clinic-teal"
            />
            Default date reminders ON for new appointments
          </label>

          <button
            type="submit"
            className="min-h-[44px] rounded-full bg-clinic-teal px-7 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
          >
            Save Settings
          </button>
        </form>
      )}

      <AuditLogDrawer open={auditOpen} onClose={() => setAuditOpen(false)} />

      <PatientAccessDrawer
        open={patientAccessOpen}
        onClose={() => setPatientAccessOpen(false)}
        onMutated={() => {
          void loadAll();
          onDirectoryMutated();
        }}
      />
    </main>
  );
};
