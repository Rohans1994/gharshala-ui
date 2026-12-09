import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  IndianRupee,
  Laptop,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  User,
  UserCog,
  Users,
  XCircle,
} from 'lucide-react';
import { TUTOR_LEVEL_LABELS } from '../data/mumbaiTutorsCatalog.ts';
import {
  TutorAccountSession,
  TutorDashboardBooking,
  fetchBookingsForTutorSession,
  updateTutorBookingStatusByTutor,
} from '../lib/api/index.ts';
import { AdminNotificationsBanner } from './AdminNotificationsBanner.tsx';

interface TutorDashboardProps {
  session: TutorAccountSession;
  onOpenTutorAccount: () => void;
}

const WEEKDAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
type WeekdayKey = (typeof WEEKDAY_ORDER)[number];

interface CalendarDayInfo {
  isoDate: string; // YYYY-MM-DD (local)
  date: Date;
  weekdayKey: WeekdayKey;
  weekdayShort: string;
  weekdayFull: string;
  dayNumber: number;
  monthShort: string;
  fullLabel: string; // e.g. "Saturday, 21 Nov 2026"
  shortDateLabel: string; // e.g. "21 Nov"
  isToday: boolean;
  isPast: boolean;
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalIsoDate(isoDate?: string): Date | null {
  if (!isoDate) return null;
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function formatReadableIsoDate(isoDate?: string): string {
  const d = parseLocalIsoDate(isoDate);
  if (!d) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getWeekdayKeyForDate(date: Date): WeekdayKey {
  // JS getDay(): Sun=0, Mon=1, ..., Sat=6 -> Mon=0..Sun=6
  return WEEKDAY_ORDER[(date.getDay() + 6) % 7];
}

function getWeekOffsetForIsoDate(isoDate: string): number | null {
  const target = parseLocalIsoDate(isoDate);
  if (!target) return null;
  const today = startOfLocalDay(new Date());
  const todayMonday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - ((today.getDay() + 6) % 7)
  );
  const targetMonday = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate() - ((target.getDay() + 6) % 7)
  );
  const diffDays = Math.round(
    (targetMonday.getTime() - todayMonday.getTime()) / (24 * 60 * 60 * 1000)
  );
  return Math.round(diffDays / 7);
}

/**
 * Returns the Monday of the week containing `baseDate`, shifted by `weekOffset` weeks.
 */
function getWeekDays(weekOffset: number): CalendarDayInfo[] {
  const today = startOfLocalDay(new Date());
  const todayIso = toLocalIsoDate(today);
  // JS getDay(): Sun=0, Mon=1, ..., Sat=6 -> shift so Monday=0
  const daysSinceMonday = (today.getDay() + 6) % 7;
  const monday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - daysSinceMonday + weekOffset * 7
  );

  return WEEKDAY_ORDER.map((weekdayKey, index) => {
    const d = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + index
    );
    const isoDate = toLocalIsoDate(d);
    return {
      isoDate,
      date: d,
      weekdayKey,
      weekdayShort: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      weekdayFull: d.toLocaleDateString('en-IN', { weekday: 'long' }),
      dayNumber: d.getDate(),
      monthShort: d.toLocaleDateString('en-IN', { month: 'short' }),
      fullLabel: d.toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      shortDateLabel: d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      }),
      isToday: isoDate === todayIso,
      isPast: d.getTime() < today.getTime(),
    };
  });
}

function formatWeekRangeLabel(days: CalendarDayInfo[]): string {
  if (days.length === 0) return '';
  const first = days[0].date;
  const last = days[days.length - 1].date;
  const sameMonth = first.getMonth() === last.getMonth();
  const sameYear = first.getFullYear() === last.getFullYear();

  const startStr = first.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: sameMonth ? undefined : 'short',
    year: sameYear ? undefined : 'numeric',
  });
  const endStr = last.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${startStr} – ${endStr}`;
}

/**
 * Extracts all scheduled weekdays from a booking's `timingSlotLabel`
 * (e.g., "Mon, Wed · 05:30 – 06:30 PM" -> ['Mon', 'Wed'],
 *  "Mon–Fri · 07:30 – 08:30 AM" -> ['Mon','Tue','Wed','Thu','Fri']).
 */
function parseDaysFromTimingSlot(timingSlotLabel: string): WeekdayKey[] {
  const text = (timingSlotLabel || '').trim();
  if (!text) return [];

  const matched = new Set<WeekdayKey>();

  const rangeRegex =
    /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s*(?:–|-|to)\s*(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/gi;
  let rangeMatch: RegExpExecArray | null;
  while ((rangeMatch = rangeRegex.exec(text)) !== null) {
    const startDay = (rangeMatch[1][0].toUpperCase() +
      rangeMatch[1].slice(1, 3).toLowerCase()) as WeekdayKey;
    const endDay = (rangeMatch[2][0].toUpperCase() +
      rangeMatch[2].slice(1, 3).toLowerCase()) as WeekdayKey;
    const startIdx = WEEKDAY_ORDER.indexOf(startDay);
    const endIdx = WEEKDAY_ORDER.indexOf(endDay);
    if (startIdx >= 0 && endIdx >= 0 && startIdx <= endIdx) {
      for (let i = startIdx; i <= endIdx; i++) {
        matched.add(WEEKDAY_ORDER[i]);
      }
    }
  }

  for (const day of WEEKDAY_ORDER) {
    const re = new RegExp(`\\b${day}(?:day|sday|nesday|rsday)?\\b`, 'i');
    if (re.test(text)) {
      matched.add(day);
    }
  }

  return WEEKDAY_ORDER.filter((d) => matched.has(d));
}

/**
 * Extracts just the time window (e.g. "05:30 – 06:30 PM") from a slot label.
 */
function extractTimeRange(timingSlotLabel: string): string {
  const parts = (timingSlotLabel || '').split('·');
  if (parts.length >= 2) {
    return parts.slice(1).join('·').trim();
  }
  return timingSlotLabel.trim();
}

/**
 * Converts the start time in a slot label to minutes since midnight for chronological sorting.
 */
function parseSlotStartMinutes(timingSlotLabel: string): number {
  const timePart = extractTimeRange(timingSlotLabel);
  const match = timePart.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return 24 * 60;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  let meridiem: string | undefined = match[3]?.toUpperCase();
  if (!meridiem) {
    // Inherit AM/PM from end time if start time omits it (e.g. "05:30 – 06:30 PM")
    const endMatch = timePart.match(/(AM|PM)\b/i);
    meridiem = endMatch ? endMatch[1].toUpperCase() : undefined;
  }
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

/**
 * Resolves the effective [startIso, endIso] range for a booking.
 * - Uses explicit `startDate` / `endDate` selected by the parent.
 * - Falls back to the booking's `createdAt` date for legacy rows without explicit dates,
 *   ensuring bookings NEVER flood unrelated dates across the entire month.
 */
function getEffectiveBookingDateBounds(booking: TutorDashboardBooking): {
  startIso: string;
  endIso: string;
} {
  const createdIso = toLocalIsoDate(new Date(booking.createdAt));
  const rawStart = booking.startDate || booking.endDate || createdIso;
  const rawEnd = booking.endDate || booking.startDate || createdIso;
  if (rawEnd < rawStart) {
    return { startIso: rawStart, endIso: rawStart };
  }
  return { startIso: rawStart, endIso: rawEnd };
}

/**
 * Checks whether a date range [startIso, endIso] contains at least one calendar day
 * whose weekday is present in `scheduledWeekdays`.
 */
function rangeContainsAnyScheduledWeekday(
  startIso: string,
  endIso: string,
  scheduledWeekdays: WeekdayKey[]
): boolean {
  if (scheduledWeekdays.length === 0) return false;
  const startDate = parseLocalIsoDate(startIso);
  const endDate = parseLocalIsoDate(endIso);
  if (!startDate || !endDate) return false;
  const diffDays = Math.round(
    (endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)
  );
  // Any span of 7+ days covers every weekday Mon-Sun
  if (diffDays >= 6) return true;
  for (let offset = 0; offset <= diffDays; offset++) {
    const d = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + offset
    );
    if (scheduledWeekdays.includes(getWeekdayKeyForDate(d))) {
      return true;
    }
  }
  return false;
}

/**
 * Returns true ONLY if `booking` should appear on `dayInfo` according to its booked
 * From/To dates (and scheduled weekdays within multi-day date ranges).
 */
function doesBookingOccurOnDate(
  booking: TutorDashboardBooking,
  dayInfo: CalendarDayInfo
): boolean {
  const { startIso, endIso } = getEffectiveBookingDateBounds(booking);

  // Strictly bound to the parent-selected From and To dates
  if (dayInfo.isoDate < startIso || dayInfo.isoDate > endIso) {
    return false;
  }

  // Single-day booking: show strictly on that exact booked date
  if (startIso === endIso) {
    return dayInfo.isoDate === startIso;
  }

  // Multi-day date range: show ONLY on matching weekdays inside [startIso, endIso]
  const scheduledWeekdays = parseDaysFromTimingSlot(booking.timingSlotLabel);
  if (scheduledWeekdays.length === 0) {
    return true;
  }

  if (rangeContainsAnyScheduledWeekday(startIso, endIso, scheduledWeekdays)) {
    return scheduledWeekdays.includes(dayInfo.weekdayKey);
  }

  // If the short custom date range doesn't overlap the slot's weekdays, show on startIso so it isn't lost
  return dayInfo.isoDate === startIso;
}

export const TutorDashboard: React.FC<TutorDashboardProps> = ({
  session,
  onOpenTutorAccount,
}) => {
  const [bookings, setBookings] = useState<TutorDashboardBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Calendar week navigation (0 = current week, -1 = previous week, +1 = next week)
  const [weekOffset, setWeekOffset] = useState<number>(0);
  // Null means show the entire displayed week by calendar date; an ISO date focuses that single date
  const [selectedDateIso, setSelectedDateIso] = useState<string | null>(null);

  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedMode, setSelectedMode] = useState<'ALL' | 'Online' | 'Offline'>(
    'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<
    'Confirmed' | 'ALL' | 'Cancelled'
  >('Confirmed');
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);

  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const weekRangeLabel = useMemo(() => formatWeekRangeLabel(weekDays), [weekDays]);

  const loadBookings = async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    else setLoading(true);
    const rows = await fetchBookingsForTutorSession(session);
    setBookings(rows);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    loadBookings(false);
  }, [session.tutorKey, session.sessionToken]);

  // Clear single-date selection when switching weeks so the full week displays cleanly
  const handleChangeWeek = (nextOffset: number) => {
    setWeekOffset(nextOffset);
    setSelectedDateIso(null);
  };

  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    bookings.forEach((b) => {
      if (b.subjectLabel.trim()) set.add(b.subjectLabel.trim());
    });
    return Array.from(set).sort();
  }, [bookings]);

  // Apply non-date filters (status, mode, subject)
  const baseFilteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (selectedMode !== 'ALL' && b.mode !== selectedMode) return false;
      if (selectedSubject !== 'ALL' && b.subjectLabel !== selectedSubject) {
        return false;
      }
      return true;
    });
  }, [bookings, statusFilter, selectedMode, selectedSubject]);

  // Map bookings strictly onto the exact booked dates within the currently displayed week
  const weekSchedule = useMemo(() => {
    const byDateIso: Record<string, TutorDashboardBooking[]> = {};
    weekDays.forEach((d) => {
      byDateIso[d.isoDate] = [];
    });

    baseFilteredBookings.forEach((booking) => {
      weekDays.forEach((dayInfo) => {
        if (doesBookingOccurOnDate(booking, dayInfo)) {
          byDateIso[dayInfo.isoDate].push(booking);
        }
      });
    });

    // Sort sessions chronologically by start time within each calendar date
    Object.keys(byDateIso).forEach((iso) => {
      byDateIso[iso].sort(
        (a, b) =>
          parseSlotStartMinutes(a.timingSlotLabel) -
          parseSlotStartMinutes(b.timingSlotLabel)
      );
    });

    const totalSessionsInWeek = Object.values(byDateIso).reduce(
      (sum, list) => sum + list.length,
      0
    );

    return { byDateIso, unscheduled: [] as TutorDashboardBooking[], totalSessionsInWeek };
  }, [baseFilteredBookings, weekDays]);

  // Helpful jump target if the current week has 0 sessions but bookings exist on other dates
  const suggestedBookedJump = useMemo(() => {
    if (baseFilteredBookings.length === 0) return null;
    const todayIso = toLocalIsoDate(new Date());
    const boundsList = baseFilteredBookings.map((b) =>
      getEffectiveBookingDateBounds(b)
    );
    const upcoming = boundsList
      .filter((b) => b.endIso >= todayIso)
      .sort((a, b) => a.startIso.localeCompare(b.startIso));
    const chosen =
      upcoming[0] ||
      [...boundsList].sort((a, b) => b.startIso.localeCompare(a.startIso))[0];
    if (!chosen) return null;
    const targetIso = chosen.startIso < todayIso && chosen.endIso >= todayIso
      ? todayIso
      : chosen.startIso;
    const offset = getWeekOffsetForIsoDate(targetIso);
    if (offset === null || offset === weekOffset) return null;
    return {
      weekOffset: offset,
      label: formatReadableIsoDate(targetIso),
    };
  }, [baseFilteredBookings, weekOffset]);

  const kpiStats = useMemo(() => {
    const confirmed = bookings.filter((b) => b.status === 'Confirmed');
    const uniqueKids = new Set(confirmed.map((b) => `${b.kidId}:${b.kidName}`));
    const thisWeekSessions = weekDays.reduce((acc, dayInfo) => {
      const countForDate = confirmed.filter((b) =>
        doesBookingOccurOnDate(b, dayInfo)
      ).length;
      return acc + countForDate;
    }, 0);
    const totalFeeEstimate = confirmed.reduce(
      (sum, b) => sum + (b.feeEstimateInr || 0),
      0
    );
    return {
      confirmedCount: confirmed.length,
      uniqueStudents: uniqueKids.size,
      thisWeekSessions,
      totalFeeEstimate,
    };
  }, [bookings, weekDays]);

  const handleToggleBookingStatus = async (
    booking: TutorDashboardBooking,
    nextStatus: 'Confirmed' | 'Cancelled'
  ) => {
    setUpdatingBookingId(booking.id);
    const ok = await updateTutorBookingStatusByTutor(
      session,
      booking.id,
      nextStatus
    );
    setUpdatingBookingId(null);
    if (ok) {
      setBookings((prev) =>
        prev.map((item) =>
          item.id === booking.id ? { ...item, status: nextStatus } : item
        )
      );
      setActionBanner(
        nextStatus === 'Cancelled'
          ? `Marked ${booking.kidName}'s ${booking.subjectLabel} booking as Cancelled.`
          : `Re-confirmed ${booking.kidName}'s ${booking.subjectLabel} booking.`
      );
    }
  };

  const datesToRender: CalendarDayInfo[] = useMemo(() => {
    if (selectedDateIso) {
      return weekDays.filter((d) => d.isoDate === selectedDateIso);
    }
    return weekDays.filter(
      (d) => (weekSchedule.byDateIso[d.isoDate] || []).length > 0
    );
  }, [weekDays, selectedDateIso, weekSchedule.byDateIso]);

  const selectedDateInfo = useMemo(
    () => weekDays.find((d) => d.isoDate === selectedDateIso) || null,
    [weekDays, selectedDateIso]
  );

  const renderBookingCard = (
    booking: TutorDashboardBooking,
    keySuffix: string,
    dateContext?: CalendarDayInfo
  ) => {
    const isBusy = updatingBookingId === booking.id;
    const isCancelled = booking.status === 'Cancelled';
    const timeRange = extractTimeRange(booking.timingSlotLabel);
    return (
      <article
        key={`${booking.id}-${keySuffix}`}
        className={`rounded-xl bg-[var(--bg-surface)] border p-4 sm:p-5 space-y-3 ${
          isCancelled
            ? 'border-rose-200 opacity-75'
            : 'border-[var(--border-subtle)]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span
                className={`font-semibold ${
                  isCancelled ? 'text-rose-700' : 'text-[var(--accent-teal)]'
                }`}
              >
                {booking.status}
              </span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="font-semibold text-[var(--text-main)]">
                {booking.mode}
              </span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[var(--text-muted)]">
                {TUTOR_LEVEL_LABELS[booking.levelCode]}
              </span>
            </div>
            <h4 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)]">
              {booking.subjectLabel}
            </h4>
            <p className="text-xs sm:text-sm text-[var(--text-main)] flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
              <span>
                Student: <strong>{booking.kidName}</strong>
              </span>
              {booking.parentName && (
                <span className="text-[var(--text-muted)]">
                  (Parent: {booking.parentName})
                </span>
              )}
            </p>
          </div>

          <div className="text-right shrink-0">
            <p className="font-mono tabular-nums text-base font-bold text-[var(--accent-teal)]">
              {booking.feeEstimateInr > 0
                ? `₹${booking.feeEstimateInr.toLocaleString('en-IN')}`
                : 'Fee on request'}
            </p>
            <p className="text-[11px] font-mono text-[var(--text-muted)]">
              {booking.plan}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-[var(--border-subtle)] text-xs">
          <div className="flex items-center gap-2 text-[var(--text-main)]">
            <Clock className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
            <span className="font-mono tabular-nums font-semibold">
              {dateContext
                ? `${dateContext.weekdayShort}, ${dateContext.shortDateLabel} · ${timeRange}`
                : booking.timingSlotLabel}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[var(--text-muted)]">
            {booking.mode === 'Online' ? (
              <Laptop className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
            )}
            <span>{booking.locationNote || 'Online Video Classroom'}</span>
          </div>
          {(() => {
            const bounds = getEffectiveBookingDateBounds(booking);
            const isRange = bounds.startIso !== bounds.endIso;
            return (
              <div className="sm:col-span-2 flex items-center gap-2 text-[var(--text-main)]">
                <CalendarDays className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
                <span className="font-mono tabular-nums text-[11px] font-semibold">
                  {isRange
                    ? `Booked Dates: ${formatReadableIsoDate(bounds.startIso)} – ${formatReadableIsoDate(bounds.endIso)}`
                    : `Booked Date: ${formatReadableIsoDate(bounds.startIso)}`}
                </span>
              </div>
            );
          })()}
          {(booking.parentEmail || booking.parentPhone) && (
            <div className="sm:col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[var(--text-muted)]">
              {booking.parentPhone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3 h-3 text-[var(--accent-teal)]" />
                  {booking.parentPhone}
                </span>
              )}
              {booking.parentEmail && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3 h-3 text-[var(--accent-teal)]" />
                  {booking.parentEmail}
                </span>
              )}
            </div>
          )}
        </dl>

        {booking.parentNotes && (
          <p className="text-xs text-[var(--text-main)] bg-[var(--bg-canvas)] px-3 py-2 rounded-lg border border-[var(--border-subtle)]">
            <strong className="text-[var(--text-muted)]">Parent Note:</strong>{' '}
            {booking.parentNotes}
          </p>
        )}

        <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            Booked on{' '}
            {new Date(booking.createdAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </span>
          {isCancelled ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleToggleBookingStatus(booking, 'Confirmed')}
              className="inline-flex items-center gap-1 font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Re-confirm Booking</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleToggleBookingStatus(booking, 'Cancelled')}
              className="inline-flex items-center gap-1 font-semibold text-[var(--text-muted)] hover:text-rose-700 cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Mark Cancelled</span>
            </button>
          )}
        </div>
      </article>
    );
  };

  const hasVisibleSessions =
    datesToRender.some(
      (d) => (weekSchedule.byDateIso[d.isoDate] || []).length > 0
    ) ||
    (!selectedDateIso && weekSchedule.unscheduled.length > 0);

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Welcome Header */}
        <div className="gs-card rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
              GharShalaHub Tutor Dashboard · Weekly Calendar &amp; Parent Bookings
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
              Welcome, {session.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
              View your parent bookings mapped to exact calendar dates for the
              current week, sorted by session time, subject, and delivery mode.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadBookings(true)}
              disabled={refreshing}
              className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 text-[var(--accent-teal)] ${refreshing ? 'animate-spin' : ''}`}
              />
              <span>{refreshing ? 'Refreshing...' : 'Refresh Bookings'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenTutorAccount}
              className="gs-btn-primary min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserCog className="w-4 h-4" />
              <span>Edit Tutor Account &amp; Listing</span>
            </button>
          </div>
        </div>

        {/* Admin Notifications Inbox */}
        <AdminNotificationsBanner
          role="tutor"
          entityId={session.accountId}
          secondaryId={session.tutorKey}
        />

        {/* Profile Completion Prompt for Brand-New Tutors */}
        {!session.profileCompleted && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFBEB] border border-[#D97706]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-[var(--text-main)]">
              <p className="font-bold">Complete your Tutor Account details</p>
              <p className="text-[var(--text-muted)] mt-0.5">
                Add your exact subjects, qualifications, Mumbai area/PIN,
                monthly/hourly fees, and available slots so parents can discover
                and book you.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenTutorAccount}
              className="gs-btn-primary min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Complete Tutor Profile
            </button>
          </div>
        )}

        {/* KPI Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <CalendarDays className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>Active Bookings</span>
            </div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] mt-1.5 tabular-nums">
              {kpiStats.confirmedCount}
            </p>
          </div>
          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Users className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>Enrolled Students</span>
            </div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] mt-1.5 tabular-nums">
              {kpiStats.uniqueStudents}
            </p>
          </div>
          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <BookOpen className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>
                {weekOffset === 0 ? 'Sessions This Week' : 'Sessions In Week'}
              </span>
            </div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] mt-1.5 tabular-nums">
              {kpiStats.thisWeekSessions}
            </p>
          </div>
          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <IndianRupee className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>Estimated earnings</span>
            </div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[var(--accent-teal)] mt-1.5 tabular-nums">
              ₹{kpiStats.totalFeeEstimate.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {actionBanner && (
          <div className="p-3.5 rounded-xl bg-[#F0FDFA] border border-[#0F766E]/30 text-xs sm:text-sm text-[var(--text-main)] flex items-center justify-between gap-3">
            <span>{actionBanner}</span>
            <button
              type="button"
              onClick={() => setActionBanner(null)}
              className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Current Week Calendar Strip & Filters */}
        <div className="gs-card rounded-2xl p-5 space-y-5">
          {/* Week Range Header & Prev / This Week / Next Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)] tabular-nums">
                    {weekRangeLabel}
                  </h2>
                  {weekOffset === 0 && (
                    <span className="text-[11px] font-mono font-semibold text-[var(--accent-teal)]">
                      · Current Week
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {selectedDateInfo
                    ? `Showing schedule for ${selectedDateInfo.fullLabel}`
                    : `${weekSchedule.totalSessionsInWeek} scheduled session${weekSchedule.totalSessionsInWeek === 1 ? '' : 's'} across this week — click any date to focus`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedDateIso && (
                <button
                  type="button"
                  onClick={() => setSelectedDateIso(null)}
                  className="gs-btn-outline min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--accent-teal)] cursor-pointer"
                >
                  Show Full Week
                </button>
              )}
              <div className="inline-flex items-center rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => handleChangeWeek(weekOffset - 1)}
                  aria-label="Previous week"
                  className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeWeek(0)}
                  disabled={weekOffset === 0 && !selectedDateIso}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    weekOffset === 0 && !selectedDateIso
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-teal)] shadow-2xs border border-[var(--border-subtle)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  This Week
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeWeek(weekOffset + 1)}
                  aria-label="Next week"
                  className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 7-Day Calendar Date Grid (Mon–Sun of active week) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {weekDays.map((dayInfo) => {
              const count = (weekSchedule.byDateIso[dayInfo.isoDate] || []).length;
              const isSelected = selectedDateIso === dayInfo.isoDate;
              return (
                <button
                  key={dayInfo.isoDate}
                  type="button"
                  onClick={() =>
                    setSelectedDateIso((prev) =>
                      prev === dayInfo.isoDate ? null : dayInfo.isoDate
                    )
                  }
                  className={`text-left rounded-xl p-3 border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] shadow-sm'
                      : dayInfo.isToday
                        ? 'bg-[var(--accent-teal-soft)]/70 border-[var(--accent-teal)] text-[var(--text-main)]'
                        : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-main)] hover:border-[var(--accent-teal)]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-[11px] font-mono font-semibold uppercase tracking-wide ${
                        isSelected
                          ? 'text-white/90'
                          : dayInfo.isToday
                            ? 'text-[var(--accent-teal)]'
                            : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {dayInfo.weekdayShort}
                    </span>
                    {dayInfo.isToday && (
                      <span
                        className={`text-[10px] font-mono font-bold uppercase ${
                          isSelected ? 'text-white' : 'text-[var(--accent-teal)]'
                        }`}
                      >
                        Today
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-xl font-bold tabular-nums leading-none">
                      {dayInfo.dayNumber}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        isSelected ? 'text-white/85' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {dayInfo.monthShort}
                    </span>
                  </div>

                  <div
                    className={`text-[11px] font-mono tabular-nums pt-1.5 border-t ${
                      isSelected
                        ? 'border-white/25 text-white'
                        : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {count > 0 ? (
                      <span
                        className={
                          isSelected
                            ? 'font-semibold text-white'
                            : 'font-semibold text-[var(--accent-teal)]'
                        }
                      >
                        {count} session{count === 1 ? '' : 's'}
                      </span>
                    ) : (
                      <span>No classes</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Subject / Mode / Status Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div>
              <label
                htmlFor="td-subject-filter"
                className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
              >
                Filter by Subject
              </label>
              <select
                id="td-subject-filter"
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="gs-input w-full min-h-[40px] px-3 py-1.5 rounded-xl text-xs bg-white"
              >
                <option value="ALL">All Booked Subjects</option>
                {subjectOptions.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="td-mode-filter"
                className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
              >
                Session Mode
              </label>
              <select
                id="td-mode-filter"
                value={selectedMode}
                onChange={(e) =>
                  setSelectedMode(e.target.value as 'ALL' | 'Online' | 'Offline')
                }
                className="gs-input w-full min-h-[40px] px-3 py-1.5 rounded-xl text-xs bg-white"
              >
                <option value="ALL">Online &amp; Offline</option>
                <option value="Online">Online Only</option>
                <option value="Offline">Offline Only</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="td-status-filter"
                className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
              >
                Booking Status
              </label>
              <select
                id="td-status-filter"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as 'Confirmed' | 'ALL' | 'Cancelled'
                  )
                }
                className="gs-input w-full min-h-[40px] px-3 py-1.5 rounded-xl text-xs bg-white"
              >
                <option value="Confirmed">Confirmed Only</option>
                <option value="ALL">All Bookings</option>
                <option value="Cancelled">Cancelled Only</option>
              </select>
            </div>
          </div>
        </div>

        {/* Calendar-Date Grouped Bookings List */}
        {loading ? (
          <div className="gs-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
            Loading your weekly calendar schedule...
          </div>
        ) : !hasVisibleSessions ? (
          <div className="gs-card rounded-2xl p-10 text-center space-y-3">
            <h2 className="font-display text-lg font-bold text-[var(--text-main)]">
              {selectedDateInfo
                ? `No classes scheduled on ${selectedDateInfo.fullLabel}`
                : `No student bookings scheduled for ${weekRangeLabel}`}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-lg mx-auto">
              {selectedDateInfo
                ? 'Select another calendar date above or switch back to the full week view to inspect your other sessions.'
                : 'When Mumbai parents book you from their Family Dashboard, every session automatically appears on its calendar dates here with student name, subject, NIOS level, mode, timing slot, and parent notes.'}
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
              {selectedDateInfo && (
                <button
                  type="button"
                  onClick={() => setSelectedDateIso(null)}
                  className="gs-btn-primary min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Show Full Week ({weekRangeLabel})
                </button>
              )}
              {!selectedDateInfo && suggestedBookedJump && (
                <button
                  type="button"
                  onClick={() => handleChangeWeek(suggestedBookedJump.weekOffset)}
                  className="gs-btn-primary min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Jump to Booked Week ({suggestedBookedJump.label})
                </button>
              )}
              <button
                type="button"
                onClick={onOpenTutorAccount}
                className="gs-btn-outline min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Review &amp; Polish My Public Tutor Listing
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {datesToRender.map((dayInfo) => {
              const items = weekSchedule.byDateIso[dayInfo.isoDate] || [];
              if (items.length === 0) return null;
              return (
                <section key={dayInfo.isoDate} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-2.5">
                      <h2 className="font-display text-lg font-bold text-[var(--text-main)]">
                        {dayInfo.fullLabel}
                      </h2>
                      {dayInfo.isToday && (
                        <span className="text-xs font-mono font-bold text-[var(--accent-teal)]">
                          · Today
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono text-[var(--accent-teal)] font-semibold tabular-nums">
                      {items.length} session{items.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {items.map((b) =>
                      renderBookingCard(b, dayInfo.isoDate, dayInfo)
                    )}
                  </div>
                </section>
              );
            })}

            {!selectedDateIso && weekSchedule.unscheduled.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="font-display text-lg font-bold text-[var(--text-main)]">
                    Flexible / Custom Date Bookings
                  </h2>
                  <span className="text-xs font-mono text-[var(--accent-teal)] font-semibold tabular-nums">
                    {weekSchedule.unscheduled.length} booking
                    {weekSchedule.unscheduled.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {weekSchedule.unscheduled.map((b) =>
                    renderBookingCard(b, 'flex')
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

