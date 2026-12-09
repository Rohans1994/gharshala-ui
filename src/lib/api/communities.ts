/**
 * Neighbourhood circles (communities of homeschooling families, grouped by PIN code + distance).
 *   Admin:  GET /admin/circles, POST /admin/circles/plan|generate, PATCH /admin/circles/:id
 *          GET /admin/circles/:id/members, POST /admin/circles/:id/members/:memberId
 *   Parent: GET /parents/me/circles (active circles near the profile PIN code, with membership)
 *           POST /parents/me/circles/:id/join | /leave (joining needs an admin-verified ID)
 */
import { api, getErrorMessage } from './client.ts';
import type { AdminSession } from './types.ts';

export type CircleStage = 'LEVEL_A' | 'LEVEL_B' | 'LEVEL_C' | 'SECONDARY_10' | 'NOT_SURE';
export type CircleStatus = 'proposed' | 'active' | 'paused' | 'archived';
export type CircleJoinPolicy = 'open_nearby' | 'request';
export type CircleMembershipStatus = 'pending' | 'active' | 'left' | 'rejected' | 'removed';
export type CircleMemberRole = 'member' | 'host';
/** Why a parent cannot join right now (null = can join, or already in). */
export type CircleJoinBlockedReason = 'verify_id' | 'id_pending' | 'id_rejected' | 'removed' | 'blocked' | null;
export type CircleMemberAction = 'approve' | 'reject' | 'remove' | 'restore' | 'make_host' | 'make_member';

export const CIRCLE_STAGE_LABELS: Record<CircleStage, string> = {
  LEVEL_A: 'Level A',
  LEVEL_B: 'Level B',
  LEVEL_C: 'Level C',
  SECONDARY_10: 'Class 10',
  NOT_SURE: 'Not sure',
};

export interface AdminCircle {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  status: CircleStatus;
  joinPolicy: CircleJoinPolicy;
  centerPincode: string;
  district: string | null;
  state: string | null;
  radiusKm: number;
  families: number;
  familiesAtCreation: number;
  stageCounts: Record<CircleStage, number>;
  coveredPincodeCount: number;
  localities: string[];
  memberCount: number;
  pendingRequests: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CirclePlanPreview {
  totalFamilies: number;
  circles: {
    centerPincode: string;
    name: string;
    slug: string;
    district: string | null;
    radiusKm: number;
    families: number;
    demandPincodes: { pincode: string; families: number; distanceKm: number }[];
  }[];
  waiting: { pincode: string; families: number }[];
  missingCoordinates: string[];
  alreadyCovered: string[];
  created?: { id: string; name: string; families: number; coveredPincodes: number }[];
}

export interface ParentCircle {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  centerPincode: string;
  district: string | null;
  radiusKm: number;
  distanceKm: number;
  families: number;
  stageCounts: Record<CircleStage, number>;
  localities: string[];
  joinPolicy: CircleJoinPolicy;
  memberCount: number;
  membership: { status: CircleMembershipStatus; role: CircleMemberRole } | null;
  /** False for a circle the parent is in whose area no longer covers their PIN code. */
  withinArea: boolean;
  joinBlockedReason: CircleJoinBlockedReason;
}

export interface ParentCircles {
  pincode: string | null;
  pincodeLocated: boolean;
  verificationStatus: string;
  /** False until the circle membership migration is applied on the server. */
  joiningAvailable: boolean;
  circles: ParentCircle[];
}

export interface CircleMember {
  id: string;
  parentId: string;
  name: string;
  email: string | null;
  phone: string | null;
  pincode: string | null;
  neighbourhood: string | null;
  verificationStatus: string;
  status: CircleMembershipStatus;
  role: CircleMemberRole;
  requestedAt: string;
  joinedAt: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
  decisionNote: string | null;
}

const adminAuth = (session: AdminSession) => (session?.sessionToken ? { token: session.sessionToken } : ('admin' as const));

export async function fetchAdminCircles(session: AdminSession): Promise<{ circles?: AdminCircle[]; error?: string }> {
  try {
    return { circles: await api.get<AdminCircle[]>('/admin/circles', { auth: adminAuth(session) }) };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not load neighbourhood circles.') };
  }
}

/** Preview the circles that would be suggested now (nothing is saved). */
export async function previewCircleSuggestions(
  session: AdminSession,
  options: { radiusKm: number; minFamilies: number }
): Promise<{ plan?: CirclePlanPreview; error?: string }> {
  try {
    return { plan: await api.post<CirclePlanPreview>('/admin/circles/plan', options, { auth: adminAuth(session) }) };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not suggest circles.') };
  }
}

/** Save the suggested circles as 'proposed'. */
export async function createSuggestedCircles(
  session: AdminSession,
  options: { radiusKm: number; minFamilies: number }
): Promise<{ plan?: CirclePlanPreview; error?: string }> {
  try {
    return {
      plan: await api.post<CirclePlanPreview>('/admin/circles/generate', options, {
        auth: adminAuth(session),
        timeoutMs: 60_000,
      }),
    };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not create the suggested circles.') };
  }
}

export async function updateAdminCircle(
  session: AdminSession,
  circleId: string,
  patch: Partial<{ name: string; description: string | null; status: CircleStatus; joinPolicy: CircleJoinPolicy; radiusKm: number }>
): Promise<{ circle?: AdminCircle; error?: string }> {
  try {
    return {
      circle: await api.patch<AdminCircle>(`/admin/circles/${encodeURIComponent(circleId)}`, patch, {
        auth: adminAuth(session),
      }),
    };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not update the circle.') };
  }
}

/** Active circles near the signed-in parent's profile PIN code, nearest first. */
export async function fetchMyCircles(): Promise<{ data?: ParentCircles; error?: string }> {
  try {
    return { data: await api.get<ParentCircles>('/parents/me/circles', { auth: 'parent' }) };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not load circles near you.') };
  }
}

/** Join an open circle, or ask to join an on-request circle. Returns the refreshed list. */
export async function joinCircle(circleId: string): Promise<{ data?: ParentCircles; error?: string }> {
  try {
    return {
      data: await api.post<ParentCircles>(`/parents/me/circles/${encodeURIComponent(circleId)}/join`, {}, { auth: 'parent' }),
    };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not join the circle. Please try again.') };
  }
}

/** Leave a circle, or cancel a pending request. Returns the refreshed list. */
export async function leaveCircle(circleId: string): Promise<{ data?: ParentCircles; error?: string }> {
  try {
    return {
      data: await api.post<ParentCircles>(`/parents/me/circles/${encodeURIComponent(circleId)}/leave`, {}, { auth: 'parent' }),
    };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not leave the circle. Please try again.') };
  }
}

export async function fetchCircleMembers(
  session: AdminSession,
  circleId: string
): Promise<{ members?: CircleMember[]; error?: string }> {
  try {
    const res = await api.get<{ circleId: string; members: CircleMember[] }>(
      `/admin/circles/${encodeURIComponent(circleId)}/members`,
      { auth: adminAuth(session) }
    );
    return { members: res.members };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not load circle members.') };
  }
}

/** Approve / decline a join request, remove / restore a member, or change their host role. */
export async function decideCircleMember(
  session: AdminSession,
  circleId: string,
  memberId: string,
  action: CircleMemberAction,
  note?: string
): Promise<{ members?: CircleMember[]; error?: string }> {
  try {
    const res = await api.post<{ circleId: string; members: CircleMember[] }>(
      `/admin/circles/${encodeURIComponent(circleId)}/members/${encodeURIComponent(memberId)}`,
      { action, ...(note ? { note } : {}) },
      { auth: adminAuth(session) }
    );
    return { members: res.members };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not update the member.') };
  }
}
