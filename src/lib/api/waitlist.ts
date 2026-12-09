import { api, getErrorMessage } from './client.ts';

export type WaitlistChildStage = 'LEVEL_A' | 'LEVEL_B' | 'LEVEL_C' | 'SECONDARY_10' | 'NOT_SURE';

/**
 * Features a parent can ask to explore. Keys must match the backend
 * (gharshala-backend/src/modules/waitlist/waitlist.schemas.ts WAITLIST_FEATURES).
 */
export const WAITLIST_FEATURES = [
  { key: 'weekly_timetable', group: 'Plan the week', label: 'Weekly timetable built around our work hours' },
  { key: 'nios_lessons', group: 'Plan the week', label: 'Daily NIOS lessons for every subject' },
  { key: 'weekend_projects', group: 'Plan the week', label: 'Weekend projects from the NIOS books' },
  { key: 'create_tests', group: 'Learn and track', label: 'Create lesson tests' },
  { key: 'progress_reports', group: 'Learn and track', label: 'Progress tracking and test reports' },
  { key: 'parent_videos', group: 'Learn and track', label: 'Explainer videos for parents: how to teach each lesson' },
  { key: 'kid_videos', group: 'Learn and track', label: 'Explainer videos for kids' },
  { key: 'community', group: 'Connect', label: 'Parent and kids community near us' },
  { key: 'study_material_exchange', group: 'Connect', label: 'Study material exchange (books and kits)' },
  { key: 'book_tutors', group: 'Book help', label: 'Book a tutor' },
  { key: 'book_activities', group: 'Book help', label: 'Book weekend activities and classes' },
  { key: 'readiness_check', group: 'Get started with NIOS', label: 'Homeschooling readiness check for our family' },
  { key: 'curriculum_map', group: 'Get started with NIOS', label: 'NIOS curriculum map by class' },
  { key: 'nios_admission_guidance', group: 'Get started with NIOS', label: 'NIOS registration and exam guidance' },
  { key: 'nios_centres', group: 'Get started with NIOS', label: 'Find NIOS study centres near us' },
] as const;

export type WaitlistFeature = (typeof WAITLIST_FEATURES)[number]['key'];

export interface JoinWaitlistInput {
  email: string;
  /** Required 6-digit Indian PIN code (used to plan neighbourhood circles). */
  pincode: string;
  childStage?: WaitlistChildStage;
  interestedFeatures?: WaitlistFeature[];
  /** Honeypot value from a hidden field; real people leave it empty. */
  website?: string;
}

/** Adds an interested parent to the launch waitlist (public, no sign-in). */
export async function joinLaunchWaitlist(input: JoinWaitlistInput): Promise<{ error?: string }> {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }
  const pincode = input.pincode.replace(/\s+/g, '');
  if (!/^[1-9][0-9]{5}$/.test(pincode)) {
    return { error: 'Please enter your 6-digit PIN code.' };
  }
  try {
    await api.post<{ joined: true }>('/waitlist', {
      email,
      pincode,
      ...(input.childStage ? { childStage: input.childStage } : {}),
      ...(input.interestedFeatures?.length ? { interestedFeatures: input.interestedFeatures } : {}),
      ...(input.website ? { website: input.website } : {}),
    });
    return {};
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not add you to the list. Please try again.') };
  }
}
