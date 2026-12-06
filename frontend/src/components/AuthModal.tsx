import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  KeyRound,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ApiError, clinicApi } from '../lib/api';
import type { AuthResponse, RoleType } from '../types/clinic';
import { MagneticButton, SPRING_CALM } from './motion/Primitives';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (auth: AuthResponse) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState<RoleType | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const auth =
        mode === 'signin'
          ? await clinicApi.login(email, password)
          : await clinicApi.register({
              full_name: fullName,
              email,
              phone,
              password,
            });
      onAuthenticated(auth);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to complete sign-in.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (role: RoleType) => {
    setError(null);
    setDemoLoadingRole(role);
    try {
      const auth = await clinicApi.demoLogin(role);
      onAuthenticated(auth);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in with prototype account.');
    } finally {
      setDemoLoadingRole(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="auth-modal-wrapper"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-clinic-obsidian/45 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={SPRING_CALM}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-hairline bg-white p-7 shadow-atelier-lg dark:border-obsidian-hairline dark:bg-[#12211C] dark:text-[#EEF4F1]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-clinic-teal dark:text-teal-300">
                  Royal Care Account
                </span>
                <h2
                  id="auth-modal-title"
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-white"
                >
                  {mode === 'signin' ? 'Sign in to your portal' : 'Create patient account'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in dialog"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline text-clinic-slate transition-colors hover:bg-clinic-canvas hover:text-clinic-ink dark:border-obsidian-hairline dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative isolate mt-5 inline-flex rounded-full border border-hairline bg-clinic-canvas p-1 dark:border-obsidian-hairline dark:bg-[#0D1814]">
              {(['signin', 'register'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setMode(tab);
                    setError(null);
                  }}
                  className={`relative min-h-[38px] rounded-full px-4 text-xs font-semibold transition-colors ${
                    mode === tab
                      ? 'text-white'
                      : 'text-clinic-slate hover:text-clinic-ink dark:text-white/70 dark:hover:text-white'
                  }`}
                >
                  {mode === tab && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={SPRING_CALM}
                      className="absolute inset-0 z-0 rounded-full bg-clinic-ink dark:bg-clinic-teal"
                    />
                  )}
                  <span className="relative z-10">
                    {tab === 'signin' ? 'Sign In' : 'New Patient'}
                  </span>
                </button>
              ))}
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-clinic-terracotta/25 bg-clinic-terracotta/10 px-4 py-3 text-xs font-medium text-clinic-terracotta">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="auth-full-name"
                      className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-white"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-full-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Daw Su Su Hlaing"
                      className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/50 px-4 text-sm text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white dark:border-obsidian-hairline dark:bg-[#0D1814] dark:text-white dark:focus:bg-[#172A23]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-phone"
                      className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-white"
                    >
                      Myanmar Phone
                    </label>
                    <input
                      id="auth-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="09 788 410 200"
                      className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/50 px-4 font-mono text-sm tabular-nums text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white dark:border-obsidian-hairline dark:bg-[#0D1814] dark:text-white dark:focus:bg-[#172A23]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-white"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="patient@royalcare.mm"
                  className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/50 px-4 text-sm text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white dark:border-obsidian-hairline dark:bg-[#0D1814] dark:text-white dark:focus:bg-[#172A23]"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-white"
                >
                  Password {mode === 'register' && '(min. 8 characters)'}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/50 px-4 text-sm text-clinic-ink outline-none transition-colors focus:border-clinic-teal focus:bg-white dark:border-obsidian-hairline dark:bg-[#0D1814] dark:text-white dark:focus:bg-[#172A23]"
                />
              </div>

              <MagneticButton
                type="submit"
                disabled={loading || demoLoadingRole !== null}
                className="w-full"
              >
                {loading
                  ? 'Verifying credentials...'
                  : mode === 'signin'
                    ? 'Sign In'
                    : 'Create Account'}
              </MagneticButton>
            </form>

            {/* Quick Local Prototype Sign-In */}
            <div className="mt-6 border-t border-hairline pt-5 dark:border-obsidian-hairline">
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-clinic-ink dark:text-white">
                  <KeyRound className="h-3.5 w-3.5 text-clinic-teal dark:text-teal-300" />
                  Quick Local Prototype Sign-In
                </span>
                <span className="text-xs text-clinic-slate dark:text-white/60">
                  Localhost dev only
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={demoLoadingRole !== null}
                  onClick={() => handleQuickDemo('PATIENT')}
                  className="flex min-h-[52px] flex-col items-start justify-center rounded-2xl border border-hairline bg-clinic-canvas/75 px-3.5 py-2 text-left transition-colors hover:border-clinic-teal/40 hover:bg-clinic-sage/60 disabled:opacity-50 dark:border-obsidian-hairline dark:bg-[#0D1814] dark:hover:bg-teal-950/60"
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-clinic-ink dark:text-white">
                    <UserCheck className="h-3.5 w-3.5 text-clinic-teal dark:text-teal-300" />
                    Patient
                  </span>
                  <span className="mt-0.5 text-xs text-clinic-slate dark:text-white/65">
                    {demoLoadingRole === 'PATIENT' ? 'Signing in...' : 'Daw May Thu'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={demoLoadingRole !== null}
                  onClick={() => handleQuickDemo('DOCTOR')}
                  className="flex min-h-[52px] flex-col items-start justify-center rounded-2xl border border-hairline bg-clinic-canvas/75 px-3.5 py-2 text-left transition-colors hover:border-clinic-teal/40 hover:bg-clinic-sage/60 disabled:opacity-50 dark:border-obsidian-hairline dark:bg-[#0D1814] dark:hover:bg-teal-950/60"
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-clinic-ink dark:text-white">
                    <Stethoscope className="h-3.5 w-3.5 text-clinic-teal dark:text-teal-300" />
                    Doctor
                  </span>
                  <span className="mt-0.5 text-xs text-clinic-slate dark:text-white/65">
                    {demoLoadingRole === 'DOCTOR' ? 'Signing in...' : 'Dr. Kyaw Zin'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={demoLoadingRole !== null}
                  onClick={() => handleQuickDemo('STAFF')}
                  className="flex min-h-[52px] flex-col items-start justify-center rounded-2xl border border-hairline bg-clinic-canvas/75 px-3.5 py-2 text-left transition-colors hover:border-clinic-teal/40 hover:bg-clinic-sage/60 disabled:opacity-50 dark:border-obsidian-hairline dark:bg-[#0D1814] dark:hover:bg-teal-950/60"
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-clinic-ink dark:text-white">
                    <Users className="h-3.5 w-3.5 text-clinic-teal dark:text-teal-300" />
                    Reception
                  </span>
                  <span className="mt-0.5 text-xs text-clinic-slate dark:text-white/65">
                    {demoLoadingRole === 'STAFF' ? 'Signing in...' : 'Front Desk'}
                  </span>
                </button>
              </div>

              <div className="mt-3 flex items-center gap-2 text-xs text-clinic-slate dark:text-white/65">
                <ShieldCheck className="h-4 w-4 shrink-0 text-clinic-teal dark:text-teal-300" />
                <span>Protected by 5-attempt lockout, rate limiting &amp; token revocation</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
