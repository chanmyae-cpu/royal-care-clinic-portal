import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, CheckCircle2, Database, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { ApiError, clinicApi } from '../../lib/api';
import type { AuditLogEntry, SecurityStatusResponse } from '../../types/clinic';
import { SPRING_CALM } from '../motion/Primitives';

interface AuditLogDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const AuditLogDrawer: React.FC<AuditLogDrawerProps> = ({ open, onClose }) => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [security, setSecurity] = useState<SecurityStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [logData, secData] = await Promise.all([
        clinicApi.listAuditLogs(80),
        clinicApi.getSecurityStatus(),
      ]);
      setLogs(logData);
      setSecurity(secData);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load security and audit log.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    void loadData();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="audit-drawer-wrapper"
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-drawer-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex justify-end"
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
            className="atelier-scroll relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-hairline bg-clinic-obsidian p-6 text-clinic-canvas shadow-atelier-lg sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-obsidian-hairline pb-5">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-clinic-sage">
                  <ShieldCheck className="h-4 w-4" />
                  Security Shield &amp; Activity Log
                </span>
                <h2
                  id="audit-drawer-title"
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-white"
                >
                  Security &amp; Audit Trail
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadData()}
                  aria-label="Refresh audit trail"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-obsidian-hairline text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close audit trail"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-obsidian-hairline text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {error && (
              <div className="mt-5 rounded-2xl border border-clinic-terracotta/40 bg-clinic-terracotta/15 p-4 text-xs text-clinic-terracotta">
                {error}
              </div>
            )}

            {/* Database & Active Defensive Protections */}
            {security && (
              <div className="mt-6 rounded-3xl border border-obsidian-hairline bg-[#13221D] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-obsidian-hairline pb-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Database className="h-4 w-4 text-emerald-300" />
                    <span>Engine: {security.db_engine.toUpperCase()}</span>
                  </div>
                  <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                    {security.environment}
                  </span>
                </div>
                <p className="mt-2.5 text-xs text-white/75">{security.db_status_message}</p>

                <ul className="mt-4 space-y-2">
                  {security.protections.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs text-white/85">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 space-y-3">
              <h3 className="text-xs font-semibold text-clinic-sage">Recent Clinic Events</h3>
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-obsidian-hairline bg-[#13221D] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-clinic-sage">
                      <Activity className="h-3 w-3" />
                      {entry.action}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-white/60">
                      {entry.timestamp_mmt.replace('T', ' ').slice(0, 19)} MMT
                    </span>
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-white/90">{entry.details}</p>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-obsidian-hairline pt-2 text-xs text-white/60">
                    <span>
                      {entry.actor_name} ({entry.actor_role})
                    </span>
                    <span className="font-mono tabular-nums text-clinic-sage">
                      Ref: {entry.target_ref}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
