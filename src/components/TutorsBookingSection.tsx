import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  GraduationCap,
  Laptop,
  MapPin,
  RotateCcw,
  Search,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { CatalogStageCode } from '../data/niosSubjectProjectsCatalog.ts';
import {
  MUMBAI_TUTORS_CATALOG,
  TUTOR_LEVEL_LABELS,
  TutorBookingPlan,
  TutorBookingRecord,
  TutorProfile,
  TutorTimingBucket,
} from '../data/mumbaiTutorsCatalog.ts';
import {
  createTutorBookingRecord,
  deleteTutorBookingRecord,
  fetchTutorBookingsForKid,
  fetchTutorsDirectory,
  getErrorMessage,
  updateTutorBookingRecord,
} from '../lib/api/index.ts';

interface TutorsBookingSectionProps {
  kidId: string;
  childName: string;
  parentId?: string;
  activeStageCode: CatalogStageCode;
  activeStageLabel: string;
  selectedKidSubjects?: string[];
  familyPincode?: string;
  familyLocality?: string;
}

const ALL_TIMING_BUCKETS: { id: 'ALL' | TutorTimingBucket; label: string }[] = [
  { id: 'ALL', label: 'Any Timing' },
  { id: 'Morning', label: 'Morning (7–11 AM)' },
  { id: 'Afternoon', label: 'Afternoon (12–4 PM)' },
  { id: 'Evening', label: 'Evening (4–8 PM)' },
  { id: 'Weekend', label: 'Weekends (Sat–Sun)' },
];

const DELIVERY_MODE_FILTERS: {
  id: 'ALL' | 'Online' | 'Offline';
  label: string;
}[] = [
  { id: 'ALL', label: 'All Modes' },
  { id: 'Online', label: 'Online (1-on-1 Live)' },
  { id: 'Offline', label: 'Offline (Mumbai Home / Centre)' },
];

const BOOKING_PLANS: TutorBookingPlan[] = [
  'Trial Session (60 min)',
  'Weekly Recurring (2x / wk)',
  'Monthly Recurring (8x / month)',
];

const WEEKDAY_OPTIONS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const STRUCTURED_TIME_RANGES: { value: string; bucket: TutorTimingBucket }[] = [
  { value: '07:00 – 08:00 AM', bucket: 'Morning' },
  { value: '08:00 – 09:00 AM', bucket: 'Morning' },
  { value: '09:00 – 10:00 AM', bucket: 'Morning' },
  { value: '10:00 – 11:00 AM', bucket: 'Morning' },
  { value: '11:00 AM – 12:00 PM', bucket: 'Morning' },
  { value: '02:00 – 03:00 PM', bucket: 'Afternoon' },
  { value: '03:00 – 04:00 PM', bucket: 'Afternoon' },
  { value: '04:00 – 05:00 PM', bucket: 'Evening' },
  { value: '05:00 – 06:00 PM', bucket: 'Evening' },
  { value: '06:00 – 07:00 PM', bucket: 'Evening' },
  { value: '07:00 – 08:00 PM', bucket: 'Evening' },
  { value: '08:00 – 09:00 PM', bucket: 'Evening' },
];

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToIso(isoDate: string, daysToAdd: number): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const d = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]) + daysToAdd
  );
  return toLocalIsoDate(d);
}

function defaultEndDateForPlan(
  startIso: string,
  plan: TutorBookingPlan
): string {
  if (plan === 'Weekly Recurring (2x / wk)') {
    return addDaysToIso(startIso, 6);
  }
  if (
    plan === 'Monthly Recurring (8x / month)' ||
    plan === 'Monthly Pack (8 Sessions)'
  ) {
    return addDaysToIso(startIso, 27);
  }
  return startIso;
}

function formatReadableIsoDate(isoDate?: string): string {
  if (!isoDate) return '';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatBookingDateRange(
  startDate?: string,
  endDate?: string
): string | null {
  if (!startDate && !endDate) return null;
  const start = startDate || endDate || '';
  const end = endDate || startDate || '';
  if (!start) return null;
  if (start === end) {
    return formatReadableIsoDate(start);
  }
  return `${formatReadableIsoDate(start)} – ${formatReadableIsoDate(end)}`;
}

function countInclusiveIsoDays(startIso: string, endIso: string): number {
  const sMatch = startIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const eMatch = endIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!sMatch || !eMatch) return 0;
  const s = new Date(Number(sMatch[1]), Number(sMatch[2]) - 1, Number(sMatch[3]));
  const e = new Date(Number(eMatch[1]), Number(eMatch[2]) - 1, Number(eMatch[3]));
  return Math.round((e.getTime() - s.getTime()) / (24 * 60 * 60 * 1000)) + 1;
}

function stripParenthesizedCode(label: string): string {
  return label.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractParenthesizedCode(label: string): string | null {
  const match = label.match(/\(([^)]+)\)/);
  return match ? match[1].trim() : null;
}

function doesTutorMatchSelectedSubject(
  tutor: TutorProfile,
  selectedSubject: string
): boolean {
  const fullTarget = selectedSubject.trim().toLowerCase();
  if (!fullTarget || fullTarget === 'all') return true;

  const baseTarget = stripParenthesizedCode(selectedSubject).toLowerCase();
  const codeTarget = extractParenthesizedCode(selectedSubject)?.toLowerCase() || '';

  const rawTutorSubjects = (tutor.subjects || [])
    .map((s) => s.trim())
    .filter(Boolean);
  const tutorSubjectsLower = rawTutorSubjects.map((s) => s.toLowerCase());
  const tutorSubjectBasesLower = rawTutorSubjects.map((s) =>
    stripParenthesizedCode(s).toLowerCase()
  );
  const tutorDomainsLower = tutor.subjectDomains.map((d) => d.toLowerCase());
  const tutorCodesLower = (tutor.niosSubjectCodes || []).map((c) =>
    c.trim().toLowerCase()
  );

  // Tutors who explicitly offer All Subjects match any subject
  if (tutorSubjectsLower.some((s) => s === 'all subjects')) {
    return true;
  }

  // 1. Direct exact / substring match on full subject label or stripped base name
  const allTutorStrings = [
    ...tutorSubjectsLower,
    ...tutorSubjectBasesLower,
    ...tutorDomainsLower,
  ];
  if (
    allTutorStrings.some(
      (s) =>
        s === fullTarget ||
        s === baseTarget ||
        (baseTarget.length >= 3 && s.includes(baseTarget)) ||
        (s.length >= 3 && baseTarget.includes(s))
    )
  ) {
    return true;
  }

  // 2. Direct NIOS subject code match (e.g. "B102", "C105", "211" <-> "NIOS 211")
  if (codeTarget) {
    const codeDigits = codeTarget.replace(/^nios\s*/i, '');
    if (
      tutorCodesLower.some((c) => {
        const cDigits = c.replace(/^nios\s*/i, '');
        return c === codeTarget || cDigits === codeDigits;
      }) ||
      tutorSubjectsLower.some((s) => s.includes(`(${codeTarget})`) || s.includes(`(${codeDigits})`))
    ) {
      return true;
    }
  }

  // 3. Semantic NIOS subject -> domain/subject alias matching
  const hasAny = (keywords: string[]) =>
    allTutorStrings.some((s) => keywords.some((kw) => s.includes(kw)));

  if (baseTarget.includes('environmental') || baseTarget === 'evs') {
    return hasAny(['evs', 'environmental', 'science & evs']);
  }
  if (baseTarget.includes('math')) {
    return hasAny(['math', 'mathematics']);
  }
  if (
    baseTarget.includes('science') &&
    !baseTarget.includes('social') &&
    !baseTarget.includes('home')
  ) {
    return hasAny(['science', 'physics', 'chemistry', 'biology']);
  }
  if (baseTarget.includes('social')) {
    return hasAny(['social', 'history', 'geography', 'civics']);
  }
  if (baseTarget.includes('english')) {
    return hasAny(['english']);
  }
  if (baseTarget.includes('hindi')) {
    return hasAny(['hindi']);
  }
  if (baseTarget.includes('marathi')) {
    return hasAny(['marathi']);
  }
  if (
    baseTarget.includes('computer') ||
    baseTarget.includes('data entry') ||
    baseTarget.includes('coding')
  ) {
    return hasAny(['computer', 'data entry', 'coding']);
  }
  if (
    baseTarget.includes('economic') ||
    baseTarget.includes('business') ||
    baseTarget.includes('account')
  ) {
    return hasAny(['economic', 'business', 'account']);
  }
  if (
    baseTarget.includes('sanskrit') ||
    baseTarget.includes('veda') ||
    baseTarget.includes('vijnana') ||
    baseTarget.includes('yoga') ||
    baseTarget.includes('indian culture')
  ) {
    return hasAny(['sanskrit', 'veda', 'vijnana', 'yoga', 'ikt', 'indian culture']);
  }

  return false;
}

function getTutorSubjectList(tutor: TutorProfile): string[] {
  const explicit = (tutor.subjects || []).map((s) => s.trim()).filter(Boolean);
  if (explicit.length > 0) {
    return Array.from(new Set(explicit));
  }
  return Array.from(new Set(tutor.subjectDomains));
}

function getMonthlyFeeForLevel(
  tutor: TutorProfile,
  levelCode?: CatalogStageCode
): number {
  const rates = tutor.rates || [];
  if (rates.length > 0 && levelCode) {
    const levelBounds: Record<CatalogStageCode, [number, number]> = {
      LEVEL_A: [0, 3],
      LEVEL_B: [4, 5],
      LEVEL_C: [6, 8],
      SECONDARY_10: [9, 12],
    };
    const [lo, hi] = levelBounds[levelCode];
    const matched = rates.find(
      (r) =>
        r.feeInr > 0 &&
        r.classMin !== null &&
        r.classMax !== null &&
        r.classMin <= hi &&
        r.classMax >= lo
    );
    if (matched) return matched.feeInr;
  }
  if (tutor.feeMinInr && tutor.feeMinInr > 0) return tutor.feeMinInr;
  if (tutor.monthlyPack8SessionsInr > 0) return tutor.monthlyPack8SessionsInr;
  return 0;
}

function getModeMonthlyFee(
  tutor: TutorProfile,
  mode: 'Online' | 'Offline',
  levelCode?: CatalogStageCode
): number {
  if (mode === 'Online' && tutor.monthlyFeeOnlineInr && tutor.monthlyFeeOnlineInr > 0) {
    return tutor.monthlyFeeOnlineInr;
  }
  if (mode === 'Offline' && tutor.monthlyFeeOfflineInr && tutor.monthlyFeeOfflineInr > 0) {
    return tutor.monthlyFeeOfflineInr;
  }
  return getMonthlyFeeForLevel(tutor, levelCode);
}

function hasExplicitModeMonthlyFees(tutor: TutorProfile): boolean {
  const hasOnline =
    tutor.deliveryMode !== 'Offline' &&
    Boolean(tutor.monthlyFeeOnlineInr && tutor.monthlyFeeOnlineInr > 0);
  const hasOffline =
    tutor.deliveryMode !== 'Online' &&
    Boolean(tutor.monthlyFeeOfflineInr && tutor.monthlyFeeOfflineInr > 0);
  return hasOnline || hasOffline;
}

function computePlanFee(
  tutor: TutorProfile,
  mode: 'Online' | 'Offline',
  plan: TutorBookingPlan,
  levelCode?: CatalogStageCode
): number {
  if (plan === 'Trial Session (60 min)') {
    if (tutor.trialSessionFeeInr && tutor.trialSessionFeeInr > 0) {
      return tutor.trialSessionFeeInr;
    }
  }
  if (plan === 'Weekly Recurring (2x / wk)') {
    if (tutor.weeklyRecurringFeeInr && tutor.weeklyRecurringFeeInr > 0) {
      return tutor.weeklyRecurringFeeInr;
    }
  }
  if (
    plan === 'Monthly Recurring (8x / month)' ||
    plan === 'Monthly Pack (8 Sessions)'
  ) {
    if (tutor.monthlyPack8SessionsInr && tutor.monthlyPack8SessionsInr > 0) {
      return tutor.monthlyPack8SessionsInr;
    }
  }

  if (tutor.feeUnit === 'per_month' || hasExplicitModeMonthlyFees(tutor)) {
    const monthly = getModeMonthlyFee(tutor, mode, levelCode);
    if (monthly <= 0) return 0;
    if (plan === 'Trial Session (60 min)') {
      return Math.max(150, Math.round(monthly / 12));
    }
    if (plan === 'Weekly Recurring (2x / wk)') {
      return Math.round(monthly * 0.75);
    }
    return monthly;
  }

  const hourly =
    mode === 'Offline'
      ? tutor.hourlyFeeOfflineInr || tutor.hourlyFeeOnlineInr
      : tutor.hourlyFeeOnlineInr;

  if (plan === 'Trial Session (60 min)') {
    return hourly;
  }
  if (plan === 'Weekly Recurring (2x / wk)') {
    return hourly * 2;
  }
  if (mode === 'Offline' && tutor.hourlyFeeOfflineInr) {
    return Math.round(tutor.hourlyFeeOfflineInr * 8 * 0.92);
  }
  return tutor.monthlyPack8SessionsInr;
}

export const TutorsBookingSection: React.FC<TutorsBookingSectionProps> = ({
  kidId,
  childName,
  parentId,
  activeStageCode,
  activeStageLabel,
  selectedKidSubjects = [],
  familyPincode,
  familyLocality,
}) => {
  const [tutorsList, setTutorsList] = useState<TutorProfile[]>(MUMBAI_TUTORS_CATALOG);
  const [loadingTutors, setLoadingTutors] = useState(true);

  const [selectedLevel, setSelectedLevel] = useState<'ALL' | CatalogStageCode>(
    activeStageCode
  );
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedMode, setSelectedMode] = useState<'ALL' | 'Online' | 'Offline'>(
    'ALL'
  );
  const [selectedTiming, setSelectedTiming] = useState<
    'ALL' | TutorTimingBucket
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTutorIds, setExpandedTutorIds] = useState<
    Record<string, boolean>
  >({});

  // Bookings state
  const [bookings, setBookings] = useState<TutorBookingRecord[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [bookingBanner, setBookingBanner] = useState<string | null>(null);
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);

  // Reschedule timing & date state
  const [reschedulingBookingId, setReschedulingBookingId] = useState<
    string | null
  >(null);
  const [rescheduleSlotValue, setRescheduleSlotValue] = useState('');
  const [rescheduleStartDate, setRescheduleStartDate] = useState('');
  const [rescheduleEndDate, setRescheduleEndDate] = useState('');

  // Active Booking Modal State
  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);
  const [bookingTutor, setBookingTutor] = useState<TutorProfile | null>(null);
  const [formLevel, setFormLevel] = useState<CatalogStageCode>(activeStageCode);
  const [formSubject, setFormSubject] = useState<string>('');
  const [formMode, setFormMode] = useState<'Online' | 'Offline'>('Online');
  const [formSlotId, setFormSlotId] = useState<string>('');
  const [customDays, setCustomDays] = useState<string[]>(['Mon', 'Wed']);
  const [customTimeRange, setCustomTimeRange] = useState<string>('05:00 – 06:00 PM');
  const [formPlan, setFormPlan] = useState<TutorBookingPlan>(
    'Trial Session (60 min)'
  );
  const [formStartDate, setFormStartDate] = useState<string>(todayIso);
  const [formEndDate, setFormEndDate] = useState<string>(todayIso);
  const [bookingDateError, setBookingDateError] = useState<string | null>(null);
  const [formLocationNote, setFormLocationNote] = useState<string>('');
  const [formParentNotes, setFormParentNotes] = useState<string>('');
  const [savingBooking, setSavingBooking] = useState(false);

  // Load live tutors directory from Supabase `public.tutors`
  useEffect(() => {
    let active = true;
    setLoadingTutors(true);
    fetchTutorsDirectory().then(({ tutors }) => {
      if (!active) return;
      setTutorsList(tutors);
      setLoadingTutors(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Sync default level filter when active child changes
  useEffect(() => {
    setSelectedLevel(activeStageCode);
  }, [activeStageCode, kidId]);

  useEffect(() => {
    let active = true;
    setLoadingBookings(true);
    fetchTutorBookingsForKid(kidId).then((rows) => {
      if (!active) return;
      setBookings(rows);
      setLoadingBookings(false);
    });
    return () => {
      active = false;
    };
  }, [kidId]);

  // Display ONLY the subject list selected by the parents for this specific kid (+ "All NIOS Subjects")
  const availableSubjectFilterOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: string[] = [];
    selectedKidSubjects.forEach((raw) => {
      const clean = String(raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        options.push(clean);
      }
    });
    return options;
  }, [selectedKidSubjects]);

  // Reset subject filter when switching kids if previously selected subject isn't in the new kid's list
  useEffect(() => {
    if (
      selectedSubject !== 'ALL' &&
      !availableSubjectFilterOptions.includes(selectedSubject)
    ) {
      setSelectedSubject('ALL');
    }
  }, [availableSubjectFilterOptions, selectedSubject, kidId]);

  const openBookingModal = (tutor: TutorProfile) => {
    const initialLevel = tutor.levels.includes(activeStageCode)
      ? activeStageCode
      : tutor.levels[0];

    const tutorSubjects = getTutorSubjectList(tutor);
    const defaultSubject = tutorSubjects[0] || tutor.subjectDomains[0] || 'General Mentoring';

    const defaultMode: 'Online' | 'Offline' =
      selectedMode === 'Offline' && tutor.deliveryMode !== 'Online'
        ? 'Offline'
        : selectedMode === 'Online' && tutor.deliveryMode !== 'Offline'
        ? 'Online'
        : tutor.deliveryMode === 'Offline'
        ? 'Offline'
        : 'Online';

    const matchingSlot =
      tutor.availableSlots.find(
        (slot) =>
          (selectedTiming === 'ALL' || slot.bucket === selectedTiming) &&
          slot.supportedModes.includes(defaultMode)
      ) ||
      tutor.availableSlots.find((slot) => slot.supportedModes.includes(defaultMode)) ||
      tutor.availableSlots[0];

    const initialPlan: TutorBookingPlan = 'Trial Session (60 min)';
    const initialStart = toLocalIsoDate(new Date());
    setBookingTutor(tutor);
    setFormLevel(initialLevel);
    setFormSubject(defaultSubject);
    setFormMode(defaultMode);
    setFormSlotId(matchingSlot?.id || 'CUSTOM');
    setCustomDays(['Mon', 'Wed']);
    setCustomTimeRange('05:00 – 06:00 PM');
    setFormPlan(initialPlan);
    setFormStartDate(initialStart);
    setFormEndDate(defaultEndDateForPlan(initialStart, initialPlan));
    setBookingDateError(null);
    setFormLocationNote(
      defaultMode === 'Offline'
        ? [familyLocality, familyPincode ? `PIN ${familyPincode}` : '']
            .filter(Boolean)
            .join(', ') || `${tutor.area} (${tutor.pincode})`
        : 'Live 1-on-1 Video Classroom'
    );
    setFormParentNotes('');
  };

  // Exact list of subjects mentioned by the selected tutor
  const tutorSubjectOptionsForModal = useMemo(() => {
    if (!bookingTutor) return [];
    return getTutorSubjectList(bookingTutor);
  }, [bookingTutor]);

  useEffect(() => {
    if (
      bookingTutor &&
      tutorSubjectOptionsForModal.length > 0 &&
      !tutorSubjectOptionsForModal.includes(formSubject)
    ) {
      setFormSubject(tutorSubjectOptionsForModal[0]);
    }
  }, [bookingTutor, tutorSubjectOptionsForModal, formSubject]);

  const filteredTutors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tutorsList.filter((tutor) => {
      if (
        selectedLevel !== 'ALL' &&
        !tutor.levels.includes(selectedLevel)
      ) {
        return false;
      }
      if (
        selectedSubject !== 'ALL' &&
        !doesTutorMatchSelectedSubject(tutor, selectedSubject)
      ) {
        return false;
      }
      if (selectedMode === 'Online') {
        if (
          tutor.deliveryMode !== 'Online' &&
          tutor.deliveryMode !== 'Online & Offline'
        ) {
          return false;
        }
      }
      if (selectedMode === 'Offline') {
        if (
          tutor.deliveryMode !== 'Offline' &&
          tutor.deliveryMode !== 'Online & Offline'
        ) {
          return false;
        }
      }
      if (
        selectedTiming !== 'ALL' &&
        !tutor.timingBuckets.includes(selectedTiming)
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          tutor.name,
          tutor.headline,
          tutor.qualification,
          tutor.area,
          tutor.pincode,
          tutor.city,
          (tutor.subjects || []).join(' '),
          tutor.subjectDomains.join(' '),
          tutor.niosSubjectCodes.join(' '),
          tutor.languages.join(' '),
          tutor.bio,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    tutorsList,
    selectedLevel,
    selectedSubject,
    selectedMode,
    selectedTiming,
    searchQuery,
  ]);

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status !== 'Cancelled'),
    [bookings]
  );

  const toggleCustomDay = (day: string) => {
    setCustomDays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      const next = [...prev, day];
      return WEEKDAY_OPTIONS.filter((d) => next.includes(d));
    });
  };

  const formattedCustomTimingSlot = `${customDays.join(', ')} · ${customTimeRange}`;

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingTutor) return;

    if (!formStartDate || !formEndDate) {
      setBookingDateError('Please select both From Date and To Date.');
      return;
    }
    if (formEndDate < formStartDate) {
      setBookingDateError('To Date cannot be earlier than From Date.');
      return;
    }
    setBookingDateError(null);

    const chosenSlot = bookingTutor.availableSlots.find(
      (s) => s.id === formSlotId
    );
    const finalSlotLabel =
      formSlotId === 'CUSTOM'
        ? formattedCustomTimingSlot
        : chosenSlot
        ? `${chosenSlot.days} · ${chosenSlot.timeRange}`
        : bookingTutor.availableSlots[0]
        ? `${bookingTutor.availableSlots[0].days} · ${bookingTutor.availableSlots[0].timeRange}`
        : formattedCustomTimingSlot;

    setSavingBooking(true);
    try {
      const feeEstimate = computePlanFee(bookingTutor, formMode, formPlan, formLevel);
      const saved = await createTutorBookingRecord({
        kidId,
        kidName: childName,
        parentId,
        tutorId: bookingTutor.id,
        tutorName: bookingTutor.name,
        tutorHeadline: bookingTutor.headline,
        levelCode: formLevel,
        subjectLabel: formSubject,
        mode: formMode,
        timingSlotLabel: finalSlotLabel,
        plan: formPlan,
        startDate: formStartDate,
        endDate: formEndDate,
        locationNote:
          formMode === 'Online'
            ? 'Live 1-on-1 Video Session'
            : formLocationNote.trim() || `${bookingTutor.area} (${bookingTutor.pincode})`,
        parentNotes: formParentNotes.trim() || undefined,
        feeEstimateInr: feeEstimate,
      });

      const dateRangeSummary = formatBookingDateRange(formStartDate, formEndDate);
      setBookings((prev) => [saved, ...prev]);
      setBookingBanner(
        `Booked ${bookingTutor.name} for ${childName} · ${formSubject} (${formMode} · ${finalSlotLabel}${
          dateRangeSummary ? ` · ${dateRangeSummary}` : ''
        }).`
      );
      setBookingTutor(null);
    } catch (err) {
      setBookingDateError(getErrorMessage(err, 'Could not save this tutor booking. Please try again.'));
    } finally {
      setSavingBooking(false);
    }
  };

  const handleSaveReschedule = async (booking: TutorBookingRecord) => {
    const cleanSlot = rescheduleSlotValue.trim();
    if (!cleanSlot) return;
    const cleanStart = rescheduleStartDate.trim() || undefined;
    const cleanEnd =
      (rescheduleEndDate.trim() || cleanStart) &&
      cleanStart &&
      rescheduleEndDate.trim() < cleanStart
        ? cleanStart
        : rescheduleEndDate.trim() || cleanStart;

    const updated = await updateTutorBookingRecord(booking.id, {
      timingSlotLabel: cleanSlot,
      ...(cleanStart ? { startDate: cleanStart, endDate: cleanEnd } : {}),
    });
    if (updated) {
      setBookings((prev) =>
        prev.map((item) => (item.id === booking.id ? updated : item))
      );
      const dateText = formatBookingDateRange(updated.startDate, updated.endDate);
      setBookingBanner(
        `Updated timing for ${booking.tutorName} (${booking.subjectLabel}) to ${cleanSlot}${
          dateText ? ` (${dateText})` : ''
        }.`
      );
    } else {
      setBookingBanner('Could not update this booking. Please try again.');
    }
    setReschedulingBookingId(null);
    setRescheduleSlotValue('');
    setRescheduleStartDate('');
    setRescheduleEndDate('');
  };

  const handleDeleteBooking = async (bookingId: string) => {
    try {
      await deleteTutorBookingRecord(bookingId);
    } catch (err) {
      setPendingCancelId(null);
      setBookingBanner(getErrorMessage(err, 'Could not cancel this booking. Please try again.'));
      return;
    }
    setBookings((prev) => prev.filter((item) => item.id !== bookingId));
    setPendingCancelId(null);
    setBookingBanner('Tutor booking cancelled and removed.');
  };

  const resetAllFilters = () => {
    setSelectedLevel('ALL');
    setSelectedSubject('ALL');
    setSelectedMode('ALL');
    setSelectedTiming('ALL');
    setSearchQuery('');
  };

  const toggleExpandTutor = (id: string) => {
    setExpandedTutorIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Card */}
      <div className="gs-card rounded-2xl p-6 sm:p-8 space-y-6">
        {/* Title and description use the full card width; the details sit below as chips. */}
        <div className="pb-5 border-b border-[var(--border-subtle)]">
          <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
            1-on-1 Subject Mentoring · Online &amp; Mumbai Offline Tutors
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] text-balance">
            Book Subject Tutors for {childName}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5 max-w-3xl">
            Find vetted NIOS Open Basic (Level A/B/C) and Secondary (Class X)
            tutors filtered by subject, child level, preferred timing window,
            and Online or Offline Mumbai locality availability.
          </p>
          <ul className="mt-4 flex flex-wrap items-center gap-2 text-xs tabular-nums" aria-label="Search details">
            <li className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
              <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {loadingTutors ? 'Loading tutors…' : `${tutorsList.length} vetted tutors`}
            </li>
            <li className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F0FDFA] border border-[#0F766E]/25 text-[var(--accent-teal)] font-semibold">
              <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {childName}'s level: {activeStageLabel}
            </li>
            {familyPincode && (
              <li className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                PIN {familyPincode}
              </li>
            )}
          </ul>
        </div>

        {/* Status Confirmation Banner */}
        {bookingBanner && (
          <div className="p-4 rounded-xl bg-[#F0FDFA] border border-[#0F766E]/25 flex items-center justify-between gap-3 text-xs sm:text-sm text-[var(--text-main)]">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
              <span>{bookingBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setBookingBanner(null)}
              aria-label="Dismiss notification"
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filter Controls Grid */}
        <div className="space-y-4">
          {/* Row 1: Level & Mode Segmented Controls */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            {/* NIOS Level Filter */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'ALL', label: 'All Levels' },
                  { id: 'LEVEL_A', label: 'Level A (I–III)' },
                  { id: 'LEVEL_B', label: 'Level B (IV–V)' },
                  { id: 'LEVEL_C', label: 'Level C (VI–VIII)' },
                  { id: 'SECONDARY_10', label: 'Secondary (Class X)' },
                ] as const
              ).map((lvl) => {
                const isActive = selectedLevel === lvl.id;
                const isChildLevel = lvl.id === activeStageCode;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setSelectedLevel(lvl.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    {lvl.label}
                    {isChildLevel ? ' ★' : ''}
                  </button>
                );
              })}
            </div>

            {/* Online / Offline Mode Filter */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {DELIVERY_MODE_FILTERS.map((modeOpt) => {
                const isActive = selectedMode === modeOpt.id;
                return (
                  <button
                    key={modeOpt.id}
                    type="button"
                    onClick={() => setSelectedMode(modeOpt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[var(--accent-teal)] text-white font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {modeOpt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Subject Dropdown + Timing Pills + Search */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-3">
              <label htmlFor="tutor-subject-filter" className="sr-only">
                Filter by Subject
              </label>
              <select
                id="tutor-subject-filter"
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm font-medium text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)] cursor-pointer"
              >
                <option value="ALL">All NIOS Subjects</option>
                {availableSubjectFilterOptions.map((domain) => (
                  <option key={domain} value={domain}>
                    {domain}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-5">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                {ALL_TIMING_BUCKETS.map((tOpt) => {
                  const isActive = selectedTiming === tOpt.id;
                  return (
                    <button
                      key={tOpt.id}
                      type="button"
                      onClick={() => setSelectedTiming(tOpt.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      {tOpt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tutor, subject, area or PIN…"
                className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-teal)]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Confirmed Bookings Ledger for Active Child */}
      {!loadingBookings && activeBookings.length > 0 && (
        <div className="gs-card rounded-2xl p-6 space-y-4 border border-[var(--accent-teal)]/30 bg-[#F0FDFA]/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
                Confirmed Tutor Schedule · {childName}
              </p>
              <h3 className="font-display text-lg font-bold text-[var(--text-main)]">
                Your Booked Tutors ({activeBookings.length})
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {activeBookings.map((booking) => {
              const isRescheduling = reschedulingBookingId === booking.id;
              const isConfirmingCancel = pendingCancelId === booking.id;
              const matchedTutor = tutorsList.find(
                (t) => t.id === booking.tutorId
              );

              return (
                <div
                  key={booking.id}
                  className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
                        {booking.mode} · {TUTOR_LEVEL_LABELS[booking.levelCode]}
                      </p>
                      <h4 className="font-display text-base font-bold text-[var(--text-main)] mt-0.5">
                        {booking.tutorName}
                      </h4>
                      <p className="text-xs text-[var(--text-muted)]">
                        {booking.subjectLabel}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono tabular-nums text-sm font-bold text-[var(--text-main)] block">
                        {booking.feeEstimateInr > 0
                          ? `₹${booking.feeEstimateInr.toLocaleString('en-IN')}`
                          : 'Fee on request'}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {booking.plan}
                      </span>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2.5 border-t border-[var(--border-subtle)] text-xs">
                    <div className="flex items-center gap-1.5 text-[var(--text-main)]">
                      <Clock className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
                      <span className="font-mono tabular-nums">
                        {booking.timingSlotLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
                      {booking.mode === 'Online' ? (
                        <Laptop className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
                      ) : (
                        <MapPin className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
                      )}
                      <span className="truncate">{booking.locationNote}</span>
                    </div>
                    {(booking.startDate || booking.endDate) && (
                      <div className="sm:col-span-2 flex items-center gap-1.5 text-[var(--text-main)]">
                        <Calendar className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
                        <span className="font-mono tabular-nums">
                          {booking.startDate &&
                          booking.endDate &&
                          booking.startDate !== booking.endDate
                            ? `From ${formatReadableIsoDate(booking.startDate)} to ${formatReadableIsoDate(booking.endDate)}`
                            : `Booked Date: ${formatReadableIsoDate(booking.startDate || booking.endDate)}`}
                        </span>
                      </div>
                    )}
                  </dl>

                  {booking.parentNotes && (
                    <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-canvas)] px-3 py-2 rounded-lg">
                      Note: {booking.parentNotes}
                    </p>
                  )}

                  {isRescheduling ? (
                    <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
                      <label className="block text-[11px] font-semibold text-[var(--text-main)]">
                        Choose a new slot or update booked dates:
                      </label>
                      {matchedTutor && matchedTutor.availableSlots.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {matchedTutor.availableSlots.map((slot) => (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => setRescheduleSlotValue(slot.label)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer ${
                                rescheduleSlotValue === slot.label
                                  ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                  : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                              }`}
                            >
                              {slot.label}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold text-[var(--text-muted)] mb-1">
                            From Date
                          </label>
                          <input
                            type="date"
                            value={rescheduleStartDate}
                            onChange={(e) => {
                              const nextStart = e.target.value;
                              setRescheduleStartDate(nextStart);
                              if (
                                nextStart &&
                                rescheduleEndDate &&
                                rescheduleEndDate < nextStart
                              ) {
                                setRescheduleEndDate(nextStart);
                              }
                            }}
                            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-[var(--text-muted)] mb-1">
                            To Date
                          </label>
                          <input
                            type="date"
                            min={rescheduleStartDate || undefined}
                            value={rescheduleEndDate}
                            onChange={(e) => setRescheduleEndDate(e.target.value)}
                            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={rescheduleSlotValue}
                          onChange={(e) => setRescheduleSlotValue(e.target.value)}
                          placeholder="e.g. Tue / Thu · 05:30 – 06:30 PM"
                          className="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveReschedule(booking)}
                          className="gs-btn-primary min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReschedulingBookingId(null);
                            setRescheduleSlotValue('');
                            setRescheduleStartDate('');
                            setRescheduleEndDate('');
                          }}
                          className="gs-btn-outline min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReschedulingBookingId(booking.id);
                          setRescheduleSlotValue(booking.timingSlotLabel);
                          setRescheduleStartDate(booking.startDate || todayIso);
                          setRescheduleEndDate(
                            booking.endDate || booking.startDate || todayIso
                          );
                          setPendingCancelId(null);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>Reschedule Timing</span>
                      </button>

                      {isConfirmingCancel ? (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-rose-700 font-semibold">
                            Confirm cancel?
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteBooking(booking.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Yes, Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingCancelId(null)}
                            className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer"
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPendingCancelId(booking.id);
                            setReschedulingBookingId(null);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Cancel Booking</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Results Header Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-xs sm:text-sm font-semibold text-[var(--text-main)]">
          Showing{' '}
          <span className="font-mono tabular-nums text-[var(--accent-teal)]">
            {filteredTutors.length}
          </span>{' '}
          matching NIOS tutor{filteredTutors.length === 1 ? '' : 's'}
          {selectedLevel !== 'ALL' && ` for ${TUTOR_LEVEL_LABELS[selectedLevel]}`}
          {selectedSubject !== 'ALL' && ` · ${selectedSubject}`}
          {selectedMode !== 'ALL' && ` · ${selectedMode}`}
        </p>

        {(selectedLevel !== 'ALL' ||
          selectedSubject !== 'ALL' ||
          selectedMode !== 'ALL' ||
          selectedTiming !== 'ALL' ||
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

      {/* Tutor Directory Cards Grid */}
      {filteredTutors.length === 0 ? (
        <div className="gs-card rounded-2xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-bold text-[var(--text-main)]">
            No tutors match all selected filters
          </p>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-md mx-auto">
            Try switching to “All Modes” (including Online 1-on-1 tutors) or
            broadening the timing window.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="gs-btn-primary min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Show All {tutorsList.length} Tutors
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredTutors.map((tutor) => {
            const isExpanded = Boolean(expandedTutorIds[tutor.id]);
            const matchesChildStage = tutor.levels.includes(activeStageCode);
            const primaryHourlyFee =
              selectedMode === 'Offline' && tutor.hourlyFeeOfflineInr
                ? tutor.hourlyFeeOfflineInr
                : tutor.hourlyFeeOnlineInr;

            return (
              <article
                key={tutor.id}
                className="gs-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4 bg-[var(--bg-surface)]"
              >
                <div className="space-y-3.5">
                  {/* Top Meta Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span className="font-semibold text-[var(--accent-teal)]">
                          {tutor.deliveryMode}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="text-[var(--text-muted)] tabular-nums">
                          {tutor.experienceYears} yrs exp
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="inline-flex items-center gap-1 text-[var(--accent-amber)] font-semibold tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {tutor.rating.toFixed(1)}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[var(--text-main)] mt-1 flex flex-wrap items-center gap-1.5">
                        <span>{tutor.name}</span>
                        {tutor.adminVerifiedCredentials ? (
                          <span
                            title="Credentials verified by GharShalaHub Admin"
                            className="inline-flex items-center gap-1 text-xs font-sans font-semibold text-emerald-700"
                          >
                            <BadgeCheck className="w-4 h-4 fill-emerald-600 text-white shrink-0" />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <span
                            title="Credentials not yet verified by GharShalaHub Admin"
                            className="inline-flex items-center gap-1 text-xs font-sans font-semibold text-amber-700"
                          >
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Not Verified</span>
                          </span>
                        )}
                      </h3>
                      <p className="text-xs sm:text-sm font-medium text-[var(--accent-teal)]">
                        {tutor.headline}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {tutor.qualification}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {hasExplicitModeMonthlyFees(tutor) ? (
                        <div className="space-y-0.5">
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Monthly Fees
                          </p>
                          {tutor.deliveryMode !== 'Offline' &&
                            tutor.monthlyFeeOnlineInr &&
                            tutor.monthlyFeeOnlineInr > 0 && (
                              <p className="font-mono tabular-nums text-xs sm:text-sm font-bold text-[var(--text-main)]">
                                <span className="text-[11px] font-normal text-[var(--text-muted)]">
                                  Online:{' '}
                                </span>
                                ₹{tutor.monthlyFeeOnlineInr.toLocaleString('en-IN')}
                                <span className="text-[11px] font-normal text-[var(--text-muted)]">
                                  /mo
                                </span>
                              </p>
                            )}
                          {tutor.deliveryMode !== 'Online' &&
                            tutor.monthlyFeeOfflineInr &&
                            tutor.monthlyFeeOfflineInr > 0 && (
                              <p className="font-mono tabular-nums text-xs sm:text-sm font-bold text-[var(--text-main)]">
                                <span className="text-[11px] font-normal text-[var(--text-muted)]">
                                  Offline:{' '}
                                </span>
                                ₹{tutor.monthlyFeeOfflineInr.toLocaleString('en-IN')}
                                <span className="text-[11px] font-normal text-[var(--text-muted)]">
                                  /mo
                                </span>
                              </p>
                            )}
                          {tutor.trialSessionFeeInr &&
                            tutor.trialSessionFeeInr > 0 && (
                              <p className="font-mono tabular-nums text-[11px] text-[var(--accent-teal)]">
                                Trial: ₹
                                {tutor.trialSessionFeeInr.toLocaleString('en-IN')}
                              </p>
                            )}
                        </div>
                      ) : tutor.feeUnit === 'per_month' ? (
                        <>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Monthly Fee
                          </p>
                          {tutor.feeMinInr && tutor.feeMinInr > 0 ? (
                            <>
                              <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-[var(--text-main)]">
                                {tutor.feeMaxInr && tutor.feeMaxInr > tutor.feeMinInr
                                  ? `₹${tutor.feeMinInr.toLocaleString('en-IN')} – ₹${tutor.feeMaxInr.toLocaleString('en-IN')}`
                                  : `₹${tutor.feeMinInr.toLocaleString('en-IN')}`}
                                <span className="text-xs font-normal text-[var(--text-muted)]">
                                  /mo
                                </span>
                              </p>
                              {tutor.rates && tutor.rates.length > 1 && (
                                <p className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                                  Fees vary by class
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="font-mono text-xs font-semibold text-[var(--text-muted)]">
                              Fee on request
                            </p>
                          )}
                        </>
                      ) : (
                        <>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            1-on-1 Fee
                          </p>
                          <p className="font-mono tabular-nums text-base font-bold text-[var(--text-main)]">
                            ₹{primaryHourlyFee.toLocaleString('en-IN')}
                            <span className="text-xs font-normal text-[var(--text-muted)]">
                              /hr
                            </span>
                          </p>
                          <p className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                            8x/mo: ₹
                            {tutor.monthlyPack8SessionsInr.toLocaleString('en-IN')}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Academic Alignment Summary */}
                  <dl className="grid grid-cols-1 gap-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <dt className="text-[var(--text-muted)] shrink-0">
                        Subjects:
                      </dt>
                      <dd className="text-right font-medium text-[var(--text-main)]">
                        {getTutorSubjectList(tutor).join(', ')}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <dt className="text-[var(--text-muted)] shrink-0">
                        NIOS Levels:
                      </dt>
                      <dd className="text-right font-mono text-[11px] text-[var(--text-main)]">
                        {tutor.levels
                          .map((lvl) =>
                            lvl === 'SECONDARY_10'
                              ? 'Class X'
                              : lvl.replace('LEVEL_', 'Level ')
                          )
                          .join(' · ')}
                        {matchesChildStage && (
                          <span className="ml-1.5 text-emerald-700 font-semibold">
                            (Fits {childName})
                          </span>
                        )}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <dt className="text-[var(--text-muted)] shrink-0">
                        Location / Mode:
                      </dt>
                      <dd className="text-right text-[var(--text-main)]">
                        {tutor.deliveryMode === 'Online'
                          ? `Live 1-on-1 Online (Based in ${tutor.area})`
                          : `${tutor.area}, ${tutor.city} (${tutor.pincode})${
                              tutor.offlineFormat
                                ? ` · ${tutor.offlineFormat}`
                                : ''
                            }`}
                      </dd>
                    </div>
                  </dl>

                  {/* Available Timing Slots */}
                  <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-1.5">
                    <p className="text-[11px] font-mono text-[var(--text-muted)]">
                      Available Timing Slots
                    </p>
                    <div className="space-y-1">
                      {tutor.availableSlots.map((slot) => (
                        <div
                          key={slot.id}
                          className="flex items-center justify-between gap-2 text-xs bg-[var(--bg-canvas)] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)]"
                        >
                          <span className="font-mono tabular-nums text-[var(--text-main)]">
                            {slot.label}
                          </span>
                          <span className="text-[11px] font-mono text-[var(--text-muted)]">
                            {slot.supportedModes.join(' / ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5 text-xs text-[var(--text-muted)] bg-[var(--bg-canvas)]/70 p-3.5 rounded-xl">
                      <p className="text-[var(--text-main)] leading-relaxed">
                        {tutor.bio}
                      </p>
                      {tutor.rates && tutor.rates.length > 0 && (
                        <div className="space-y-1 pt-1">
                          <p className="text-[11px] font-mono font-semibold text-[var(--text-main)]">
                            Per-Grade Monthly Fee Breakdown:
                          </p>
                          <div className="space-y-1">
                            {tutor.rates.map((r, rIdx) => (
                              <div
                                key={`${tutor.id}-rate-${rIdx}`}
                                className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[var(--bg-surface)] px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)]"
                              >
                                <span className="font-semibold text-[var(--text-main)]">
                                  {r.gradeLabel}
                                  {r.subjects.length > 0
                                    ? ` · ${r.subjects.join(', ')}`
                                    : ''}
                                </span>
                                <span className="font-mono tabular-nums font-semibold text-[var(--accent-teal)] shrink-0">
                                  {r.feeInr > 0
                                    ? `₹${r.feeInr.toLocaleString('en-IN')}/${r.feeUnit === 'per_hour' ? 'hr' : 'mo'}`
                                    : 'On request'}
                                  {r.modeLabel ? ` (${r.modeLabel})` : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px]">
                        <span>Languages: {tutor.languages.join(', ')}</span>
                        <span>
                          TMA Guidance:{' '}
                          {tutor.tmaSupport
                            ? 'Included'
                            : 'Foundational / Concept Focus'}
                        </span>
                        <span className="tabular-nums">
                          {tutor.completedSessionsCount}+ sessions delivered
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleExpandTutor(tutor.id)}
                    className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                  >
                    {isExpanded
                      ? 'Hide Bio & Fee Breakdown'
                      : tutor.rates && tutor.rates.length > 0
                        ? 'View Bio & Grade Fees'
                        : 'View Bio & Languages'}
                  </button>

                  <button
                    type="button"
                    onClick={() => openBookingModal(tutor)}
                    className="gs-btn-primary min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>Book Tutor</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Interactive Booking Modal */}
      {bookingTutor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutor-booking-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
            <form onSubmit={handleConfirmBooking} className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
                    Book 1-on-1 Tutor · {childName}
                  </p>
                  <h3
                    id="tutor-booking-modal-title"
                    className="font-display text-xl font-bold text-[var(--text-main)] mt-0.5 flex flex-wrap items-center gap-2"
                  >
                    <span>{bookingTutor.name}</span>
                    {bookingTutor.adminVerifiedCredentials ? (
                      <span
                        title="Credentials verified by GharShalaHub Admin"
                        className="inline-flex items-center gap-1 text-xs font-sans font-semibold text-emerald-700"
                      >
                        <BadgeCheck className="w-4 h-4 fill-emerald-600 text-white shrink-0" />
                        <span>Verified</span>
                      </span>
                    ) : (
                      <span
                        title="Credentials not yet verified by GharShalaHub Admin"
                        className="inline-flex items-center gap-1 text-xs font-sans font-semibold text-amber-700"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Not Verified</span>
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {bookingTutor.headline}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBookingTutor(null)}
                  aria-label="Close booking dialog"
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* 1. NIOS Level */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-main)]">
                  1. Child’s NIOS Level
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {bookingTutor.levels.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setFormLevel(lvl)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border text-left transition-colors cursor-pointer ${
                        formLevel === lvl
                          ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                      }`}
                    >
                      {TUTOR_LEVEL_LABELS[lvl]}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Specific Subject (Exact list mentioned by this tutor) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="booking-subject-select"
                  className="block text-xs font-semibold text-[var(--text-main)]"
                >
                  2. Select Subject ({tutorSubjectOptionsForModal.length} offered by{' '}
                  {bookingTutor.name})
                </label>
                <div className="relative">
                  <BookOpen className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="booking-subject-select"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)] cursor-pointer"
                  >
                    {tutorSubjectOptionsForModal.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 3. Delivery Mode */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-main)]">
                  3. Session Mode (Online or Offline)
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['Online', 'Offline'] as const).map((modeOption) => {
                    const isSupported =
                      bookingTutor.deliveryMode === 'Online & Offline' ||
                      bookingTutor.deliveryMode === modeOption;
                    const isMonthlyTutor =
                      bookingTutor.feeUnit === 'per_month' ||
                      hasExplicitModeMonthlyFees(bookingTutor);
                    const fee = isMonthlyTutor
                      ? getModeMonthlyFee(bookingTutor, modeOption, formLevel)
                      : modeOption === 'Online'
                        ? bookingTutor.hourlyFeeOnlineInr
                        : bookingTutor.hourlyFeeOfflineInr ||
                          bookingTutor.hourlyFeeOnlineInr;

                    return (
                      <button
                        key={modeOption}
                        type="button"
                        disabled={!isSupported}
                        onClick={() => {
                          setFormMode(modeOption);
                          const currentSlot = bookingTutor.availableSlots.find(
                            (s) => s.id === formSlotId
                          );
                          if (
                            formSlotId !== 'CUSTOM' &&
                            (!currentSlot || !currentSlot.supportedModes.includes(modeOption))
                          ) {
                            const nextValid = bookingTutor.availableSlots.find((s) =>
                              s.supportedModes.includes(modeOption)
                            );
                            setFormSlotId(nextValid?.id || 'CUSTOM');
                          }
                          setFormLocationNote(
                            modeOption === 'Offline'
                              ? [
                                  familyLocality,
                                  familyPincode ? `PIN ${familyPincode}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(', ') ||
                                `${bookingTutor.area} (${bookingTutor.pincode})`
                              : 'Live 1-on-1 Video Classroom'
                          );
                        }}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          !isSupported
                            ? 'opacity-45 cursor-not-allowed bg-[var(--bg-canvas)] border-[var(--border-subtle)]'
                            : formMode === modeOption
                            ? 'bg-[#F0FDFA] border-[var(--accent-teal)] ring-1 ring-[var(--accent-teal)] cursor-pointer'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-[var(--text-main)]">
                          <span>
                            {modeOption === 'Online'
                              ? 'Online (1-on-1 Live)'
                              : 'Offline (In-Person)'}
                          </span>
                          {isSupported && (
                            <span className="font-mono tabular-nums text-[var(--accent-teal)]">
                              {fee > 0
                                ? `₹${fee.toLocaleString('en-IN')}/${isMonthlyTutor ? 'mo' : 'hr'}`
                                : 'On request'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-1">
                          {!isSupported
                            ? `Tutor conducts ${bookingTutor.deliveryMode} only`
                            : modeOption === 'Online'
                            ? 'Interactive screen-share & digital whiteboard'
                            : bookingTutor.offlineFormat ||
                              `${bookingTutor.area} (${bookingTutor.pincode})`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Offline Address / Locality Confirmation */}
              {formMode === 'Offline' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="booking-location-note"
                    className="block text-xs font-semibold text-[var(--text-main)]"
                  >
                    Mumbai Locality / Home Visit PIN Code
                  </label>
                  <input
                    id="booking-location-note"
                    type="text"
                    value={formLocationNote}
                    onChange={(e) => setFormLocationNote(e.target.value)}
                    placeholder={`e.g. ${bookingTutor.area}, PIN ${bookingTutor.pincode}`}
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                  />
                </div>
              )}

              {/* 4. Preferred Days & Timing Slot */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[var(--text-main)]">
                    4. Available Days &amp; Timing Slots
                  </label>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    Showing {formMode} slots
                  </span>
                </div>
                <div className="space-y-1.5">
                  {bookingTutor.availableSlots.map((slot) => {
                    const modeMatches = slot.supportedModes.includes(formMode);
                    const isSelected = formSlotId === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={!modeMatches}
                        onClick={() => setFormSlotId(slot.id)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 text-xs transition-colors ${
                          !modeMatches
                            ? 'opacity-45 cursor-not-allowed bg-[var(--bg-canvas)] border-[var(--border-subtle)]'
                            : isSelected
                            ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] cursor-pointer'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)] cursor-pointer'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <span className="font-semibold">{slot.days}</span>
                          <span aria-hidden="true" className="opacity-60">
                            ·
                          </span>
                          <span className="font-mono tabular-nums font-semibold">
                            {slot.timeRange}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono opacity-85 shrink-0">
                          {slot.bucket} · {slot.supportedModes.join(' / ')}
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setFormSlotId('CUSTOM')}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer transition-colors ${
                      formSlotId === 'CUSTOM'
                        ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                    }`}
                  >
                    <span>Pick Custom Days &amp; Time Window</span>
                    <span className="text-[11px] font-mono opacity-85">
                      {formSlotId === 'CUSTOM' ? formattedCustomTimingSlot : 'Mon–Sun'}
                    </span>
                  </button>
                </div>

                {formSlotId === 'CUSTOM' && (
                  <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-3 mt-1.5">
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-semibold text-[var(--text-muted)]">
                        Select Preferred Days
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {WEEKDAY_OPTIONS.map((day) => {
                          const active = customDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => toggleCustomDay(day)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="booking-custom-time-select"
                        className="block text-[11px] font-semibold text-[var(--text-muted)]"
                      >
                        Select Time Window
                      </label>
                      <select
                        id="booking-custom-time-select"
                        value={customTimeRange}
                        onChange={(e) => setCustomTimeRange(e.target.value)}
                        className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs sm:text-sm font-mono tabular-nums text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)] cursor-pointer"
                      >
                        {STRUCTURED_TIME_RANGES.map((slotOpt) => (
                          <option key={slotOpt.value} value={slotOpt.value}>
                            {slotOpt.value} ({slotOpt.bucket})
                          </option>
                        ))}
                      </select>
                    </div>

                    <p className="text-[11px] font-mono text-[var(--accent-teal)] font-semibold">
                      Selected Schedule: {formattedCustomTimingSlot}
                    </p>
                  </div>
                )}
              </div>

              {/* 5. Session Plan */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-main)]">
                  5. Session Plan
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {BOOKING_PLANS.map((planOpt) => {
                    const estFee = computePlanFee(
                      bookingTutor,
                      formMode,
                      planOpt,
                      formLevel
                    );
                    return (
                      <button
                        key={planOpt}
                        type="button"
                        onClick={() => {
                          setFormPlan(planOpt);
                          const baseStart = formStartDate || todayIso;
                          setFormStartDate(baseStart);
                          setFormEndDate(defaultEndDateForPlan(baseStart, planOpt));
                          setBookingDateError(null);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          formPlan === planOpt
                            ? 'bg-[#F0FDFA] border-[var(--accent-teal)] ring-1 ring-[var(--accent-teal)]'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[var(--text-main)]">
                          {planOpt}
                        </p>
                        <p className="font-mono tabular-nums text-xs font-bold text-[var(--accent-teal)] mt-0.5">
                          {estFee > 0
                            ? `₹${estFee.toLocaleString('en-IN')}`
                            : 'Fee on request'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 6. Booking Dates (From & To Date) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[var(--text-main)]">
                    6. Booking Dates (From &amp; To Date)
                  </label>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    Tutor starts on From Date
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="booking-from-date"
                      className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
                    >
                      From Date *
                    </label>
                    <input
                      id="booking-from-date"
                      type="date"
                      required
                      min={todayIso}
                      value={formStartDate}
                      onChange={(e) => {
                        const nextFrom = e.target.value;
                        setFormStartDate(nextFrom);
                        if (nextFrom && (!formEndDate || formEndDate < nextFrom)) {
                          setFormEndDate(nextFrom);
                        }
                        setBookingDateError(null);
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono tabular-nums text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="booking-to-date"
                      className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
                    >
                      To Date *
                    </label>
                    <input
                      id="booking-to-date"
                      type="date"
                      required
                      min={formStartDate || todayIso}
                      value={formEndDate}
                      onChange={(e) => {
                        setFormEndDate(e.target.value);
                        setBookingDateError(null);
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono tabular-nums text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                    />
                  </div>
                </div>
                {formStartDate && formEndDate && formEndDate >= formStartDate && (
                  <p className="text-[11px] font-mono text-[var(--accent-teal)] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {formStartDate === formEndDate
                        ? `Single-day booking: Tutor starts & conducts session on ${formatReadableIsoDate(formStartDate)}`
                        : `Booking window: ${formatReadableIsoDate(formStartDate)} – ${formatReadableIsoDate(formEndDate)} (${countInclusiveIsoDays(formStartDate, formEndDate)} days)`}
                    </span>
                  </p>
                )}
                {bookingDateError && (
                  <p role="alert" className="text-xs font-medium text-rose-700">
                    {bookingDateError}
                  </p>
                )}
              </div>

              {/* 7. Learning Goals Note */}
              <div className="space-y-1.5">
                <label
                  htmlFor="booking-parent-notes"
                  className="block text-xs font-semibold text-[var(--text-main)]"
                >
                  7. Notes for Tutor (Optional)
                </label>
                <textarea
                  id="booking-parent-notes"
                  rows={2}
                  value={formParentNotes}
                  onChange={(e) => setFormParentNotes(e.target.value)}
                  placeholder={`e.g. ${childName} needs help with fractions & upcoming NIOS TMA draft`}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                />
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="text-[var(--text-muted)] block">
                    Estimated Total
                  </span>
                  <span className="font-mono tabular-nums text-base font-bold text-[var(--accent-teal)]">
                    {(() => {
                      const total = computePlanFee(
                        bookingTutor,
                        formMode,
                        formPlan,
                        formLevel
                      );
                      return total > 0
                        ? `₹${total.toLocaleString('en-IN')}`
                        : 'Fee on request';
                    })()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBookingTutor(null)}
                    className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingBooking}
                    className="gs-btn-primary min-h-[42px] px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>
                      {savingBooking ? 'Booking...' : 'Confirm Tutor Booking'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
