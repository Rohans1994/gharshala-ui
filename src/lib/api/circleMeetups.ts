/**
 * Circle meetups + host tools.
 *   Meetups: /parents/me/meetups, /parents/me/circles/:id/meetups (+ /:meetupId, /cancel, /rsvp)
 *   Host:    /parents/me/circles/:id/host (+ /requests/:memberId, /description)
 */
import { api, getErrorMessage } from './client.ts';
import type { CircleStage } from './communities.ts';

export type VenueType = 'park' | 'library' | 'museum' | 'community_hall' | 'sports_ground' | 'cafe' | 'other_public';
export type RsvpStatus = 'going' | 'waitlist' | 'not_going';

export const VENUE_TYPE_LABELS: Record<VenueType, string> = {
  park: 'Park or garden',
  library: 'Library',
  museum: 'Museum or science centre',
  community_hall: 'Community hall',
  sports_ground: 'Sports ground',
  cafe: 'Café',
  other_public: 'Other public place',
};

export const RSVP_BLOCKED_TEXT: Record<string, string> = {
  not_member: 'Only members of this circle can RSVP.',
  circle_not_active: 'This circle is paused, so RSVPs are closed.',
  verify_id: 'Verify your Government ID to RSVP.',
  blocked: 'Your account is restricted.',
  cancelled: 'This meetup was cancelled.',
  started: 'This meetup has started.',
};

export interface Meetup {
  id: string;
  circleId: string;
  circleName: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  venueType: VenueType;
  venueName: string;
  venueArea: string;
  venueAddress: string | null;
  addressHidden: boolean;
  stages: CircleStage[];
  maxFamilies: number;
  whatToBring: string | null;
  status: 'scheduled' | 'cancelled';
  cancelledReason: string | null;
  editedAt: string | null;
  createdAt: string;
  organiser: { id: string; name: string; isMe: boolean };
  goingFamilies: number;
  goingChildren: number;
  waitlistCount: number;
  attendees: { id: string; name: string; isMe: boolean; childrenCount: number }[];
  myRsvp: { status: RsvpStatus; childrenCount: number; waitlistPosition: number | null } | null;
  canManage: boolean;
  rsvpBlockedReason: string | null;
  reportedByMe: boolean;
}

export interface MeetupList {
  meetups: Meetup[];
  canCreate: boolean;
  createBlockedReason: string | null;
}

export interface MeetupForm {
  title: string;
  description?: string | null;
  startsAt: string;
  durationMinutes: number;
  venueType: VenueType;
  venueName: string;
  venueArea: string;
  venueAddress?: string | null;
  publicPlaceConfirmed: boolean;
  stages?: CircleStage[];
  maxFamilies: number;
  whatToBring?: string | null;
}

export interface HostMember {
  memberId: string;
  parentId: string;
  name: string;
  area: string | null;
  stages: CircleStage[];
  role: 'member' | 'host';
  isMe: boolean;
  requestedAt: string;
  joinedAt: string | null;
}

export interface HostCircle {
  circle: { id: string; name: string; description: string | null; joinPolicy: 'open_nearby' | 'request' };
  requests: HostMember[];
  members: HostMember[];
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
const base = (circleId: string) => `/parents/me/circles/${enc(circleId)}`;

export const fetchCircleMeetups = (circleId: string, scope: 'upcoming' | 'past' = 'upcoming') =>
  call(() => api.get<MeetupList>(`${base(circleId)}/meetups`, { auth: 'parent', query: { scope } }), 'Could not load meetups.');

export const fetchMyMeetups = () =>
  call(() => api.get<Meetup[]>('/parents/me/meetups', { auth: 'parent' }), 'Could not load your meetups.');

export const createMeetup = (circleId: string, form: MeetupForm & { organiserChildren?: number }) =>
  call(() => api.post<Meetup>(`${base(circleId)}/meetups`, form, { auth: 'parent' }), 'Could not create the meetup.');

export const updateMeetup = (circleId: string, meetupId: string, form: MeetupForm) =>
  call(() => api.patch<Meetup>(`${base(circleId)}/meetups/${enc(meetupId)}`, form, { auth: 'parent' }), 'Could not save the meetup.');

export const cancelMeetup = (circleId: string, meetupId: string, reason?: string) =>
  call(
    () => api.post<Meetup>(`${base(circleId)}/meetups/${enc(meetupId)}/cancel`, reason ? { reason } : {}, { auth: 'parent' }),
    'Could not cancel the meetup.'
  );

export const rsvpMeetup = (circleId: string, meetupId: string, status: 'going' | 'not_going', childrenCount: number) =>
  call(
    () => api.post<Meetup>(`${base(circleId)}/meetups/${enc(meetupId)}/rsvp`, { status, childrenCount }, { auth: 'parent' }),
    'Could not save your RSVP.'
  );

export const fetchHostCircle = (circleId: string) =>
  call(() => api.get<HostCircle>(`${base(circleId)}/host`, { auth: 'parent' }), 'Could not load your circle.');

export const hostDecideRequest = (circleId: string, memberId: string, action: 'approve' | 'reject') =>
  call(
    () => api.post<HostCircle>(`${base(circleId)}/host/requests/${enc(memberId)}`, { action }, { auth: 'parent' }),
    'Could not update the request.'
  );

export const hostUpdateDescription = (circleId: string, description: string) =>
  call(
    () => api.put<HostCircle>(`${base(circleId)}/host/description`, { description }, { auth: 'parent' }),
    'Could not save the description.'
  );
