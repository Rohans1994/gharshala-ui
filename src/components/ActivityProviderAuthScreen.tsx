import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Palette,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  type ActivityProviderSession,
  type OtpProviderConfig,
  fetchOtpProviderConfig,
  loginActivityProviderAccount,
  registerActivityProviderAccount,
  resetAccountPassword,
  sendActivityProviderEmailOtp,
  sendPasswordResetOtp,
  verifyParentBrevoOtp,
  verifyPasswordResetOtp,
} from '../lib/api/index.ts';

interface ActivityProviderAuthScreenProps {
  onAuthenticated: (
    session: ActivityProviderSession,
    isNewSignup: boolean
  ) => void;
  onSwitchToParentAuth: () => void;
  onSwitchToTutorAuth: () => void;
  onBackToLanding: () => void;
}

export const ActivityProviderAuthScreen: React.FC<
  ActivityProviderAuthScreenProps
> = ({
  onAuthenticated,
  onSwitchToParentAuth,
  onSwitchToTutorAuth,
  onBackToLanding,
}) => {
  const [authMode, setAuthMode] = useState<'signup' | 'login' | 'reset'>('login');
  const [ownerName, setOwnerName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Sign-Up Email OTP state (reuses server Brevo OTP flow)
  const [otpCode, setOtpCode] = useState('');
  const [otpSentToEmail, setOtpSentToEmail] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [otpVerificationToken, setOtpVerificationToken] = useState<string | null>(
    null
  );
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [otpConfig, setOtpConfig] = useState<OtpProviderConfig | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchOtpProviderConfig().then((cfg) => {
      if (active) setOtpConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const cleanEmailNormalized = email.trim().toLowerCase();
  const isCurrentEmailVerified =
    Boolean(verifiedEmail) &&
    verifiedEmail === cleanEmailNormalized &&
    Boolean(otpVerificationToken);

  const handleEmailChange = (val: string) => {
    setEmail(val);
    const nextClean = val.trim().toLowerCase();
    if (verifiedEmail && verifiedEmail !== nextClean) {
      setVerifiedEmail(null);
      setOtpVerificationToken(null);
      setOtpSentToEmail(null);
      setOtpCode('');
    }
  };

  const resetOtpVerificationState = () => {
    setVerifiedEmail(null);
    setOtpVerificationToken(null);
    setOtpSentToEmail(null);
    setOtpCode('');
  };

  const switchAuthMode = (nextMode: 'signup' | 'login' | 'reset') => {
    setAuthMode(nextMode);
    setError(null);
    setInfoBanner(null);
    setPassword('');
    setConfirmPassword('');
    resetOtpVerificationState();
  };

  const handleRequestOtp = async () => {
    if ((authMode !== 'signup' && authMode !== 'reset') || cooldown > 0 || sendingOtp) {
      return;
    }
    setError(null);
    setInfoBanner(null);

    if (authMode === 'signup') {
      const trimmedOwner = ownerName.trim();
      if (!trimmedOwner) {
        setError(
          'Please enter your name first so your verification email is addressed to you.'
        );
        return;
      }
    }
    if (
      !cleanEmailNormalized ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmailNormalized)
    ) {
      setError('Please enter a valid provider email address first.');
      return;
    }

    setSendingOtp(true);
    const res =
      authMode === 'reset'
        ? await sendPasswordResetOtp('activity', cleanEmailNormalized)
        : await sendActivityProviderEmailOtp(
            cleanEmailNormalized,
            ownerName.trim()
          );
    setSendingOtp(false);

    if (res.error) {
      if (res.retryAfterSeconds) {
        setCooldown(res.retryAfterSeconds);
      }
      setError(res.error);
      return;
    }

    setVerifiedEmail(null);
    setOtpVerificationToken(null);
    setCooldown(60);

    if (res.sentViaBrevo) {
      setOtpSentToEmail(cleanEmailNormalized);
      setOtpCode('');
      setInfoBanner(
        authMode === 'reset'
          ? `A 6-digit password reset OTP has been emailed to ${res.maskedEmail || cleanEmailNormalized}. Check your inbox (and spam folder) and enter it below.`
          : `A 6-digit verification OTP has been emailed to ${res.maskedEmail || cleanEmailNormalized}. Check your inbox (and spam folder) and enter it below.`
      );
    } else {
      setOtpSentToEmail(cleanEmailNormalized);
      setOtpCode('');
      setInfoBanner(
        `A 6-digit OTP has been sent to ${res.maskedEmail || cleanEmailNormalized}. Enter it below.`
      );
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    setInfoBanner(null);
    if (!cleanEmailNormalized || !cleanEmailNormalized.includes('@')) {
      setError('Please enter your email address first.');
      return;
    }
    if (otpCode.length !== 6) {
      setError('Please enter the 6-digit OTP sent to your email.');
      return;
    }

    setVerifyingOtp(true);
    const res =
      authMode === 'reset'
        ? await verifyPasswordResetOtp('activity', cleanEmailNormalized, otpCode)
        : await verifyParentBrevoOtp(cleanEmailNormalized, otpCode);
    setVerifyingOtp(false);

    if (!res.verified || !res.verificationToken) {
      setVerifiedEmail(null);
      setOtpVerificationToken(null);
      setError(res.error || 'Incorrect or expired OTP. Please try again.');
      return;
    }

    setVerifiedEmail(cleanEmailNormalized);
    setOtpVerificationToken(res.verificationToken);
    setInfoBanner(
      authMode === 'reset'
        ? `Reset OTP confirmed (${cleanEmailNormalized}). Enter your new password below.`
        : `Email confirmed (${cleanEmailNormalized}). Enter your password below to finish creating your Activity Provider account.`
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoBanner(null);

    if (authMode === 'reset') {
      if (!isCurrentEmailVerified && otpCode.length !== 6) {
        setError(
          'Please send the 6-digit reset OTP to your email and confirm it first.'
        );
        return;
      }
      if (password.trim().length < 6) {
        setError('Please choose a new password of at least 6 characters.');
        return;
      }
      if (password.trim() !== confirmPassword.trim()) {
        setError('New password and confirm password do not match.');
        return;
      }

      setLoading(true);
      const res = await resetAccountPassword({
        accountType: 'activity',
        email: cleanEmailNormalized,
        newPassword: password,
        otpCode,
        otpVerificationToken: isCurrentEmailVerified
          ? otpVerificationToken || undefined
          : undefined,
      });
      setLoading(false);

      if (!res.ok) {
        setError(res.error || 'Could not reset activity provider password.');
        return;
      }

      setAuthMode('login');
      setPassword('');
      setConfirmPassword('');
      resetOtpVerificationState();
      setInfoBanner(
        `Password updated for ${cleanEmailNormalized}. Sign in below with your new password.`
      );
      return;
    }

    if (authMode === 'signup') {
      if (!ownerName.trim()) {
        setError('Please enter the owner / contact person name.');
        return;
      }
      if (!businessName.trim()) {
        setError('Please enter your Studio / Academy / Club name.');
        return;
      }
      if (!isCurrentEmailVerified && otpCode.length !== 6) {
        setError(
          'Please send the 6-digit OTP to your email and confirm it before signing up.'
        );
        return;
      }
      if (password.trim().length < 6) {
        setError('Please choose a password of at least 6 characters.');
        return;
      }

      setLoading(true);
      const res = await registerActivityProviderAccount({
        ownerName: ownerName.trim(),
        businessName: businessName.trim(),
        email: cleanEmailNormalized,
        phone,
        password,
        otpCode,
        otpVerificationToken: isCurrentEmailVerified
          ? otpVerificationToken || undefined
          : undefined,
      });
      setLoading(false);

      if (res.error || !res.session) {
        setError(res.error || 'Could not create activity provider account.');
        return;
      }
      onAuthenticated(res.session, true);
      return;
    }

    // Existing Provider Login (Email + Password only)
    setLoading(true);
    const res = await loginActivityProviderAccount({
      email: cleanEmailNormalized,
      password,
    });
    setLoading(false);

    if (res.error || !res.session) {
      setError(
        res.error || 'Could not sign in. Please verify your email and password.'
      );
      return;
    }
    onAuthenticated(res.session, false);
  };

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl gs-card rounded-2xl p-6 sm:p-8 space-y-6">
        {/* Portal Header */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[var(--accent-teal)]">
            <Palette className="w-4 h-4" />
            <span>GharShalaHub · Mumbai Activity Provider Portal</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
            {authMode === 'signup'
              ? 'Activity Owner Sign Up & Verification'
              : authMode === 'reset'
                ? 'Reset Activity Provider Password'
                : 'Activity Provider Login'}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
            {authMode === 'signup'
              ? 'Register your class, academy, or weekend workshop with email OTP verification. Publish your age groups, fees, seat availability, and timing slots directly to Mumbai homeschooling parents.'
              : authMode === 'reset'
                ? 'Verify your registered activity provider email with a 6-digit code sent to your email, then set a new password to sign in.'
                : 'Sign in with your registered activity provider email and password to manage your offering, batch seats, and parent/kid slot bookings.'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          role="tablist"
          aria-label="Activity Provider Authentication Mode"
          className="grid grid-cols-2 gap-1.5 p-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'login' || authMode === 'reset'}
            onClick={() => switchAuthMode('login')}
            className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              authMode === 'login' || authMode === 'reset'
                ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            Login (Existing Provider)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'signup'}
            onClick={() => switchAuthMode('signup')}
            className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              authMode === 'signup'
                ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            Sign Up (New Provider)
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoBanner && (
          <div className="p-3.5 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/25 text-[var(--text-main)] text-xs leading-relaxed flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
            <span>{infoBanner}</span>
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {authMode === 'signup' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="act-owner-name"
                    className="block text-xs sm:text-sm font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Owner / Coordinator Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="act-owner-name"
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g., Anika Deshpande"
                      className="gs-input w-full min-h-[46px] pl-10 pr-3 py-2 rounded-xl text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="act-phone-input"
                    className="block text-xs sm:text-sm font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Phone / WhatsApp (Optional)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="act-phone-input"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98207 44120"
                      className="gs-input w-full min-h-[46px] pl-10 pr-3 py-2 rounded-xl font-mono tabular-nums text-xs sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="act-business-name"
                  className="block text-xs sm:text-sm font-semibold text-[var(--text-main)] mb-1.5"
                >
                  Studio / Academy / Workshop Brand Name
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="act-business-name"
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g., Anika’s Clay & Pottery Studio"
                    className="gs-input w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl text-sm"
                  />
                </div>
              </div>
            </>
          )}

          {/* Email + Send OTP (Sign-Up & Password Reset) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="act-email-input"
                className="block text-xs sm:text-sm font-semibold text-[var(--text-main)]"
              >
                Provider Email Address
              </label>
              {(authMode === 'signup' || authMode === 'reset') &&
                isCurrentEmailVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Email Confirmed</span>
                  </span>
                )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="act-email-input"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => handleEmailChange(e.target.value)}
                  placeholder="studio@example.com"
                  className="gs-input w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl text-sm"
                />
              </div>
              {(authMode === 'signup' || authMode === 'reset') && (
                <button
                  type="button"
                  disabled={
                    cooldown > 0 ||
                    sendingOtp ||
                    !cleanEmailNormalized.includes('@') ||
                    (authMode === 'signup' && !ownerName.trim())
                  }
                  onClick={handleRequestOtp}
                  className="gs-btn-outline min-h-[46px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${sendingOtp ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {sendingOtp
                      ? 'Sending OTP...'
                      : cooldown > 0
                        ? `Resend (${cooldown}s)`
                        : otpSentToEmail === cleanEmailNormalized
                          ? 'Resend OTP'
                          : authMode === 'reset'
                            ? 'Send Reset OTP'
                            : 'Send OTP to Email'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* 6-Digit Email OTP Confirmation (Sign Up & Password Reset) */}
          {(authMode === 'signup' || authMode === 'reset') && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="act-otp-input"
                  className="text-xs sm:text-sm font-semibold text-[var(--text-main)] flex items-center gap-1.5"
                >
                  <KeyRound className="w-4 h-4 text-[var(--accent-teal)]" />
                  <span>
                    {authMode === 'reset'
                      ? '6-Digit Password Reset OTP'
                      : '6-Digit Email Verification OTP'}
                  </span>
                </label>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="act-otp-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  disabled={isCurrentEmailVerified}
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="Enter 6-digit OTP"
                  className="gs-input flex-1 min-h-[44px] px-4 py-2 rounded-xl font-mono tracking-[0.22em] text-sm tabular-nums disabled:opacity-70"
                />
                <button
                  type="button"
                  disabled={
                    verifyingOtp || otpCode.length !== 6 || isCurrentEmailVerified
                  }
                  onClick={handleVerifyOtp}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-55 ${
                    isCurrentEmailVerified
                      ? 'bg-emerald-600 text-white'
                      : 'gs-btn-outline'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {isCurrentEmailVerified
                      ? 'OTP Confirmed'
                      : verifyingOtp
                        ? 'Verifying...'
                        : 'Confirm OTP'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Password Field */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="act-password-input"
                className="block text-xs sm:text-sm font-semibold text-[var(--text-main)]"
              >
                {authMode === 'signup'
                  ? 'Create Password (min. 6 characters)'
                  : authMode === 'reset'
                    ? 'New Password (min. 6 characters)'
                    : 'Password'}
              </label>
              {authMode === 'login' && (
                <button
                  type="button"
                  onClick={() => switchAuthMode('reset')}
                  className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="act-password-input"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={
                  authMode === 'login' ? 'current-password' : 'new-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  authMode === 'reset'
                    ? 'Enter your new password'
                    : 'Enter your password'
                }
                className="gs-input w-full min-h-[46px] pl-10 pr-11 py-2 rounded-xl text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {authMode === 'reset' && (
            <div>
              <label
                htmlFor="act-confirm-password-input"
                className="block text-xs sm:text-sm font-semibold text-[var(--text-main)] mb-1.5"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="act-confirm-password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="gs-input w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl text-sm"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="gs-btn-primary w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <span>
              {loading
                ? authMode === 'signup'
                  ? 'Creating Provider Account...'
                  : authMode === 'reset'
                    ? 'Updating Password...'
                    : 'Signing In...'
                : authMode === 'signup'
                  ? 'Create Provider Account & Set Up Activity'
                  : authMode === 'reset'
                    ? 'Reset Password & Return to Login'
                    : 'Sign In to Activity Provider Dashboard'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {authMode === 'reset' && (
            <button
              type="button"
              onClick={() => switchAuthMode('login')}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--accent-teal)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Activity Provider Login</span>
            </button>
          )}
        </form>

        {/* Portal Switch Links */}
        <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onSwitchToParentAuth}
                className="font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
              >
                Parent Login
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onSwitchToTutorAuth}
                className="font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
              >
                Tutor Portal
              </button>
            </div>
            <button
              type="button"
              onClick={onBackToLanding}
              className="hover:text-[var(--text-main)] hover:underline cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
