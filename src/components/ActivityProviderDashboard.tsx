import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  IndianRupee,
  Mail,
  MapPin,
  Palette,
  Phone,
  RefreshCw,
  SlidersHorizontal,
  Ticket,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import {
  ActivityBookingRecord,
  ActivityListing,
  getEffectiveActivitySlots,
} from '../data/mumbaiActivitiesCatalog.ts';
import {
  ActivityProviderSession,
  fetchActivityProviderListingByKey,
  fetchBookingsForActivityProviderSession,
  updateActivityBookingStatusByProvider,
} from '../lib/api/index.ts';
import { formatDisplayDate } from '../lib/displayText.ts';
import { AdminNotificationsBanner } from './AdminNotificationsBanner.tsx';

interface ActivityProviderDashboardProps {
  session: ActivityProviderSession;
  onOpenProviderAccount: () => void;
}

const WEEKDAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
type WeekdayKey = (typeof WEEKDAY_ORDER)[number];

interface CalendarDayInfo {
  isoDate: string;
  date: Date;
  weekdayKey: WeekdayKey;
  weekdayShort: string;
  weekdayFull: string;
  dayNumber: number;
  monthShort: string;
  fullLabel: string;
  shortDateLabel: string;
  isToday: boolean;
  isPast: boolean;
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getWeekDays(weekOffset: number): CalendarDayInfo[] {
  const today = startOfLocalDay(new Date());
  const todayIso = toLocalIsoDate(today);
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

function extractTimeRange(timingSlotLabel: string): string {
  const parts = (timingSlotLabel || '').split('·');
  if (parts.length >= 2) {
    return parts.slice(1).join('·').trim();
  }
  return timingSlotLabel.trim();
}

function parseSlotStartMinutes(timingSlotLabel: string): number {
  const timePart = extractTimeRange(timingSlotLabel);
  const match = timePart.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return 24 * 60;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  let meridiem: string | undefined = match[3]?.toUpperCase();
  if (!meridiem) {
    const endMatch = timePart.match(/(AM|PM)\b/i);
    meridiem = endMatch ? endMatch[1].toUpperCase() : undefined;
  }
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

export const ActivityProviderDashboard: React.FC<
  ActivityProviderDashboardProps
> = ({ session, onOpenProviderAccount }) => {
  const [listing, setListing] = useState<ActivityListing | null>(null);
  const [bookings, setBookings] = useState<ActivityBookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedDateIso, setSelectedDateIso] = useState<string | null>(null);
  const [selectedSlotFilter, setSelectedSlotFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'Confirmed' | 'ALL' | 'Cancelled'
  >('Confirmed');
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);

  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const weekRangeLabel = useMemo(() => formatWeekRangeLabel(weekDays), [weekDays]);

  const loadData = async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    else setLoading(true);
    const [prof, rows] = await Promise.all([
      fetchActivityProviderListingByKey(session.providerKey),
      fetchBookingsForActivityProviderSession(session),
    ]);
    setListing(prof);
    setBookings(rows);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    void loadData(false);
  }, [session.providerKey, session.sessionToken]);

  const handleChangeWeek = (nextOffset: number) => {
    setWeekOffset(nextOffset);
    setSelectedDateIso(null);
  };

  const configuredSlots = useMemo(
    () => (listing ? getEffectiveActivitySlots(listing) : []),
    [listing]
  );

  // Compute seat occupancy per configured slot across confirmed bookings
  const slotOccupancy = useMemo(() => {
    const confirmed = bookings.filter((b) => b.status === 'Confirmed');
    return configuredSlots.map((slot) => {
      const taken = confirmed
        .filter(
          (b) => b.slotId === slot.id || b.timingSlotLabel === slot.label
        )
        .reduce((sum, b) => sum + (b.seatsBooked || 1), 0);
      return {
        ...slot,
        seatsBooked: taken,
        seatsRemaining: Math.max(0, slot.seatCapacity - taken),
      };
    });
  }, [configuredSlots, bookings]);

  const slotOptions = useMemo(() => {
    const set = new Set<string>();
    configuredSlots.forEach((s) => set.add(s.label));
    bookings.forEach((b) => {
      if (b.timingSlotLabel.trim()) set.add(b.timingSlotLabel.trim());
    });
    return Array.from(set);
  }, [configuredSlots, bookings]);

  const baseFilteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (
        selectedSlotFilter !== 'ALL' &&
        b.timingSlotLabel !== selectedSlotFilter
      ) {
        return false;
      }
      return true;
    });
  }, [bookings, statusFilter, selectedSlotFilter]);

  // Map bookings onto exact calendar dates in the displayed week, and also collect
  // bookings whose explicit start date falls in another week so they are never hidden!
  const bookingsByCalendarDate = useMemo(() => {
    const byDate: Record<string, ActivityBookingRecord[]> = {};
    const weekIsoSet = new Set(weekDays.map((d) => d.isoDate));
    weekDays.forEach((d) => {
      byDate[d.isoDate] = [];
    });
    const unscheduled: ActivityBookingRecord[] = [];
    const otherWeeks: ActivityBookingRecord[] = [];

    for (const b of baseFilteredBookings) {
      // If booking has an explicit bookedDate inside this week, place it on that exact date
      if (b.bookedDate && weekIsoSet.has(b.bookedDate)) {
        byDate[b.bookedDate].push(b);
        continue;
      }

      // If booking has an explicit bookedDate outside this week and is not a weekly recurring enrollment,
      // surface it in `otherWeeks` so the provider immediately sees upcoming/past bookings too.
      if (
        b.bookedDate &&
        !weekIsoSet.has(b.bookedDate) &&
        b.bookingType !== 'Monthly Enrollment'
      ) {
        otherWeeks.push(b);
        continue;
      }

      const days = parseDaysFromTimingSlot(b.timingSlotLabel);
      if (days.length === 0) {
        unscheduled.push(b);
      } else {
        for (const wd of weekDays) {
          if (days.includes(wd.weekdayKey)) {
            byDate[wd.isoDate].push(b);
          }
        }
      }
    }

    for (const iso of Object.keys(byDate)) {
      byDate[iso].sort(
        (a, b) =>
          parseSlotStartMinutes(a.timingSlotLabel) -
          parseSlotStartMinutes(b.timingSlotLabel)
      );
    }

    otherWeeks.sort((a, b) =>
      (a.bookedDate || '').localeCompare(b.bookedDate || '')
    );

    return { byDate, unscheduled, otherWeeks };
  }, [baseFilteredBookings, weekDays]);

  const jumpToDateWeek = (isoDate: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
    if (!match) return;
    const target = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3])
    );
    const today = startOfLocalDay(new Date());
    const todayMondayOffset = (today.getDay() + 6) % 7;
    const currentMonday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - todayMondayOffset
    );
    const targetMondayOffset = (target.getDay() + 6) % 7;
    const targetMonday = new Date(
      target.getFullYear(),
      target.getMonth(),
      target.getDate() - targetMondayOffset
    );
    const diffDays = Math.round(
      (targetMonday.getTime() - currentMonday.getTime()) / (1000 * 60 * 60 * 24)
    );
    const nextOffset = Math.round(diffDays / 7);
    setWeekOffset(nextOffset);
    setSelectedDateIso(isoDate);
  };

  const visibleCalendarDays = useMemo(() => {
    if (selectedDateIso) {
      return weekDays.filter((d) => d.isoDate === selectedDateIso);
    }
    return weekDays;
  }, [weekDays, selectedDateIso]);

  const totalWeekSessions = useMemo(
    () =>
      weekDays.reduce(
        (sum, d) => sum + (bookingsByCalendarDate.byDate[d.isoDate]?.length || 0),
        0
      ),
    [weekDays, bookingsByCalendarDate]
  );

  // KPI summary metrics
  const metrics = useMemo(() => {
    const confirmed = bookings.filter((b) => b.status === 'Confirmed');
    const totalSeatsBooked = confirmed.reduce(
      (sum, b) => sum + (b.seatsBooked || 1),
      0
    );
    const totalCapacity = configuredSlots.reduce(
      (sum, s) => sum + Math.max(1, s.seatCapacity || 1),
      0
    );
    const totalSeatsRemaining = Math.max(0, totalCapacity - totalSeatsBooked);
    const uniqueKids = new Set(confirmed.map((b) => b.kidId || b.kidName)).size;
    const totalEstimateInr = confirmed.reduce(
      (sum, b) => sum + (b.feeEstimateInr || 0),
      0
    );
    return {
      confirmedCount: confirmed.length,
      totalSeatsBooked,
      totalCapacity,
      totalSeatsRemaining,
      uniqueKids,
      totalEstimateInr,
    };
  }, [bookings, configuredSlots]);

  const handleToggleStatus = async (
    booking: ActivityBookingRecord,
    nextStatus: 'Confirmed' | 'Cancelled'
  ) => {
    setActionBanner(null);
    setUpdatingBookingId(booking.id);
    const ok = await updateActivityBookingStatusByProvider(
      session,
      booking.id,
      nextStatus
    );
    setUpdatingBookingId(null);

    if (ok) {
      setBookings((prev) =>
        prev.map((b) => (b.id === booking.id ? { ...b, status: nextStatus } : b))
      );
      setActionBanner(
        nextStatus === 'Cancelled'
          ? `Booking for ${booking.kidName} (${booking.seatsBooked} seat${booking.seatsBooked === 1 ? '' : 's'}) marked Cancelled — seats released back to availability.`
          : `Booking for ${booking.kidName} re-confirmed.`
      );
    } else {
      setActionBanner(
        'Could not update booking status. Please refresh and try again.'
      );
    }
  };

  const renderBookingCard = (
    b: ActivityBookingRecord,
    keySuffix: string,
    dayInfo?: CalendarDayInfo
  ) => (
    <article
      key={`${b.id}-${keySuffix}`}
      className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex flex-col md:flex-row md:items-center justify-between gap-4"
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`px-2 py-0.5 rounded-md font-mono font-semibold text-[11px] ${
              b.status === 'Confirmed'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            {b.status}
          </span>
          <span className="font-mono font-semibold text-[var(--accent-teal)] inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            <span>{extractTimeRange(b.timingSlotLabel)}</span>
          </span>
          {dayInfo && (
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              · {dayInfo.shortDateLabel}
            </span>
          )}
          <span className="px-2 py-0.5 rounded-md bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-mono text-[11px] font-semibold">
            {b.seatsBooked} {b.seatsBooked === 1 ? 'seat' : 'seats'}
          </span>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            {b.bookingType}
          </span>
        </div>

        <h3 className="font-display text-base font-bold text-[var(--text-main)] flex flex-wrap items-center gap-2">
          <span>{b.offeringTitle || listing?.offering_title}</span>
          <span className="text-xs font-normal text-[var(--text-muted)]">
            ({b.categoryName})
          </span>
        </h3>

        {/* Kid & Parent Contact Details */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1 text-[var(--text-main)] font-semibold">
            <User className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
            <span>
              Child: {b.kidName}
              {b.kidAge ? ` (${b.kidAge} yrs)` : ''}
            </span>
          </span>
          {b.parentName && (
            <span>
              Parent:{' '}
              <strong className="font-semibold text-[var(--text-main)]">
                {b.parentName}
              </strong>
            </span>
          )}
          {b.parentPhone && (
            <a
              href={`tel:${b.parentPhone.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1 font-mono text-[var(--accent-teal)] hover:underline"
            >
              <Phone className="w-3 h-3" />
              <span>{b.parentPhone}</span>
            </a>
          )}
          {b.parentEmail && (
            <a
              href={`mailto:${b.parentEmail}`}
              className="inline-flex items-center gap-1 hover:underline"
            >
              <Mail className="w-3 h-3" />
              <span>{b.parentEmail}</span>
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]">
          {b.locationNote && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[var(--accent-teal)]" />
              <span>{b.locationNote}</span>
            </span>
          )}
          {b.bookedDate && (
            <span className="font-mono">Starts {formatDisplayDate(b.bookedDate)}</span>
          )}
        </div>

        {b.parentNotes && (
          <p className="text-xs text-[var(--text-main)] bg-white px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] mt-1">
            <strong className="font-semibold">Parent note:</strong>{' '}
            {b.parentNotes}
          </p>
        )}
      </div>

      <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
        <div className="text-left md:text-right">
          <p className="text-[11px] text-[var(--text-muted)]">Est. Fee</p>
          <p className="font-mono tabular-nums text-base font-bold text-[var(--text-main)]">
            {b.feeEstimateInr > 0
              ? `₹${b.feeEstimateInr.toLocaleString('en-IN')}`
              : 'On arrival'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {b.status === 'Confirmed' ? (
            <button
              type="button"
              disabled={updatingBookingId === b.id}
              onClick={() => handleToggleStatus(b, 'Cancelled')}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={updatingBookingId === b.id}
              onClick={() => handleToggleStatus(b, 'Confirmed')}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Re-confirm</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="gs-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1 inline-flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              <span>Activity Provider Dashboard · {session.email}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
              {session.businessName}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-2xl">
              Track parent &amp; child slot bookings by calendar date for the
              current week, monitor seat occupancy per batch, and keep your
              public listing up to date.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={refreshing}
              className="gs-btn-outline min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onOpenProviderAccount}
              className="gs-btn-primary min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Edit Activity &amp; Seats</span>
            </button>
          </div>
        </div>

        {/* Admin Notifications Inbox */}
        <AdminNotificationsBanner
          role="activity_provider"
          entityId={session.accountId}
          secondaryId={session.providerKey}
        />

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
              <span>Confirmed Bookings</span>
            </p>
            <p className="font-mono tabular-nums text-2xl font-bold text-[var(--text-main)] mt-1">
              {metrics.confirmedCount}
            </p>
          </div>
          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
              <span>Seats Remaining</span>
            </p>
            <p className="font-mono tabular-nums text-2xl font-bold text-[var(--accent-teal)] mt-1">
              {metrics.totalSeatsRemaining}
              {metrics.totalCapacity > 0 && (
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  {' '}
                  of {metrics.totalCapacity} ({metrics.totalSeatsBooked} booked)
                </span>
              )}
            </p>
          </div>
          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
              <span>Sessions This Week</span>
            </p>
            <p className="font-mono tabular-nums text-2xl font-bold text-[var(--text-main)] mt-1">
              {totalWeekSessions}
            </p>
          </div>
          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
              <IndianRupee className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
              <span>Estimated Booking Value</span>
            </p>
            <p className="font-mono tabular-nums text-2xl font-bold text-[var(--text-main)] mt-1">
              ₹{metrics.totalEstimateInr.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* Live Seat Availability per Configured Batch Slot */}
        {slotOccupancy.length > 0 && (
          <div className="gs-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-main)]">
                Live Batch Seat Capacity
              </h2>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                Updates automatically when parents book or you cancel a slot
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {slotOccupancy.map((slot) => {
                const pct = Math.min(
                  100,
                  Math.round((slot.seatsBooked / Math.max(1, slot.seatCapacity)) * 100)
                );
                return (
                  <div
                    key={slot.id}
                    className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-[var(--text-main)] truncate">
                        {slot.label}
                      </span>
                      <span
                        className={`text-[11px] font-mono font-semibold shrink-0 ${
                          slot.seatsRemaining === 0
                            ? 'text-rose-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {slot.seatsRemaining === 0
                          ? 'Full'
                          : `${slot.seatsRemaining} left`}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white border border-[var(--border-subtle)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent-teal)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-mono text-[var(--text-muted)]">
                      {slot.seatsBooked} / {slot.seatCapacity} seats booked ({pct}
                      %)
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {actionBanner && (
          <div className="p-3.5 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/30 text-xs sm:text-sm text-[var(--text-main)] flex items-center justify-between gap-3">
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

        {/* Current-Week Calendar Strip & Filters */}
        <div className="gs-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="w-5 h-5 text-[var(--accent-teal)] shrink-0" />
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
                  {weekOffset === 0
                    ? 'Current Week'
                    : weekOffset < 0
                      ? `${Math.abs(weekOffset)} Week${Math.abs(weekOffset) === 1 ? '' : 's'} Ago`
                      : `${weekOffset} Week${weekOffset === 1 ? '' : 's'} Ahead`}
                </p>
                <h2 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)]">
                  {weekRangeLabel}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleChangeWeek(weekOffset - 1)}
                className="gs-btn-outline min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev Week</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeWeek(0)}
                disabled={weekOffset === 0 && !selectedDateIso}
                className="gs-btn-outline min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => handleChangeWeek(weekOffset + 1)}
                className="gs-btn-outline min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Next Week</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 7-Day Calendar Strip */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {weekDays.map((day) => {
              const count =
                bookingsByCalendarDate.byDate[day.isoDate]?.length || 0;
              const isSelected = selectedDateIso === day.isoDate;
              return (
                <button
                  key={day.isoDate}
                  type="button"
                  onClick={() =>
                    setSelectedDateIso((prev) =>
                      prev === day.isoDate ? null : day.isoDate
                    )
                  }
                  className={`min-w-0 px-0.5 py-2 sm:p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                    isSelected
                      ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] shadow-xs'
                      : day.isToday
                        ? 'bg-[var(--accent-teal-soft)]/50 text-[var(--text-main)] border-[var(--accent-teal)]'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                  }`}
                >
                  <span
                    className={`text-[10px] font-mono uppercase ${
                      isSelected ? 'text-white/85' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {day.weekdayShort}
                  </span>
                  <span className="font-mono tabular-nums text-base sm:text-lg font-bold leading-tight">
                    {day.dayNumber}
                  </span>
                  <span
                    className={`text-[10px] font-mono ${
                      isSelected ? 'text-white/90' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {day.monthShort}
                  </span>
                  <span
                    aria-label={`${count} ${count === 1 ? 'booking' : 'bookings'}`}
                    className={`mt-1 text-[10px] font-mono font-semibold px-1 sm:px-1.5 py-0.5 rounded-md whitespace-nowrap ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : count > 0
                          ? 'bg-[var(--accent-teal)] text-white'
                          : 'bg-white/70 text-[var(--text-muted)]'
                    }`}
                  >
                    {count}
                    <span className="hidden sm:inline"> {count === 1 ? 'booking' : 'bookings'}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Secondary Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                {(['Confirmed', 'ALL', 'Cancelled'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      statusFilter === st
                        ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    {st === 'ALL' ? 'All Status' : st}
                  </button>
                ))}
              </div>

              {slotOptions.length > 0 && (
                <select
                  aria-label="Filter by timing slot"
                  value={selectedSlotFilter}
                  onChange={(e) => setSelectedSlotFilter(e.target.value)}
                  className="gs-input min-h-[36px] px-3 py-1 rounded-xl text-xs bg-white"
                >
                  <option value="ALL">All Timing Slots</option>
                  {slotOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedDateIso && (
              <button
                type="button"
                onClick={() => setSelectedDateIso(null)}
                className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
              >
                Show full week ({weekRangeLabel})
              </button>
            )}
          </div>
        </div>

        {/* Weekly Calendar Booking List */}
        {loading ? (
          <div className="gs-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
            Loading your activity bookings...
          </div>
        ) : bookings.length === 0 ? (
          <div className="gs-card rounded-2xl p-10 text-center space-y-3">
            <p className="font-display text-lg font-bold text-[var(--text-main)]">
              No parent bookings yet
            </p>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-md mx-auto">
              Once Mumbai parents book a slot for{' '}
              <strong>{session.businessName}</strong> from their Family
              Dashboard, each booking with child &amp; parent contact details
              will appear here by calendar date.
            </p>
            <button
              type="button"
              onClick={onOpenProviderAccount}
              className="gs-btn-primary min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Review My Activity Listing &amp; Slots
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleCalendarDays.map((day) => {
              const items = bookingsByCalendarDate.byDate[day.isoDate] || [];
              if (!selectedDateIso && items.length === 0) return null;
              return (
                <section
                  key={day.isoDate}
                  className="gs-card rounded-2xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)]">
                        {day.fullLabel}
                      </h3>
                      {day.isToday && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[var(--accent-teal)] text-white">
                          TODAY
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono text-[var(--text-muted)]">
                      {items.length}{' '}
                      {items.length === 1 ? 'booking' : 'bookings'} ·{' '}
                      {items.reduce((s, b) => s + (b.seatsBooked || 1), 0)} seat
                      {items.reduce((s, b) => s + (b.seatsBooked || 1), 0) === 1
                        ? ''
                        : 's'}
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-2">
                      No sessions scheduled on {day.fullLabel}.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {items.map((b) => renderBookingCard(b, day.isoDate, day))}
                    </div>
                  )}
                </section>
              );
            })}

            {!selectedDateIso &&
              totalWeekSessions === 0 &&
              bookingsByCalendarDate.unscheduled.length === 0 && (
                <div className="gs-card rounded-2xl p-6 text-center space-y-2.5">
                  <p className="font-display text-base font-bold text-[var(--text-main)]">
                    No bookings scheduled in {weekRangeLabel}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {bookingsByCalendarDate.otherWeeks.length > 0
                      ? `You have ${bookingsByCalendarDate.otherWeeks.length} booking${bookingsByCalendarDate.otherWeeks.length === 1 ? '' : 's'} scheduled in other weeks listed below.`
                      : 'Use Prev Week / Next Week above to inspect other dates, or clear your status/slot filter.'}
                  </p>
                  {bookingsByCalendarDate.otherWeeks[0]?.bookedDate && (
                    <button
                      type="button"
                      onClick={() =>
                        jumpToDateWeek(
                          bookingsByCalendarDate.otherWeeks[0].bookedDate!
                        )
                      }
                      className="gs-btn-primary min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Jump to week of{' '}
                      {formatDisplayDate(bookingsByCalendarDate.otherWeeks[0].bookedDate)}
                    </button>
                  )}
                </div>
              )}

            {bookingsByCalendarDate.otherWeeks.length > 0 && (
              <section className="gs-card rounded-2xl p-5 space-y-3 border border-[var(--accent-teal)]/30">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
                  <div>
                    <h3 className="font-display text-base font-bold text-[var(--text-main)]">
                      Upcoming &amp; Other-Week Bookings (
                      {bookingsByCalendarDate.otherWeeks.length})
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Bookings with a scheduled start date outside {weekRangeLabel}
                    </p>
                  </div>
                  {bookingsByCalendarDate.otherWeeks[0]?.bookedDate && (
                    <button
                      type="button"
                      onClick={() =>
                        jumpToDateWeek(
                          bookingsByCalendarDate.otherWeeks[0].bookedDate!
                        )
                      }
                      className="gs-btn-outline min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      View on Calendar
                    </button>
                  )}
                </div>
                <div className="space-y-3">
                  {bookingsByCalendarDate.otherWeeks.map((b) =>
                    renderBookingCard(b, `other-${b.bookedDate || 'na'}`)
                  )}
                </div>
              </section>
            )}

            {bookingsByCalendarDate.unscheduled.length > 0 && (
              <section className="gs-card rounded-2xl p-5 space-y-3">
                <h3 className="font-display text-base font-bold text-[var(--text-main)] pb-2 border-b border-[var(--border-subtle)]">
                  Flexible / Unscheduled Bookings (
                  {bookingsByCalendarDate.unscheduled.length})
                </h3>
                <div className="space-y-3">
                  {bookingsByCalendarDate.unscheduled.map((b) =>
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
