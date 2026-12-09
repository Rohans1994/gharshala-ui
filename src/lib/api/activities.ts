/**
 * Activities API: public activity directory, seat counts, parent-side activity bookings
 * and the Activity Provider portal.
 *
 * Backend endpoints (`/api/v1/activities`):
 *   GET   /                                 public directory
 *   GET   /seat-counts                      confirmed seats per slot
 *   GET   /:providerKey                     single public listing
 *   GET   /bookings?kidId=                  parent: bookings for a kid
 *   POST  /bookings                         parent: book seats
 *   POST  /auth/register | /auth/login      provider sign-up / login
 *   POST  /auth/logout                      provider sign-out
 *   GET   /me/listing | /me/address         provider: own listing / address
 *   PUT   /me/profile                       provider: save & publish
 *   GET   /me/bookings                      provider: bookings
 *   PATCH /me/bookings/:bookingKey/status   provider: confirm / cancel booking
 */
import {
  MUMBAI_ACTIVITIES_CATALOG,
  type ActivityBookingRecord,
  type ActivityBookingType,
  type ActivityListing,
  type ActivitySlotOption,
} from '../../data/mumbaiActivitiesCatalog.ts';
import { requestEmailOtp } from './auth.ts';
import { api, getErrorMessage } from './client.ts';
import { tokenStore } from './tokenStore.ts';
import { TUTOR_MAX_DOCUMENT_BYTES } from './constants.ts';
import { readDocumentForUpload } from './documentFile.ts';
import type {
  ActivityProviderProfilePayload,
  ActivityProviderSession,
  ActivityProviderVerificationDocument,
  TutorStructuredAddress,
} from './types.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** provider_key of the provider signed in on this tab (lets own-listing reads include paused listings). */
let signedInProviderKey: string | null = null;

function startProviderSession(session: ActivityProviderSession): ActivityProviderSession {
  tokenStore.set('activity_provider', session.sessionToken);
  signedInProviderKey = session.providerKey;
  return { ...session, source: 'supabase' };
}

// ============================================================================
// Public directory & seat counts
// ============================================================================

/**
 * Loads every active public activity listing from the backend. If the backend cannot be
 * reached, falls back to the bundled Mumbai catalog (read-only) like the original data layer.
 */
export async function fetchActivitiesFromSupabase(): Promise<{
  items: ActivityListing[];
  source: 'supabase' | 'local_fallback';
  errorMessage?: string;
}> {
  try {
    const items = await api.get<ActivityListing[]>('/activities');
    return { items: Array.isArray(items) ? items : [], source: 'supabase' };
  } catch (err) {
    return {
      items: MUMBAI_ACTIVITIES_CATALOG.filter((item) => item.is_active !== false),
      source: 'local_fallback',
      errorMessage: getErrorMessage(err, 'Unable to load the activities directory.'),
    };
  }
}

/**
 * Confirmed seat counts indexed by `<activityId|providerKey>::<slotId>` and
 * `<activityId|providerKey>::label::<normalised slot label>`.
 */
export async function fetchActivitySeatCounts(): Promise<Record<string, number>> {
  try {
    return (await api.get<Record<string, number>>('/activities/seat-counts')) ?? {};
  } catch {
    return {};
  }
}

/**
 * Fetches a provider's listing. For the signed-in provider's own key this returns the
 * listing even while paused; otherwise only active public listings are returned.
 */
export async function fetchActivityProviderListingByKey(
  providerKey: string
): Promise<ActivityListing | null> {
  const cleanKey = (providerKey || '').trim();
  if (!cleanKey) return null;
  try {
    if (signedInProviderKey === cleanKey && tokenStore.has('activity_provider')) {
      return (await api.get<ActivityListing | null>('/activities/me/listing', { auth: 'activity_provider' })) ?? null;
    }
    return await api.get<ActivityListing>(`/activities/${encodeURIComponent(cleanKey)}`);
  } catch {
    return null;
  }
}

// ============================================================================
// Parent-side activity bookings
// ============================================================================

/** Activity bookings made by the signed-in parent for one of their kids. */
export async function fetchActivityBookingsForKid(kidId: string): Promise<ActivityBookingRecord[]> {
  if (!kidId || !tokenStore.has('parent')) return [];
  try {
    const rows = await api.get<ActivityBookingRecord[]>('/activities/bookings', {
      auth: 'parent',
      query: { kidId },
    });
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/**
 * Books an activity slot for a child. Seat availability, slot capacity, fee estimate and
 * parent / kid details are resolved and enforced by the backend; the parent/kid name and
 * fee fields are accepted for signature compatibility but not sent.
 */
export async function createActivityBookingRecord(params: {
  activity: ActivityListing;
  slot: ActivitySlotOption;
  kidId: string;
  kidName: string;
  kidAge?: number | null;
  parentId?: string;
  parentName?: string;
  parentEmail?: string;
  parentPhone?: string;
  bookedDate: string; // YYYY-MM-DD
  seatsBooked: number;
  bookingType: ActivityBookingType;
  /** Id of the provider fee option chosen (listings with fee options). */
  feeStructureId?: string;
  feeEstimateInr: number;
  parentNotes?: string;
}): Promise<{
  booking?: ActivityBookingRecord;
  persistedToSupabase?: boolean;
  error?: string;
}> {
  try {
    const booking = await api.post<ActivityBookingRecord>(
      '/activities/bookings',
      {
        providerKey: params.activity.provider_key || undefined,
        activityId: params.activity.id,
        slotId: params.slot.id,
        kidId: params.kidId,
        bookedDate: params.bookedDate || null,
        seatsBooked: Math.max(1, Math.min(10, Math.round(params.seatsBooked || 1))),
        bookingType: params.bookingType,
        feeStructureId: params.feeStructureId || undefined,
        parentNotes: params.parentNotes?.trim() || undefined,
      },
      { auth: 'parent' }
    );
    return { booking, persistedToSupabase: true };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not confirm your activity booking.') };
  }
}

// ============================================================================
// Activity Provider portal: auth
// ============================================================================

/** Sends the 6-digit sign-up verification OTP to a new Activity Provider's email. */
export async function sendActivityProviderEmailOtp(
  email: string,
  ownerName: string
): Promise<{
  sentViaBrevo: boolean;
  usedDummyBypass: boolean;
  maskedEmail?: string;
  error?: string;
  retryAfterSeconds?: number;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!EMAIL_RE.test(cleanEmail)) {
    return { sentViaBrevo: false, usedDummyBypass: false, error: 'Please enter a valid provider email address.' };
  }
  const res = await requestEmailOtp({
    email: cleanEmail,
    accountType: 'activity',
    mode: 'signup',
    recipientName: ownerName.trim() || 'Activity Partner',
  });
  return {
    sentViaBrevo: Boolean(res.sentViaBrevo),
    usedDummyBypass: false,
    maskedEmail: res.maskedEmail,
    error: res.error,
    retryAfterSeconds: res.retryAfterSeconds,
  };
}

/** Registers a new Activity Provider after email OTP verification. */
export async function registerActivityProviderAccount(params: {
  ownerName: string;
  businessName: string;
  email: string;
  phone?: string;
  password: string;
  otpCode?: string;
  otpVerificationToken?: string;
}): Promise<{ session?: ActivityProviderSession; error?: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanOwner = params.ownerName.trim();
  const cleanPassword = params.password.trim();
  const cleanOtp = (params.otpCode || '').replace(/\D/g, '');

  if (!cleanOwner) return { error: 'Please enter the owner / contact person name.' };
  if (!EMAIL_RE.test(cleanEmail)) return { error: 'Please enter a valid email address.' };
  if (cleanPassword.length < 6) return { error: 'Password must be at least 6 characters.' };
  if (cleanOtp.length !== 6 && !params.otpVerificationToken) {
    return { error: 'Please enter and verify the 6-digit OTP sent to your email.' };
  }

  try {
    const { session } = await api.post<{ session: ActivityProviderSession; expiresAt: string }>(
      '/activities/auth/register',
      {
        ownerName: cleanOwner,
        businessName: params.businessName.trim(),
        email: cleanEmail,
        phone: params.phone?.trim() || undefined,
        password: cleanPassword,
        otpCode: cleanOtp || undefined,
        otpVerificationToken: params.otpVerificationToken || undefined,
      }
    );
    return { session: startProviderSession(session) };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not create activity provider account.') };
  }
}

/** Authenticates an existing Activity Provider with email + password. */
export async function loginActivityProviderAccount(params: {
  email: string;
  password: string;
}): Promise<{ session?: ActivityProviderSession; error?: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanPassword = params.password.trim();
  if (!EMAIL_RE.test(cleanEmail)) return { error: 'Please enter a valid email address.' };
  if (cleanPassword.length < 6) return { error: 'Please enter your password (at least 6 characters).' };

  try {
    const { session } = await api.post<{ session: ActivityProviderSession; expiresAt: string }>(
      '/activities/auth/login',
      { email: cleanEmail, password: cleanPassword }
    );
    return { session: startProviderSession(session) };
  } catch (err) {
    return { error: getErrorMessage(err, 'Invalid email or password.') };
  }
}

/** Revokes the provider's session on the backend and clears the local token. */
export async function signOutActivityProviderAccount(
  session: ActivityProviderSession | null
): Promise<void> {
  const token = session?.sessionToken || tokenStore.get('activity_provider');
  try {
    if (token) await api.post('/activities/auth/logout', undefined, { auth: { token } });
  } catch {
    // Ignore network / expired-session errors on sign out
  } finally {
    tokenStore.clear('activity_provider');
    signedInProviderKey = null;
  }
}

// ============================================================================
// Activity Provider portal: profile & bookings
// ============================================================================

/** Fetches the provider's saved structured address. */
export async function fetchActivityProviderAddress(
  session: ActivityProviderSession
): Promise<TutorStructuredAddress | null> {
  try {
    return (
      (await api.get<TutorStructuredAddress | null>('/activities/me/address', {
        auth: { token: session.sessionToken },
      })) ?? null
    );
  } catch {
    return null;
  }
}

/** Publishes the provider's full profile, seats and bookable slots. */
export async function saveActivityProviderProfileAndPublish(
  session: ActivityProviderSession,
  payload: ActivityProviderProfilePayload
): Promise<{
  listing?: ActivityListing;
  persistedToSupabase?: boolean;
  error?: string;
}> {
  try {
    const listing = await api.put<ActivityListing>('/activities/me/profile', payload, {
      auth: { token: session.sessionToken },
    });
    return { listing, persistedToSupabase: true };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not update activity listing.') };
  }
}

/** All bookings for the authenticated provider's listing (newest first). */
export async function fetchBookingsForActivityProviderSession(
  session: ActivityProviderSession
): Promise<ActivityBookingRecord[]> {
  try {
    const rows = await api.get<ActivityBookingRecord[]>('/activities/me/bookings', {
      auth: { token: session.sessionToken },
    });
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/** Updates a booking's status ('Confirmed' | 'Cancelled') owned by the authenticated provider. */
export async function updateActivityBookingStatusByProvider(
  session: ActivityProviderSession,
  bookingKey: string,
  status: 'Confirmed' | 'Cancelled'
): Promise<boolean> {
  try {
    await api.patch(
      `/activities/me/bookings/${encodeURIComponent(bookingKey)}/status`,
      { status },
      { auth: { token: session.sessionToken } }
    );
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// Activity Provider portal: identity verification documents (admin-reviewed)
// ============================================================================

const PROVIDER_DOC_MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};
const PROVIDER_DOC_ALLOWED_MIMES = new Set(Object.values(PROVIDER_DOC_MIME_BY_EXTENSION));

function resolveProviderDocumentMimeType(file: File): string | null {
  const rawMime = String(file.type || '').trim().toLowerCase();
  if (rawMime === 'image/jpg') return 'image/jpeg';
  if (PROVIDER_DOC_ALLOWED_MIMES.has(rawMime)) return rawMime;
  const ext = String(file.name || '').trim().toLowerCase().split('.').pop() || '';
  return PROVIDER_DOC_MIME_BY_EXTENSION[ext] || null;
}

export async function fetchActivityProviderVerificationDocuments(
  session: ActivityProviderSession
): Promise<ActivityProviderVerificationDocument[]> {
  try {
    const docs = await api.get<ActivityProviderVerificationDocument[]>('/activities/me/documents', {
      auth: { token: session.sessionToken },
    });
    return Array.isArray(docs) ? docs : [];
  } catch {
    return [];
  }
}

/**
 * Uploads or replaces the provider's Government ID proof (JPEG/PNG/WebP/PDF, <= 5 MB).
 * The file is sent as the raw request body; the backend verifies type, size and magic bytes.
 */
export async function uploadActivityProviderVerificationDocument(
  session: ActivityProviderSession,
  params: { documentType: string; file: File }
): Promise<{ document?: ActivityProviderVerificationDocument; error?: string }> {
  const documentType = params.documentType.trim();
  if (!documentType) {
    return { error: 'Please select a valid identification document type first.' };
  }
  const mimeType = resolveProviderDocumentMimeType(params.file);
  if (!mimeType) {
    return { error: 'Unsupported file format. Please attach a JPEG, PNG, WebP image, or a PDF document.' };
  }
  if (params.file.size <= 0 || params.file.size > TUTOR_MAX_DOCUMENT_BYTES) {
    return { error: 'File must be under 5 MB. Please compress or choose a smaller image/PDF.' };
  }

  const fileName = params.file.name.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 200);
  // Read into memory first: a file changed on disk after picking would otherwise fail as a fake network error.
  const prepared = await readDocumentForUpload(params.file, mimeType);
  if (prepared.error !== undefined) return { error: prepared.error };
  const body = prepared.body;

  try {
    const document = await api.post<ActivityProviderVerificationDocument>('/activities/me/documents', body, {
      auth: { token: session.sessionToken },
      query: { category: 'id_proof', documentType, fileName },
      timeoutMs: 60_000,
    });
    return { document };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not upload verification document. Please try again.') };
  }
}

export async function removeActivityProviderVerificationDocument(
  session: ActivityProviderSession
): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.delete<void>('/activities/me/documents/id_proof', {
      auth: { token: session.sessionToken },
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, 'Could not remove verification document.') };
  }
}
