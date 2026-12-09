/**
 * Pre-launch ("Coming soon") settings.
 *
 * Until the launch date the public home page (/) shows the Coming soon page with the
 * waitlist form. Configure with:
 *   VITE_LAUNCH_DATE   launch day, YYYY-MM-DD, India time (default 2027-03-01)
 *   VITE_COMING_SOON   'auto' (default: on until the launch date) | 'on' | 'off'
 */

export type ComingSoonMode = 'auto' | 'on' | 'off';

const DEFAULT_LAUNCH_DATE = '2027-03-01';

/** Midnight India time (UTC+05:30) at the start of `yyyyMmDd`; falls back to the default date. */
export function parseLaunchDate(yyyyMmDd: string | undefined): Date {
  const value = /^\d{4}-\d{2}-\d{2}$/.test(String(yyyyMmDd || '').trim())
    ? String(yyyyMmDd).trim()
    : DEFAULT_LAUNCH_DATE;
  return new Date(`${value}T00:00:00+05:30`);
}

export function parseComingSoonMode(value: string | undefined): ComingSoonMode {
  const v = String(value || '').trim().toLowerCase();
  return v === 'on' || v === 'off' ? v : 'auto';
}

export function isComingSoonActive(now: Date, launchAt: Date, mode: ComingSoonMode): boolean {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return now.getTime() < launchAt.getTime();
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  done: boolean;
}

export function countdownTo(launchAt: Date, now: Date): CountdownParts {
  const totalSeconds = Math.max(0, Math.floor((launchAt.getTime() - now.getTime()) / 1000));
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
    done: totalSeconds === 0,
  };
}

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};

export const launchConfig = {
  launchAt: parseLaunchDate(env.VITE_LAUNCH_DATE),
  mode: parseComingSoonMode(env.VITE_COMING_SOON),
};

/** "March 2027" */
export const launchMonthLabel = (launchAt: Date = launchConfig.launchAt): string =>
  launchAt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
