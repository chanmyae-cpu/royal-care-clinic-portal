import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, BellOff, CalendarPlus, CheckCheck, Lock, RefreshCw } from 'lucide-react';
import { ApiError, clinicApi, formatMmtDateChip } from '../lib/api';
import { formatTime12h } from '../lib/timeFormat';
import { useAppSettings } from '../contexts/AppSettingsContext';
import type { NotificationsOverviewResponse, UserProfile } from '../types/clinic';
import { MagneticButton, SPRING_CALM, SpatialReveal, SpatialTiltCard } from './motion/Primitives';

interface NotificationsPanelProps {
  user: UserProfile | null;
  todayIso?: string;
  refreshSignal?: number;
  onOpenSignIn: () => void;
  onUnreadCountChange?: (count: number) => void;
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({
  user,
  todayIso,
  refreshSignal = 0,
  onOpenSignIn,
  onUnreadCountChange,
}) => {
  const { t } = useAppSettings();
  const [data, setData] = useState<NotificationsOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customDate, setCustomDate] = useState(todayIso || '');
  const [busyDate, setBusyDate] = useState<string | null>(null);

  useEffect(() => {
    if (todayIso && !customDate) setCustomDate(todayIso);
  }, [todayIso, customDate]);

  const loadNotifications = useCallback(async () => {
    if (!user) {
      setData(null);
      onUnreadCountChange?.(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await clinicApi.getNotifications();
      setData(res);
      onUnreadCountChange?.(res.unread_count);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load notification preferences.');
    } finally {
      setLoading(false);
    }
  }, [user, refreshSignal, onUnreadCountChange]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleToggleDate = async (targetDate: string, nextEnabled: boolean) => {
    setBusyDate(targetDate);
    setError(null);
    try {
      await clinicApi.toggleDateNotification(targetDate, nextEnabled);
      await loadNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update date reminder.');
    } finally {
      setBusyDate(null);
    }
  };

  const handleAddDateToggle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDate) return;
    await handleToggleDate(customDate, true);
  };

  const handleMarkRead = async (id: number) => {
    try {
      await clinicApi.markNotificationRead(id);
      await loadNotifications();
    } catch {
      // Keep current list cleanly
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await clinicApi.markAllNotificationsRead();
      await loadNotifications();
    } catch {
      // Keep current list cleanly
    }
  };

  if (!user) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <SpatialReveal>
          <SpatialTiltCard maxTilt={5} className="rounded-3xl">
            <div className="mint-glass-panel rounded-3xl border border-white/80 p-8 text-center dark:border-white/15 sm:p-10">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-clinic-sage text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-[#00d4a4]">
                <Lock className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-2xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
                {t('notifSignInTitle')}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-clinic-slate dark:text-[#9BB2A9]">
                {t('notifSignInDesc')}
              </p>
              <div className="mt-6 flex justify-center">
                <MagneticButton variant="obsidian" onClick={onOpenSignIn}>
                  {t('navSignIn')}
                </MagneticButton>
              </div>
            </div>
          </SpatialTiltCard>
        </SpatialReveal>
      </section>
    );
  }

  return (
    <section
      id="section-notifications"
      className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-20"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
            {t('notifEyebrow')}
          </span>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl">
            {t('notifHeading')}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-clinic-slate dark:text-[#9BB2A9]">
            {t('notifSubtitle')}
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          whileHover={{ y: -1 }}
          transition={SPRING_CALM}
          onClick={() => void loadNotifications()}
          className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-full border border-hairline bg-white px-4 text-xs font-semibold text-clinic-ink shadow-sm hover:border-clinic-teal dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('staffRefresh')}
        </motion.button>
      </div>

      {error && (
        <div className="mt-5 rounded-2xl border border-clinic-terracotta/30 bg-clinic-terracotta/10 px-4 py-3 text-xs font-medium text-clinic-terracotta">
          {error}
        </div>
      )}

      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Per-Date Notification ON / OFF Toggles */}
        <SpatialReveal delay={0.04} className="lg:col-span-6">
        <div className="mint-glass-panel h-full rounded-3xl border border-white/80 p-5 dark:border-white/10 sm:p-6">
          <h3 className="font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
            {t('notifToggleHeading')}
          </h3>

          {/* Custom Date Quick Reminder Add */}
          <form onSubmit={handleAddDateToggle} className="mt-4 flex flex-wrap items-center gap-2.5">
            <label className="sr-only" htmlFor="notif-custom-date">
              {t('notifAddDateLabel')}
            </label>
            <input
              id="notif-custom-date"
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="min-h-[44px] flex-1 rounded-full border border-hairline bg-clinic-canvas px-4 font-mono text-xs font-semibold text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.95 }}
              whileHover={{ y: -1 }}
              transition={SPRING_CALM}
              disabled={!customDate || busyDate === customDate}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-clinic-teal px-5 text-xs font-semibold text-white shadow-sm hover:bg-clinic-teal-hover disabled:opacity-50"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              {t('notifOnState')}
            </motion.button>
          </form>

          <div className="mt-5 space-y-3">
            {(data?.date_preferences ?? []).map((pref, idx) => {
              const chip = formatMmtDateChip(pref.target_date, todayIso);
              return (
                <motion.div
                  key={pref.target_date}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...SPRING_CALM, delay: Math.min(idx * 0.06, 0.24) }}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-hairline bg-white/75 p-4 backdrop-blur-md dark:border-white/10 dark:bg-[#0B1411]/80"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                        {chip.fullLabel}
                      </span>
                      {chip.isToday && (
                        <span className="rounded-full bg-clinic-sage px-2 py-0.5 text-[11px] font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                          {t('heroToday')}
                        </span>
                      )}
                      {pref.appointment_count > 0 && (
                        <span className="rounded-full bg-clinic-teal/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-clinic-teal dark:text-emerald-300">
                          {pref.appointment_count} {t('calVisitsCount')}
                        </span>
                      )}
                    </div>
                    {pref.doctors_summary.length > 0 && (
                      <p className="mt-1 truncate text-xs text-clinic-slate dark:text-[#9BB2A9]">
                        {pref.doctors_summary.join(', ')}
                      </p>
                    )}
                  </div>

                  {/* Tactile Animated ON / OFF Switch Pill */}
                  <motion.button
                    type="button"
                    role="switch"
                    aria-checked={pref.enabled}
                    disabled={busyDate === pref.target_date}
                    whileTap={{ scale: 0.94 }}
                    transition={SPRING_CALM}
                    onClick={() => void handleToggleDate(pref.target_date, !pref.enabled)}
                    className={`relative inline-flex min-h-[42px] min-w-[116px] shrink-0 items-center justify-between gap-2.5 rounded-full border pl-2 pr-3.5 text-xs font-bold transition-colors ${
                      pref.enabled
                        ? 'border-clinic-teal bg-clinic-teal text-white shadow-sm'
                        : 'border-hairline-strong bg-white text-clinic-slate dark:border-white/15 dark:bg-[#192D26] dark:text-[#9BB2A9]'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${
                        pref.enabled
                          ? 'justify-end bg-white/25'
                          : 'justify-start bg-clinic-ink/15 dark:bg-white/15'
                      }`}
                    >
                      <motion.span
                        layout
                        transition={SPRING_CALM}
                        className="flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm"
                      >
                        {pref.enabled ? (
                          <Bell className="h-2.5 w-2.5 text-clinic-teal" />
                        ) : (
                          <BellOff className="h-2.5 w-2.5 text-clinic-slate" />
                        )}
                      </motion.span>
                    </span>
                    <span>{pref.enabled ? t('notifOnState') : t('notifOffState')}</span>
                  </motion.button>
                </motion.div>
              );
            })}
          </div>
        </div>
        </SpatialReveal>

        {/* Right: Recent In-App Alerts */}
        <SpatialReveal delay={0.12} className="lg:col-span-6">
        <div className="mint-glass-panel h-full rounded-3xl border border-white/80 p-5 dark:border-white/10 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
              {t('notifAlertsHeading')}
            </h3>
            {(data?.unread_count ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1.5 rounded-full bg-clinic-sage px-3 py-1.5 text-xs font-semibold text-clinic-sage-ink hover:bg-clinic-teal hover:text-white dark:bg-emerald-950/70 dark:text-emerald-300"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {t('notifMarkAllRead')}
              </button>
            )}
          </div>

          <div className="mt-5 space-y-3">
            {!data || data.notifications.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-hairline bg-clinic-canvas/60 px-5 py-10 text-center text-sm text-clinic-slate dark:border-white/10 dark:bg-[#0B1411]/60 dark:text-[#9BB2A9]">
                {t('notifNoAlerts')}
              </div>
            ) : (
              data.notifications.map((item) => (
                <motion.div
                  key={item.id}
                  layout
                  transition={SPRING_CALM}
                  className={`rounded-2xl border p-4 transition-colors ${
                    item.is_read
                      ? 'border-hairline bg-clinic-canvas/45 dark:border-white/10 dark:bg-[#0B1411]/60'
                      : 'border-clinic-teal/35 bg-clinic-sage/35 dark:border-emerald-400/35 dark:bg-emerald-950/35'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        {!item.is_read && (
                          <span className="h-2 w-2 rounded-full bg-clinic-teal dark:bg-emerald-400" />
                        )}
                        <p className="text-sm font-bold text-clinic-ink dark:text-[#EEF4F1]">
                          {item.title}
                        </p>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-clinic-slate dark:text-[#9BB2A9]">
                        {item.message}
                      </p>
                      <p className="mt-2 font-mono text-[11px] tabular-nums text-clinic-slate/80 dark:text-[#7A9188]">
                        {formatMmtDateChip(item.target_date, todayIso).fullLabel} ·{' '}
                        {item.created_at.length >= 16
                          ? `${formatTime12h(item.created_at.slice(11, 16)).full} MMT`
                          : `${item.created_at} MMT`}
                      </p>
                    </div>

                    {!item.is_read && (
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(item.id)}
                        className="shrink-0 rounded-full border border-hairline bg-white px-2.5 py-1 text-[11px] font-semibold text-clinic-ink hover:border-clinic-teal dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1]"
                      >
                        Read
                      </button>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>
        </SpatialReveal>
      </div>
    </section>
  );
};
