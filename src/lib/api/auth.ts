/**
 * Shared email-OTP and password-reset API calls (used by the parent, tutor and
 * activity-provider portals).
 *
 * Backend endpoints:
 *   GET  /auth/otp/config
 *   POST /auth/otp/send
 *   POST /auth/otp/verify
 *   POST /auth/password/reset
 */
import { api, ApiError, getErrorMessage } from './client.ts';
import type { OtpProviderConfig, PasswordResetAccountType } from './types.ts';

export type OtpAccountType = 'parent' | 'tutor' | 'activity';
export type OtpMode = 'signup' | 'login' | 'reset';

export interface SendOtpResult {
  sentViaBrevo?: boolean;
  brevoConfigured?: boolean;
  maskedEmail?: string;
  retryAfterSeconds?: number;
  error?: string;
}

export interface VerifyOtpResult {
  verified: boolean;
  verificationToken?: string;
  error?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const isValidEmail = (email: string) => EMAIL_RE.test(normalizeEmail(email));

export async function fetchOtpProviderConfig(): Promise<OtpProviderConfig> {
  try {
    return await api.get<OtpProviderConfig>('/auth/otp/config');
  } catch {
    return { brevoConfigured: false, deliveryAvailable: false, provider: 'unconfigured' };
  }
}

/** Requests a 6-digit OTP email for any portal. */
export async function requestEmailOtp(params: {
  email: string;
  accountType: OtpAccountType;
  mode: OtpMode;
  recipientName?: string;
}): Promise<SendOtpResult> {
  const email = normalizeEmail(params.email);
  if (!isValidEmail(email)) return { error: 'Please enter a valid email address.' };

  try {
    const data = await api.post<{ sent: boolean; provider: string; maskedEmail: string }>('/auth/otp/send', {
      email,
      accountType: params.accountType,
      mode: params.mode,
      recipientName: params.recipientName || undefined,
    });
    return {
      sentViaBrevo: data.provider === 'brevo_api' || data.provider === 'brevo_smtp',
      brevoConfigured: data.provider !== 'dev_console',
      maskedEmail: data.maskedEmail || email,
    };
  } catch (err) {
    const retryAfterSeconds =
      err instanceof ApiError && typeof err.body.retryAfterSeconds === 'number'
        ? (err.body.retryAfterSeconds as number)
        : undefined;
    return {
      error: getErrorMessage(err, 'Could not send the OTP email. Please try again.'),
      retryAfterSeconds,
      brevoConfigured: err instanceof ApiError && err.body.brevoConfigured === false ? false : undefined,
    };
  }
}

/** Verifies a 6-digit OTP and returns a short-lived verification token. */
export async function confirmEmailOtp(params: {
  email: string;
  otpCode: string;
  accountType: OtpAccountType;
  mode: OtpMode;
}): Promise<VerifyOtpResult> {
  const email = normalizeEmail(params.email);
  const otpCode = params.otpCode.replace(/\D/g, '');
  if (!isValidEmail(email)) return { verified: false, error: 'Please enter a valid email address.' };
  if (!/^\d{6}$/.test(otpCode)) {
    return { verified: false, error: 'Please enter the 6-digit OTP sent to your email.' };
  }

  try {
    const data = await api.post<{ verified: boolean; verificationToken: string }>('/auth/otp/verify', {
      email,
      otpCode,
      accountType: params.accountType,
      mode: params.mode,
    });
    return { verified: Boolean(data.verified), verificationToken: data.verificationToken };
  } catch (err) {
    return { verified: false, error: getErrorMessage(err, 'Incorrect or expired OTP code.') };
  }
}

// ---------------------------------------------------------------------------
// Unified password reset (Tutor · Parent · Activity Provider)
// ---------------------------------------------------------------------------

/** Step 1: emails a password-reset OTP (the backend checks the account exists). */
export function sendPasswordResetOtp(
  accountType: PasswordResetAccountType,
  email: string
): Promise<SendOtpResult> {
  return requestEmailOtp({ email, accountType, mode: 'reset' });
}

/** Step 2: verifies the reset OTP and returns a verification token. */
export function verifyPasswordResetOtp(
  accountType: PasswordResetAccountType,
  email: string,
  otpCode: string
): Promise<VerifyOtpResult> {
  return confirmEmailOtp({ email, otpCode, accountType, mode: 'reset' });
}

/** Step 3: sets the new password (OTP consumed server-side after the DB update). */
export async function resetAccountPassword(params: {
  accountType: PasswordResetAccountType;
  email: string;
  newPassword: string;
  otpCode?: string;
  otpVerificationToken?: string;
}): Promise<{ ok: boolean; persistedToSupabase?: boolean; error?: string }> {
  const email = normalizeEmail(params.email);
  const newPassword = params.newPassword.trim();
  if (!isValidEmail(email)) return { ok: false, error: 'Please enter a valid email address.' };
  if (newPassword.length < 6) {
    return { ok: false, error: 'Please choose a new password of at least 6 characters.' };
  }

  try {
    await api.post('/auth/password/reset', {
      accountType: params.accountType,
      email,
      newPassword,
      otpCode: params.otpCode?.replace(/\D/g, '') || undefined,
      verificationToken: params.otpVerificationToken || undefined,
    });
    return { ok: true, persistedToSupabase: true };
  } catch (err) {
    return {
      ok: false,
      error: getErrorMessage(err, 'Could not reset your password. Please verify your OTP and try again.'),
    };
  }
}
