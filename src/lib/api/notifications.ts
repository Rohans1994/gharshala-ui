/**
 * Recipient-side admin notifications for parents, tutors and activity providers.
 *
 * The backend derives the recipient identity from the caller's access token; the `entityId` /
 * `secondaryId` arguments are kept only for signature compatibility (and as a "signed in" guard).
 */
import { api } from './client.ts';
import { tokenStore } from './tokenStore.ts';
import type { RecipientNotificationRecord } from './types.ts';

type RecipientRole = 'parent' | 'tutor' | 'activity_provider';

export async function fetchNotificationsForRecipient(
  role: RecipientRole,
  entityId: string,
  _secondaryId?: string
): Promise<RecipientNotificationRecord[]> {
  if (!(entityId || '').trim() || !tokenStore.get(role)) return [];
  try {
    const items = await api.get<RecipientNotificationRecord[]>('/notifications/me', { auth: role });
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export async function markAdminNotificationRead(
  notificationId: string,
  role: RecipientRole,
  entityId: string
): Promise<boolean> {
  if (!notificationId || !(entityId || '').trim() || !tokenStore.get(role)) return false;
  try {
    await api.post(`/notifications/${encodeURIComponent(notificationId)}/read`, undefined, {
      auth: role,
    });
    return true;
  } catch {
    return false;
  }
}
