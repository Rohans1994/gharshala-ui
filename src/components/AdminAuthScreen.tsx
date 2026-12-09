import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  AdminSession,
  bootstrapFirstAdminAccount,
  checkAdminBootstrapStatus,
  loginAdminAccount,
} from '../lib/api/index.ts';

interface AdminAuthScreenProps {
  onSuccess: (session: AdminSession) => void;
  onBack: () => void;
}

export const AdminAuthScreen: React.FC<AdminAuthScreenProps> = ({
  onSuccess,
  onBack,
}) => {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [mode, setMode] = useState<'login' | 'bootstrap'>('login');
  const [hasAnyAdmin, setHasAnyAdmin] = useState(true);
  const [requiresPasscode, setRequiresPasscode] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [bootstrapPasscode, setBootstrapPasscode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    checkAdminBootstrapStatus().then((status) => {
      if (!active) return;
      setHasAnyAdmin(status.hasAnyAdmin);
      setRequiresPasscode(status.requiresPasscode);
      setMode(status.hasAnyAdmin ? 'login' : 'bootstrap');
      setCheckingStatus(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid admin email address.');
      return;
    }

    if (mode === 'bootstrap') {
      if (!fullName.trim()) {
        setErrorMsg('Please enter the primary administrator full name.');
        return;
      }
      if (cleanPassword.length < 8) {
        setErrorMsg('Admin password must be at least 8 characters long.');
        return;
      }
      if (cleanPassword !== confirmPassword.trim()) {
        setErrorMsg('Passwords do not match. Please re-enter.');
        return;
      }
      if (requiresPasscode && !bootstrapPasscode.trim()) {
        setErrorMsg('Server setup passcode is required to create the first admin account.');
        return;
      }

      setSubmitting(true);
      const result = await bootstrapFirstAdminAccount({
        fullName: fullName.trim(),
        email: cleanEmail,
        password: cleanPassword,
        bootstrapPasscode: bootstrapPasscode.trim() || undefined,
      });
      setSubmitting(false);

      if (result.error || !result.session) {
        setErrorMsg(result.error || 'Could not initialize the admin account.');
        return;
      }
      onSuccess(result.session);
      return;
    }

    if (!cleanPassword) {
      setErrorMsg('Please enter your admin password.');
      return;
    }

    setSubmitting(true);
    const result = await loginAdminAccount({
      email: cleanEmail,
      password: cleanPassword,
    });
    setSubmitting(false);

    if (result.error || !result.session) {
      setErrorMsg(result.error || 'Invalid admin email or password.');
      return;
    }
    onSuccess(result.session);
  };

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)] py-10 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-md space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--accent-teal)] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to GharShalaHub</span>
        </button>

        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="w-11 h-11 rounded-xl bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] uppercase tracking-wider">
              GharShalaHub Operations Console
            </p>
            <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
              {checkingStatus
                ? 'Checking Admin Access...'
                : mode === 'bootstrap'
                  ? 'Set Up First Admin Account'
                  : 'Admin Sign In'}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
              {mode === 'bootstrap'
                ? 'No administrator account exists yet. Create the primary Super Admin credentials to unlock parent, tutor, and activity provider management.'
                : 'Sign in with your administrator credentials to manage families, verify tutor & activity provider certifications, moderate accounts, and send portal notifications.'}
            </p>
          </div>

          {!checkingStatus && (
            <>
              {!hasAnyAdmin && (
                <div className="flex p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('bootstrap');
                      setErrorMsg(null);
                    }}
                    className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      mode === 'bootstrap'
                        ? 'bg-[var(--accent-teal)] text-white'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    Initial Setup
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg(null);
                    }}
                    className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      mode === 'login'
                        ? 'bg-[var(--accent-teal)] text-white'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    Existing Admin Login
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
                >
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'bootstrap' && (
                  <div>
                    <label
                      htmlFor="admin-full-name"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Administrator Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="admin-full-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Rohan Sonawane"
                        className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Admin Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="admin-email"
                      type="email"
                      required
                      autoComplete="username"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@gharshala.in"
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    {mode === 'bootstrap' ? 'Create Strong Password (min 8 chars)' : 'Admin Password'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={mode === 'bootstrap' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'bootstrap' ? 'At least 8 characters' : 'Enter admin password'}
                      className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {mode === 'bootstrap' && (
                  <>
                    <div>
                      <label
                        htmlFor="admin-confirm-password"
                        className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                      >
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="admin-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                        />
                      </div>
                    </div>

                    {requiresPasscode && (
                      <div>
                        <label
                          htmlFor="admin-setup-passcode"
                          className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                        >
                          Server Setup Passcode
                        </label>
                        <div className="relative">
                          <KeyRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="admin-setup-passcode"
                            type="password"
                            required
                            value={bootstrapPasscode}
                            onChange={(e) => setBootstrapPasscode(e.target.value)}
                            placeholder="Enter ADMIN_BOOTSTRAP_PASSCODE"
                            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="gs-btn-primary w-full min-h-[46px] rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {submitting
                    ? mode === 'bootstrap'
                      ? 'Creating Admin Account...'
                      : 'Verifying Credentials...'
                    : mode === 'bootstrap'
                      ? 'Create Primary Admin & Enter Console'
                      : 'Sign In to Admin Console'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
