/**
 * Circle feed (in-app only) + safety tools.
 *   Parent: /parents/me/circles/:id/feed|photos|posts|reports,
 *           /parents/me/community-guidelines/accept
 *   Admin:  /admin/community-reports (+ /actions)
 */
import { api, getErrorMessage } from './client.ts';
import { readDocumentForUpload } from './documentFile.ts';
import type { AdminSession } from './types.ts';
import type { CircleMemberRole, CircleMembershipStatus } from './communities.ts';

export const POST_MAX_CHARS = 4000;
export const COMMENT_MAX_CHARS = 2000;
export const POST_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const POST_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type FeedWriteBlockedReason = 'not_member' | 'circle_not_active' | 'verify_id' | 'blocked' | 'guidelines' | null;
export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'child_safety' | 'scam' | 'privacy' | 'other';
export type ReportTargetType = 'post' | 'comment' | 'member' | 'meetup';
export type AdminReportAction = 'dismiss' | 'remove_content' | 'restore_content' | 'remove_member';

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  child_safety: 'Child safety concern',
  harassment: 'Harassment or bullying',
  inappropriate: 'Inappropriate content',
  privacy: 'Shares private information',
  scam: 'Scam or fraud',
  spam: 'Spam or advertising',
  other: 'Something else',
};

export interface FeedAuthor {
  id: string;
  name: string;
  role: CircleMemberRole | null;
  isMe: boolean;
}

export interface FeedComment {
  id: string;
  body: string;
  status: 'visible' | 'held';
  createdAt: string;
  editedAt: string | null;
  author: FeedAuthor;
  reportedByMe: boolean;
}

export interface FeedPost {
  id: string;
  body: string;
  photoUrl: string | null;
  pinned: boolean;
  status: 'visible' | 'held';
  createdAt: string;
  editedAt: string | null;
  author: FeedAuthor;
  reportedByMe: boolean;
  commentCount: number;
  comments: FeedComment[];
}

export interface CircleFeed {
  circle: { id: string; name: string; status: string };
  me: {
    parentId: string;
    role: CircleMemberRole;
    canModerate: boolean;
    writeBlockedReason: FeedWriteBlockedReason;
    guidelinesAccepted: boolean;
  };
  posts: FeedPost[];
  nextCursor: string | null;
}

export interface PostMutation {
  postId: string;
  post: FeedPost | null;
}

export interface AdminReportTarget {
  key: string;
  targetType: ReportTargetType;
  targetId: string;
  circle: { id: string; name: string };
  open: boolean;
  reportCount: number;
  childSafety: boolean;
  reasons: Partial<Record<ReportReason, number>>;
  latestAt: string;
  content: {
    body: string;
    photoUrl: string | null;
    status: 'visible' | 'held' | 'removed';
    deleted: boolean;
    createdAt: string;
    postBody: string | null;
  } | null;
  reportedParent: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    membershipStatus: CircleMembershipStatus | null;
  } | null;
  reports: {
    id: string;
    reporterId: string;
    reporterName: string;
    reporterEmail: string | null;
    reason: ReportReason;
    details: string | null;
    status: 'open' | 'actioned' | 'dismissed';
    resolution: string | null;
    resolutionNote: string | null;
    resolvedBy: string | null;
    resolvedAt: string | null;
    createdAt: string;
  }[];
}

type Result<T> = { data?: T; error?: string };

async function call<T>(fn: () => Promise<T>, fallback: string): Promise<Result<T>> {
  try {
    return { data: await fn() };
  } catch (err) {
    return { error: getErrorMessage(err, fallback) };
  }
}

const enc = encodeURIComponent;
const circlePath = (circleId: string) => `/parents/me/circles/${enc(circleId)}`;
const adminAuth = (session: AdminSession) => (session?.sessionToken ? { token: session.sessionToken } : ('admin' as const));

// ---- Parent: feed ------------------------------------------------------------------------

export const fetchCircleFeed = (circleId: string, before?: string) =>
  call(
    () => api.get<CircleFeed>(`${circlePath(circleId)}/feed`, { auth: 'parent', query: before ? { before } : undefined }),
    'Could not load the circle feed.'
  );

export const acceptCommunityGuidelines = () =>
  call(
    () => api.post<{ acceptedAt: string }>('/parents/me/community-guidelines/accept', {}, { auth: 'parent' }),
    'Could not save your acceptance. Please try again.'
  );

/** Uploads a photo (JPEG / PNG / WebP, <= 5 MB) and returns the path to attach to a new post. */
export async function uploadCirclePhoto(
  circleId: string,
  file: File
): Promise<Result<{ photoPath: string; previewUrl: string | null }>> {
  const type = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
  if (!(POST_PHOTO_TYPES as readonly string[]).includes(type)) return { error: 'Please choose a JPEG, PNG or WebP photo.' };
  if (file.size <= 0 || file.size > POST_PHOTO_MAX_BYTES) return { error: 'Photos must be under 5 MB.' };
  const prepared = await readDocumentForUpload(file, type);
  if (prepared.error !== undefined) return { error: prepared.error };
  return call(
    () =>
      api.post<{ photoPath: string; previewUrl: string | null }>(`${circlePath(circleId)}/photos`, prepared.body, {
        auth: 'parent',
        timeoutMs: 60_000,
      }),
    'Could not upload the photo. Please try again.'
  );
}

export const createCirclePost = (circleId: string, body: string, photoPath?: string) =>
  call(
    () =>
      api.post<PostMutation>(`${circlePath(circleId)}/posts`, { body, ...(photoPath ? { photoPath } : {}) }, { auth: 'parent' }),
    'Could not share your post. Please try again.'
  );

export const updateCirclePost = (circleId: string, postId: string, body: string) =>
  call(() => api.patch<PostMutation>(`${circlePath(circleId)}/posts/${enc(postId)}`, { body }, { auth: 'parent' }), 'Could not save your changes.');

export const deleteCirclePost = (circleId: string, postId: string) =>
  call(() => api.delete<PostMutation>(`${circlePath(circleId)}/posts/${enc(postId)}`, { auth: 'parent' }), 'Could not delete the post.');

export const pinCirclePost = (circleId: string, postId: string, pinned: boolean) =>
  call(
    () => api.post<PostMutation>(`${circlePath(circleId)}/posts/${enc(postId)}/pin`, { pinned }, { auth: 'parent' }),
    'Could not update the post.'
  );

export const moderateCirclePost = (circleId: string, postId: string, action: 'remove' | 'restore', reason?: string) =>
  call(
    () =>
      api.post<PostMutation>(
        `${circlePath(circleId)}/posts/${enc(postId)}/moderate`,
        { action, ...(reason ? { reason } : {}) },
        { auth: 'parent' }
      ),
    'Could not update the post.'
  );

export const createCircleComment = (circleId: string, postId: string, body: string) =>
  call(
    () => api.post<PostMutation>(`${circlePath(circleId)}/posts/${enc(postId)}/comments`, { body }, { auth: 'parent' }),
    'Could not add your comment.'
  );

export const updateCircleComment = (circleId: string, postId: string, commentId: string, body: string) =>
  call(
    () =>
      api.patch<PostMutation>(`${circlePath(circleId)}/posts/${enc(postId)}/comments/${enc(commentId)}`, { body }, { auth: 'parent' }),
    'Could not save your changes.'
  );

export const deleteCircleComment = (circleId: string, postId: string, commentId: string) =>
  call(
    () => api.delete<PostMutation>(`${circlePath(circleId)}/posts/${enc(postId)}/comments/${enc(commentId)}`, { auth: 'parent' }),
    'Could not delete the comment.'
  );

export const moderateCircleComment = (circleId: string, postId: string, commentId: string, action: 'remove' | 'restore') =>
  call(
    () =>
      api.post<PostMutation>(
        `${circlePath(circleId)}/posts/${enc(postId)}/comments/${enc(commentId)}/moderate`,
        { action },
        { auth: 'parent' }
      ),
    'Could not update the comment.'
  );

export const reportInCircle = (
  circleId: string,
  report: { targetType: ReportTargetType; targetId: string; reason: ReportReason; details?: string }
) =>
  call(
    () =>
      api.post<{ reported: true; alreadyReported: boolean; held: boolean }>(`${circlePath(circleId)}/reports`, report, {
        auth: 'parent',
      }),
    'Could not send your report. Please try again.'
  );

// ---- Admin: reports ----------------------------------------------------------------------

export const fetchCommunityReports = (session: AdminSession, status: 'open' | 'resolved' = 'open') =>
  call(
    () => api.get<AdminReportTarget[]>('/admin/community-reports', { auth: adminAuth(session), query: { status } }),
    'Could not load reports.'
  );

export const actOnCommunityReports = (
  session: AdminSession,
  params: { targetType: ReportTargetType; targetId: string; action: AdminReportAction; note?: string }
) =>
  call(
    () => api.post<AdminReportTarget[]>('/admin/community-reports/actions', params, { auth: adminAuth(session) }),
    'Could not update the reports.'
  );
