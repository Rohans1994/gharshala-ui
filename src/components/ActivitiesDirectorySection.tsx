import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Search,
  MapPin,
  Phone,
  Globe,
  Instagram,
  ChevronDown,
  ChevronUp,
  Bookmark,
  CheckCircle2,
  RotateCcw,
  Clock,
  X,
  AlertCircle,
  Calendar,
  CalendarCheck2,
  Ticket,
  Users,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORIES,
  ActivityBookingRecord,
  ActivityBookingType,
  ActivityCategorySlug,
  ActivityListing,
  ActivitySectionName,
  ActivitySlotOption,
  getEffectiveActivitySlots,
} from '../data/mumbaiActivitiesCatalog.ts';
import {
  createActivityBookingRecord,
  fetchActivitiesFromSupabase,
  fetchActivityBookingsForKid,
  fetchActivitySeatCounts,
} from '../lib/api/index.ts';
import { formatDisplayDate } from '../lib/displayText.ts';

interface ActivitiesDirectorySectionProps {
  kidId?: string;
  childName: string;
  childAge: number;
  familyPincode?: string;
  parentId?: string;
  parentName?: string;
  parentEmail?: string;
  parentPhone?: string;
}

const CategoryLineIcon: React.FC<{
  category: ActivityCategorySlug;
  color: string;
  className?: string;
}> = ({ category, color, className = 'w-7 h-7' }) => {
  const commonProps = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  };

  switch (category) {
    case 'art-drawing':
      return (
        <svg {...commonProps}>
          <path d="M12 2a10 10 0 0 0-1 19.95c1.5.15 2.5-.8 2.5-2.1 0-.65-.25-1.25-.6-1.7-.4-.5-.15-1.2.5-1.2h2.1A4.5 4.5 0 0 0 22 12.5C22 6.7 17.5 2 12 2Z" />
          <circle cx="8" cy="10" r="1" fill={color} />
          <circle cx="12" cy="7.5" r="1" fill={color} />
          <circle cx="16" cy="10" r="1" fill={color} />
        </svg>
      );
    case 'baking':
      return (
        <svg {...commonProps}>
          <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V20H6Z" />
          <line x1="6" y1="17" x2="18" y2="17" />
        </svg>
      );
    case 'carpentry':
      return (
        <svg {...commonProps}>
          <path d="m15 12-8.5 8.5c-.83.83-2.17.83-3 0a2.12 2.12 0 0 1 0-3L12 9" />
          <path d="M17.64 15 22 10.64" />
          <path d="m20.91 11.7-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91" />
        </svg>
      );
    case 'chess':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="6.5" r="2.75" />
          <path d="M9.5 11h5" />
          <path d="M10 11l-1.5 6.5h7L14 11" />
          <rect x="6.5" y="17.5" width="11" height="3" rx="1" />
        </svg>
      );
    case 'climbing':
      return (
        <svg {...commonProps}>
          <path d="m3 19 6.5-12 4.5 7 3-4.5L21 19Z" />
          <path d="m7.2 11.5 2.5 1.8 2.2-1.5" />
        </svg>
      );
    case 'cricket':
      return (
        <svg {...commonProps}>
          <path d="M15.5 3.5 20.5 8.5 11 18l-5-5Z" />
          <path d="m8.5 15.5-4 4" />
          <circle cx="17.5" cy="17.5" r="2.5" />
        </svg>
      );
    case 'dance':
      return (
        <svg {...commonProps}>
          <path d="M12 3l1.6 4.2L18 8.8l-4.4 1.6L12 14.6l-1.6-4.2L6 8.8l4.4-1.6Z" />
          <path d="M18.5 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7Z" />
          <path d="M5.5 16l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5Z" />
        </svg>
      );
    case 'football':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9.5" />
          <polygon points="12 7.5 16 10.4 14.5 15 9.5 15 8 10.4" />
          <line x1="12" y1="2.5" x2="12" y2="7.5" />
          <line x1="16" y1="10.4" x2="21" y2="9" />
          <line x1="14.5" y1="15" x2="17.8" y2="19.5" />
          <line x1="9.5" y1="15" x2="6.2" y2="19.5" />
          <line x1="8" y1="10.4" x2="3" y2="9" />
        </svg>
      );
    case 'gardening':
      return (
        <svg {...commonProps}>
          <path d="M7 20h10l1-5H6l1 5Z" />
          <path d="M12 15V7" />
          <path d="M12 11c0-3 2.5-5 6-5 0 3-2.5 5-6 5Z" />
          <path d="M12 13c0-3-2.5-5-6-5 0 3 2.5 5 6 5Z" />
        </svg>
      );
    case 'gymnastics':
      return (
        <svg {...commonProps}>
          <circle cx="14.5" cy="5" r="2" />
          <path d="M6 12.5 11.5 9l4.5 2.5 3.5-2" />
          <path d="m11.5 9-1.5 5.5-4 4" />
          <path d="m13 13 3.5 2.5-1 5" />
        </svg>
      );
    case 'karate':
      return (
        <svg {...commonProps}>
          <circle cx="13.5" cy="4.5" r="2" />
          <path d="m7 9 5.5 1 5-3" />
          <path d="M12.5 10 11 15l-4.5 5" />
          <path d="m11 15 7.5-2.5" />
        </svg>
      );
    case 'mma':
      return (
        <svg {...commonProps}>
          <path d="M12 3s6.5 2 8 3.5V12c0 4.8-3.4 8-8 9.5C7.4 20 4 16.8 4 12V6.5C5.5 5 12 3 12 3Z" />
        </svg>
      );
    case 'music':
      return (
        <svg {...commonProps}>
          <path d="M9 18V5l10-2v13" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="16.5" cy="16" r="2.5" />
        </svg>
      );
    case 'pottery':
      return (
        <svg {...commonProps}>
          <ellipse cx="12" cy="8" rx="7" ry="2.2" />
          <path d="M5 8c.3 5.5 2.5 9 4.5 10.5h5c2-1.5 4.2-5 4.5-10.5" />
          <path d="M8.5 18.5h7" />
        </svg>
      );
    case 'science':
      return (
        <svg {...commonProps}>
          <path d="M9.5 3h5" />
          <path d="M10.5 3v5.5L5.5 18a2 2 0 0 0 1.8 2.9h9.4a2 2 0 0 0 1.8-2.9l-5-9.5V3" />
          <path d="M7.5 15h9" />
        </svg>
      );
    case 'skating':
      return (
        <svg {...commonProps}>
          <path d="M7 4v9.5c0 1.1.9 2 2 2h9.5c.8 0 1.5-.7 1.5-1.5 0-1.2-1-2.2-2.2-2.2L13 11V4H7Z" />
          <circle cx="8.5" cy="19" r="1.75" />
          <circle cx="13" cy="19" r="1.75" />
          <circle cx="17.5" cy="19" r="1.75" />
        </svg>
      );
    case 'swimming':
      return (
        <svg {...commonProps}>
          <circle cx="15.5" cy="7" r="2" />
          <path d="m6 13.5 4.5-3 4 2.5 3.5-1" />
          <path d="M3 17.5c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0" />
        </svg>
      );
    case 'theatre':
      return (
        <svg {...commonProps}>
          <path d="M3 5c3-1.2 6-1.2 9 0v5.2c0 3-2 5.3-4.5 5.8C5 15.5 3 13.2 3 10.2V5Z" />
          <path d="M6 8.5h.01M9 8.5h.01" />
          <path d="M6 11.5c.8.8 2.2.8 3 0" />
          <path d="M12 8.5c3-1.2 6-1.2 9 0v5.2c0 3-2 5.3-4.5 5.8-2.5-.5-4.5-2.8-4.5-5.8V8.5Z" />
          <path d="M15 12h.01M18 12h.01" />
          <path d="M15 15.5c.8-.8 2.2-.8 3 0" />
        </svg>
      );
  }
};

function normalizeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes('://')
    ? ''
    : `https://${trimmed}`;
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeInstagramUrl(raw?: string | null): {
  href: string;
  label: string;
} | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    const safeHref = normalizeExternalUrl(trimmed);
    if (!safeHref) return null;
    const handle = trimmed.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/+$/, '');
    return { href: safeHref, label: `@${handle}` };
  }
  if (/^(www\.)?instagram\.com\//i.test(trimmed)) {
    const handle = trimmed.replace(/^(www\.)?instagram\.com\//i, '').replace(/\/+$/, '');
    const safeHref = normalizeExternalUrl(`https://${trimmed}`);
    if (!safeHref) return null;
    return { href: safeHref, label: `@${handle}` };
  }
  const cleanHandle = trimmed.replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanHandle) return null;
  return {
    href: `https://instagram.com/${cleanHandle}`,
    label: `@${cleanHandle}`,
  };
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNextDateForSlotDays(days: string | string[] | undefined): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (!days) return toLocalIsoDate(today);
  const rawList = Array.isArray(days) ? days : [days];
  const joined = rawList.join(' ').toLowerCase();
  if (!joined.trim()) return toLocalIsoDate(today);

  const jsDayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const matchedDays = new Set<string>();
  if (joined.includes('all days') || joined.includes('daily')) {
    jsDayNames.forEach((d) => matchedDays.add(d));
  } else if (joined.includes('mon-fri') || joined.includes('mon–fri') || joined.includes('weekday')) {
    ['mon', 'tue', 'wed', 'thu', 'fri'].forEach((d) => matchedDays.add(d));
  } else if (joined.includes('mon-sat') || joined.includes('mon–sat')) {
    ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'].forEach((d) => matchedDays.add(d));
  } else if (joined.includes('weekend')) {
    matchedDays.add('sat');
    matchedDays.add('sun');
  }
  for (const day of jsDayNames) {
    if (joined.includes(day)) matchedDays.add(day);
  }
  if (matchedDays.size === 0) return toLocalIsoDate(today);

  for (let offset = 0; offset < 14; offset += 1) {
    const candidate = new Date(today);
    candidate.setDate(today.getDate() + offset);
    const key = jsDayNames[candidate.getDay()];
    if (matchedDays.has(key)) {
      return toLocalIsoDate(candidate);
    }
  }
  return toLocalIsoDate(today);
}

function formatPriceUnitLabel(unit: string): string {
  switch (unit) {
    case 'per_course':
      return 'per course';
    case 'per_month':
      return 'per month';
    case 'per_quarter':
      return 'per quarter';
    case 'per_year':
      return 'per year';
    case 'per_session':
      return 'per session';
    case 'per_week':
      return 'per week';
    case 'one_time':
      return 'one-time';
    default:
      return '';
  }
}

function formatActivityPrice(item: ActivityListing): {
  primary: string;
  unitLabel: string;
} {
  const unitLabel = formatPriceUnitLabel(item.price_unit);
  if (item.price_note?.toLowerCase().trim() === 'free') {
    return { primary: 'Free', unitLabel };
  }
  if (item.price_min_inr !== null && item.price_max_inr !== null) {
    if (item.price_min_inr === item.price_max_inr) {
      return {
        primary: `₹${item.price_min_inr.toLocaleString('en-IN')}`,
        unitLabel,
      };
    }
    return {
      primary: `₹${item.price_min_inr.toLocaleString('en-IN')} – ₹${item.price_max_inr.toLocaleString('en-IN')}`,
      unitLabel,
    };
  }
  if (item.price_min_inr !== null) {
    return {
      primary: `From ₹${item.price_min_inr.toLocaleString('en-IN')}`,
      unitLabel,
    };
  }
  if (item.price_max_inr !== null) {
    return {
      primary: `Up to ₹${item.price_max_inr.toLocaleString('en-IN')}`,
      unitLabel,
    };
  }
  return { primary: 'Enquire for fees', unitLabel: '' };
}

function formatAgeRange(item: ActivityListing): string {
  if (item.age_min !== null && item.age_max !== null) {
    return `Ages ${item.age_min}–${item.age_max} yrs`;
  }
  if (item.age_min !== null) {
    return `Ages ${item.age_min}+ yrs`;
  }
  if (item.age_max !== null) {
    return `Up to ${item.age_max} yrs`;
  }
  return 'All ages / Check with provider';
}

function matchesScheduleWindow(
  item: ActivityListing,
  filter: 'ALL' | 'Weekend' | 'Weekday'
): boolean {
  if (filter === 'ALL') return true;
  const sched = (item.schedule || '').toLowerCase();
  if (!sched) return true; // Keep unspecified schedules visible rather than hiding 70% of listings
  if (filter === 'Weekend') {
    if (sched.includes('closed sun') && !sched.includes('sat')) return false;
    return (
      sched.includes('sat') ||
      sched.includes('sun') ||
      sched.includes('weekend') ||
      sched.includes('all days') ||
      sched.includes('daily') ||
      sched.includes('any day') ||
      sched.includes('mon-sat') ||
      sched.includes('once a week') ||
      !sched.includes('mon-fri')
    );
  }
  // Weekday
  if (sched === 'weekends') return false;
  return true;
}

function isChildAgeCompatible(item: ActivityListing, childAge: number): boolean {
  if (item.age_min === null && item.age_max === null) return true;
  if (item.age_min !== null && childAge < item.age_min) return false;
  if (item.age_max !== null && childAge > item.age_max) return false;
  return true;
}

export const ActivitiesDirectorySection: React.FC<
  ActivitiesDirectorySectionProps
> = ({
  kidId,
  childName,
  childAge,
  familyPincode,
  parentId,
  parentName,
  parentEmail,
  parentPhone,
}) => {
  const effectiveKidId = kidId || `kid-${childName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'primary'}`;
  const [activities, setActivities] = useState<ActivityListing[]>([]);
  const [loadingActivities, setLoadingActivities] = useState<boolean>(true);
  const [dataSource, setDataSource] = useState<'supabase' | 'local_fallback'>(
    'supabase'
  );
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [seatCounts, setSeatCounts] = useState<Record<string, number>>({});
  const [kidBookings, setKidBookings] = useState<ActivityBookingRecord[]>([]);
  const [bookingSuccessMessage, setBookingSuccessMessage] = useState<string | null>(
    null
  );

  // Interactive Booking Modal state
  const [bookingModalActivity, setBookingModalActivity] =
    useState<ActivityListing | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [bookedDate, setBookedDate] = useState<string>(toLocalIsoDate(new Date()));
  const [bookingType, setBookingType] =
    useState<ActivityBookingType>('Trial Session');
  // Selected provider fee option (listings that define fee options)
  const [selectedFeeId, setSelectedFeeId] = useState<string>('');
  const [seatsRequested, setSeatsRequested] = useState<number>(1);
  const [parentNotes, setParentNotes] = useState<string>('');
  const [submittingBooking, setSubmittingBooking] = useState<boolean>(false);
  const [bookingModalError, setBookingModalError] = useState<string | null>(null);

  const [selectedSection, setSelectedSection] = useState<
    'ALL' | ActivitySectionName
  >('ALL');
  const [selectedCategory, setSelectedCategory] = useState<
    'ALL' | ActivityCategorySlug
  >('ALL');
  const [scheduleFilter, setScheduleFilter] = useState<
    'ALL' | 'Weekend' | 'Weekday'
  >('ALL');
  const [onlyChildAgeFit, setOnlyChildAgeFit] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedCardIds, setExpandedCardIds] = useState<
    Record<string, boolean>
  >({});
  const [shortlistedIds, setShortlistedIds] = useState<Record<string, boolean>>(
    {}
  );

  // Fetch the latest directory (incl. newly added provider listings), seat counts and bookings
  // every time the Activities section is opened.
  useEffect(() => {
    let active = true;
    setLoadingActivities(true);
    Promise.all([
      fetchActivitiesFromSupabase(),
      fetchActivitySeatCounts(),
      fetchActivityBookingsForKid(effectiveKidId),
    ]).then(([actRes, counts, bookings]) => {
      if (!active) return;
      setActivities(actRes.items);
      setDataSource(actRes.source);
      setFetchError(actRes.errorMessage || null);
      setSeatCounts(counts);
      setKidBookings(bookings);
      setLoadingActivities(false);
    });
    return () => {
      active = false;
    };
  }, [effectiveKidId]);

  const getSlotBookedCount = (
    item: ActivityListing,
    slot: ActivitySlotOption
  ): number => {
    const normLabel = (slot.label || '').trim().toLowerCase();
    const candidates = [
      seatCounts[`${item.id}::${slot.id}`] || 0,
      item.provider_key ? seatCounts[`${item.provider_key}::${slot.id}`] || 0 : 0,
      normLabel ? seatCounts[`${item.id}::label::${normLabel}`] || 0 : 0,
      item.provider_key && normLabel
        ? seatCounts[`${item.provider_key}::label::${normLabel}`] || 0
        : 0,
    ];
    return Math.max(...candidates);
  };

  const getSlotRemainingSeats = (
    item: ActivityListing,
    slot: ActivitySlotOption
  ): number => {
    const cap = Math.max(1, slot.seatCapacity || item.total_seats || 12);
    const taken = getSlotBookedCount(item, slot);
    return Math.max(0, cap - taken);
  };

  const openBookingModal = (item: ActivityListing) => {
    const slots = getEffectiveActivitySlots(item);
    const firstAvailable =
      slots.find((s) => getSlotRemainingSeats(item, s) > 0) || slots[0];
    setBookingModalActivity(item);
    setSelectedSlotId(firstAvailable?.id || '');
    setBookedDate(
      firstAvailable
        ? getNextDateForSlotDays(firstAvailable.days)
        : toLocalIsoDate(new Date())
    );
    const firstFee = item.fee_structures?.[0];
    setSelectedFeeId(firstFee?.id || '');
    setBookingType(
      firstFee
        ? firstFee.label
        : item.trial_available !== false
        ? 'Trial Session'
        : item.section === 'Workshop'
        ? 'Workshop Seat'
        : 'Monthly Enrollment'
    );
    setSeatsRequested(1);
    setParentNotes('');
    setBookingModalError(null);
  };

  const handleSlotChange = (nextSlotId: string) => {
    setSelectedSlotId(nextSlotId);
    setBookingModalError(null);
    if (!bookingModalActivity) return;
    const slots = getEffectiveActivitySlots(bookingModalActivity);
    const chosen = slots.find((s) => s.id === nextSlotId);
    if (chosen) {
      setBookedDate(getNextDateForSlotDays(chosen.days));
      const rem = getSlotRemainingSeats(bookingModalActivity, chosen);
      if (seatsRequested > rem && rem > 0) {
        setSeatsRequested(rem);
      }
    }
  };

  const handleConfirmActivityBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingModalActivity) return;
    const slots = getEffectiveActivitySlots(bookingModalActivity);
    const chosenSlot = slots.find((s) => s.id === selectedSlotId);
    if (!chosenSlot) {
      setBookingModalError('Please choose an available timing slot.');
      return;
    }
    const remaining = getSlotRemainingSeats(bookingModalActivity, chosenSlot);
    if (remaining < seatsRequested) {
      setBookingModalError(
        remaining === 0
          ? 'This timing slot is currently full. Please select another slot.'
          : `Only ${remaining} seat(s) remaining in this slot.`
      );
      return;
    }

    const feeOptions = bookingModalActivity.fee_structures || [];
    const chosenFee = feeOptions.find((f) => f.id === selectedFeeId);
    if (feeOptions.length > 0 && !chosenFee) {
      setBookingModalError('Please choose a booking type.');
      return;
    }

    setSubmittingBooking(true);
    setBookingModalError(null);
    const unitFee = chosenFee
      ? chosenFee.amountInr
      : bookingModalActivity.price_min_inr ??
        bookingModalActivity.price_max_inr ??
        0;
    const res = await createActivityBookingRecord({
      activity: bookingModalActivity,
      slot: chosenSlot,
      kidId: effectiveKidId,
      kidName: childName,
      kidAge: childAge,
      parentId,
      parentName,
      parentEmail,
      parentPhone,
      bookedDate,
      seatsBooked: seatsRequested,
      bookingType: chosenFee ? chosenFee.label : bookingType,
      feeStructureId: chosenFee?.id,
      feeEstimateInr: unitFee * seatsRequested,
      parentNotes,
    });
    setSubmittingBooking(false);

    if (res.error || !res.booking) {
      setBookingModalError(
        res.error || 'Could not complete your booking. Please try again.'
      );
      return;
    }

    const updatedRemainingForSlot = Math.max(
      0,
      remaining - res.booking.seatsBooked
    );

    // Immediately reflect the decreased remaining seats in local UI state,
    // then refresh authoritative counts & bookings from Supabase.
    setSeatCounts((prev) => {
      const next = { ...prev };
      const bookedNow = res.booking!.seatsBooked || 1;
      const actKey = `${bookingModalActivity.id}::${chosenSlot.id}`;
      next[actKey] = (next[actKey] || 0) + bookedNow;
      if (
        bookingModalActivity.provider_key &&
        bookingModalActivity.provider_key !== bookingModalActivity.id
      ) {
        const provKey = `${bookingModalActivity.provider_key}::${chosenSlot.id}`;
        next[provKey] = (next[provKey] || 0) + bookedNow;
      }
      const normLabel = chosenSlot.label.trim().toLowerCase();
      if (normLabel) {
        const lblKey = `${bookingModalActivity.id}::label::${normLabel}`;
        next[lblKey] = (next[lblKey] || 0) + bookedNow;
      }
      return next;
    });
    setKidBookings((prev) => [
      res.booking!,
      ...prev.filter((b) => b.id !== res.booking!.id),
    ]);

    const [freshCounts, freshBookings] = await Promise.all([
      fetchActivitySeatCounts(),
      fetchActivityBookingsForKid(effectiveKidId),
    ]);
    setSeatCounts(freshCounts);
    setKidBookings(freshBookings);
    setBookingSuccessMessage(
      `Booked ${res.booking.seatsBooked} seat${res.booking.seatsBooked === 1 ? '' : 's'} at ${bookingModalActivity.provider_name} (${chosenSlot.label}) for ${childName}. Remaining seats in this slot: ${updatedRemainingForSlot}. The provider has been notified.`
    );
    setBookingModalActivity(null);
  };

  const sectionsList: ('ALL' | ActivitySectionName)[] = [
    'ALL',
    'Class',
    'Workshop',
  ];

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of activities) {
      if (selectedSection !== 'ALL' && item.section !== selectedSection) {
        continue;
      }
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [activities, selectedSection]);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activities.filter((item) => {
      if (selectedSection !== 'ALL' && item.section !== selectedSection) {
        return false;
      }
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) {
        return false;
      }
      if (!matchesScheduleWindow(item, scheduleFilter)) {
        return false;
      }
      if (onlyChildAgeFit && !isChildAgeCompatible(item, childAge)) {
        return false;
      }
      if (q) {
        const haystack = [
          item.provider_name,
          item.offering_title,
          item.specialities,
          item.category_name,
          item.section,
          item.area,
          item.pincode,
          item.city,
          item.address || '',
          item.schedule || '',
          item.price_note || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    activities,
    selectedSection,
    selectedCategory,
    scheduleFilter,
    onlyChildAgeFit,
    searchQuery,
    childAge,
  ]);

  const shortlistedItems = useMemo(
    () => activities.filter((item) => shortlistedIds[item.id]),
    [activities, shortlistedIds]
  );

  const toggleExpand = (id: string) => {
    setExpandedCardIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleShortlist = (id: string) => {
    setShortlistedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetAllFilters = () => {
    setSelectedSection('ALL');
    setSelectedCategory('ALL');
    setScheduleFilter('ALL');
    setOnlyChildAgeFit(false);
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      {/* Main Header & Visual 6x3 Category Browser */}
      <div className="gs-card rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
          <div>
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
              Weekday &amp; Weekend Enrichment Directory · Mumbai &amp; MMR
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
              Activities for {childName}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-3xl">
              Verified Mumbai classes and weekend workshops for your child.
              Browse by category, search by locality or PIN code, save a
              shortlist, and view full details.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-[var(--text-muted)]">
              <span>{ACTIVITY_CATEGORIES.length} Categories</span>
              <span aria-hidden="true">·</span>
              <span>{activities.length} Offerings</span>
              {familyPincode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--accent-teal)] font-semibold">
                    Home PIN: {familyPincode}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Load error banner (raw error text is intentionally not shown to parents) */}
        {fetchError && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 flex items-center justify-between gap-3 text-xs sm:text-sm text-amber-900">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>We couldn't load the latest activities. Showing saved listings for now.</span>
            </div>
            <button
              type="button"
              onClick={() => setFetchError(null)}
              aria-label="Dismiss error"
              className="text-amber-700 hover:text-amber-900 cursor-pointer p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Section Filter Tabs (Class vs Workshop from CSV) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            {sectionsList.map((sec) => {
              const isActive = selectedSection === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSelectedSection(sec)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  {sec === 'ALL' ? 'All Sections (Classes & Workshops)' : `${sec}es`.replace('Workshopes', 'Workshops')}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              {loadingActivities
                ? 'Loading activities…'
                : dataSource === 'supabase'
                ? ''
                : 'Showing saved listings'}
            </span>
            {selectedCategory !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className="text-xs font-mono font-semibold text-[var(--accent-teal)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Show all {ACTIVITY_CATEGORIES.length} categories
              </button>
            )}
          </div>
        </div>

        {/* 6x3 Visual Pastel Category Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {ACTIVITY_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.category;
            const count = categoryCounts[cat.category] || 0;
            return (
              <button
                key={cat.category}
                type="button"
                onClick={() =>
                  setSelectedCategory(isSelected ? 'ALL' : cat.category)
                }
                style={{
                  background: `linear-gradient(135deg, ${cat.gradientFrom} 0%, ${cat.gradientTo} 100%)`,
                }}
                className={`group relative overflow-hidden rounded-xl p-4 min-h-[112px] flex flex-col items-center justify-center text-center transition-all cursor-pointer border ${
                  isSelected
                    ? 'ring-2 ring-[var(--accent-teal)] ring-offset-2 border-transparent shadow-sm'
                    : 'border-black/5 hover:-translate-y-0.5 hover:shadow-xs'
                }`}
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: cat.blobTint }}
                  className="pointer-events-none absolute -top-5 -right-5 w-16 h-16 rounded-full transition-transform duration-200 group-hover:scale-110"
                />
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: cat.blobTint }}
                  className="pointer-events-none absolute -bottom-6 -left-6 w-16 h-16 rounded-full transition-transform duration-200 group-hover:scale-110"
                />

                <div className="relative z-10 flex flex-col items-center">
                  <CategoryLineIcon
                    category={cat.category}
                    color={cat.accentHex}
                    className="w-7 h-7 mb-2.5"
                  />
                  <span
                    style={{ color: cat.accentHex }}
                    className="text-xs sm:text-[13px] font-bold tracking-tight leading-snug"
                  >
                    {cat.category_name}
                  </span>
                  <span
                    style={{ color: cat.accentHex }}
                    className="text-[10px] font-mono opacity-75 mt-0.5 tabular-nums"
                  >
                    {count} {count === 1 ? 'listing' : 'listings'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Search + Schedule + Child Age Fit Filter Controls */}
        <div className="pt-2 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search provider, speciality, area, or PIN (e.g. Bandra, 400050)..."
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-teal)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Weekend / Weekday Filter */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'ALL', label: 'All Days' },
                  { id: 'Weekend', label: 'Weekend' },
                  { id: 'Weekday', label: 'Weekday' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScheduleFilter(opt.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scheduleFilter === opt.id
                      ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Child Age Fit Toggle */}
            <button
              type="button"
              onClick={() => setOnlyChildAgeFit((prev) => !prev)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlyChildAgeFit
                  ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
              }`}
            >
              Fits {childName} (Age {childAge} yrs)
            </button>
          </div>
        </div>
      </div>

      {/* Booking Success Notice */}
      {bookingSuccessMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-start justify-between gap-3 text-xs sm:text-sm text-emerald-900">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>{bookingSuccessMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setBookingSuccessMessage(null)}
            aria-label="Dismiss booking confirmation"
            className="text-emerald-700 hover:text-emerald-950 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Confirmed Activity Bookings for Child */}
      {kidBookings.length > 0 && (
        <div className="gs-card rounded-2xl p-5 border border-[var(--accent-teal)]/35 bg-[var(--bg-surface)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)]">
              <CalendarCheck2 className="w-4 h-4" />
              <span>
                Activity Slot Bookings for {childName} ({kidBookings.length})
              </span>
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              Shared with the provider
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {kidBookings.slice(0, 6).map((bk) => (
              <div
                key={bk.id}
                className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex flex-col gap-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-main)] truncate">
                    {bk.offeringTitle}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                      bk.status === 'Cancelled'
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    }`}
                  >
                    {bk.status}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--accent-teal)] font-semibold">
                  {bk.providerName} · {bk.bookingType}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)] font-mono">
                  <span>{bk.timingSlotLabel}</span>
                  {bk.bookedDate && <span>Starts {formatDisplayDate(bk.bookedDate)}</span>}
                  <span>
                    {bk.seatsBooked} seat{bk.seatsBooked === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Shortlist Strip */}
      {shortlistedItems.length > 0 && (
        <div className="gs-card rounded-2xl p-5 border border-[var(--accent-teal)]/30 bg-[var(--accent-teal-soft)]/25 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)]">
              <Bookmark className="w-4 h-4" />
              <span>
                Shortlisted Activities for {childName} ({shortlistedItems.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShortlistedIds({})}
              className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
            >
              Clear Shortlist
            </button>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            {shortlistedItems.map((item) => (
              <div
                key={`saved-${item.id}`}
                className="px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center gap-2"
              >
                <span className="font-semibold text-[var(--text-main)]">
                  {item.provider_name}
                </span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="font-mono text-[var(--accent-teal)]">
                  {item.area}
                  {item.phone ? ` (${item.phone})` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Listings Header Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-xs sm:text-sm font-semibold text-[var(--text-main)]">
          Showing{' '}
          <span className="font-mono tabular-nums text-[var(--accent-teal)]">
            {filteredActivities.length}
          </span>{' '}
          available activit{filteredActivities.length === 1 ? 'y' : 'ies'}
          {selectedCategory !== 'ALL' &&
            ` in ${
              ACTIVITY_CATEGORIES.find((c) => c.category === selectedCategory)
                ?.category_name
            }`}
        </p>
        {(selectedSection !== 'ALL' ||
          selectedCategory !== 'ALL' ||
          scheduleFilter !== 'ALL' ||
          onlyChildAgeFit ||
          searchQuery.trim() !== '') && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset all filters</span>
          </button>
        )}
      </div>

      {/* Loading Skeleton, Empty State, or Activity Provider Cards */}
      {loadingActivities ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((skeletonIdx) => (
            <div
              key={skeletonIdx}
              className="gs-card rounded-2xl p-6 space-y-4 animate-pulse"
            >
              <div className="h-12 rounded-xl bg-[var(--bg-canvas)]" />
              <div className="h-5 w-2/3 rounded bg-[var(--bg-canvas)]" />
              <div className="h-4 w-full rounded bg-[var(--bg-canvas)]" />
              <div className="h-10 rounded-xl bg-[var(--bg-canvas)]" />
            </div>
          ))}
        </div>
      ) : filteredActivities.length === 0 ? (
        <div className="gs-card rounded-2xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-bold text-[var(--text-main)]">
            No activities match your current filters
          </p>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-md mx-auto">
            Try clearing the search query or adjusting your category, day, or
            age filters.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={resetAllFilters}
              className="gs-btn-primary min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Show All {activities.length} Activities
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredActivities.map((item) => {
            const catMeta =
              ACTIVITY_CATEGORIES.find((c) => c.category === item.category) ||
              ACTIVITY_CATEGORIES[0];
            const isExpanded = Boolean(expandedCardIds[item.id]);
            const isShortlisted = Boolean(shortlistedIds[item.id]);
            const hasExplicitAgeBounds =
              item.age_min !== null || item.age_max !== null;
            const isAgeMatch =
              hasExplicitAgeBounds && isChildAgeCompatible(item, childAge);
            const priceFmt = formatActivityPrice(item);
            const websiteHref = normalizeExternalUrl(item.website);
            const instagramLink = normalizeInstagramUrl(item.instagram);
            const slots = getEffectiveActivitySlots(item);
            const totalCapacity = slots.reduce(
              (sum, s) => sum + Math.max(1, s.seatCapacity || item.total_seats || 12),
              0
            );
            const totalRemaining = slots.reduce(
              (sum, s) => sum + getSlotRemainingSeats(item, s),
              0
            );
            const canBook = item.booking_enabled !== false && totalRemaining > 0;

            return (
              <article
                key={item.id}
                className="gs-card rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col justify-between"
              >
                <div>
                  {/* Pastel Header Strip matching Category Tile Design */}
                  <div
                    style={{
                      background: `linear-gradient(135deg, ${catMeta.gradientFrom} 0%, ${catMeta.gradientTo} 100%)`,
                    }}
                    className="relative overflow-hidden px-5 py-4 border-b border-black/5 flex items-center justify-between gap-4"
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: catMeta.blobTint }}
                      className="pointer-events-none absolute -top-6 -right-6 w-20 h-20 rounded-full"
                    />
                    <div className="relative z-10 flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white/75 flex items-center justify-center shrink-0 border border-black/5">
                        <CategoryLineIcon
                          category={item.category}
                          color={catMeta.accentHex}
                          className="w-5 h-5"
                        />
                      </div>
                      <div className="min-w-0">
                        <p
                          style={{ color: catMeta.accentHex }}
                          className="text-xs font-mono font-bold truncate"
                        >
                          {item.section} · {item.category_name}
                          {item.delivery_format ? ` · ${item.delivery_format}` : ''}
                        </p>
                        <p
                          style={{ color: catMeta.accentHex }}
                          className="text-[11px] font-medium opacity-85 flex items-center gap-1.5 mt-0.5 truncate"
                        >
                          <Clock className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {item.schedule || 'Schedule on request'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums shrink-0">
                            {formatAgeRange(item)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleShortlist(item.id)}
                      aria-label={
                        isShortlisted
                          ? `Remove ${item.offering_title} from shortlist`
                          : `Save ${item.offering_title} to shortlist`
                      }
                      className={`relative z-10 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                        isShortlisted
                          ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                          : 'bg-white/85 text-[var(--text-main)] border-black/10 hover:bg-white'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{isShortlisted ? 'Saved' : 'Save'}</span>
                    </button>
                  </div>

                  {/* Card Main Content */}
                  <div className="p-5 space-y-3.5">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] mb-1">
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[var(--accent-teal)]">
                            {item.provider_name}
                          </span>
                          {item.verification_status === 'verified' ? (
                            <span
                              title="Identity verified by GharShalaHub Admin"
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700"
                            >
                              <BadgeCheck className="w-4 h-4 fill-emerald-600 text-white shrink-0" />
                              <span>Verified</span>
                            </span>
                          ) : (
                            <span
                              title="Identity not yet verified by GharShalaHub Admin"
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-700"
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>Not Verified</span>
                            </span>
                          )}
                        </span>
                        {isAgeMatch && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Fits {childName}</span>
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)] leading-snug">
                        {item.offering_title}
                      </h3>
                      {item.specialities && (
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
                          <strong className="font-medium text-[var(--text-main)]">
                            Specialities:
                          </strong>{' '}
                          {item.specialities.split(';').join(', ')}
                        </p>
                      )}
                    </div>

                    {/* Key Location + Fee Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--border-subtle)] text-xs">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-[var(--text-main)]">
                            {item.area}, {item.city}
                          </p>
                          <p className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                            PIN {item.pincode}
                          </p>
                        </div>
                      </div>

                      <div className="sm:text-right">
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Approximate Fee
                        </p>
                        <p className="font-mono tabular-nums font-bold text-sm text-[var(--accent-teal)]">
                          {priceFmt.primary}{' '}
                          {priceFmt.unitLabel && (
                            <span className="text-xs font-normal text-[var(--text-muted)]">
                              {priceFmt.unitLabel}
                            </span>
                          )}
                        </p>
                        {item.price_note && (
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            {item.price_note}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Live Seats & Bookable Slots Strip */}
                    <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2.5">
                      <div className="min-w-0 space-y-0.5 text-xs">
                        <p className="inline-flex flex-wrap items-center gap-1.5 font-semibold text-[var(--text-main)]">
                          <Users className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
                          <span
                            className={`font-mono tabular-nums ${
                              totalRemaining === 0
                                ? 'text-rose-700'
                                : 'text-[var(--accent-teal)]'
                            }`}
                          >
                            {totalRemaining} remaining
                          </span>
                          <span className="font-mono tabular-nums text-[var(--text-muted)] font-normal">
                            of {totalCapacity} total seats
                            {totalCapacity - totalRemaining > 0
                              ? ` (${totalCapacity - totalRemaining} booked)`
                              : ''}
                          </span>
                        </p>
                        {item.trial_available !== false && (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Trial available
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => openBookingModal(item)}
                        disabled={!canBook}
                        className="gs-btn-primary min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Ticket className="w-3.5 h-3.5" />
                        <span>
                          {item.booking_enabled === false
                            ? 'Enquire Only'
                            : totalRemaining === 0
                            ? 'Batch Full'
                            : 'Book Activity'}
                        </span>
                      </button>
                    </div>

                    {/* Direct Contact Actions + View Details */}
                    <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-3">
                        {item.phone ? (
                          <a
                            href={`tel:${item.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[var(--text-main)] hover:text-[var(--accent-teal)]"
                          >
                            <Phone className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                            <span>{item.phone}</span>
                          </a>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            Phone not listed
                          </span>
                        )}
                        {websiteHref && (
                          <a
                            href={websiteHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[var(--accent-teal)] hover:underline"
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span>Website</span>
                          </a>
                        )}
                        {instagramLink && (
                          <a
                            href={instagramLink.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[var(--text-muted)] hover:text-[var(--accent-teal)]"
                          >
                            <Instagram className="w-3.5 h-3.5" />
                            <span>{instagramLink.label}</span>
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleExpand(item.id)}
                          className="inline-flex items-center gap-1 font-semibold text-[var(--accent-teal)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>
                            {isExpanded ? 'Hide' : 'Details'}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expandable Full Schema Details Drawer */}
                    {isExpanded && (
                      <dl className="mt-2 pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs bg-[var(--bg-canvas)]/70 p-3.5 rounded-xl">
                        <div className="sm:col-span-2">
                          <dt className="text-[11px] font-mono text-[var(--text-muted)]">
                            Full Address
                          </dt>
                          <dd className="text-[var(--text-main)] font-medium mt-0.5">
                            {item.address || 'Address not listed — check website/phone'}
                          </dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="text-[11px] font-mono text-[var(--text-muted)]">
                            Available Batches &amp; Seat Capacity
                          </dt>
                          <dd className="text-[var(--text-main)] mt-1 space-y-1">
                            {slots.map((slot) => {
                              const rem = getSlotRemainingSeats(item, slot);
                              const cap = Math.max(
                                1,
                                slot.seatCapacity || item.total_seats || 12
                              );
                              return (
                                <div
                                  key={slot.id}
                                  className="flex items-center justify-between gap-2 text-[11px] font-mono bg-[var(--bg-surface)] px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)]"
                                >
                                  <span>{slot.label}</span>
                                  <span
                                    className={
                                      rem === 0
                                        ? 'text-red-700 font-semibold'
                                        : 'text-[var(--accent-teal)] font-semibold'
                                    }
                                  >
                                    {rem} / {cap} seats remaining
                                  </span>
                                </div>
                              );
                            })}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-mono text-[var(--text-muted)]">
                            Category &amp; Section
                          </dt>
                          <dd className="text-[var(--text-main)]">
                            {item.section} · {item.category_name}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-mono text-[var(--text-muted)]">
                            PIN Code &amp; Format
                          </dt>
                          <dd className="font-mono tabular-nums text-[var(--text-main)]">
                            {item.pincode} · {item.delivery_format || 'In-Person'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-mono text-[var(--text-muted)]">
                            Schedule
                          </dt>
                          <dd className="text-[var(--text-main)]">
                            {item.schedule || 'Not specified'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-mono text-[var(--text-muted)]">
                            Phone Numbers
                          </dt>
                          <dd className="font-mono tabular-nums text-[var(--text-main)]">
                            {item.phone || 'Not listed'}
                            {item.phone_alt ? ` / ${item.phone_alt}` : ''}
                          </dd>
                        </div>
                      </dl>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Book Activity Slot Modal */}
      {bookingModalActivity && (() => {
        const modalSlots = getEffectiveActivitySlots(bookingModalActivity);
        const chosenSlot =
          modalSlots.find((s) => s.id === selectedSlotId) || modalSlots[0];
        const remainingSeats = chosenSlot
          ? getSlotRemainingSeats(bookingModalActivity, chosenSlot)
          : 0;
        const maxSelectableSeats = Math.max(1, Math.min(4, remainingSeats));
        const priceFmt = formatActivityPrice(bookingModalActivity);
        const modalFeeOptions = bookingModalActivity.fee_structures || [];
        const chosenFee = modalFeeOptions.find((f) => f.id === selectedFeeId);
        const unitFee = chosenFee
          ? chosenFee.amountInr
          : bookingModalActivity.price_min_inr ??
            bookingModalActivity.price_max_inr ??
            0;
        const bookingTypeOptions: ActivityBookingType[] = [
          ...(bookingModalActivity.trial_available !== false
            ? (['Trial Session'] as ActivityBookingType[])
            : []),
          'Single Session',
          'Monthly Enrollment',
          'Workshop Seat',
        ];

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Book activity slot at ${bookingModalActivity.provider_name}`}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          >
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden my-auto">
              <div className="px-6 py-4 bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono font-semibold text-[var(--accent-teal)]">
                    {bookingModalActivity.section} · {bookingModalActivity.category_name}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[var(--text-main)] truncate">
                    {bookingModalActivity.offering_title}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {bookingModalActivity.provider_name} · {bookingModalActivity.area},{' '}
                    {bookingModalActivity.city} ({bookingModalActivity.pincode})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBookingModalActivity(null)}
                  aria-label="Close booking dialog"
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmActivityBooking} className="p-6 space-y-4">
                {bookingModalError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{bookingModalError}</span>
                  </div>
                )}

                {/* Timing Slot Dropdown */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="activity-booking-slot"
                    className="block text-xs font-semibold text-[var(--text-main)]"
                  >
                    Select Timing Slot *
                  </label>
                  <select
                    id="activity-booking-slot"
                    value={selectedSlotId}
                    onChange={(e) => handleSlotChange(e.target.value)}
                    required
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                  >
                    {modalSlots.map((slot) => {
                      const rem = getSlotRemainingSeats(bookingModalActivity, slot);
                      const cap = Math.max(
                        1,
                        slot.seatCapacity || bookingModalActivity.total_seats || 12
                      );
                      return (
                        <option
                          key={slot.id}
                          value={slot.id}
                          disabled={rem === 0}
                        >
                          {slot.label} —{' '}
                          {rem === 0
                            ? 'Full (0 seats remaining)'
                            : `${rem} of ${cap} seats remaining`}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Preferred Date & Seats Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="activity-booking-date"
                      className="block text-xs font-semibold text-[var(--text-main)]"
                    >
                      Preferred Start Date *
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="activity-booking-date"
                        type="date"
                        min={toLocalIsoDate(new Date())}
                        value={bookedDate}
                        onChange={(e) => setBookedDate(e.target.value)}
                        required
                        className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="activity-booking-seats"
                      className="block text-xs font-semibold text-[var(--text-main)]"
                    >
                      Seats to Reserve *
                    </label>
                    <select
                      id="activity-booking-seats"
                      value={seatsRequested}
                      onChange={(e) => setSeatsRequested(Number(e.target.value))}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                    >
                      {Array.from({ length: maxSelectableSeats }, (_, i) => i + 1).map(
                        (num) => (
                          <option key={num} value={num}>
                            {num} seat{num === 1 ? '' : 's'}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                {/* Booking Type */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="activity-booking-type"
                    className="block text-xs font-semibold text-[var(--text-main)]"
                  >
                    Booking Type
                  </label>
                  {modalFeeOptions.length > 0 ? (
                    <select
                      id="activity-booking-type"
                      value={selectedFeeId}
                      onChange={(e) => {
                        const next = modalFeeOptions.find((f) => f.id === e.target.value);
                        setSelectedFeeId(e.target.value);
                        if (next) setBookingType(next.label);
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                    >
                      {modalFeeOptions.map((fee) => (
                        <option key={fee.id} value={fee.id}>
                          {fee.label} — ₹{fee.amountInr.toLocaleString('en-IN')}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      id="activity-booking-type"
                      value={bookingType}
                      onChange={(e) =>
                        setBookingType(e.target.value as ActivityBookingType)
                      }
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                    >
                      {bookingTypeOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Notes for Provider */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="activity-booking-notes"
                    className="block text-xs font-semibold text-[var(--text-main)]"
                  >
                    Notes for Provider (Optional)
                  </label>
                  <textarea
                    id="activity-booking-notes"
                    rows={2}
                    value={parentNotes}
                    onChange={(e) => setParentNotes(e.target.value)}
                    placeholder="Beginner level, allergies, equipment needed, or pickup instructions..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-teal)]"
                  />
                </div>

                {/* Parent & Kid Summary Sent to Provider */}
                <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-main)]">
                      Child: {childName} (Age {childAge} yrs)
                    </span>
                    <span className="font-mono font-bold text-[var(--accent-teal)]">
                      {unitFee > 0
                        ? `₹${(unitFee * seatsRequested).toLocaleString('en-IN')}`
                        : priceFmt.primary}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Parent shared with provider:{' '}
                    <strong className="text-[var(--text-main)]">
                      {parentName || 'You'}
                    </strong>
                    {parentPhone ? ` · ${parentPhone}` : ''}
                    {parentEmail ? ` · ${parentEmail}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setBookingModalActivity(null)}
                    className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingBooking || remainingSeats === 0}
                    className="gs-btn-primary min-h-[42px] px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Ticket className="w-4 h-4" />
                    <span>
                      {submittingBooking ? 'Confirming...' : 'Confirm Slot Booking'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
