import { ApiError, api, getErrorMessage } from './client.ts';

/**
 * Free demo session booking (public, landing page). Times are India time (Asia/Kolkata).
 * Rules mirror gharshala-backend/src/modules/demoBookings/demoSlots.ts; the backend is the source
 * of truth, these are only used to draw the calendar.
 */
export const DEMO_TIMEZONE = 'Asia/Kolkata';
export const DEMO_BOOKING_DAYS_AHEAD = 30;
/** 0 = Sunday ... 6 = Saturday. */
export const DEMO_DAYS_OF_WEEK = [1, 2, 3, 4, 5, 6];

export interface DemoSlot {
  time: string;
  available: boolean;
}

export interface DemoSlotsDay {
  date: string;
  timezone: string;
  bookable: boolean;
  message?: string;
  slots: DemoSlot[];
}

export interface DemoBookingInput {
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  /** Honeypot value from a hidden field; real people leave it empty. */
  website?: string;
}

/** Today's date in India as YYYY-MM-DD. */
export function demoTodayInIndia(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: DEMO_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function demoAddDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** True when the date can be picked: tomorrow to 30 days ahead, Monday to Saturday. */
export function isDemoDateSelectable(date: string, now: Date = new Date()): boolean {
  const today = demoTodayInIndia(now);
  if (date <= today || date > demoAddDays(today, DEMO_BOOKING_DAYS_AHEAD)) return false;
  const [y, m, d] = date.split('-').map(Number);
  return DEMO_DAYS_OF_WEEK.includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay());
}

/** "10:30" -> "10:30 AM". */
export function formatDemoTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

export async function fetchDemoSlots(date: string): Promise<DemoSlotsDay> {
  return api.get<DemoSlotsDay>(`/demo-bookings/slots?date=${encodeURIComponent(date)}`);
}

/** Books a free demo. `slotTaken` is true when someone else just booked that time. */
export async function bookFreeDemo(input: DemoBookingInput): Promise<{ error?: string; slotTaken?: boolean }> {
  try {
    await api.post<{ booked: true }>('/demo-bookings', {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      date: input.date,
      time: input.time,
      ...(input.website ? { website: input.website } : {}),
    });
    return {};
  } catch (err) {
    return {
      error: getErrorMessage(err, 'Could not book your demo. Please try again.'),
      slotTaken: err instanceof ApiError && err.status === 409,
    };
  }
}
