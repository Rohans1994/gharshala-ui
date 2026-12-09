import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  IdCard,
  IndianRupee,
  LayoutDashboard,
  Lock,
  MapPin,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { CatalogStageCode } from '../data/niosSubjectProjectsCatalog.ts';
import {
  StageSubjectItem,
  getStageSchemeHint,
  getStageSubjectGroups,
} from '../engine/timetableEngine.ts';
import {
  TUTOR_LEVEL_LABELS,
  TUTOR_SUBJECT_DOMAINS,
  TutorDeliveryMode,
  TutorProfile,
  TutorRateTier,
  TutorSlotOption,
  TutorSubjectDomain,
  TutorTimingBucket,
} from '../data/mumbaiTutorsCatalog.ts';
import {
  TUTOR_ID_DOCUMENT_OPTIONS,
  TUTOR_MAX_DOCUMENT_BYTES,
  TUTOR_QUALIFICATION_OPTIONS,
  TutorAccountSession,
  TutorDocumentCategory,
  TutorIdDocumentType,
  TutorProfileFormPayload,
  TutorVerificationDocument,
  fetchTutorProfileByKey,
  fetchTutorStructuredAddress,
  fetchTutorVerificationDocuments,
  removeTutorVerificationDocument,
  saveTutorProfileAndPublish,
  uploadTutorVerificationDocument,
} from '../lib/api/index.ts';
import { lookupIndianPincode } from '../lib/pincodeApi.ts';
import {
  deriveTutorTimingBucket,
  formatDurationLabel,
  formatTimeWindowRange,
  time24ToMinutes,
} from '../lib/timeWindowUtils.ts';

interface TutorAccountScreenProps {
  session: TutorAccountSession;
  onSessionUpdated: (next: TutorAccountSession) => void;
  onOpenDashboard: () => void;
}

const ALL_LEVEL_OPTIONS: { code: CatalogStageCode; short: string }[] = [
  { code: 'LEVEL_A', short: 'OBE Level A (Classes I–III)' },
  { code: 'LEVEL_B', short: 'OBE Level B (Classes IV–V)' },
  { code: 'LEVEL_C', short: 'OBE Level C (Classes VI–VIII)' },
  { code: 'SECONDARY_10', short: 'Secondary (Class X)' },
];

const LEVEL_SORT_ORDER: CatalogStageCode[] = [
  'LEVEL_A',
  'LEVEL_B',
  'LEVEL_C',
  'SECONDARY_10',
];

function inferSubjectDomainFromNiosItem(
  item: StageSubjectItem
): TutorSubjectDomain | null {
  const lower = `${item.name} ${item.code}`.toLowerCase();
  if (lower.includes('math')) return 'Mathematics';
  if (
    lower.includes('science') &&
    !lower.includes('social') &&
    !lower.includes('home')
  ) {
    return 'Science & EVS';
  }
  if (lower.includes('environmental') || lower.includes('evs')) {
    return 'Science & EVS';
  }
  if (lower.includes('english')) return 'English';
  if (lower.includes('social')) return 'Social Science';
  if (lower.includes('hindi') || lower.includes('marathi')) {
    return 'Hindi & Marathi';
  }
  if (lower.includes('computer') || lower.includes('data entry')) {
    return 'Computer & Data Entry';
  }
  if (
    lower.includes('economics') ||
    lower.includes('business') ||
    lower.includes('account')
  ) {
    return 'Economics & Business';
  }
  if (
    lower.includes('sanskrit') ||
    lower.includes('veda') ||
    lower.includes('vijnana') ||
    lower.includes('yoga') ||
    lower.includes('indian culture')
  ) {
    return 'Sanskrit, IKT & Yoga';
  }
  return null;
}

function formatNiosCodeForStage(
  stageCode: CatalogStageCode,
  rawCode: string
): string {
  const clean = rawCode.trim();
  if (!clean) return '';
  if (stageCode === 'SECONDARY_10' && /^\d{3}$/.test(clean)) {
    return `NIOS ${clean}`;
  }
  return clean;
}

const LANGUAGE_OPTIONS = [
  'English',
  'Hindi',
  'Marathi',
  'Gujarati',
  'Tamil',
  'Bengali',
  'Sanskrit',
  'French',
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const parseQualificationIntoParts = (
  raw: string
): { degree: string; detail: string } => {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { degree: 'M.Sc., B.Ed.', detail: '' };
  }

  for (const option of TUTOR_QUALIFICATION_OPTIONS) {
    if (option === 'Other') continue;
    if (trimmed.toLowerCase() === option.toLowerCase()) {
      return { degree: option, detail: '' };
    }
    const sep = `${option} — `;
    if (trimmed.toLowerCase().startsWith(sep.toLowerCase())) {
      return { degree: option, detail: trimmed.slice(sep.length).trim() };
    }
  }

  return { degree: 'Other', detail: trimmed };
};

const formatFileSizeLabel = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const ACCEPTED_DOC_FILE_INPUT =
  'image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf';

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

export const TutorAccountScreen: React.FC<TutorAccountScreenProps> = ({
  session,
  onSessionUpdated,
  onOpenDashboard,
}) => {
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Identity & Credentials
  const [name, setName] = useState(session.fullName);
  const [phone, setPhone] = useState(session.phone || '');
  const [headline, setHeadline] = useState('NIOS Homeschool Subject Specialist');
  const [selectedDegree, setSelectedDegree] = useState<string>('M.Sc., B.Ed.');
  const [qualificationDetail, setQualificationDetail] = useState<string>('');
  const [experienceYears, setExperienceYears] = useState<number>(5);
  const [bio, setBio] = useState('');
  const [tmaSupport, setTmaSupport] = useState(true);
  const [isActive, setIsActive] = useState(true);

  // Admin Verification Documents (Degree Certificate + Valid Government ID)
  const [idDocumentType, setIdDocumentType] =
    useState<TutorIdDocumentType>('Aadhaar Card');
  const [degreeDoc, setDegreeDoc] = useState<TutorVerificationDocument | null>(null);
  const [idProofDoc, setIdProofDoc] = useState<TutorVerificationDocument | null>(null);
  const [uploadingCategory, setUploadingCategory] =
    useState<TutorDocumentCategory | null>(null);
  const [removingCategory, setRemovingCategory] =
    useState<TutorDocumentCategory | null>(null);
  const [docFeedback, setDocFeedback] = useState<{
    category: TutorDocumentCategory;
    tone: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);
  const [localPreviewUrls, setLocalPreviewUrls] = useState<
    Partial<Record<TutorDocumentCategory, string>>
  >({});
  const localPreviewUrlsRef = useRef(localPreviewUrls);
  localPreviewUrlsRef.current = localPreviewUrls;
  const degreeFileInputRef = useRef<HTMLInputElement | null>(null);
  const idFileInputRef = useRef<HTMLInputElement | null>(null);

  const qualification = useMemo(() => {
    const cleanDetail = qualificationDetail.trim();
    if (selectedDegree === 'Other') {
      return cleanDetail;
    }
    return cleanDetail ? `${selectedDegree} — ${cleanDetail}` : selectedDegree;
  }, [selectedDegree, qualificationDetail]);

  // Levels, Subjects, Codes & Languages
  const [levels, setLevels] = useState<CatalogStageCode[]>([
    'LEVEL_B',
    'LEVEL_C',
    'SECONDARY_10',
  ]);
  const [activeSubjectLevelTab, setActiveSubjectLevelTab] =
    useState<CatalogStageCode>('LEVEL_B');
  const [expandedSubjectGroups, setExpandedSubjectGroups] = useState<
    Record<string, boolean>
  >({});
  const [subjects, setSubjects] = useState<string[]>([
    'Mathematics (B103)',
    'Science (C105)',
  ]);
  const [customSubjectInput, setCustomSubjectInput] = useState('');
  const [subjectDomains, setSubjectDomains] = useState<TutorSubjectDomain[]>([
    'Mathematics',
    'Science & EVS',
  ]);
  const [niosCodesInput, setNiosCodesInput] = useState('B103, C105');
  const [languages, setLanguages] = useState<string[]>(['English', 'Hindi']);

  // Delivery Mode & Location (E-commerce structured address)
  const [deliveryMode, setDeliveryMode] =
    useState<TutorDeliveryMode>('Online & Offline');
  const [offlineFormat, setOfflineFormat] = useState(
    'Home visit or Tutor Study Space'
  );
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [pincode, setPincode] = useState('400053');
  const [area, setArea] = useState('Andheri West');
  const [suggestedLocalities, setSuggestedLocalities] = useState<string[]>([]);
  const [city, setCity] = useState('Mumbai');
  const [stateName, setStateName] = useState('Maharashtra');
  const [travelRadiusKm, setTravelRadiusKm] = useState<number>(6);
  const [pinLookupStatus, setPinLookupStatus] = useState<string | null>(null);

  // Pricing & Session Plan Fees (matching Parent Dashboard & Booking Modal)
  const [monthlyFeeOnlineInr, setMonthlyFeeOnlineInr] = useState<number>(3000);
  const [monthlyFeeOfflineInr, setMonthlyFeeOfflineInr] = useState<number>(4000);
  const [trialSessionFeeInr, setTrialSessionFeeInr] = useState<number>(500);
  const [weeklyRecurringFeeInr, setWeeklyRecurringFeeInr] =
    useState<number>(2200);
  const [monthlyPack8SessionsInr, setMonthlyPack8SessionsInr] =
    useState<number>(4800);
  const [rates, setRates] = useState<TutorRateTier[]>([]);
  const [newTierGrade, setNewTierGrade] = useState('6th – 8th (OBE Level C)');
  const [newTierClassMin, setNewTierClassMin] = useState(6);
  const [newTierClassMax, setNewTierClassMax] = useState(8);
  const [newTierFee, setNewTierFee] = useState(3000);

  // Available Days & Timing Slots
  const [availableSlots, setAvailableSlots] = useState<TutorSlotOption[]>([
    {
      id: `${session.tutorKey}-slot-1`,
      label: 'Mon / Wed · 05:30 – 06:30 PM',
      bucket: 'Evening',
      days: 'Mon, Wed',
      timeRange: '05:30 – 06:30 PM',
      supportedModes: ['Online', 'Offline'],
    },
  ]);
  const [builderDays, setBuilderDays] = useState<string[]>(['Tue', 'Thu']);
  const [builderFromTime, setBuilderFromTime] = useState<string>('17:00');
  const [builderToTime, setBuilderToTime] = useState<string>('18:00');
  const [builderBucket, setBuilderBucket] =
    useState<TutorTimingBucket>('Evening');
  const [builderModes, setBuilderModes] = useState<('Online' | 'Offline')[]>([
    'Online',
    'Offline',
  ]);
  const [slotBuilderError, setSlotBuilderError] = useState<string | null>(null);

  // Hydrate existing tutor listing & verification documents from Supabase / catalog
  useEffect(() => {
    let active = true;
    setLoadingProfile(true);
    Promise.all([
      fetchTutorProfileByKey(session.tutorKey),
      fetchTutorVerificationDocuments(session),
      fetchTutorStructuredAddress(session),
    ]).then(([prof, docs, savedAddress]) => {
      if (!active) return;
      if (prof) {
        setName(prof.name || session.fullName);
        setHeadline(prof.headline || 'NIOS Homeschool Tutor');
        const parsedQual = parseQualificationIntoParts(prof.qualification || '');
        setSelectedDegree(parsedQual.degree);
        setQualificationDetail(parsedQual.detail);
        setExperienceYears(prof.experienceYears ?? 0);
        setBio(prof.bio || '');
        setTmaSupport(Boolean(prof.tmaSupport));
        setLevels(prof.levels.length > 0 ? prof.levels : ['LEVEL_B', 'LEVEL_C']);
        setSubjects(
          prof.subjects && prof.subjects.length > 0
            ? prof.subjects
            : prof.subjectDomains
        );
        setSubjectDomains(
          prof.subjectDomains.length > 0 ? prof.subjectDomains : ['Mathematics']
        );
        setNiosCodesInput((prof.niosSubjectCodes || []).join(', '));
        setLanguages(
          prof.languages.length > 0 ? prof.languages : ['English', 'Hindi']
        );
        setDeliveryMode(prof.deliveryMode || 'Online & Offline');
        setOfflineFormat(prof.offlineFormat || '');
        if (prof.pincode) setPincode(prof.pincode);
        if (prof.area) setArea(prof.area);
        if (prof.city) setCity(prof.city);
        if (prof.travelRadiusKm !== undefined) {
          setTravelRadiusKm(prof.travelRadiusKm);
        }
        const hydratedOnlineMonthly =
          prof.monthlyFeeOnlineInr !== null &&
          prof.monthlyFeeOnlineInr !== undefined
            ? prof.monthlyFeeOnlineInr
            : prof.feeMinInr && prof.feeMinInr > 0
              ? prof.feeMinInr
              : prof.monthlyPack8SessionsInr > 0
                ? prof.monthlyPack8SessionsInr
                : 3000;
        const hydratedOfflineMonthly =
          prof.monthlyFeeOfflineInr !== null &&
          prof.monthlyFeeOfflineInr !== undefined
            ? prof.monthlyFeeOfflineInr
            : prof.feeMaxInr && prof.feeMaxInr > 0
              ? prof.feeMaxInr
              : hydratedOnlineMonthly;
        const hydratedTrialFee =
          prof.trialSessionFeeInr !== null &&
          prof.trialSessionFeeInr !== undefined
            ? prof.trialSessionFeeInr
            : prof.hourlyFeeOnlineInr > 0
              ? prof.hourlyFeeOnlineInr
              : Math.max(150, Math.round(hydratedOnlineMonthly / 12));
        const hydratedWeeklyFee =
          prof.weeklyRecurringFeeInr !== null &&
          prof.weeklyRecurringFeeInr !== undefined
            ? prof.weeklyRecurringFeeInr
            : Math.round(hydratedOnlineMonthly * 0.75);
        const hydratedMonthly8x =
          prof.monthlyPack8SessionsInr > 0
            ? prof.monthlyPack8SessionsInr
            : hydratedOnlineMonthly;

        setMonthlyFeeOnlineInr(hydratedOnlineMonthly);
        setMonthlyFeeOfflineInr(hydratedOfflineMonthly);
        setTrialSessionFeeInr(hydratedTrialFee);
        setWeeklyRecurringFeeInr(hydratedWeeklyFee);
        setMonthlyPack8SessionsInr(hydratedMonthly8x);
        setRates(prof.rates || []);
        if (prof.availableSlots.length > 0) {
          setAvailableSlots(prof.availableSlots);
        }
      }

      if (savedAddress) {
        if (savedAddress.addressLine1) setAddressLine1(savedAddress.addressLine1);
        if (savedAddress.addressLine2) setAddressLine2(savedAddress.addressLine2);
        if (savedAddress.landmark) setLandmark(savedAddress.landmark);
        if (savedAddress.area) setArea(savedAddress.area);
        if (savedAddress.pincode) setPincode(savedAddress.pincode);
        if (savedAddress.city) setCity(savedAddress.city);
        if (savedAddress.state) setStateName(savedAddress.state);
      }

      const existingDegreeDoc =
        docs.find((d) => d.documentCategory === 'degree_certificate') || null;
      const existingIdDoc =
        docs.find((d) => d.documentCategory === 'id_proof') || null;
      setDegreeDoc(existingDegreeDoc);
      setIdProofDoc(existingIdDoc);
      if (
        existingIdDoc?.documentType &&
        (TUTOR_ID_DOCUMENT_OPTIONS as readonly string[]).includes(
          existingIdDoc.documentType
        )
      ) {
        setIdDocumentType(existingIdDoc.documentType as TutorIdDocumentType);
      }

      setLoadingProfile(false);
    });
    return () => {
      active = false;
    };
  }, [session]);

  // Clean up any remaining local object URLs only when the component unmounts
  useEffect(() => {
    return () => {
      Object.values(localPreviewUrlsRef.current).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, []);

  const handleUploadVerificationDoc = async (
    category: TutorDocumentCategory,
    file: File | undefined
  ) => {
    if (!file) return;
    setDocFeedback(null);

    if (file.size > TUTOR_MAX_DOCUMENT_BYTES) {
      setDocFeedback({
        category,
        tone: 'error',
        message: 'File is larger than 5 MB. Please upload an image or PDF up to 5 MB.',
      });
      return;
    }

    const docType =
      category === 'degree_certificate'
        ? qualification.trim() || selectedDegree
        : idDocumentType;

    if (!docType) {
      setDocFeedback({
        category,
        tone: 'error',
        message:
          category === 'degree_certificate'
            ? 'Please select or enter your qualification/degree before attaching your certificate.'
            : 'Please select a valid identification document type first.',
      });
      return;
    }

    setUploadingCategory(category);
    const res = await uploadTutorVerificationDocument(session, {
      category,
      documentType: docType,
      file,
    });
    setUploadingCategory(null);

    if (res.error || !res.document) {
      setDocFeedback({
        category,
        tone: 'error',
        message: res.error || 'Could not upload document. Please try again.',
      });
      return;
    }

    // Create safe local object URL preview for images uploaded in this session
    if (file.type.startsWith('image/')) {
      const nextPreview = URL.createObjectURL(file);
      setLocalPreviewUrls((prev) => {
        const oldUrl = prev[category];
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        return { ...prev, [category]: nextPreview };
      });
    } else {
      setLocalPreviewUrls((prev) => {
        const oldUrl = prev[category];
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        const copy = { ...prev };
        delete copy[category];
        return copy;
      });
    }

    if (category === 'degree_certificate') {
      setDegreeDoc(res.document);
    } else {
      setIdProofDoc(res.document);
    }

    setDocFeedback({
      category,
      tone: 'success',
      message: `${
        category === 'degree_certificate' ? 'Degree certificate' : `${idDocumentType}`
      } uploaded securely. Our team will verify it shortly.`,
    });
  };

  const handleRemoveVerificationDoc = async (category: TutorDocumentCategory) => {
    setDocFeedback(null);
    setRemovingCategory(category);
    const res = await removeTutorVerificationDocument(session, category);
    setRemovingCategory(null);

    if (!res.ok) {
      setDocFeedback({
        category,
        tone: 'error',
        message: res.error || 'Could not remove document.',
      });
      return;
    }

    setLocalPreviewUrls((prev) => {
      const oldUrl = prev[category];
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      const copy = { ...prev };
      delete copy[category];
      return copy;
    });

    if (category === 'degree_certificate') {
      setDegreeDoc(null);
      if (degreeFileInputRef.current) degreeFileInputRef.current.value = '';
    } else {
      setIdProofDoc(null);
      if (idFileInputRef.current) idFileInputRef.current.value = '';
    }

    setDocFeedback({
      category,
      tone: 'info',
      message:
        category === 'degree_certificate'
          ? 'Degree certificate removed. You can upload a replacement anytime.'
          : 'Identification document removed. You can upload a replacement anytime.',
    });
  };

  const handlePincodeChange = async (rawVal: string) => {
    const cleanPin = rawVal.replace(/\D/g, '').slice(0, 6);
    setPincode(cleanPin);
    if (cleanPin.length === 6) {
      setPinLookupStatus('Looking up your city and area…');
      const res = await lookupIndianPincode(cleanPin);
      if (res.data) {
        setCity(res.data.city);
        if (res.data.state) {
          setStateName(res.data.state);
        }
        setSuggestedLocalities(res.data.neighbourhoods);
        if (!area.trim() && res.data.neighbourhoods[0]) {
          setArea(res.data.neighbourhoods[0]);
        }
        setPinLookupStatus(
          `PIN ${cleanPin} verified (${res.data.city}, ${res.data.state}) — tap a suggested locality below or type your own.`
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

  const orderedSelectedLevels = useMemo(
    () => LEVEL_SORT_ORDER.filter((lvl) => levels.includes(lvl)),
    [levels]
  );

  useEffect(() => {
    if (
      orderedSelectedLevels.length > 0 &&
      !orderedSelectedLevels.includes(activeSubjectLevelTab)
    ) {
      setActiveSubjectLevelTab(orderedSelectedLevels[0]);
    }
  }, [orderedSelectedLevels, activeSubjectLevelTab]);

  const activeLevelSubjectGroups = useMemo(
    () => getStageSubjectGroups(activeSubjectLevelTab),
    [activeSubjectLevelTab]
  );

  const activeLevelSchemeHint = useMemo(
    () => getStageSchemeHint(activeSubjectLevelTab),
    [activeSubjectLevelTab]
  );

  const toggleLevel = (lvl: CatalogStageCode) => {
    setLevels((prev) => {
      if (prev.includes(lvl)) {
        if (prev.length <= 1) return prev;
        const nextLevels = prev.filter((x) => x !== lvl);
        // Remove official NIOS subject labels belonging exclusively to the deselected level
        const removedLevelItems = getStageSubjectGroups(lvl).flatMap((g) => [
          ...g.subjects,
          ...(g.moreSubjects || []),
        ]);
        const removedLabelsLower = new Set(
          removedLevelItems.map((item) => item.label.toLowerCase())
        );
        const removedCodesLower = new Set(
          removedLevelItems.flatMap((item) => [
            item.code.toLowerCase(),
            formatNiosCodeForStage(lvl, item.code).toLowerCase(),
          ])
        );
        setSubjects((curr) =>
          curr.filter((s) => !removedLabelsLower.has(s.trim().toLowerCase()))
        );
        setNiosCodesInput((curr) =>
          curr
            .split(',')
            .map((c) => c.trim())
            .filter(
              (c) => c && !removedCodesLower.has(c.toLowerCase())
            )
            .join(', ')
        );
        return nextLevels;
      }
      setActiveSubjectLevelTab(lvl);
      return [...prev, lvl];
    });
  };

  const toggleSubjectTag = (sub: string) => {
    setSubjects((prev) =>
      prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub]
    );
  };

  const toggleGroupedNiosSubject = (
    stageCode: CatalogStageCode,
    item: StageSubjectItem
  ) => {
    const formattedCode = formatNiosCodeForStage(stageCode, item.code);
    const isAlreadySelected = subjects.some(
      (s) => s.trim().toLowerCase() === item.label.toLowerCase()
    );

    if (isAlreadySelected) {
      setSubjects((prev) =>
        prev.filter((s) => s.trim().toLowerCase() !== item.label.toLowerCase())
      );
      setNiosCodesInput((prev) =>
        prev
          .split(',')
          .map((c) => c.trim())
          .filter(
            (c) =>
              c &&
              c.toLowerCase() !== formattedCode.toLowerCase() &&
              c.toLowerCase() !== item.code.toLowerCase()
          )
          .join(', ')
      );
      return;
    }

    setSubjects((prev) => [...prev, item.label]);
    if (formattedCode) {
      setNiosCodesInput((prev) => {
        const parts = prev
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);
        const exists = parts.some(
          (c) =>
            c.toLowerCase() === formattedCode.toLowerCase() ||
            c.toLowerCase() === item.code.toLowerCase()
        );
        return exists ? parts.join(', ') : [...parts, formattedCode].join(', ');
      });
    }

    const inferredDomain = inferSubjectDomainFromNiosItem(item);
    if (inferredDomain) {
      setSubjectDomains((prev) =>
        prev.includes(inferredDomain) ? prev : [...prev, inferredDomain]
      );
    }
  };

  const handleAddCustomSubject = () => {
    const clean = customSubjectInput.trim();
    if (!clean) return;
    if (!subjects.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSubjects((prev) => [...prev, clean]);
    }
    setCustomSubjectInput('');
  };

  const toggleDomain = (domain: TutorSubjectDomain) => {
    setSubjectDomains((prev) => {
      if (prev.includes(domain)) {
        return prev.length > 1 ? prev.filter((d) => d !== domain) : prev;
      }
      return [...prev, domain];
    });
  };

  const toggleLanguage = (lang: string) => {
    setLanguages((prev) => {
      if (prev.includes(lang)) {
        return prev.length > 1 ? prev.filter((l) => l !== lang) : prev;
      }
      return [...prev, lang];
    });
  };

  const toggleBuilderDay = (day: string) => {
    setBuilderDays((prev) => {
      const next = prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : WEEKDAYS.filter((d) => [...prev, day].includes(d));
      setBuilderBucket(deriveTutorTimingBucket(builderFromTime, next));
      return next;
    });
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

  const handleAddTimingSlot = () => {
    setSlotBuilderError(null);
    if (builderDays.length === 0) {
      setSlotBuilderError('Please select at least one day of the week.');
      return;
    }
    if (!isBuilderTimeValid || !builderFormattedRange) {
      setSlotBuilderError('End time ("To") must be later than start time ("From").');
      return;
    }
    const allowedModes: ('Online' | 'Offline')[] =
      deliveryMode === 'Online'
        ? ['Online']
        : deliveryMode === 'Offline'
          ? ['Offline']
          : builderModes.length > 0
            ? builderModes
            : ['Online', 'Offline'];
    const daysText = builderDays.join(', ');
    const newSlot: TutorSlotOption = {
      id: `${session.tutorKey}-slot-${Date.now()}`,
      label: `${daysText} · ${builderFormattedRange}`,
      bucket: builderBucket,
      days: daysText,
      timeRange: builderFormattedRange,
      supportedModes: allowedModes,
    };
    setAvailableSlots((prev) => [...prev, newSlot]);
  };

  const handleRemoveSlot = (slotId: string) => {
    setAvailableSlots((prev) =>
      prev.length > 1 ? prev.filter((s) => s.id !== slotId) : prev
    );
  };

  const handleAddRateTier = () => {
    if (!newTierGrade.trim() || newTierFee <= 0) return;
    setRates((prev) => [
      ...prev,
      {
        gradeLabel: newTierGrade.trim(),
        classMin: newTierClassMin,
        classMax: newTierClassMax,
        subjects: subjects.slice(0, 6),
        mode: deliveryMode === 'Online' ? 'online' : 'tutor_place',
        modeLabel: deliveryMode,
        feeInr: Math.round(newTierFee),
        feeUnit: 'per_month',
      },
    ]);
  };

  const derivedTimingBuckets = useMemo<TutorTimingBucket[]>(() => {
    const set = new Set<TutorTimingBucket>();
    availableSlots.forEach((s) => set.add(s.bucket));
    return set.size > 0 ? Array.from(set) : ['Evening', 'Weekend'];
  }, [availableSlots]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    if (!name.trim()) {
      setError('Please enter your display name.');
      return;
    }
    if (selectedDegree === 'Other' && !qualificationDetail.trim()) {
      setError('Please specify your qualification or degree.');
      return;
    }
    if (subjects.length === 0) {
      setError(
        'Please add at least one subject so parents can select it when booking you.'
      );
      return;
    }
    if (availableSlots.length === 0) {
      setError('Please add at least one available day & timing slot.');
      return;
    }

    const niosCodes = niosCodesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const resolvedOnlineMonthly =
      deliveryMode === 'Offline'
        ? null
        : Math.max(0, Math.round(Number(monthlyFeeOnlineInr) || 0));
    const resolvedOfflineMonthly =
      deliveryMode === 'Online'
        ? null
        : Math.max(0, Math.round(Number(monthlyFeeOfflineInr) || 0));
    const activeMonthlyList = [resolvedOnlineMonthly, resolvedOfflineMonthly].filter(
      (v): v is number => v !== null && v > 0
    );
    const derivedFeeMin =
      activeMonthlyList.length > 0 ? Math.min(...activeMonthlyList) : null;
    const derivedFeeMax =
      activeMonthlyList.length > 0 ? Math.max(...activeMonthlyList) : null;
    const resolvedTrialFee = Math.max(
      0,
      Math.round(Number(trialSessionFeeInr) || 0)
    );
    const resolvedWeeklyFee = Math.max(
      0,
      Math.round(Number(weeklyRecurringFeeInr) || 0)
    );
    const resolvedMonthly8xFee = Math.max(
      0,
      Math.round(Number(monthlyPack8SessionsInr) || 0)
    );

    const payload: TutorProfileFormPayload = {
      name: name.trim(),
      phone: phone.trim() || undefined,
      headline: headline.trim() || `${subjects.slice(0, 2).join(' & ')} Tutor`,
      qualification: qualification.trim() || 'Verified NIOS Educator',
      experienceYears: Math.max(0, Number(experienceYears) || 0),
      levels,
      subjects,
      subjectDomains,
      niosSubjectCodes: niosCodes,
      languages,
      deliveryMode,
      offlineFormat:
        deliveryMode === 'Online' ? undefined : offlineFormat.trim() || undefined,
      addressLine1: addressLine1.trim() || undefined,
      addressLine2: addressLine2.trim() || undefined,
      landmark: landmark.trim() || undefined,
      area: area.trim() || 'Mumbai',
      pincode: pincode.trim(),
      city: city.trim() || 'Mumbai',
      state: stateName.trim() || 'Maharashtra',
      travelRadiusKm:
        deliveryMode === 'Online' ? undefined : Number(travelRadiusKm) || 0,
      feeUnit: 'per_month',
      feeMinInr: derivedFeeMin,
      feeMaxInr: derivedFeeMax,
      monthlyFeeOnlineInr: resolvedOnlineMonthly,
      monthlyFeeOfflineInr: resolvedOfflineMonthly,
      trialSessionFeeInr: resolvedTrialFee,
      weeklyRecurringFeeInr: resolvedWeeklyFee,
      hourlyFeeOnlineInr: resolvedTrialFee,
      hourlyFeeOfflineInr:
        deliveryMode === 'Online' ? undefined : resolvedTrialFee,
      monthlyPack8SessionsInr: resolvedMonthly8xFee,
      rates,
      bio: bio.trim(),
      tmaSupport,
      timingBuckets: derivedTimingBuckets,
      availableSlots,
      isActive,
    };

    setSaving(true);
    const res = await saveTutorProfileAndPublish(session, payload);
    setSaving(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    onSessionUpdated({
      ...session,
      fullName: payload.name,
      phone: payload.phone,
      profileCompleted: true,
    });
    setSavedNotice(
      'Your Tutor Account & public listing have been published. Parents can now see these exact details and book you from their dashboard.'
    );
  };

  if (loadingProfile) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-8">
        <p className="text-sm text-[var(--text-muted)]">
          Loading your Tutor Account details...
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
              Tutor Account &amp; Public Parent Listing · {session.email}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
              {name || session.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-2xl">
              Every field you save here — subjects, pricing, experience,
              qualifications, Mumbai location, mode, and available slots — is
              displayed directly to parents when they browse and book tutors.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>View My Bookings Dashboard</span>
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
          <div className="p-4 rounded-xl bg-[#F0FDFA] border border-[#0F766E]/30 text-[var(--text-main)] text-xs sm:text-sm flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Complete Tutor Profile Editor */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-8 space-y-6"
          >
            {/* Section 1: Identity & Qualifications */}
            <section className="gs-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-[var(--accent-teal)]" />
                  <span>1. Profile, Experience &amp; Qualifications</span>
                </h2>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent-teal)] cursor-pointer"
                  />
                  <span>Published to Parents</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ta-name"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Display Name
                  </label>
                  <input
                    id="ta-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ta-phone"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Phone / WhatsApp
                  </label>
                  <input
                    id="ta-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98204 51200"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ta-headline"
                  className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                >
                  Short Headline (shown under your name on parent cards)
                </label>
                <input
                  id="ta-headline"
                  type="text"
                  required
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g., NIOS Mathematics & Science Specialist (Classes 6–10)"
                  className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-2.5">
                  <div>
                    <label
                      htmlFor="ta-qualification-select"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Highest Qualification / Degree
                    </label>
                    <select
                      id="ta-qualification-select"
                      value={selectedDegree}
                      onChange={(e) => setSelectedDegree(e.target.value)}
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    >
                      {TUTOR_QUALIFICATION_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option === 'Other' ? 'Other (Specify below)' : option}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ta-qualification-detail"
                      className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
                    >
                      {selectedDegree === 'Other'
                        ? 'Specify Your Qualification / Degree *'
                        : 'Specialization / University (Optional — shown with your degree)'}
                    </label>
                    <input
                      id="ta-qualification-detail"
                      type="text"
                      required={selectedDegree === 'Other'}
                      value={qualificationDetail}
                      onChange={(e) => setQualificationDetail(e.target.value)}
                      placeholder={
                        selectedDegree === 'Other'
                          ? 'e.g., Diploma in Special Education, Chartered Accountant'
                          : 'e.g., Mathematics (Mumbai University)'
                      }
                      className="gs-input w-full min-h-[40px] px-3.5 py-2 rounded-xl text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="ta-exp"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Experience (Years)
                  </label>
                  <input
                    id="ta-exp"
                    type="number"
                    min={0}
                    max={60}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(Number(e.target.value) || 0)}
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>
              </div>

              {/* Admin Verification Documents: Degree Certificate + Valid Government ID */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[var(--accent-teal)]" />
                      <span>Admin Verification Documents (Private)</span>
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Upload your degree certificate and a valid government ID (JPEG, PNG,
                      WebP, or PDF up to 5 MB) for GharShalaHub admin verification.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--text-muted)] bg-white px-2.5 py-1 rounded-lg border border-[var(--border-subtle)]">
                    <Lock className="w-3 h-3 text-[var(--accent-teal)]" />
                    <span>Never shown to parents</span>
                  </span>
                </div>

                {/* 1A: Degree Certificate Upload */}
                <div className="rounded-xl bg-white border border-[var(--border-subtle)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[var(--text-main)] flex items-center gap-1.5">
                        <FileCheck2 className="w-4 h-4 text-[var(--accent-teal)]" />
                        <span>Degree / Qualification Certificate</span>
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Selected qualification:{' '}
                        <span className="font-semibold text-[var(--text-main)]">
                          {qualification || 'Select above'}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={degreeFileInputRef}
                        id="ta-degree-cert-file"
                        type="file"
                        accept={ACCEPTED_DOC_FILE_INPUT}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          void handleUploadVerificationDoc('degree_certificate', f);
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                      <label
                        htmlFor="ta-degree-cert-file"
                        className={`gs-btn-outline min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          uploadingCategory === 'degree_certificate'
                            ? 'opacity-60 pointer-events-none'
                            : ''
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                        <span>
                          {uploadingCategory === 'degree_certificate'
                            ? 'Uploading...'
                            : degreeDoc
                              ? 'Replace Image / PDF'
                              : 'Attach Image / PDF'}
                        </span>
                      </label>
                    </div>
                  </div>

                  {degreeDoc ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {localPreviewUrls.degree_certificate ? (
                          <img
                            src={localPreviewUrls.degree_certificate}
                            alt="Uploaded degree certificate preview"
                            className="w-11 h-11 rounded-lg object-cover border border-[var(--border-subtle)] shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-white border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5 text-[var(--accent-teal)]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[var(--text-main)] truncate">
                            {degreeDoc.originalFileName}
                          </p>
                          <p className="text-[11px] font-mono text-[var(--text-muted)]">
                            {degreeDoc.mimeType === 'application/pdf' ? 'PDF' : 'Image'} ·{' '}
                            {formatFileSizeLabel(degreeDoc.fileSizeBytes)}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <span
                              className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md border ${
                                degreeDoc.verificationStatus === 'verified'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : degreeDoc.verificationStatus === 'rejected'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {degreeDoc.verificationStatus === 'verified'
                                ? 'Verified by Admin'
                                : degreeDoc.verificationStatus === 'rejected'
                                  ? 'Rejected — Re-upload Needed'
                                  : 'Pending Admin Verification'}
                            </span>
                            {degreeDoc.adminNotes && (
                              <span className="text-[11px] text-rose-700">
                                Note: {degreeDoc.adminNotes}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={removingCategory === 'degree_certificate'}
                        onClick={() => handleRemoveVerificationDoc('degree_certificate')}
                        className="text-xs font-semibold text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {removingCategory === 'degree_certificate'
                            ? 'Removing...'
                            : 'Remove'}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      No degree certificate attached yet. Accepted formats: JPG, PNG, WebP,
                      or PDF (max 5 MB).
                    </p>
                  )}

                  {docFeedback && docFeedback.category === 'degree_certificate' && (
                    <p
                      role={docFeedback.tone === 'error' ? 'alert' : 'status'}
                      className={`text-[11px] font-medium px-3 py-2 rounded-lg border ${
                        docFeedback.tone === 'error'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : docFeedback.tone === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {docFeedback.message}
                    </p>
                  )}
                </div>

                {/* 1B: Valid Government Identification Document Dropdown & Upload */}
                <div className="rounded-xl bg-white border border-[var(--border-subtle)] p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-7">
                      <label
                        htmlFor="ta-id-doc-type"
                        className="block text-xs font-bold text-[var(--text-main)] mb-1.5 flex items-center gap-1.5"
                      >
                        <IdCard className="w-4 h-4 text-[var(--accent-teal)]" />
                        <span>Valid Identification Document</span>
                      </label>
                      <select
                        id="ta-id-doc-type"
                        value={idDocumentType}
                        onChange={(e) =>
                          setIdDocumentType(e.target.value as TutorIdDocumentType)
                        }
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
                        id="ta-id-proof-file"
                        type="file"
                        accept={ACCEPTED_DOC_FILE_INPUT}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          void handleUploadVerificationDoc('id_proof', f);
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                      <label
                        htmlFor="ta-id-proof-file"
                        className={`gs-btn-outline min-h-[40px] w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          uploadingCategory === 'id_proof'
                            ? 'opacity-60 pointer-events-none'
                            : ''
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                        <span>
                          {uploadingCategory === 'id_proof'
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
                        {localPreviewUrls.id_proof ? (
                          <img
                            src={localPreviewUrls.id_proof}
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
                        disabled={removingCategory === 'id_proof'}
                        onClick={() => handleRemoveVerificationDoc('id_proof')}
                        className="text-xs font-semibold text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {removingCategory === 'id_proof' ? 'Removing...' : 'Remove'}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Choose Aadhaar Card, Driving License, Passport, PAN Card, or Voter ID
                      and attach a clear scan or photo (JPG, PNG, WebP, or PDF, max 5 MB).
                    </p>
                  )}

                  {docFeedback && docFeedback.category === 'id_proof' && (
                    <p
                      role={docFeedback.tone === 'error' ? 'alert' : 'status'}
                      className={`text-[11px] font-medium px-3 py-2 rounded-lg border ${
                        docFeedback.tone === 'error'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : docFeedback.tone === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {docFeedback.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
                  Teaching Languages
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const selected = languages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="ta-bio"
                  className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                >
                  Bio &amp; Teaching Approach
                </label>
                <textarea
                  id="ta-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Describe your teaching style, NIOS exam/TMA experience, and how you work with homeschooling families..."
                  className="gs-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={tmaSupport}
                  onChange={(e) => setTmaSupport(e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent-teal)] cursor-pointer"
                />
                <span>
                  I provide NIOS TMA (Tutor Marked Assignment) &amp; exam
                  preparation guidance
                </span>
              </label>
            </section>

            {/* Section 2: Subjects & NIOS Levels */}
            <section className="gs-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <BookOpen className="w-5 h-5 text-[var(--accent-teal)]" />
                <span>2. Subjects to be Taught &amp; NIOS Levels</span>
              </h2>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[var(--text-main)]">
                  NIOS Levels / Grades You Teach
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_LEVEL_OPTIONS.map((lvl) => {
                    const active = levels.includes(lvl.code);
                    return (
                      <button
                        key={lvl.code}
                        type="button"
                        onClick={() => toggleLevel(lvl.code)}
                        className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {lvl.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="block text-xs font-semibold text-[var(--text-main)]">
                    Subjects you teach ({subjects.length} selected)
                  </span>
                </div>

                {/* Level Switcher Tabs (ONLY tutor's selected NIOS levels) */}
                <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  {orderedSelectedLevels.map((lvlCode) => {
                    const lvlMeta = ALL_LEVEL_OPTIONS.find((o) => o.code === lvlCode);
                    const lvlItems = getStageSubjectGroups(lvlCode).flatMap((g) => [
                      ...g.subjects,
                      ...(g.moreSubjects || []),
                    ]);
                    const countInLevel = lvlItems.filter((item) =>
                      subjects.some(
                        (s) => s.trim().toLowerCase() === item.label.toLowerCase()
                      )
                    ).length;
                    const isTabActive = activeSubjectLevelTab === lvlCode;

                    return (
                      <button
                        key={lvlCode}
                        type="button"
                        onClick={() => setActiveSubjectLevelTab(lvlCode)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                          isTabActive
                            ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        <span>{lvlMeta?.short || TUTOR_LEVEL_LABELS[lvlCode]}</span>
                        {countInLevel > 0 && (
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]">
                            {countInLevel}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Active Selected Level Scheme Hint (mirrors parent OnboardingQuiz) */}
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/25 text-xs text-[var(--text-main)] leading-relaxed">
                  {activeLevelSchemeHint}
                </div>

                {/* 3 Official NIOS Curriculum Groups for the active selected level */}
                <div className="space-y-3">
                  {activeLevelSubjectGroups.map((group) => {
                    const expandKey = `${activeSubjectLevelTab}:${group.key}`;
                    const isExpanded = Boolean(expandedSubjectGroups[expandKey]);
                    const moreSubjects = group.moreSubjects || [];
                    const selectedExtraSubjects = moreSubjects.filter((item) =>
                      subjects.some(
                        (s) => s.trim().toLowerCase() === item.label.toLowerCase()
                      )
                    );
                    const visibleSubjects = isExpanded
                      ? [...group.subjects, ...moreSubjects]
                      : [
                          ...group.subjects,
                          ...selectedExtraSubjects.filter(
                            (extra) =>
                              !group.subjects.some((s) => s.code === extra.code)
                          ),
                        ];
                    const groupSelectedCount = [
                      ...group.subjects,
                      ...moreSubjects,
                    ].filter((item) =>
                      subjects.some(
                        (s) => s.trim().toLowerCase() === item.label.toLowerCase()
                      )
                    ).length;

                    return (
                      <div
                        key={`${activeSubjectLevelTab}-${group.key}`}
                        className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <div>
                            <h3 className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                              {group.title}
                            </h3>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {group.ruleHint}
                            </p>
                          </div>
                          <span className="text-[11px] font-mono font-semibold text-[var(--accent-teal)] shrink-0">
                            {groupSelectedCount} selected
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {visibleSubjects.map((item) => {
                            const selected = subjects.some(
                              (s) =>
                                s.trim().toLowerCase() === item.label.toLowerCase()
                            );
                            return (
                              <button
                                key={`${activeSubjectLevelTab}-${item.code}`}
                                type="button"
                                onClick={() =>
                                  toggleGroupedNiosSubject(
                                    activeSubjectLevelTab,
                                    item
                                  )
                                }
                                className={`min-h-[46px] px-3 py-2 rounded-xl border text-left font-semibold text-xs sm:text-sm flex items-center justify-between gap-2 transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                    : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]/60'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                                      selected
                                        ? 'bg-white/20 text-white'
                                        : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border border-[var(--border-subtle)]'
                                    }`}
                                  >
                                    {item.code}
                                  </span>
                                  <span className="truncate">{item.name}</span>
                                </span>
                                {selected && (
                                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {moreSubjects.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSubjectGroups((prev) => ({
                                ...prev,
                                [expandKey]: !prev[expandKey],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer pt-0.5"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="w-3.5 h-3.5" />
                                <span>
                                  Show fewer{' '}
                                  {group.key === 'GROUP_1'
                                    ? 'languages'
                                    : 'pre-vocational subjects'}
                                </span>
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-3.5 h-3.5" />
                                <span>
                                  Show all{' '}
                                  {group.subjects.length + moreSubjects.length}{' '}
                                  official{' '}
                                  {group.key === 'GROUP_1'
                                    ? 'Group 1 languages'
                                    : 'Group 3 pre-vocational subjects'}
                                </span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Custom Subject Input */}
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={customSubjectInput}
                    onChange={(e) => setCustomSubjectInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomSubject();
                      }
                    }}
                    placeholder="Add another subject (e.g., Vedic Mathematics, Python Coding)..."
                    className="gs-input flex-1 min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSubject}
                    className="gs-btn-outline min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                {subjects.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                      All Selected Subjects Across Your NIOS Levels ({subjects.length}):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {subjects.map((sub) => (
                        <span
                          key={sub}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--accent-teal)] text-white text-xs font-semibold"
                        >
                          <span>{sub}</span>
                          <button
                            type="button"
                            onClick={() => toggleSubjectTag(sub)}
                            aria-label={`Remove ${sub}`}
                            className="hover:opacity-75 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <span className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
                    Subject categories (helps parents find you)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TUTOR_SUBJECT_DOMAINS.map((domain) => {
                      const active = subjectDomains.includes(domain);
                      return (
                        <button
                          key={domain}
                          type="button"
                          onClick={() => toggleDomain(domain)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                            active
                              ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                          }`}
                        >
                          {domain}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="ta-nios-codes"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    NIOS Subject Codes (comma-separated, optional)
                  </label>
                  <input
                    id="ta-nios-codes"
                    type="text"
                    value={niosCodesInput}
                    onChange={(e) => setNiosCodesInput(e.target.value)}
                    placeholder="e.g., B103, C103, NIOS 211, NIOS 212"
                    className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono text-xs"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Mode & Mumbai Location */}
            <section className="gs-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <MapPin className="w-5 h-5 text-[var(--accent-teal)]" />
                <span>3. Delivery Mode &amp; Location</span>
              </h2>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    'Online',
                    'Offline',
                    'Online & Offline',
                  ] as TutorDeliveryMode[]
                ).map((modeOpt) => (
                  <button
                    key={modeOpt}
                    type="button"
                    onClick={() => setDeliveryMode(modeOpt)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      deliveryMode === modeOpt
                        ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                    }`}
                  >
                    {modeOpt}
                  </button>
                ))}
              </div>

              {/* E-commerce style structured address form */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                      Complete Address Details
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Enter your full residential or study-space address. Only your Area /
                      Locality, City, and PIN Code are shown publicly on parent cards.
                    </p>
                  </div>
                </div>

                {/* Row 1: Flat / House No., Building + Street / Road */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="ta-addr-line1"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Flat, House no., Building, Apartment
                    </label>
                    <input
                      id="ta-addr-line1"
                      type="text"
                      value={addressLine1}
                      onChange={(e) => setAddressLine1(e.target.value)}
                      placeholder="e.g., Flat 402, Shivam Heights, B-Wing"
                      autoComplete="address-line1"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ta-addr-line2"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Street, Road, Sector, Colony
                    </label>
                    <input
                      id="ta-addr-line2"
                      type="text"
                      value={addressLine2}
                      onChange={(e) => setAddressLine2(e.target.value)}
                      placeholder="e.g., Off Veera Desai Road, Azad Nagar"
                      autoComplete="address-line2"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    />
                  </div>
                </div>

                {/* Row 2: Area / Locality (free-text) + Landmark */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="ta-area"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Area / Locality / Neighbourhood *
                    </label>
                    <input
                      id="ta-area"
                      type="text"
                      required
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="e.g., Andheri West, Lokhandwala, Powai"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ta-landmark"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Landmark (Optional)
                    </label>
                    <input
                      id="ta-landmark"
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="e.g., Near Andheri Sports Complex"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    />
                  </div>
                </div>

                {/* Row 3: 6-Digit PIN Code + City / Town + State */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label
                      htmlFor="ta-pin"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      6-Digit PIN Code *
                    </label>
                    <input
                      id="ta-pin"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => handlePincodeChange(e.target.value)}
                      placeholder="400053"
                      autoComplete="postal-code"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ta-city"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      City / Town *
                    </label>
                    <input
                      id="ta-city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g., Mumbai"
                      autoComplete="address-level2"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ta-state"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      State *
                    </label>
                    <select
                      id="ta-state"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      autoComplete="address-level1"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm bg-white"
                    >
                      {INDIAN_STATES_AND_UTS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                      {!(INDIAN_STATES_AND_UTS as readonly string[]).includes(stateName) &&
                        stateName.trim() && (
                          <option value={stateName}>{stateName}</option>
                        )}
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
                      {suggestedLocalities.slice(0, 10).map((loc) => {
                        const isSelected =
                          area.trim().toLowerCase() === loc.toLowerCase();
                        return (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => setArea(loc)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                : 'bg-white text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                            }`}
                          >
                            {loc}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {deliveryMode !== 'Online' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="ta-offline-format"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Offline Teaching Format
                    </label>
                    <input
                      id="ta-offline-format"
                      type="text"
                      value={offlineFormat}
                      onChange={(e) => setOfflineFormat(e.target.value)}
                      placeholder="e.g., Home visit in Bandra/Khar or At Tutor Study Space"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ta-radius"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Travel Radius (km)
                    </label>
                    <input
                      id="ta-radius"
                      type="number"
                      min={0}
                      max={30}
                      value={travelRadiusKm}
                      onChange={(e) =>
                        setTravelRadiusKm(Number(e.target.value) || 0)
                      }
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                    />
                  </div>
                </div>
              )}
            </section>

            {/* Section 4: Pricing & Fee Breakdown */}
            <section className="gs-card rounded-2xl p-6 space-y-5">
              <div className="pb-3 border-b border-[var(--border-subtle)]">
                <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2">
                  <IndianRupee className="w-5 h-5 text-[var(--accent-teal)]" />
                  <span>4. Tuition Pricing &amp; Session Plan Fees</span>
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Enter the exact Online/Offline monthly fees and Session Plan
                  rates that parents see on your tutor card and booking modal.
                </p>
              </div>

              {/* 4A: Monthly Mode Fees (Online / month & Offline / month) */}
              <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4 space-y-3">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                    Monthly Tuition Fees (Online / month &amp; Offline / month)
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Shown on your public Tutor Card when parents choose Online or Offline.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {deliveryMode !== 'Offline' && (
                    <div>
                      <label
                        htmlFor="ta-monthly-online"
                        className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                      >
                        Online Fee (₹ / month)
                      </label>
                      <input
                        id="ta-monthly-online"
                        type="number"
                        min={0}
                        step={100}
                        value={monthlyFeeOnlineInr}
                        onChange={(e) =>
                          setMonthlyFeeOnlineInr(
                            Math.max(0, Number(e.target.value) || 0)
                          )
                        }
                        placeholder="e.g., 3000"
                        className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm bg-white"
                      />
                    </div>
                  )}
                  {deliveryMode !== 'Online' && (
                    <div>
                      <label
                        htmlFor="ta-monthly-offline"
                        className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                      >
                        Offline Fee (₹ / month)
                      </label>
                      <input
                        id="ta-monthly-offline"
                        type="number"
                        min={0}
                        step={100}
                        value={monthlyFeeOfflineInr}
                        onChange={(e) =>
                          setMonthlyFeeOfflineInr(
                            Math.max(0, Number(e.target.value) || 0)
                          )
                        }
                        placeholder="e.g., 4000"
                        className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm bg-white"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* 4B: Session Plan Fees (Trial, Weekly Recurring 2x/wk, Monthly Recurring 8x/month) */}
              <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4 space-y-3">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                    Session Plan Fees (Shown to Parents During Booking)
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Parents pick one of these three session plans when booking you — the exact amounts entered here are shown to them.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label
                      htmlFor="ta-plan-trial"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Trial Session (60 min) (₹)
                    </label>
                    <input
                      id="ta-plan-trial"
                      type="number"
                      min={0}
                      step={50}
                      value={trialSessionFeeInr}
                      onChange={(e) =>
                        setTrialSessionFeeInr(
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      placeholder="e.g., 500"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ta-plan-weekly"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Weekly Recurring (2x / wk) (₹)
                    </label>
                    <input
                      id="ta-plan-weekly"
                      type="number"
                      min={0}
                      step={100}
                      value={weeklyRecurringFeeInr}
                      onChange={(e) =>
                        setWeeklyRecurringFeeInr(
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      placeholder="e.g., 2200"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ta-plan-monthly"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Monthly Recurring (8x / month) (₹)
                    </label>
                    <input
                      id="ta-plan-monthly"
                      type="number"
                      min={0}
                      step={100}
                      value={monthlyPack8SessionsInr}
                      onChange={(e) =>
                        setMonthlyPack8SessionsInr(
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      placeholder="e.g., 4800"
                      className="gs-input w-full min-h-[42px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Optional Per-Grade Fee Tiers */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-3">
                <p className="text-xs font-semibold text-[var(--text-main)]">
                  Optional Per-Grade Fee Tiers (shown in “View Bio &amp; Grade Fees”)
                </p>
                {rates.length > 0 && (
                  <div className="space-y-1.5">
                    {rates.map((r, idx) => (
                      <div
                        key={`${r.gradeLabel}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs"
                      >
                        <span className="font-semibold text-[var(--text-main)]">
                          {r.gradeLabel} (Classes {r.classMin ?? 1}–{r.classMax ?? 10})
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono tabular-nums text-[var(--accent-teal)] font-bold">
                            ₹{r.feeInr.toLocaleString('en-IN')}/
                            {r.feeUnit === 'per_hour' ? 'hr' : 'mo'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRates((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove rate tier"
                            className="text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                      Grade Label
                    </label>
                    <input
                      type="text"
                      value={newTierGrade}
                      onChange={(e) => setNewTierGrade(e.target.value)}
                      placeholder="e.g., Class 9–10"
                      className="gs-input w-full min-h-[38px] px-3 py-1.5 rounded-lg text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                      From Cls
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={newTierClassMin}
                      onChange={(e) => setNewTierClassMin(Number(e.target.value) || 0)}
                      className="gs-input w-full min-h-[38px] px-2.5 py-1.5 rounded-lg font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                      To Cls
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={newTierClassMax}
                      onChange={(e) => setNewTierClassMax(Number(e.target.value) || 0)}
                      className="gs-input w-full min-h-[38px] px-2.5 py-1.5 rounded-lg font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3 flex gap-1.5">
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={newTierFee}
                      onChange={(e) => setNewTierFee(Number(e.target.value) || 0)}
                      placeholder="₹ Fee"
                      className="gs-input w-full min-h-[38px] px-2.5 py-1.5 rounded-lg font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddRateTier}
                      className="gs-btn-outline min-h-[38px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 5: Available Days & Timing Slots */}
            <section className="gs-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <Clock className="w-5 h-5 text-[var(--accent-teal)]" />
                <span>5. Available Days &amp; Timing Slots</span>
              </h2>

              <div className="space-y-2">
                {availableSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-main)]">
                        {slot.days}{' '}
                        <span className="font-mono text-[var(--accent-teal)]">
                          · {slot.timeRange}
                        </span>
                      </p>
                      <p className="text-[11px] font-mono text-[var(--text-muted)]">
                        {slot.bucket} · {slot.supportedModes.join(' / ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(slot.id)}
                      aria-label="Remove timing slot"
                      className="p-1.5 text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add Slot Builder */}
              <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-dashed border-[var(--border-subtle)] space-y-3">
                <p className="text-xs font-semibold text-[var(--text-main)]">
                  Add Another Teaching Slot
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((day) => {
                    const active = builderDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleBuilderDay(day)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label
                      htmlFor="ta-slot-from-time"
                      className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
                    >
                      From Time *
                    </label>
                    <input
                      id="ta-slot-from-time"
                      type="time"
                      value={builderFromTime}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBuilderFromTime(val);
                        setBuilderBucket(deriveTutorTimingBucket(val, builderDays));
                        setSlotBuilderError(null);
                      }}
                      className="gs-input w-full min-h-[40px] px-3 py-1.5 rounded-xl font-mono tabular-nums text-xs bg-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ta-slot-to-time"
                      className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
                    >
                      To Time *
                    </label>
                    <input
                      id="ta-slot-to-time"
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
                      htmlFor="ta-slot-bucket"
                      className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1"
                    >
                      Time of day
                    </label>
                    <select
                      id="ta-slot-bucket"
                      value={builderBucket}
                      onChange={(e) =>
                        setBuilderBucket(e.target.value as TutorTimingBucket)
                      }
                      className="gs-input w-full min-h-[40px] px-3 py-1.5 rounded-xl text-xs bg-white"
                    >
                      <option value="Morning">Morning</option>
                      <option value="Afternoon">Afternoon</option>
                      <option value="Evening">Evening</option>
                      <option value="Weekend">Weekend</option>
                    </select>
                  </div>
                </div>

                <div className="text-[11px]">
                  {isBuilderTimeValid && builderDurationLabel ? (
                    <p className="font-mono text-[var(--accent-teal)] font-semibold">
                      Slot preview: {builderDays.join(', ')} ·{' '}
                      {builderFormattedRange} ({builderDurationLabel})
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

                {deliveryMode === 'Online & Offline' && (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-[var(--text-muted)] font-semibold">
                      Slot supports:
                    </span>
                    {(['Online', 'Offline'] as const).map((m) => {
                      const checked = builderModes.includes(m);
                      return (
                        <label
                          key={m}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setBuilderModes((prev) =>
                                prev.includes(m)
                                  ? prev.length > 1
                                    ? prev.filter((x) => x !== m)
                                    : prev
                                  : [...prev, m]
                              )
                            }
                            className="accent-[var(--accent-teal)]"
                          />
                          <span>{m}</span>
                        </label>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleAddTimingSlot}
                  disabled={!isBuilderTimeValid || builderDays.length === 0}
                  className="gs-btn-outline min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4 text-[var(--accent-teal)]" />
                  <span>Add Timing Slot</span>
                </button>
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
                    ? 'Publishing Tutor Listing...'
                    : 'Save & Publish Tutor Profile'}
                </span>
              </button>
            </div>
          </form>

          {/* Right Column: Live Preview of Parent View */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
            <div className="gs-card rounded-2xl p-5 space-y-4 border border-[var(--accent-teal)]/30">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] inline-flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Live Parent Dashboard Preview</span>
                </p>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  {isActive ? 'Visible' : 'Paused'}
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                    <span className="font-semibold text-[var(--accent-teal)]">
                      {deliveryMode}
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="text-[var(--text-muted)]">
                      {experienceYears} yrs exp
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="inline-flex items-center gap-0.5 text-[var(--accent-amber)] font-semibold">
                      <Star className="w-3 h-3 fill-current" />
                      4.8
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-main)] mt-1">
                    {name || session.fullName}
                  </h3>
                  <p className="text-xs font-medium text-[var(--accent-teal)]">
                    {headline}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {qualification}
                  </p>
                </div>
                <div className="text-right shrink-0 space-y-0.5">
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Monthly Fees
                  </p>
                  {deliveryMode !== 'Offline' && (
                    <p className="font-mono tabular-nums text-xs font-bold text-[var(--text-main)]">
                      <span className="font-normal text-[var(--text-muted)]">
                        Online:{' '}
                      </span>
                      {monthlyFeeOnlineInr > 0
                        ? `₹${monthlyFeeOnlineInr.toLocaleString('en-IN')}/mo`
                        : 'On request'}
                    </p>
                  )}
                  {deliveryMode !== 'Online' && (
                    <p className="font-mono tabular-nums text-xs font-bold text-[var(--text-main)]">
                      <span className="font-normal text-[var(--text-muted)]">
                        Offline:{' '}
                      </span>
                      {monthlyFeeOfflineInr > 0
                        ? `₹${monthlyFeeOfflineInr.toLocaleString('en-IN')}/mo`
                        : 'On request'}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-2.5 border-t border-[var(--border-subtle)] text-center">
                <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2 py-1.5">
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Trial (60m)
                  </p>
                  <p className="font-mono tabular-nums text-[11px] font-bold text-[var(--accent-teal)]">
                    {trialSessionFeeInr > 0
                      ? `₹${trialSessionFeeInr.toLocaleString('en-IN')}`
                      : 'On req.'}
                  </p>
                </div>
                <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2 py-1.5">
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Weekly 2x/wk
                  </p>
                  <p className="font-mono tabular-nums text-[11px] font-bold text-[var(--accent-teal)]">
                    {weeklyRecurringFeeInr > 0
                      ? `₹${weeklyRecurringFeeInr.toLocaleString('en-IN')}`
                      : 'On req.'}
                  </p>
                </div>
                <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2 py-1.5">
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Monthly 8x
                  </p>
                  <p className="font-mono tabular-nums text-[11px] font-bold text-[var(--accent-teal)]">
                    {monthlyPack8SessionsInr > 0
                      ? `₹${monthlyPack8SessionsInr.toLocaleString('en-IN')}`
                      : 'On req.'}
                  </p>
                </div>
              </div>

              <dl className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
                <div className="flex items-start justify-between gap-2">
                  <dt className="text-[var(--text-muted)] shrink-0">Subjects:</dt>
                  <dd className="text-right font-medium text-[var(--text-main)]">
                    {subjects.join(', ') || 'None added'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <dt className="text-[var(--text-muted)] shrink-0">Levels:</dt>
                  <dd className="text-right font-mono text-[11px] text-[var(--text-main)]">
                    {levels.map((l) => (l === 'SECONDARY_10' ? 'Class X' : `Level ${l.replace('LEVEL_', '')}`)).join(' · ')}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <dt className="text-[var(--text-muted)] shrink-0">Location:</dt>
                  <dd className="text-right text-[var(--text-main)]">
                    {deliveryMode === 'Online'
                      ? `Online (Based in ${area})`
                      : `${area}, ${city} (${pincode})`}
                  </dd>
                </div>
              </dl>

              <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-1">
                <p className="text-[11px] font-mono text-[var(--text-muted)]">
                  Selectable Timing Slots ({availableSlots.length})
                </p>
                {availableSlots.slice(0, 4).map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between gap-2 text-[11px] bg-[var(--bg-canvas)] px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)]"
                  >
                    <span className="font-mono text-[var(--text-main)]">
                      {slot.label}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                      {slot.supportedModes.join('/')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
