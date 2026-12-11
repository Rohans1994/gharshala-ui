/**
 * Public API layer for the GharShala UI.
 *
 * Components import everything data-related from here:
 *   import { loadInitialFamilySession, type ChildProfile } from '../lib/api/index.ts';
 *
 * Every function calls gharshala-backend over HTTP (see client.ts). Nothing in the UI
 * talks to Supabase directly.
 */
export * from './types.ts';
export * from './constants.ts';
export { api, apiRequest, ApiError, getErrorMessage } from './client.ts';
export { tokenStore, onAuthExpired, type AuthRole } from './tokenStore.ts';
export * from './auth.ts';
export * from './parents.ts';
export * from './content.ts';
export * from './lessons.ts';
export * from './tutors.ts';
export * from './activities.ts';
export * from './admin.ts';
export * from './notifications.ts';
export * from './waitlist.ts';
export * from './demoBookings.ts';
export * from './lessonVideos.ts';
export * from './communities.ts';
export * from './circleFeed.ts';
export * from './circleMeetups.ts';
export * from './circleExtras.ts';
