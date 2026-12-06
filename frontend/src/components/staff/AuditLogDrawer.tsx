import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { ApiError, clinicApi } from '../../lib/api';
import type { AuditLogEntry } from '../../types/clinic';
import { SPRING_CALM } from '../motion/Primitives';

interface AuditLogDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const AuditLogDrawer: React.FC<AuditLogDrawerProps> = ({ open, onClose }) => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await clinicApi.listAuditLogs(80);
      setLogs(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load audit trail.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    void loadLogs();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-drawer-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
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
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-clinic-sage">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Append-Only Operational Ledger
                </span>
                <h2
                  id="audit-drawer-title"
                  className="mt-1 font-serif text-3xl tracking-editorial text-white"
                >
                  Clinic Audit Trail
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadLogs()}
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

            <div className="mt-6 space-y-3">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-obsidian-hairline bg-[#13221D] p-4 font-mono text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-clinic-sage">
                      <Activity className="h-3 w-3" />
                      {entry.action}
                    </span>
                    <span className="tabular-nums text-[11px] text-white/55">
                      {entry.timestamp_mmt.replace('T', ' ').slice(0, 19)} MMT
                    </span>
                  </div>

                  <p className="mt-2.5 font-sans text-sm leading-relaxed text-white/90">
                    {entry.details}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-obsidian-hairline pt-2 text-[11px] text-white/55">
                    <span>
                      {entry.actor_name} ({entry.actor_role})
                    </span>
                    <span className="tabular-nums text-clinic-sage">REF: {entry.target_ref}</span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
