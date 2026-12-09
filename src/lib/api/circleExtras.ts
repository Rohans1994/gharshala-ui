/**
 * Circle notifications, member directory, and the admin circle overview / host activity log.
 *   Parent: /parents/me/notifications (+ /unread-count, /read), /parents/me/circles/:id/members
 *   Admin:  /admin/circles/:id/posts|meetups|host-activity (+ moderation actions)
 */
import { api, getErrorMessage } from './client.ts';
import type { AdminSession } from './types.ts';
import type { HostMember } from './circleMeetups.ts';

export type CircleNotificationType =
  | 'join_approved'
  | 'join_declined'
  | 'new_posts'
  | 'post_comment'
  | 'thread_reply'
  | 'post_removed'
  | 'new_meetup'
  | 'meetup_updated'
  | 'meetup_cancelled'
  | 'waitlist_promoted'
  | 'meetup_reminder'
  | 'new_circle_nearby';

export type CircleLinkTab = 'circles' | 'posts' | 'meetups' | 'members';

export interface CircleNotification {
  id: string;
  type: CircleNotificationType;
  circleId: string | null;
  circleName: string | null;
  postId: string | null;
  meetupId: string | null;
  title: string;
  body: string | null;
  linkTab: CircleLinkTab;
  read: boolean;
  createdAt: string;
}

export interface NotificationPage {
  items: CircleNotification[];
  unreadCount: number;
  nextCursor: string | null;
}

type ContentStatus = 'visible' | 'held' | 'removed';
interface AdminPerson {
  id: string;
  name: string;
  email: string | null;
}

export interface AdminCirclePost {
  id: string;
  body: string;
  photoUrl: string | null;
  pinned: boolean;
  status: ContentStatus;
  deleted: boolean;
  author: AdminPerson;
  createdAt: string;
  editedAt: string | null;
  moderatedBy: string | null;
  moderationReason: string | null;
  openReports: number;
  comments: {
    id: string;
    body: string;
    status: ContentStatus;
    deleted: boolean;
    author: AdminPerson;
    createdAt: string;
    moderatedBy: string | null;
    openReports: number;
  }[];
}

export interface AdminCircleMeetup {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  venueType: string;
  venueName: string;
  venueArea: string;
  venueAddress: string | null;
  maxFamilies: number;
  status: 'scheduled' | 'cancelled';
  cancelledReason: string | null;
  cancelledBy: string | null;
  organiser: AdminPerson;
  goingFamilies: number;
  goingChildren: number;
  waitlistCount: number;
  openReports: number;
  createdAt: string;
}

export type HostActionType =
  | 'approve_request'
  | 'decline_request'
  | 'pin_post'
  | 'unpin_post'
  | 'remove_post'
  | 'restore_post'
  | 'remove_comment'
  | 'restore_comment'
  | 'edit_description'
  | 'create_meetup'
  | 'edit_meetup'
  | 'cancel_meetup';

export const HOST_ACTION_LABELS: Record<HostActionType, string> = {
  approve_request: 'Approved a join request',
  decline_request: 'Declined a join request',
  pin_post: 'Pinned a post',
  unpin_post: 'Unpinned a post',
  remove_post: 'Removed a post',
  restore_post: 'Restored a post',
  remove_comment: 'Removed a comment',
  restore_comment: 'Restored a comment',
  edit_description: 'Edited the circle description',
  create_meetup: 'Created a meetup',
  edit_meetup: 'Edited a meetup',
  cancel_meetup: 'Cancelled a meetup',
};

export interface HostActivityEntry {
  id: string;
  hostId: string;
  hostName: string;
  hostEmail: string | null;
  action: HostActionType;
  targetType: string | null;
  targetId: string | null;
  summary: string | null;
  createdAt: string;
}

type Result<T> = { data?: T; error?: string; status?: number };
async function call<T>(fn: () => Promise<T>, fallback: string): Promise<Result<T>> {
  try {
    return { data: await fn() };
  } catch (err) {
    return { error: getErrorMessage(err, fallback), status: (err as { status?: number })?.status };
  }
}
const enc = encodeURIComponent;
const adminAuth = (session: AdminSession) => (session?.sessionToken ? { token: session.sessionToken } : ('admin' as const));
const adminCircle = (circleId: string) => `/admin/circles/${enc(circleId)}`;

// ---- Parent ------------------------------------------------------------------------------

export const fetchUnreadNotificationCount = () =>
  call(() => api.get<{ unreadCount: number }>('/parents/me/notifications/unread-count', { auth: 'parent' }), 'Could not load notifications.');

export const fetchNotifications = (before?: string) =>
  call(
    () => api.get<NotificationPage>('/parents/me/notifications', { auth: 'parent', query: before ? { before } : undefined }),
    'Could not load notifications.'
  );

export const markNotificationsRead = (body: { ids?: string[]; all?: boolean }) =>
  call(() => api.post<{ unreadCount: number }>('/parents/me/notifications/read', body, { auth: 'parent' }), 'Could not update notifications.');

export const fetchCircleDirectory = (circleId: string) =>
  call(
    () => api.get<{ members: HostMember[] }>(`/parents/me/circles/${enc(circleId)}/members`, { auth: 'parent' }),
    'Could not load members.'
  );

// ---- Admin -------------------------------------------------------------------------------

export const fetchAdminCirclePosts = (session: AdminSession, circleId: string, before?: string) =>
  call(
    () =>
      api.get<{ posts: AdminCirclePost[]; nextCursor: string | null }>(`${adminCircle(circleId)}/posts`, {
        auth: adminAuth(session),
        query: before ? { before } : undefined,
      }),
    'Could not load posts.'
  );

export const adminModerateCirclePost = (session: AdminSession, circleId: string, postId: string, action: 'remove' | 'restore', note?: string) =>
  call(
    () =>
      api.post<AdminCirclePost>(`${adminCircle(circleId)}/posts/${enc(postId)}/moderate`, { action, ...(note ? { note } : {}) }, { auth: adminAuth(session) }),
    'Could not update the post.'
  );

export const adminModerateCircleComment = (
  session: AdminSession,
  circleId: string,
  postId: string,
  commentId: string,
  action: 'remove' | 'restore',
  note?: string
) =>
  call(
    () =>
      api.post<AdminCirclePost>(
        `${adminCircle(circleId)}/posts/${enc(postId)}/comments/${enc(commentId)}/moderate`,
        { action, ...(note ? { note } : {}) },
        { auth: adminAuth(session) }
      ),
    'Could not update the comment.'
  );

export const fetchAdminCircleMeetups = (session: AdminSession, circleId: string) =>
  call(() => api.get<{ meetups: AdminCircleMeetup[] }>(`${adminCircle(circleId)}/meetups`, { auth: adminAuth(session) }), 'Could not load meetups.');

export const adminSetMeetupStatus = (session: AdminSession, circleId: string, meetupId: string, action: 'cancel' | 'reinstate', reason?: string) =>
  call(
    () =>
      api.post<AdminCircleMeetup>(
        `${adminCircle(circleId)}/meetups/${enc(meetupId)}/status`,
        { action, ...(reason ? { reason } : {}) },
        { auth: adminAuth(session) }
      ),
    'Could not update the meetup.'
  );

export const fetchHostActivity = (session: AdminSession, circleId: string, before?: string) =>
  call(
    () =>
      api.get<{ items: HostActivityEntry[]; nextCursor: string | null }>(`${adminCircle(circleId)}/host-activity`, {
        auth: adminAuth(session),
        query: before ? { before } : undefined,
      }),
    'Could not load host activity.'
  );
