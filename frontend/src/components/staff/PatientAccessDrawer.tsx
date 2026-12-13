import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, RefreshCw, ShieldAlert, Trash2, Users, X } from 'lucide-react';
import { ApiError, clinicApi } from '../../lib/api';
import type { PatientAccessSummary } from '../../types/clinic';
import { SPRING_CALM } from '../motion/Primitives';
import { PrivacyShieldSurface } from '../security/PrivacyShieldSurface';

interface PatientAccessDrawerProps {
  open: boolean;
  onClose: () => void;
  onMutated: () => void;
}

export const PatientAccessDrawer: React.FC<PatientAccessDrawerProps> = ({
  open,
  onClose,
  onMutated,
}) => {
  const [patients, setPatients] = useState<PatientAccessSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await clinicApi.listPatientAccess();
      setPatients(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load patient access list.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setConfirmTarget(null);
      return;
    }
    void fetchPatients();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, fetchPatients]);

  const handleRevoke = async (patientNumber: string) => {
    setBusyCode(patientNumber);
    setError(null);
    try {
      await clinicApi.revokePatientAccess(patientNumber);
      setConfirmTarget(null);
      await fetchPatients();
      onMutated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to revoke patient access.');
    } finally {
      setBusyCode(null);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="patient-access-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="patient-access-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[80] flex justify-end"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-clinic-obsidian/45 backdrop-blur-md"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_CALM}
            className="atelier-scroll relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-hairline bg-white p-6 shadow-atelier-lg dark:border-white/15 dark:bg-[#0B1411] sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-5 dark:border-white/10">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                  <Users className="h-4 w-4" />
                  Reception Staff Only · ID-Protected
                </span>
                <h2
                  id="patient-access-title"
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-white"
                >
                  Patient Access Control
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchPatients()}
                  aria-label="Refresh patient list"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline text-clinic-slate hover:text-clinic-ink dark:border-white/15 dark:text-white/75 dark:hover:text-white"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close patient access drawer"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline text-clinic-slate hover:text-clinic-ink dark:border-white/15 dark:text-white/75 dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-clinic-teal/20 bg-clinic-sage/45 p-4 text-xs leading-relaxed text-clinic-sage-ink dark:border-emerald-400/20 dark:bg-emerald-950/40 dark:text-emerald-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Patient real names and emails never appear here. Only Reception Staff may revoke or
                delete portal access by Patient ID (PT-XXXX), immediately freeing active clinic slots.
              </p>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-clinic-terracotta/30 bg-clinic-terracotta/10 p-3.5 text-xs font-medium text-clinic-terracotta">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <PrivacyShieldSurface
              watermarkText="STAFF ACCESS CONTROL · ID ONLY"
              className="mt-5 flex-1 rounded-3xl"
            >
              <div className="space-y-3">
                {patients.map((pt) => {
                  const isConfirming = confirmTarget === pt.patient_number;
                  return (
                    <div
                      key={pt.patient_number}
                      className="rounded-2xl border border-hairline bg-clinic-canvas/65 p-4 dark:border-white/10 dark:bg-[#12211C]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-clinic-ink dark:text-white">
                              Patient #{pt.patient_number}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                pt.account_active
                                  ? 'bg-clinic-sage text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300'
                                  : 'bg-clinic-terracotta/15 text-clinic-terracotta'
                              }`}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              {pt.account_active ? 'Access Active' : 'Access Removed'}
                            </span>
                          </div>
                          <p className="mt-1 font-mono text-xs text-clinic-slate dark:text-[#9BB2A9]">
                            {pt.active_bookings} active · {pt.total_bookings} total visits
                            {pt.last_visit_date ? ` · Last: ${pt.last_visit_date}` : ''}
                          </p>
                        </div>

                        {pt.account_active && !isConfirming && (
                          <button
                            type="button"
                            onClick={() => setConfirmTarget(pt.patient_number)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-clinic-terracotta/30 bg-white px-4 text-xs font-semibold text-clinic-terracotta transition-colors hover:bg-clinic-terracotta/10 dark:bg-[#192D26]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete Access
                          </button>
                        )}
                      </div>

                      {isConfirming && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 dark:border-white/10">
                          <span className="text-xs font-medium text-clinic-terracotta">
                            Revoke portal login &amp; cancel active slots for {pt.patient_number}?
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmTarget(null)}
                              className="min-h-[36px] px-3 text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]"
                            >
                              Keep
                            </button>
                            <button
                              type="button"
                              disabled={busyCode === pt.patient_number}
                              onClick={() => void handleRevoke(pt.patient_number)}
                              className="min-h-[36px] rounded-full bg-clinic-terracotta px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                            >
                              {busyCode === pt.patient_number ? 'Removing...' : 'Confirm Delete'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </PrivacyShieldSurface>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
