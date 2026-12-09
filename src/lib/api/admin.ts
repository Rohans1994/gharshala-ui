/**
 * Admin portal API: first-run bootstrap, login/logout, dashboard snapshot, verification,
 * moderation, notifications and private KYC document access.
 *
 * `AdminSession.sessionToken` holds the backend-issued admin JWT (also kept in tokenStore('admin')).
 */
import { api, getErrorMessage } from './client.ts';
import { tokenStore } from './tokenStore.ts';
import type {
  AdminDashboardSnapshot,
  AdminNotificationPriority,
  AdminNotificationRecord,
  AdminNotificationRole,
  AdminNotificationScope,
  AdminSession,
} from './types.ts';

interface AdminSessionResponse {
  session: {
    adminId: string;
    fullName: string;
    email: string;
    role: string;
    sessionToken: string;
  };
}

const authFor = (session: AdminSession | null | undefined) =>
  session?.sessionToken ? { token: session.sessionToken } : ('admin' as const);

function toAdminSession(payload: AdminSessionResponse): AdminSession {
  const s = payload.session;
  const session: AdminSession = {
    adminId: String(s.adminId),
    fullName: String(s.fullName || ''),
    email: String(s.email || ''),
    role: String(s.role || 'admin'),
    sessionToken: String(s.sessionToken),
    source: 'supabase',
  };
  tokenStore.set('admin', session.sessionToken);
  return session;
}

export async function checkAdminBootstrapStatus(): Promise<{
  hasAnyAdmin: boolean;
  requiresPasscode: boolean;
  source: 'supabase' | 'memory';
}> {
  try {
    const data = await api.get<{ hasAnyAdmin: boolean; requiresPasscode: boolean }>(
      '/admin/bootstrap-status'
    );
    return {
      hasAnyAdmin: Boolean(data?.hasAnyAdmin),
      requiresPasscode: Boolean(data?.requiresPasscode),
      source: 'supabase',
    };
  } catch {
    // Server unreachable: default to the sign-in form (setup cannot work offline either).
    return { hasAnyAdmin: true, requiresPasscode: false, source: 'supabase' };
  }
}

export async function bootstrapFirstAdminAccount(params: {
  fullName: string;
  email: string;
  password: string;
  bootstrapPasscode?: string;
}): Promise<{ session?: AdminSession; error?: string }> {
  try {
    const data = await api.post<AdminSessionResponse>('/admin/bootstrap', params);
    if (!data?.session?.sessionToken) return { error: 'Could not complete initial admin setup.' };
    return { session: toAdminSession(data) };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not complete initial admin setup.') };
  }
}

export async function loginAdminAccount(params: {
  email: string;
  password: string;
}): Promise<{ session?: AdminSession; error?: string }> {
  try {
    const data = await api.post<AdminSessionResponse>('/admin/auth/login', params);
    if (!data?.session?.sessionToken) return { error: 'Invalid admin email or password.' };
    return { session: toAdminSession(data) };
  } catch (err) {
    return { error: getErrorMessage(err, 'Invalid admin email or password.') };
  }
}

export async function signOutAdminSession(session: AdminSession | null): Promise<void> {
  const token = session?.sessionToken || tokenStore.get('admin');
  try {
    if (token) await api.post('/admin/auth/logout', undefined, { auth: { token } });
  } catch {
    // Ignore network / expired-session errors on sign out.
  } finally {
    tokenStore.clear('admin');
  }
}

export async function fetchAdminDashboardSnapshot(
  session: AdminSession
): Promise<{ snapshot?: AdminDashboardSnapshot; error?: string }> {
  try {
    const snapshot = await api.get<AdminDashboardSnapshot>('/admin/snapshot', {
      auth: authFor(session),
      timeoutMs: 60_000,
    });
    if (!snapshot) return { error: 'Failed to load admin console data.' };
    return { snapshot: { ...snapshot, source: 'supabase' } };
  } catch (err) {
    return { error: getErrorMessage(err, 'Failed to load admin console data.') };
  }
}

export async function adminVerifyTutor(
  session: AdminSession,
  params: {
    tutorAccountId?: string | null;
    tutorKey: string;
    verified: boolean;
    notes?: string;
    documentId?: string | null;
    documentStatus?: 'verified' | 'rejected' | 'pending' | null;
  }
): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.post('/admin/tutors/verification', params, { auth: authFor(session) });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, 'Could not update tutor verification.') };
  }
}

export async function adminVerifyActivityProvider(
  session: AdminSession,
  params: {
    providerId: string;
    providerKey?: string;
    verified: boolean;
    notes?: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.post(
      `/admin/activity-providers/${encodeURIComponent(params.providerId)}/verification`,
      { verified: params.verified, notes: params.notes },
      { auth: authFor(session) }
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: getErrorMessage(err, 'Could not update activity provider verification.'),
    };
  }
}

/** Approves / rejects a parent's Government ID (approve also verifies the parent account). */
export async function adminReviewParentDocument(
  session: AdminSession,
  params: { parentId: string; documentId: string; status: 'verified' | 'rejected'; notes?: string }
): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.post(
      `/admin/parents/${encodeURIComponent(params.parentId)}/documents/${encodeURIComponent(params.documentId)}/review`,
      { status: params.status, notes: params.notes || undefined },
      { auth: authFor(session) }
    );
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, 'Could not update the parent ID document.') };
  }
}

/** Marks a parent verified, or revokes verification, without reviewing a document. */
export async function adminSetParentVerification(
  session: AdminSession,
  params: { parentId: string; verified: boolean; notes?: string }
): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.post(
      `/admin/parents/${encodeURIComponent(params.parentId)}/verification`,
      { verified: params.verified, notes: params.notes || undefined },
      { auth: authFor(session) }
    );
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, 'Could not update parent verification.') };
  }
}

/** Approves / rejects an activity provider's ID document (approve also sets the Verified tick). */
export async function adminReviewActivityProviderDocument(
  session: AdminSession,
  params: {
    providerId: string;
    documentId: string;
    status: 'verified' | 'rejected';
    notes?: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.post(
      `/admin/activity-providers/${encodeURIComponent(params.providerId)}/documents/${encodeURIComponent(
        params.documentId
      )}/review`,
      { status: params.status, notes: params.notes || undefined },
      { auth: authFor(session) }
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: getErrorMessage(err, 'Could not update the provider verification document.'),
    };
  }
}

export async function adminSetEntityStatus(
  session: AdminSession,
  params: {
    entityType: 'parent' | 'tutor' | 'activity_provider';
    entityId: string;
    action: 'block' | 'unblock' | 'soft_delete' | 'restore';
    reason?: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.patch(
      `/admin/entities/${encodeURIComponent(params.entityType)}/${encodeURIComponent(params.entityId)}/status`,
      { action: params.action, reason: params.reason },
      { auth: authFor(session) }
    );
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, 'Could not update account status.') };
  }
}

export async function adminCreateNotification(
  session: AdminSession,
  params: {
    recipientRole: AdminNotificationRole;
    targetScope: AdminNotificationScope;
    targetEntityId?: string | null;
    targetEntityLabel?: string | null;
    title: string;
    message: string;
    priority: AdminNotificationPriority;
  }
): Promise<{ notification?: AdminNotificationRecord; error?: string }> {
  try {
    const notification = await api.post<AdminNotificationRecord>('/admin/notifications', params, {
      auth: authFor(session),
    });
    if (!notification) return { error: 'Could not send notification.' };
    return { notification };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not send notification.') };
  }
}

export async function adminDeleteNotification(
  session: AdminSession,
  notificationId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.delete(`/admin/notifications/${encodeURIComponent(notificationId)}`, {
      auth: authFor(session),
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, 'Could not delete notification.') };
  }
}

export async function fetchAdminVerificationDocPreviewUrl(
  session: AdminSession,
  documentId: string
): Promise<{ signedUrl?: string; fileName?: string; mimeType?: string; error?: string }> {
  try {
    const data = await api.get<{ signedUrl: string; fileName?: string; mimeType?: string }>(
      `/admin/verification-documents/${encodeURIComponent(documentId)}/preview-url`,
      { auth: authFor(session) }
    );
    if (!data?.signedUrl) return { error: 'Could not load document preview.' };
    return {
      signedUrl: String(data.signedUrl),
      fileName: data.fileName ? String(data.fileName) : undefined,
      mimeType: data.mimeType ? String(data.mimeType) : undefined,
    };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not load document preview.') };
  }
}

export async function fetchAdminVerificationDocFile(
  session: AdminSession,
  documentId: string
): Promise<{
  blobUrl?: string;
  arrayBuffer?: ArrayBuffer;
  fileName?: string;
  mimeType?: string;
  error?: string;
}> {
  try {
    const res = await api.get<Response>(
      `/admin/verification-documents/${encodeURIComponent(documentId)}/file`,
      { auth: authFor(session), responseType: 'raw', timeoutMs: 60_000 }
    );

    const mimeType =
      String(res.headers.get('content-type') || 'application/octet-stream')
        .split(';')[0]
        .trim()
        .toLowerCase() || 'application/octet-stream';

    const rawHeaderName = res.headers.get('x-document-filename');
    let fileName: string | undefined;
    if (rawHeaderName) {
      try {
        fileName = decodeURIComponent(rawHeaderName);
      } catch {
        fileName = rawHeaderName;
      }
    }

    const arrayBuffer = await res.arrayBuffer();
    const blob = new Blob([arrayBuffer], { type: mimeType });
    const blobUrl = URL.createObjectURL(blob);

    return { blobUrl, arrayBuffer, fileName, mimeType };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not load verification document file.') };
  }
}
