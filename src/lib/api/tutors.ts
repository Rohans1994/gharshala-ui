/**
 * Tutors domain API (public directory, parent tutor bookings, tutor portal, tutor KYC docs).
 *
 * Backend endpoints (`/api/v1/tutors`):
 *   GET    /                               public directory
 *   GET    /:tutorKey                      public tutor profile
 *   GET    /bookings?kidId=                parent: bookings for a kid
 *   POST   /bookings                       parent: create booking
 *   PATCH  /bookings/:bookingId            parent: update booking
 *   DELETE /bookings/:bookingId            parent: delete booking
 *   POST   /auth/register | /auth/login    tutor sign-up / login
 *   POST   /auth/logout                    tutor sign-out
 *   GET|PUT /me/profile, /me/address       tutor self service
 *   GET    /me/bookings                    tutor bookings
 *   PATCH  /me/bookings/:bookingKey/status tutor booking status
 *   GET|POST /me/documents, DELETE /me/documents/:category   tutor KYC documents
 */
import {
  MUMBAI_TUTORS_CATALOG,
  type TutorBookingRecord,
  type TutorProfile,
} from '../../data/mumbaiTutorsCatalog.ts';
import { api, getErrorMessage } from './client.ts';
import { requestEmailOtp, isValidEmail, normalizeEmail } from './auth.ts';
import { TUTOR_MAX_DOCUMENT_BYTES } from './constants.ts';
import { readDocumentForUpload } from './documentFile.ts';
import { tokenStore } from './tokenStore.ts';
import type {
  TutorAccountSession,
  TutorDashboardBooking,
  TutorDocumentCategory,
  TutorProfileFormPayload,
  TutorStructuredAddress,
  TutorVerificationDocument,
} from './types.ts';

const tutorAuth = (session: TutorAccountSession) => ({ token: session.sessionToken });

// ============================================================================
// PUBLIC TUTORS DIRECTORY
// ============================================================================

/**
 * Loads the live Tutors directory from the backend (`public.tutors`). Falls back to the
 * static `MUMBAI_TUTORS_CATALOG` only when the directory is empty or unreachable.
 */
export async function fetchTutorsDirectory(): Promise<{
  tutors: TutorProfile[];
  source: 'supabase' | 'catalog';
}> {
  try {
    const data = await api.get<{ tutors: TutorProfile[] }>('/tutors');
    if (Array.isArray(data?.tutors) && data.tutors.length > 0) {
      return { tutors: data.tutors, source: 'supabase' };
    }
  } catch {
    // Fall back to the static catalog below.
  }
  return { tutors: [...MUMBAI_TUTORS_CATALOG], source: 'catalog' };
}

// ============================================================================
// PARENT-SIDE TUTOR BOOKINGS
// ============================================================================

export async function fetchTutorBookingsForKid(kidId: string): Promise<TutorBookingRecord[]> {
  const cleanKidId = (kidId || '').trim();
  if (!cleanKidId) return [];
  try {
    return await api.get<TutorBookingRecord[]>('/tutors/bookings', {
      auth: 'parent',
      query: { kidId: cleanKidId },
    });
  } catch {
    return [];
  }
}

/** Creates a booking. Throws `ApiError` on failure (the UI shows the message). */
export async function createTutorBookingRecord(
  booking: Omit<TutorBookingRecord, 'id' | 'status' | 'createdAt'>
): Promise<TutorBookingRecord> {
  const { parentId: _ignoredParentId, ...payload } = booking;
  return api.post<TutorBookingRecord>('/tutors/bookings', payload, { auth: 'parent' });
}

/** Returns the updated booking, or `null` if the update failed. */
export async function updateTutorBookingRecord(
  bookingId: string,
  patch: Partial<
    Pick<
      TutorBookingRecord,
      | 'timingSlotLabel'
      | 'mode'
      | 'status'
      | 'parentNotes'
      | 'feeEstimateInr'
      | 'plan'
      | 'startDate'
      | 'endDate'
    >
  >
): Promise<TutorBookingRecord | null> {
  try {
    return await api.patch<TutorBookingRecord>(
      `/tutors/bookings/${encodeURIComponent(bookingId)}`,
      patch,
      { auth: 'parent' }
    );
  } catch {
    return null;
  }
}

/** Deletes a booking. Throws `ApiError` on failure. */
export async function deleteTutorBookingRecord(bookingId: string): Promise<void> {
  await api.delete<void>(`/tutors/bookings/${encodeURIComponent(bookingId)}`, { auth: 'parent' });
}

// ============================================================================
// TUTOR PORTAL: AUTH
// ============================================================================

/** Sends a 6-digit sign-up verification OTP to a tutor's email. */
export async function sendTutorEmailOtp(
  email: string,
  tutorName: string
): Promise<{
  error?: string;
  sentViaBrevo?: boolean;
  brevoConfigured?: boolean;
  maskedEmail?: string;
  retryAfterSeconds?: number;
}> {
  if (!isValidEmail(email)) return { error: 'Please enter a valid tutor email address.' };
  return requestEmailOtp({
    email,
    accountType: 'tutor',
    mode: 'signup',
    recipientName: tutorName.trim() || undefined,
  });
}

type TutorSessionResponse = TutorAccountSession & { expiresAt?: string };

function adoptTutorSession(data: TutorSessionResponse): TutorAccountSession {
  const session: TutorAccountSession = {
    accountId: data.accountId,
    tutorKey: data.tutorKey,
    fullName: data.fullName,
    email: data.email,
    phone: data.phone || undefined,
    profileCompleted: Boolean(data.profileCompleted),
    sessionToken: data.sessionToken,
    source: 'supabase',
  };
  tokenStore.set('tutor', session.sessionToken);
  return session;
}

/** Registers a new Tutor Account after the email OTP has been verified. */
export async function registerTutorAccount(params: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  otpCode?: string;
  otpVerificationToken?: string;
}): Promise<{ session?: TutorAccountSession; error?: string }> {
  const fullName = params.fullName.trim();
  const email = normalizeEmail(params.email);
  const password = params.password.trim();
  const otpCode = (params.otpCode || '').replace(/\D/g, '');

  if (!fullName) return { error: 'Please enter your full name.' };
  if (!isValidEmail(email)) return { error: 'Please enter a valid email address.' };
  if (password.length < 6) return { error: 'Please choose a password of at least 6 characters.' };

  try {
    const data = await api.post<TutorSessionResponse>('/tutors/auth/register', {
      fullName,
      email,
      phone: (params.phone || '').trim() || undefined,
      password,
      otpCode: otpCode || undefined,
      otpVerificationToken: params.otpVerificationToken || undefined,
    });
    return { session: adoptTutorSession(data) };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not create tutor account.') };
  }
}

/** Authenticates an existing Tutor with Email + Password. */
export async function loginTutorAccount(params: {
  email: string;
  password: string;
}): Promise<{ session?: TutorAccountSession; error?: string }> {
  const email = normalizeEmail(params.email);
  const password = params.password.trim();
  if (!email || !email.includes('@')) return { error: 'Please enter a valid tutor email address.' };
  if (password.length < 6) return { error: 'Please enter your password (at least 6 characters).' };

  try {
    const data = await api.post<TutorSessionResponse>('/tutors/auth/login', { email, password });
    return { session: adoptTutorSession(data) };
  } catch (err) {
    return { error: getErrorMessage(err, 'Invalid tutor email or password.') };
  }
}

/** Revokes the tutor's session on the backend and clears the local token. */
export async function signOutTutorAccount(session: TutorAccountSession | null): Promise<void> {
  try {
    if (session?.sessionToken) {
      await api.post<void>('/tutors/auth/logout', undefined, { auth: tutorAuth(session) });
    }
  } catch {
    // Ignore network / already-expired errors on sign-out.
  } finally {
    tokenStore.clear('tutor');
  }
}

// ============================================================================
// TUTOR PORTAL: PROFILE / LISTING
// ============================================================================

/**
 * Fetches a tutor listing. When the signed-in tutor asks for their own key, the private
 * `/me/profile` endpoint is used (it also returns an inactive listing); otherwise the
 * public profile. Falls back to the static catalog entry, as before.
 */
export async function fetchTutorProfileByKey(tutorKey: string): Promise<TutorProfile | null> {
  const cleanKey = (tutorKey || '').trim();
  if (!cleanKey) return null;

  if (tokenStore.has('tutor')) {
    try {
      const own = await api.get<TutorProfile>('/tutors/me/profile', { auth: 'tutor' });
      if (own?.id === cleanKey) return own;
    } catch {
      // Not this tutor's key / token expired: fall through to the public profile.
    }
  }

  try {
    return await api.get<TutorProfile>(`/tutors/${encodeURIComponent(cleanKey)}`);
  } catch {
    // Not found / unreachable: fall back to the static catalog entry.
  }
  return MUMBAI_TUTORS_CATALOG.find((t) => t.id === cleanKey) || null;
}

/** Saves & publishes the authenticated tutor's full profile (and structured address). */
export async function saveTutorProfileAndPublish(
  session: TutorAccountSession,
  payload: TutorProfileFormPayload
): Promise<{ profile?: TutorProfile; error?: string; persistedToSupabase?: boolean }> {
  try {
    const profile = await api.put<TutorProfile>('/tutors/me/profile', payload, {
      auth: tutorAuth(session),
    });
    return { profile, persistedToSupabase: true };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not update tutor profile.') };
  }
}

// ============================================================================
// TUTOR PORTAL: BOOKINGS
// ============================================================================

export async function fetchBookingsForTutorSession(
  session: TutorAccountSession
): Promise<TutorDashboardBooking[]> {
  try {
    return await api.get<TutorDashboardBooking[]>('/tutors/me/bookings', { auth: tutorAuth(session) });
  } catch {
    return [];
  }
}

export async function updateTutorBookingStatusByTutor(
  session: TutorAccountSession,
  bookingKey: string,
  status: 'Confirmed' | 'Cancelled'
): Promise<boolean> {
  try {
    await api.patch(
      `/tutors/me/bookings/${encodeURIComponent(bookingKey)}/status`,
      { status },
      { auth: tutorAuth(session) }
    );
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// TUTOR VERIFICATION DOCUMENTS (DEGREE CERTIFICATE & GOVERNMENT ID PROOF)
// ============================================================================

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};
const ALLOWED_DOC_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

function resolveDocumentMimeType(file: File): string | null {
  const rawMime = String(file.type || '').trim().toLowerCase();
  if (rawMime === 'image/jpg') return 'image/jpeg';
  if (ALLOWED_DOC_MIMES.has(rawMime)) return rawMime;
  const ext = String(file.name || '').trim().toLowerCase().split('.').pop() || '';
  return MIME_BY_EXTENSION[ext] || null;
}

export async function fetchTutorVerificationDocuments(
  session: TutorAccountSession
): Promise<TutorVerificationDocument[]> {
  try {
    return await api.get<TutorVerificationDocument[]>('/tutors/me/documents', {
      auth: tutorAuth(session),
    });
  } catch {
    return [];
  }
}

/**
 * Uploads or replaces a Degree Certificate or Government ID Proof (JPEG/PNG/WebP/PDF, <= 5 MB).
 * The file is sent as the raw request body; the backend verifies type, size and magic bytes.
 */
export async function uploadTutorVerificationDocument(
  session: TutorAccountSession,
  params: { category: TutorDocumentCategory; documentType: string; file: File }
): Promise<{
  document?: TutorVerificationDocument;
  persistedToSupabase?: boolean;
  notice?: string;
  error?: string;
}> {
  const { category, file } = params;
  const documentType = params.documentType.trim();

  if (!documentType) {
    return {
      error:
        category === 'id_proof'
          ? 'Please select a valid identification document type first.'
          : 'Please choose your qualification/degree before uploading the certificate.',
    };
  }

  const mimeType = resolveDocumentMimeType(file);
  if (!mimeType) {
    return { error: 'Unsupported file format. Please attach a JPEG, PNG, WebP image, or a PDF document.' };
  }
  if (file.size <= 0 || file.size > TUTOR_MAX_DOCUMENT_BYTES) {
    return { error: 'File must be under 5 MB. Please compress or choose a smaller image/PDF.' };
  }

  const fileName = file.name.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 200);
  // Read into memory with the normalised MIME type (e.g. image/jpg -> image/jpeg). Reading first also turns a
  // file that changed on disk after picking into a clear message instead of a fake network error.
  const prepared = await readDocumentForUpload(file, mimeType);
  if (prepared.error !== undefined) return { error: prepared.error };
  const body = prepared.body;

  try {
    const document = await api.post<TutorVerificationDocument>('/tutors/me/documents', body, {
      auth: tutorAuth(session),
      query: { category, documentType, fileName },
      timeoutMs: 60_000,
    });
    return { document, persistedToSupabase: true };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not upload verification document. Please try again.') };
  }
}

export async function removeTutorVerificationDocument(
  session: TutorAccountSession,
  category: TutorDocumentCategory
): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.delete<void>(`/tutors/me/documents/${encodeURIComponent(category)}`, {
      auth: tutorAuth(session),
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, 'Could not remove verification document.') };
  }
}

// ============================================================================
// TUTOR STRUCTURED ADDRESS
// ============================================================================

export async function fetchTutorStructuredAddress(
  session: TutorAccountSession
): Promise<TutorStructuredAddress | null> {
  try {
    return await api.get<TutorStructuredAddress | null>('/tutors/me/address', {
      auth: tutorAuth(session),
    });
  } catch {
    return null;
  }
}

export async function saveTutorStructuredAddress(
  session: TutorAccountSession,
  address: TutorStructuredAddress
): Promise<boolean> {
  const clean: TutorStructuredAddress = {
    addressLine1: address.addressLine1.trim(),
    addressLine2: address.addressLine2.trim(),
    landmark: address.landmark.trim(),
    area: address.area.trim(),
    pincode: address.pincode.replace(/\D/g, '').slice(0, 6),
    city: address.city.trim() || 'Mumbai',
    state: address.state.trim() || 'Maharashtra',
  };
  try {
    await api.put('/tutors/me/address', clean, { auth: tutorAuth(session) });
    return true;
  } catch {
    return false;
  }
}
