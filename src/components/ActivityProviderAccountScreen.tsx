import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Bookmark,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  FileText,
  Globe,
  IdCard,
  IndianRupee,
  Instagram,
  LayoutDashboard,
  MapPin,
  Phone,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORIES,
  ActivityCategorySlug,
  ActivityDeliveryFormat,
  ActivityFeeStructure,
  ActivitySectionName,
  ActivitySlotOption,
} from '../data/mumbaiActivitiesCatalog.ts';
import {
  ActivityProviderProfilePayload,
  ActivityProviderSession,
  ActivityProviderVerificationDocument,
  TUTOR_ID_DOCUMENT_OPTIONS,
  fetchActivityProviderAddress,
  fetchActivityProviderListingByKey,
  fetchActivityProviderVerificationDocuments,
  removeActivityProviderVerificationDocument,
  saveActivityProviderProfileAndPublish,
  uploadActivityProviderVerificationDocument,
} from '../lib/api/index.ts';
import { lookupIndianPincode } from '../lib/pincodeApi.ts';
import {
  formatDurationLabel,
  formatTimeWindowRange,
  time24ToMinutes,
} from '../lib/timeWindowUtils.ts';

interface ActivityProviderAccountScreenProps {
  session: ActivityProviderSession;
  onSessionUpdated: (next: ActivityProviderSession) => void;
  onOpenDashboard: () => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const PRICE_UNIT_OPTIONS = [
  { value: 'per_month', label: 'Per Month' },
  { value: 'per_session', label: 'Per Session' },
  { value: 'per_week', label: 'Per Week' },
  { value: 'per_course', label: 'Per Course / Workshop' },
  { value: 'per_quarter', label: 'Per Quarter' },
  { value: 'per_year', label: 'Per Year' },
  { value: 'one_time', label: 'One-Time Fee' },
] as const;

const ACCEPTED_DOC_FILE_INPUT =
  'image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf';

const formatFileSizeLabel = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const DELIVERY_FORMATS: ActivityDeliveryFormat[] = [
  'In-Person Studio',
  'Outdoor Ground',
  'Online',
  'Hybrid',
];

const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const;

function formatUnitShort(unit: string): string {
  switch (unit) {
    case 'per_month':
      return 'per month';
    case 'per_session':
      return 'per session';
    case 'per_week':
      return 'per week';
    case 'per_course':
      return 'per course';
    case 'per_quarter':
      return 'per quarter';
    case 'per_year':
      return 'per year';
    case 'one_time':
      return 'one-time';
    default:
      return '';
  }
}

export const ActivityProviderAccountScreen: React.FC<
  ActivityProviderAccountScreenProps
> = ({ session, onSessionUpdated, onOpenDashboard }) => {
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);

  // Identity verification document (Government ID) reviewed by GharShala Admin
  const [idDocumentType, setIdDocumentType] = useState<string>(TUTOR_ID_DOCUMENT_OPTIONS[0]);
  const [idProofDoc, setIdProofDoc] = useState<ActivityProviderVerificationDocument | null>(null);
  const [uploadingIdDoc, setUploadingIdDoc] = useState(false);
  const [removingIdDoc, setRemovingIdDoc] = useState(false);
  const [idDocFeedback, setIdDocFeedback] = useState<{
    tone: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);
  const [idDocPreviewUrl, setIdDocPreviewUrl] = useState<string | null>(null);
  const idFileInputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // 1. Identity & Offering Details
  const [ownerName, setOwnerName] = useState(session.ownerName);
  const [businessName, setBusinessName] = useState(session.businessName);
  const [section, setSection] = useState<ActivitySectionName>('Class');
  const [category, setCategory] = useState<ActivityCategorySlug>('pottery');
  const [offeringTitle, setOfferingTitle] = useState(
    'Kids Hands-On Studio Batch'
  );
  const [specialitiesInput, setSpecialitiesInput] = useState(
    'small batch mentoring; hands-on projects; beginner friendly'
  );
  const [ageMin, setAgeMin] = useState<string>('5');
  const [ageMax, setAgeMax] = useState<string>('14');
  const [deliveryFormat, setDeliveryFormat] =
    useState<ActivityDeliveryFormat>('In-Person Studio');
  const [trialAvailable, setTrialAvailable] = useState(true);
  const [bookingEnabled, setBookingEnabled] = useState(true);
  const [isActive, setIsActive] = useState(true);

  // 2. Structured E-Commerce Address & Contact Details
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [area, setArea] = useState('Bandra West');
  const [pincode, setPincode] = useState('400050');
  const [city, setCity] = useState('Mumbai');
  const [stateName, setStateName] = useState('Maharashtra');
  const [suggestedLocalities, setSuggestedLocalities] = useState<string[]>([]);
  const [pinLookupStatus, setPinLookupStatus] = useState<string | null>(null);
  const [phone, setPhone] = useState(session.phone || '');
  const [phoneAlt, setPhoneAlt] = useState('');
  const [website, setWebsite] = useState('');
  const [instagram, setInstagram] = useState('');

  // 3. Pricing & Fee Details
  const [priceUnit, setPriceUnit] = useState<string>('per_month');
  const [priceMinInr, setPriceMinInr] = useState<string>('2500');
  const [priceMaxInr, setPriceMaxInr] = useState<string>('4000');
  const [priceNote, setPriceNote] = useState(
    'Materials included; Trial session available'
  );
  // Fee amount per fee unit (unit value -> ₹ text); each filled unit is shown to parents as a Booking Type
  const [unitFees, setUnitFees] = useState<Record<string, string>>({});

  // 4. Seats & Available Timing Slots
  const [totalSeats, setTotalSeats] = useState<number>(12);
  const [scheduleSummary, setScheduleSummary] = useState('');
  const [availableSlots, setAvailableSlots] = useState<ActivitySlotOption[]>([
    {
      id: `${session.providerKey}-slot-1`,
      label: 'Sat, Sun · 10:00 – 11:30 AM',
      days: 'Sat, Sun',
      timeRange: '10:00 – 11:30 AM',
      seatCapacity: 12,
    },
  ]);
  const [builderDays, setBuilderDays] = useState<string[]>(['Wed', 'Fri']);
  const [builderFromTime, setBuilderFromTime] = useState<string>('16:30');
  const [builderToTime, setBuilderToTime] = useState<string>('18:00');
  const [builderSeatCapacity, setBuilderSeatCapacity] = useState<number>(12);
  const [slotBuilderError, setSlotBuilderError] = useState<string | null>(null);

  const selectedCategoryMeta = useMemo(
    () =>
      ACTIVITY_CATEGORIES.find((c) => c.category === category) ||
      ACTIVITY_CATEGORIES[0],
    [category]
  );

  // Hydrate existing listing & structured address
  useEffect(() => {
    let active = true;
    setLoadingProfile(true);
    Promise.all([
      fetchActivityProviderListingByKey(session.providerKey),
      fetchActivityProviderAddress(session),
      fetchActivityProviderVerificationDocuments(session),
    ]).then(([listing, savedAddr, docs]) => {
      if (!active) return;
      const existingIdDoc = docs.find((d) => d.documentCategory === 'id_proof') || null;
      setIdProofDoc(existingIdDoc);
      if (existingIdDoc?.documentType) setIdDocumentType(existingIdDoc.documentType);
      if (listing) {
        setBusinessName(listing.provider_name || session.businessName);
        setSection(listing.section || 'Class');
        setCategory(listing.category || 'art-drawing');
        setOfferingTitle(listing.offering_title || '');
        setSpecialitiesInput(listing.specialities || '');
        setAgeMin(listing.age_min !== null ? String(listing.age_min) : '');
        setAgeMax(listing.age_max !== null ? String(listing.age_max) : '');
        if (listing.delivery_format) setDeliveryFormat(listing.delivery_format);
        setTrialAvailable(listing.trial_available !== false);
        setBookingEnabled(listing.booking_enabled !== false);
        setIsActive(listing.is_active !== false);

        if (listing.area) setArea(listing.area);
        if (listing.pincode) setPincode(listing.pincode);
        if (listing.city) setCity(listing.city);
        if (listing.address && !savedAddr?.addressLine1) {
          setAddressLine1(listing.address);
        }
        if (listing.phone) setPhone(listing.phone);
        if (listing.phone_alt) setPhoneAlt(listing.phone_alt);
        if (listing.website) setWebsite(listing.website);
        if (listing.instagram) setInstagram(listing.instagram);

        if (listing.price_unit && listing.price_unit !== 'unknown') {
          setPriceUnit(listing.price_unit);
        }
        setPriceMinInr(
          listing.price_min_inr !== null ? String(listing.price_min_inr) : ''
        );
        setPriceMaxInr(
          listing.price_max_inr !== null ? String(listing.price_max_inr) : ''
        );
        setPriceNote(listing.price_note || '');
        setUnitFees(
          Object.fromEntries(
            (listing.fee_structures || []).map((f) => [f.unit, String(f.amountInr)])
          )
        );
        setScheduleSummary(listing.schedule || '');
        if (listing.total_seats) {
          setTotalSeats(listing.total_seats);
          setBuilderSeatCapacity(listing.total_seats);
        }
        if (listing.available_slots && listing.available_slots.length > 0) {
          setAvailableSlots(listing.available_slots);
        }
      }

      if (savedAddr) {
        if (savedAddr.addressLine1) setAddressLine1(savedAddr.addressLine1);
        if (savedAddr.addressLine2) setAddressLine2(savedAddr.addressLine2);
        if (savedAddr.landmark) setLandmark(savedAddr.landmark);
        if (savedAddr.area) setArea(savedAddr.area);
        if (savedAddr.pincode) setPincode(savedAddr.pincode);
        if (savedAddr.city) setCity(savedAddr.city);
        if (savedAddr.state) setStateName(savedAddr.state);
      }

      setLoadingProfile(false);
    });
    return () => {
      active = false;
    };
  }, [session]);

  const handlePincodeChange = async (rawVal: string) => {
    const cleanPin = rawVal.replace(/\D/g, '').slice(0, 6);
    setPincode(cleanPin);
    if (cleanPin.length === 6) {
      setPinLookupStatus(
        'Looking up your city and area…'
      );
      const res = await lookupIndianPincode(cleanPin);
      if (res.data) {
        setCity(res.data.city);
        if (res.data.state) setStateName(res.data.state);
        setSuggestedLocalities(res.data.neighbourhoods);
        if (!area.trim() && res.data.neighbourhoods[0]) {
          setArea(res.data.neighbourhoods[0]);
        }
        setPinLookupStatus(
          `PIN ${cleanPin} verified (${res.data.city}, ${res.data.state}) — tap a locality below or type your own.`
        );
      } else if (res.error) {
        setSuggestedLocalities([]);
        setPinLookupStatus(res.error);
      }
    } else {
      setSuggestedLocalities([]);
      setPinLookupStatus(null);
    }
  };

  const toggleBuilderDay = (day: string) => {
    setBuilderDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const builderFormattedRange = useMemo(
    () => formatTimeWindowRange(builderFromTime, builderToTime),
    [builderFromTime, builderToTime]
  );

  const builderDurationLabel = useMemo(
    () => formatDurationLabel(builderFromTime, builderToTime),
    [builderFromTime, builderToTime]
  );

  const isBuilderTimeValid = useMemo(() => {
    const fromM = time24ToMinutes(builderFromTime);
    const toM = time24ToMinutes(builderToTime);
    return fromM >= 0 && toM > fromM;
  }, [builderFromTime, builderToTime]);

  const handleAddSlot = () => {
    setSlotBuilderError(null);
    if (builderDays.length === 0) {
      setSlotBuilderError('Please select at least one day of the week.');
      return;
    }
    if (!isBuilderTimeValid || !builderFormattedRange) {
      setSlotBuilderError('End time ("To") must be later than start time ("From").');
      return;
    }
    const orderedDays = WEEKDAYS.filter((d) => builderDays.includes(d));
    const daysText = orderedDays.join(', ');
    const label = `${daysText} · ${builderFormattedRange}`;
    const seats = Math.max(1, Math.min(200, Math.round(builderSeatCapacity || totalSeats || 12)));
    const newSlot: ActivitySlotOption = {
      id: `${session.providerKey}-slot-${Date.now()}`,
      label,
      days: daysText,
      timeRange: builderFormattedRange,
      seatCapacity: seats,
    };
    setAvailableSlots((prev) => [...prev, newSlot]);
  };

  const handleUpdateSlotSeats = (slotId: string, seats: number) => {
    const safeSeats = Math.max(1, Math.min(200, Math.round(seats || 1)));
    setAvailableSlots((prev) =>
      prev.map((s) => (s.id === slotId ? { ...s, seatCapacity: safeSeats } : s))
    );
  };

  const handleRemoveSlot = (slotId: string) => {
    setAvailableSlots((prev) => prev.filter((s) => s.id !== slotId));
  };

  const previewFullAddress = useMemo(() => {
    return [
      addressLine1.trim(),
      addressLine2.trim(),
      landmark.trim() ? `Near ${landmark.trim()}` : '',
      area.trim(),
      city.trim(),
      stateName.trim(),
      pincode.trim() ? `- ${pincode.trim()}` : '',
    ]
      .filter(Boolean)
      .join(', ');
  }, [addressLine1, addressLine2, landmark, area, city, stateName, pincode]);

  const previewPriceDisplay = useMemo(() => {
    const min = priceMinInr.trim() ? Number(priceMinInr) : null;
    const max = priceMaxInr.trim() ? Number(priceMaxInr) : null;
    const unitLabel = formatUnitShort(priceUnit);
    if (min !== null && !Number.isNaN(min) && max !== null && !Number.isNaN(max)) {
      if (min === max) {
        return { primary: `₹${min.toLocaleString('en-IN')}`, unitLabel };
      }
      return {
        primary: `₹${min.toLocaleString('en-IN')} – ₹${max.toLocaleString('en-IN')}`,
        unitLabel,
      };
    }
    if (min !== null && !Number.isNaN(min)) {
      return { primary: `From ₹${min.toLocaleString('en-IN')}`, unitLabel };
    }
    if (max !== null && !Number.isNaN(max)) {
      return { primary: `Up to ₹${max.toLocaleString('en-IN')}`, unitLabel };
    }
    return { primary: 'Enquire for fees', unitLabel: '' };
  }, [priceMinInr, priceMaxInr, priceUnit]);

  const previewAgeLabel = useMemo(() => {
    const min = ageMin.trim() ? Number(ageMin) : null;
    const max = ageMax.trim() ? Number(ageMax) : null;
    if (min !== null && max !== null) return `Ages ${min}–${max} yrs`;
    if (min !== null) return `Ages ${min}+ yrs`;
    if (max !== null) return `Up to ${max} yrs`;
    return 'All ages';
  }, [ageMin, ageMax]);

  const totalWeeklySeatCapacity = useMemo(
    () =>
      availableSlots.reduce((sum, s) => sum + Math.max(1, s.seatCapacity || 1), 0),
    [availableSlots]
  );

  // Release the local image preview object URL when it changes / on unmount
  useEffect(() => {
    return () => {
      if (idDocPreviewUrl) URL.revokeObjectURL(idDocPreviewUrl);
    };
  }, [idDocPreviewUrl]);

  const handleUploadIdDocument = async (file?: File) => {
    if (!file) return;
    setIdDocFeedback(null);
    setUploadingIdDoc(true);
    const res = await uploadActivityProviderVerificationDocument(session, {
      documentType: idDocumentType,
      file,
    });
    setUploadingIdDoc(false);

    if (res.error || !res.document) {
      setIdDocFeedback({
        tone: 'error',
        message: res.error || 'Could not upload document. Please try again.',
      });
      return;
    }

    setIdDocPreviewUrl(file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
    setIdProofDoc(res.document);
    setIdDocFeedback({
      tone: 'success',
      message: `${idDocumentType} uploaded securely. Our team will review it, and a Verified tick will appear on your activity card once approved.`,
    });
  };

  const handleRemoveIdDocument = async () => {
    setIdDocFeedback(null);
    setRemovingIdDoc(true);
    const res = await removeActivityProviderVerificationDocument(session);
    setRemovingIdDoc(false);

    if (!res.ok) {
      setIdDocFeedback({ tone: 'error', message: res.error || 'Could not remove document.' });
      return;
    }

    setIdDocPreviewUrl(null);
    setIdProofDoc(null);
    if (idFileInputRef.current) idFileInputRef.current.value = '';
    setIdDocFeedback({
      tone: 'info',
      message: 'Identification document removed. You can upload a replacement anytime.',
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    if (!businessName.trim()) {
      setError('Please enter your Studio / Academy / Provider Name.');
      return;
    }
    if (!offeringTitle.trim()) {
      setError('Please enter an Offering Title (e.g., Kids Pottery Batch).');
      return;
    }
    if (!area.trim()) {
      setError('Please enter your Area / Locality / Neighbourhood.');
      return;
    }
    if (availableSlots.length === 0) {
      setError(
        'Please add at least one bookable day & timing slot with seat capacity.'
      );
      return;
    }

    const feeStructures: ActivityFeeStructure[] = [];
    for (const unitOpt of PRICE_UNIT_OPTIONS) {
      const raw = (unitFees[unitOpt.value] || '').trim();
      if (!raw) continue;
      const amount = Number(raw);
      if (!Number.isFinite(amount) || amount < 0) {
        setError(`Please enter a valid fee amount for "${unitOpt.label}".`);
        return;
      }
      feeStructures.push({
        id: unitOpt.value,
        label: unitOpt.label,
        amountInr: Math.round(amount),
        unit: unitOpt.value,
      });
    }

    const parsedAgeMin = ageMin.trim() ? Math.max(1, Number(ageMin) || 0) : null;
    const parsedAgeMax = ageMax.trim() ? Math.max(1, Number(ageMax) || 0) : null;
    const parsedPriceMin = priceMinInr.trim()
      ? Math.max(0, Math.round(Number(priceMinInr) || 0))
      : null;
    const parsedPriceMax = priceMaxInr.trim()
      ? Math.max(0, Math.round(Number(priceMaxInr) || 0))
      : null;

    const payload: ActivityProviderProfilePayload = {
      ownerName: ownerName.trim() || session.ownerName,
      businessName: businessName.trim(),
      section,
      category,
      categoryName: selectedCategoryMeta.category_name,
      offeringTitle: offeringTitle.trim(),
      specialities: specialitiesInput.trim(),
      addressLine1: addressLine1.trim() || undefined,
      addressLine2: addressLine2.trim() || undefined,
      landmark: landmark.trim() || undefined,
      area: area.trim(),
      pincode: pincode.trim() || '400053',
      city: city.trim() || 'Mumbai',
      state: stateName.trim() || 'Maharashtra',
      phone: phone.trim() || undefined,
      phoneAlt: phoneAlt.trim() || undefined,
      website: website.trim() || undefined,
      instagram: instagram.trim() || undefined,
      ageMin: parsedAgeMin,
      ageMax: parsedAgeMax,
      priceMinInr: parsedPriceMin,
      priceMaxInr: parsedPriceMax,
      priceUnit,
      priceNote: priceNote.trim() || undefined,
      schedule:
        scheduleSummary.trim() ||
        availableSlots.map((s) => s.label).join(' | '),
      totalSeats: Math.max(1, Math.min(200, Math.round(totalSeats || 12))),
      availableSlots,
      feeStructures,
      bookingEnabled,
      trialAvailable,
      deliveryFormat,
      isActive,
    };

    setSaving(true);
    const res = await saveActivityProviderProfileAndPublish(session, payload);
    setSaving(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    onSessionUpdated({
      ...session,
      ownerName: payload.ownerName,
      businessName: payload.businessName,
      phone: payload.phone,
      profileCompleted: true,
    });
    setSavedNotice(
      'Your listing, seats and timing slots are now live. Parents can see these details and book seats from their dashboard.'
    );
  };

  if (loadingProfile) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-8">
        <p className="text-sm text-[var(--text-muted)]">
          Loading your Activity Provider Account...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="gs-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
              Activity Provider Account &amp; Public Listing · {session.email}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
              {businessName || session.businessName}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-2xl">
              Every detail you save here — offering title, category, age group,
              pricing, studio address, seat count, and timing slots — is
              displayed live to Mumbai parents for slot booking.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>View Bookings Dashboard</span>
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {savedNotice && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{savedNotice}</span>
            </div>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="text-xs font-bold text-emerald-800 underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Go to Dashboard
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Complete Provider Form */}
          <form onSubmit={handleSaveProfile} className="lg:col-span-8 space-y-6">
            {/* Section 1: Provider Identity & Activity Offering */}
            <section className="gs-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[var(--accent-teal)]" />
                  <span>1. Provider Identity &amp; Activity Offering</span>
                </h2>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent-teal)] cursor-pointer"
                  />
                  <span>Visible to Parents</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ap-biz-name"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Studio / Academy / Provider Name *
                  </label>
                  <input
                    id="ap-biz-name"
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g., Anika’s Clay & Pottery Studio"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ap-owner-name"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Owner / Coordinator Name *
                  </label>
                  <input
                    id="ap-owner-name"
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g., Anika Deshpande"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
                    Offering Type *
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Class', 'Workshop'] as ActivitySectionName[]).map(
                      (sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setSection(sec)}
                          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                            section === sec
                              ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                          }`}
                        >
                          {sec === 'Class' ? 'Regular Class' : 'Workshop / Camp'}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ap-category"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Activity Category *
                  </label>
                  <select
                    id="ap-category"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ActivityCategorySlug)
                    }
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                  >
                    {ACTIVITY_CATEGORIES.map((cat) => (
                      <option key={cat.category} value={cat.category}>
                        {cat.category_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="ap-title"
                  className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                >
                  Offering Title (Main headline on parent card) *
                </label>
                <input
                  id="ap-title"
                  type="text"
                  required
                  value={offeringTitle}
                  onChange={(e) => setOfferingTitle(e.target.value)}
                  placeholder="e.g., Kids Wheel Pottery & Hand-Building Studio"
                  className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="ap-specialities"
                  className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                >
                  Specialities &amp; Highlights (semicolon or comma separated)
                </label>
                <textarea
                  id="ap-specialities"
                  rows={2}
                  value={specialitiesInput}
                  onChange={(e) => setSpecialitiesInput(e.target.value)}
                  placeholder="e.g., wheel throwing; terracotta clay; glazing & kiln firing"
                  className="gs-input w-full px-3.5 py-2 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="ap-age-min"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Minimum Age (Years)
                  </label>
                  <input
                    id="ap-age-min"
                    type="number"
                    min={1}
                    max={25}
                    value={ageMin}
                    onChange={(e) => setAgeMin(e.target.value)}
                    placeholder="5"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ap-age-max"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Maximum Age (Years)
                  </label>
                  <input
                    id="ap-age-max"
                    type="number"
                    min={1}
                    max={25}
                    value={ageMax}
                    onChange={(e) => setAgeMax(e.target.value)}
                    placeholder="15"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ap-delivery-format"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Venue Format
                  </label>
                  <select
                    id="ap-delivery-format"
                    value={deliveryFormat}
                    onChange={(e) =>
                      setDeliveryFormat(e.target.value as ActivityDeliveryFormat)
                    }
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                  >
                    {DELIVERY_FORMATS.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bookingEnabled}
                    onChange={(e) => setBookingEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent-teal)] cursor-pointer"
                  />
                  <span>Enable instant parent slot booking on GharShalaHub</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={trialAvailable}
                    onChange={(e) => setTrialAvailable(e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent-teal)] cursor-pointer"
                  />
                  <span>Offer Trial Sessions for new kids</span>
                </label>
              </div>
            </section>

            {/* Section 2: Studio / Venue Address & Contact Details */}
            <section className="gs-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <MapPin className="w-5 h-5 text-[var(--accent-teal)]" />
                <span>2. Studio / Venue Address &amp; Contact Links</span>
              </h2>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="ap-addr1"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Unit, Floor, Building / Studio Name
                    </label>
                    <input
                      id="ap-addr1"
                      type="text"
                      value={addressLine1}
                      onChange={(e) => setAddressLine1(e.target.value)}
                      placeholder="e.g., Studio 3B, Pali Mala Heights"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ap-addr2"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Street, Road, Sector, Colony
                    </label>
                    <input
                      id="ap-addr2"
                      type="text"
                      value={addressLine2}
                      onChange={(e) => setAddressLine2(e.target.value)}
                      placeholder="e.g., Pali Mala Road, Off Carter Road"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="ap-area"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Area / Locality / Neighbourhood *
                    </label>
                    <input
                      id="ap-area"
                      type="text"
                      required
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="e.g., Bandra West, Powai, Andheri West"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ap-landmark"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Landmark (Optional)
                    </label>
                    <input
                      id="ap-landmark"
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="e.g., Near Pali Market"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label
                      htmlFor="ap-pin"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      6-Digit PIN Code *
                    </label>
                    <input
                      id="ap-pin"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => handlePincodeChange(e.target.value)}
                      placeholder="400050"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ap-city"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      City / Town *
                    </label>
                    <input
                      id="ap-city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Mumbai"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ap-state"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      State *
                    </label>
                    <select
                      id="ap-state"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    >
                      {INDIAN_STATES_AND_UTS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {pinLookupStatus && (
                  <p className="text-[11px] font-mono text-[var(--accent-teal)] flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span>{pinLookupStatus}</span>
                  </p>
                )}

                {suggestedLocalities.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                      Quick-fill Area / Locality for PIN {pincode}:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedLocalities.slice(0, 10).map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setArea(loc)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                            area.trim().toLowerCase() === loc.toLowerCase()
                              ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                              : 'bg-white text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                          }`}
                        >
                          {loc}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ap-phone"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Primary Phone / WhatsApp
                  </label>
                  <input
                    id="ap-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98207 44120"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ap-phone-alt"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Alternate Phone (Optional)
                  </label>
                  <input
                    id="ap-phone-alt"
                    type="tel"
                    value={phoneAlt}
                    onChange={(e) => setPhoneAlt(e.target.value)}
                    placeholder="+91 22 2640 0000"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ap-website"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Website URL (Optional)
                  </label>
                  <input
                    id="ap-website"
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yourstudio.in"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ap-instagram"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Instagram Handle (Optional)
                  </label>
                  <input
                    id="ap-instagram"
                    type="text"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="@yourstudio"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Pricing & Fees */}
            <section className="gs-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <IndianRupee className="w-5 h-5 text-[var(--accent-teal)]" />
                <span>3. Fees &amp; Pricing</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="ap-price-unit"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Billing period
                  </label>
                  <select
                    id="ap-price-unit"
                    value={priceUnit}
                    onChange={(e) => setPriceUnit(e.target.value)}
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                  >
                    {PRICE_UNIT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="ap-price-min"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Minimum Fee (₹)
                  </label>
                  <input
                    id="ap-price-min"
                    type="number"
                    min={0}
                    value={priceMinInr}
                    onChange={(e) => setPriceMinInr(e.target.value)}
                    placeholder="2500"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ap-price-max"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Maximum Fee (₹, optional)
                  </label>
                  <input
                    id="ap-price-max"
                    type="number"
                    min={0}
                    value={priceMaxInr}
                    onChange={(e) => setPriceMaxInr(e.target.value)}
                    placeholder="4000"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ap-price-note"
                  className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                >
                  Fee Note / Trial Pricing Info (shown on parent card)
                </label>
                <input
                  id="ap-price-note"
                  type="text"
                  value={priceNote}
                  onChange={(e) => setPriceNote(e.target.value)}
                  placeholder="e.g., Trial ₹650; includes clay, tools & kiln firing"
                  className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm"
                />
              </div>

              {/* Fee per fee unit -> parents' Booking Type dropdown */}
              <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
                <div>
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Prices by plan (shown to parents as booking options)
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Enter a fee for each unit you offer. Every unit with a fee appears in the
                    parents&apos; Booking Type list with its price. Leave blank to not offer it.
                    If all are blank, parents see the standard booking types at your minimum fee.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {PRICE_UNIT_OPTIONS.map((unitOpt) => (
                    <div key={unitOpt.value}>
                      <label
                        htmlFor={`ap-unit-fee-${unitOpt.value}`}
                        className="block text-[11px] font-semibold text-[var(--text-main)] mb-1"
                      >
                        {unitOpt.label} (₹)
                      </label>
                      <input
                        id={`ap-unit-fee-${unitOpt.value}`}
                        type="number"
                        min={0}
                        value={unitFees[unitOpt.value] || ''}
                        onChange={(e) =>
                          setUnitFees((prev) => ({ ...prev, [unitOpt.value]: e.target.value }))
                        }
                        placeholder="Not offered"
                        className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Section 4: Seats & Bookable Availability Slots */}
            <section className="gs-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-[var(--accent-teal)]" />
                  <span>4. Seats &amp; Bookable Timing Slots</span>
                </h2>
                <span className="text-xs font-mono text-[var(--accent-teal)] font-semibold">
                  {availableSlots.length} slot
                  {availableSlots.length === 1 ? '' : 's'} ·{' '}
                  {totalWeeklySeatCapacity} total seats
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="ap-default-seats"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Default Seats per Batch *
                  </label>
                  <input
                    id="ap-default-seats"
                    type="number"
                    min={1}
                    max={200}
                    value={totalSeats}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value) || 1);
                      setTotalSeats(val);
                      setBuilderSeatCapacity(val);
                    }}
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="ap-schedule-summary"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Short Schedule Summary (Optional — auto-built from slots if
                    blank)
                  </label>
                  <input
                    id="ap-schedule-summary"
                    type="text"
                    value={scheduleSummary}
                    onChange={(e) => setScheduleSummary(e.target.value)}
                    placeholder="e.g., Wed, Fri 4:30 PM & Sat, Sun 10:30 AM"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm"
                  />
                </div>
              </div>

              {/* Active Bookable Slots List */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-main)]">
                  Configured Bookable Slots (shown in parent’s “Select Timing
                  Slot” dropdown with live seats remaining)
                </p>
                {availableSlots.length === 0 ? (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    No timing slots added yet. Use the slot builder below to add
                    days, times, and seat capacity.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {availableSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Clock className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-mono font-bold text-[var(--text-main)]">
                              {slot.label}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Days: {slot.days}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                            <Users className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                            <span>Seats:</span>
                            <input
                              type="number"
                              min={1}
                              max={200}
                              value={slot.seatCapacity}
                              onChange={(e) =>
                                handleUpdateSlotSeats(
                                  slot.id,
                                  Number(e.target.value) || 1
                                )
                              }
                              className="gs-input w-16 min-h-[34px] px-2 py-1 rounded-lg font-mono text-xs tabular-nums bg-white"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveSlot(slot.id)}
                            aria-label={`Remove ${slot.label}`}
                            className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add New Timing Slot Builder */}
              <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-3">
                <p className="text-xs font-bold text-[var(--text-main)]">
                  Add a Bookable Batch / Timing Slot
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((day) => {
                    const active = builderDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleBuilderDay(day)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                            : 'bg-white text-[var(--text-main)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="ap-slot-from-time"
                      className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
                    >
                      From Time *
                    </label>
                    <input
                      id="ap-slot-from-time"
                      type="time"
                      value={builderFromTime}
                      onChange={(e) => {
                        setBuilderFromTime(e.target.value);
                        setSlotBuilderError(null);
                      }}
                      className="gs-input w-full min-h-[40px] px-3 py-1.5 rounded-xl font-mono tabular-nums text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ap-slot-to-time"
                      className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
                    >
                      To Time *
                    </label>
                    <input
                      id="ap-slot-to-time"
                      type="time"
                      value={builderToTime}
                      onChange={(e) => {
                        setBuilderToTime(e.target.value);
                        setSlotBuilderError(null);
                      }}
                      className="gs-input w-full min-h-[40px] px-3 py-1.5 rounded-xl font-mono tabular-nums text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ap-slot-seats"
                      className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
                    >
                      Seat Capacity
                    </label>
                    <input
                      id="ap-slot-seats"
                      type="number"
                      min={1}
                      max={200}
                      value={builderSeatCapacity}
                      onChange={(e) =>
                        setBuilderSeatCapacity(
                          Math.max(1, Number(e.target.value) || 1)
                        )
                      }
                      className="gs-input w-full min-h-[40px] px-3 py-1.5 rounded-xl font-mono tabular-nums text-xs bg-white"
                    />
                  </div>
                </div>

                {/* Live formatted slot & duration preview */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  {isBuilderTimeValid && builderDurationLabel ? (
                    <p className="font-mono text-[var(--accent-teal)] font-semibold">
                      Slot preview:{' '}
                      {WEEKDAYS.filter((d) => builderDays.includes(d)).join(', ') ||
                        'Select days'}{' '}
                      · {builderFormattedRange} ({builderDurationLabel})
                    </p>
                  ) : (
                    <p className="text-rose-700 font-semibold">
                      End time (&ldquo;To&rdquo;) must be later than start time
                      (&ldquo;From&rdquo;).
                    </p>
                  )}
                </div>

                {slotBuilderError && (
                  <p className="text-xs text-rose-700 font-medium">
                    {slotBuilderError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleAddSlot}
                  disabled={!isBuilderTimeValid || builderDays.length === 0}
                  className="gs-btn-outline min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4 text-[var(--accent-teal)]" />
                  <span>Add Timing Slot</span>
                </button>
              </div>
            </section>

            {/* Section 5: Identity Verification (reviewed by GharShala Admin) */}
            <section className="gs-card rounded-2xl p-6 space-y-4">
              <div className="pb-3 border-b border-[var(--border-subtle)] space-y-1">
                <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2">
                  <BadgeCheck className="w-5 h-5 text-[var(--accent-teal)]" />
                  <span>5. Identity Verification</span>
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Upload a valid government ID of the owner. It is stored privately and only
                  GharShalaHub Admin can view it. Once approved, a Verified tick appears on your
                  activity card in the Parent Dashboard.
                </p>
              </div>

              <div className="rounded-xl bg-white border border-[var(--border-subtle)] p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-7">
                    <label
                      htmlFor="ap-id-doc-type"
                      className="block text-xs font-bold text-[var(--text-main)] mb-1.5 flex items-center gap-1.5"
                    >
                      <IdCard className="w-4 h-4 text-[var(--accent-teal)]" />
                      <span>Valid Identification Document</span>
                    </label>
                    <select
                      id="ap-id-doc-type"
                      value={idDocumentType}
                      onChange={(e) => setIdDocumentType(e.target.value)}
                      className="gs-input w-full min-h-[40px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    >
                      {TUTOR_ID_DOCUMENT_OPTIONS.map((idOption) => (
                        <option key={idOption} value={idOption}>
                          {idOption}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-5 flex sm:justify-end">
                    <input
                      ref={idFileInputRef}
                      id="ap-id-proof-file"
                      type="file"
                      accept={ACCEPTED_DOC_FILE_INPUT}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        void handleUploadIdDocument(f);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                    <label
                      htmlFor="ap-id-proof-file"
                      className={`gs-btn-outline min-h-[40px] w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        uploadingIdDoc ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                      <span>
                        {uploadingIdDoc
                          ? 'Uploading...'
                          : idProofDoc
                            ? 'Replace ID Image / PDF'
                            : 'Attach ID Image / PDF'}
                      </span>
                    </label>
                  </div>
                </div>

                {idProofDoc ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {idDocPreviewUrl ? (
                        <img
                          src={idDocPreviewUrl}
                          alt="Uploaded identification document preview"
                          className="w-11 h-11 rounded-lg object-cover border border-[var(--border-subtle)] shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-white border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-[var(--accent-teal)]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-main)] truncate">
                          {idProofDoc.documentType} — {idProofDoc.originalFileName}
                        </p>
                        <p className="text-[11px] font-mono text-[var(--text-muted)]">
                          {idProofDoc.mimeType === 'application/pdf' ? 'PDF' : 'Image'} ·{' '}
                          {formatFileSizeLabel(idProofDoc.fileSizeBytes)}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span
                            className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md border ${
                              idProofDoc.verificationStatus === 'verified'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : idProofDoc.verificationStatus === 'rejected'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {idProofDoc.verificationStatus === 'verified'
                              ? 'Verified by Admin'
                              : idProofDoc.verificationStatus === 'rejected'
                                ? 'Rejected — Re-upload Needed'
                                : 'Pending Admin Verification'}
                          </span>
                          {idProofDoc.adminNotes && (
                            <span className="text-[11px] text-rose-700">
                              Note: {idProofDoc.adminNotes}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={removingIdDoc}
                      onClick={() => void handleRemoveIdDocument()}
                      className="text-xs font-semibold text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{removingIdDoc ? 'Removing...' : 'Remove'}</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Choose Aadhaar Card, Driving License, Passport, PAN Card, or Voter ID and
                    attach a clear scan or photo (JPG, PNG, WebP, or PDF, max 5 MB).
                  </p>
                )}

                {idDocFeedback && (
                  <p
                    role={idDocFeedback.tone === 'error' ? 'alert' : 'status'}
                    className={`text-[11px] font-medium px-3 py-2 rounded-lg border ${
                      idDocFeedback.tone === 'error'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : idDocFeedback.tone === 'success'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {idDocFeedback.message}
                  </p>
                )}
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="submit"
                disabled={saving}
                className="gs-btn-primary min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>
                  {saving
                    ? 'Publishing Activity Listing...'
                    : 'Save & Publish Activity Listing'}
                </span>
              </button>
            </div>
          </form>

          {/* Right Column: Live Parent Dashboard Preview */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
            <div className="gs-card rounded-2xl overflow-hidden border border-[var(--accent-teal)]/35">
              {/* Preview Label Bar */}
              <div className="px-4 py-2.5 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] inline-flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Live Parent Dashboard Preview</span>
                </p>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  {isActive ? 'Visible' : 'Paused'}
                </span>
              </div>

              {/* Pastel Category Header matching ActivitiesDirectorySection */}
              <div
                style={{
                  background: `linear-gradient(135deg, ${selectedCategoryMeta.gradientFrom} 0%, ${selectedCategoryMeta.gradientTo} 100%)`,
                }}
                className="relative overflow-hidden px-4 py-3.5 border-b border-black/5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p
                    style={{ color: selectedCategoryMeta.accentHex }}
                    className="text-xs font-mono font-bold truncate"
                  >
                    {section} · {selectedCategoryMeta.category_name}
                  </p>
                  <p
                    style={{ color: selectedCategoryMeta.accentHex }}
                    className="text-[11px] font-medium opacity-85 flex items-center gap-1.5 mt-0.5 truncate"
                  >
                    <Clock className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {scheduleSummary.trim() ||
                        availableSlots[0]?.label ||
                        'Schedule on request'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono shrink-0">{previewAgeLabel}</span>
                  </p>
                </div>
                <span className="px-2 py-1 rounded-lg bg-white/85 text-[var(--text-main)] border border-black/10 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0">
                  <Bookmark className="w-3 h-3" />
                  <span>Save</span>
                </span>
              </div>

              {/* Card Body Preview */}
              <div className="p-4 space-y-3.5 bg-[var(--bg-surface)]">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-semibold text-[var(--accent-teal)] truncate">
                      {businessName || session.businessName}
                    </span>
                    <span className="text-[10px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0">
                      {deliveryFormat}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[var(--text-main)] leading-snug">
                    {offeringTitle || 'Untitled Offering'}
                  </h3>
                  {specialitiesInput.trim() && (
                    <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                      <strong className="font-medium text-[var(--text-main)]">
                        Specialities:
                      </strong>{' '}
                      {specialitiesInput.split(';').join(', ')}
                    </p>
                  )}
                </div>

                {/* Location & Fee Row */}
                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[var(--border-subtle)] text-xs">
                  <div className="flex items-start gap-1.5 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--text-main)] truncate">
                        {area || 'Area not set'}{city ? `, ${city}` : ''}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">
                        {pincode ? `PIN ${pincode}` : 'PIN not set'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-[var(--text-muted)]">
                      Fee Estimate
                    </p>
                    <p className="font-mono font-bold text-xs text-[var(--accent-teal)]">
                      {previewPriceDisplay.primary}{' '}
                      {previewPriceDisplay.unitLabel && (
                        <span className="font-normal text-[10px] text-[var(--text-muted)]">
                          {previewPriceDisplay.unitLabel}
                        </span>
                      )}
                    </p>
                    {priceNote.trim() && (
                      <p className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate">
                        {priceNote}
                      </p>
                    )}
                  </div>
                </div>

                {/* Bookable Slots & Seats Preview */}
                <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                    <span>Bookable Slots ({availableSlots.length})</span>
                    <span className="text-[var(--accent-teal)] font-semibold">
                      {trialAvailable ? 'Trial Available' : 'No trial – direct enrolment'}
                    </span>
                  </div>
                  {availableSlots.slice(0, 4).map((slot) => (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between gap-2 text-[11px] bg-[var(--bg-canvas)] px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)]"
                    >
                      <span className="font-mono text-[var(--text-main)] truncate">
                        {slot.label}
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-emerald-700 shrink-0">
                        {slot.seatCapacity} seats
                      </span>
                    </div>
                  ))}
                </div>

                {/* Contact Links Preview */}
                <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
                  {phone.trim() && (
                    <span className="inline-flex items-center gap-1 font-mono text-[var(--text-main)]">
                      <Phone className="w-3 h-3 text-[var(--accent-teal)]" />
                      {phone}
                    </span>
                  )}
                  {website.trim() && (
                    <span className="inline-flex items-center gap-1 text-[var(--accent-teal)] font-semibold">
                      <Globe className="w-3 h-3" />
                      Website
                    </span>
                  )}
                  {instagram.trim() && (
                    <span className="inline-flex items-center gap-1">
                      <Instagram className="w-3 h-3" />
                      {instagram}
                    </span>
                  )}
                </div>

                {previewFullAddress && (
                  <p className="text-[11px] text-[var(--text-muted)] bg-[var(--bg-canvas)] p-2.5 rounded-lg border border-[var(--border-subtle)]">
                    <span className="font-semibold text-[var(--text-main)]">
                      Venue:{' '}
                    </span>
                    {previewFullAddress}
                  </p>
                )}

                {bookingEnabled && (
                  <div className="w-full min-h-[38px] rounded-xl bg-[var(--accent-teal)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 opacity-95">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Book Activity Slot</span>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
