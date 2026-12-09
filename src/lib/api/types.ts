/**
 * Shared domain types for the GharShala API layer.
 *
 * These mirror the JSON payloads returned by gharshala-backend (`/api/v1/*`).
 * Domain-specific request/response helpers live in the sibling modules
 * (parents.ts, tutors.ts, activities.ts, ...). Components should import from `lib/api`.
 */
import type {
  QuizInput,
  ReadinessEvaluationResult,
  TimetableSlot,
} from '../../engine/timetableEngine.ts';
import type { CatalogStageCode } from '../../data/niosSubjectProjectsCatalog.ts';
import type { SupportedLocale } from '../../i18n/translations.ts';
import type {
  TutorBookingRecord,
  TutorDeliveryMode,
  TutorRateTier,
  TutorSlotOption,
  TutorSubjectDomain,
  TutorTimingBucket,
} from '../../data/mumbaiTutorsCatalog.ts';
import type {
  ActivityCategorySlug,
  ActivityDeliveryFormat,
  ActivityFeeStructure,
  ActivityListing,
  ActivitySectionName,
  ActivitySlotOption,
} from '../../data/mumbaiActivitiesCatalog.ts';
import type { TUTOR_ID_DOCUMENT_OPTIONS } from './constants.ts';

export interface ParentUserRecord {
  id: string;
  authUserId?: string;
  fullName: string;
  email: string;
  phone?: string;
  addressLine?: string;
  pincode?: string;
  neighbourhood?: string;
  city: string;
  state?: string;
  preferredLanguage: SupportedLocale;
  encryptedPassword: string;
  createdAt: string;
}

export interface GuardianRecord {
  id: string;
  parentId: string; // FK `parent_id` -> `public.users(id)`
  familyId?: string; // FK `family_id` -> `public.families(id)`
  kidId?: string; // FK `kid_id` -> `public.kids(id)`
  memberSlot: string; // 'parent_a' | 'parent_b' | 'helper_1' ...
  name: string;
  roleType: string; // 'parent_a' | 'parent_b' | 'grandparent' | 'relative' | 'guardian' | 'tutor' | 'pod'
  isParent: boolean;
  isRelative: boolean;
  isGuardian: boolean;
  isAccountUser: boolean;
  enabled: boolean;
  jobType?: string;
  days: string[];
  startTime?: string;
  endTime?: string;
  commuteMinutes?: number;
  sleepStart?: string;
  sleepEnd?: string;
  subjectsSupported: string[];
  createdAt: string;
}

export interface TimetableDbRecord {
  id: string;
  kidId: string; // Direct FK `kid_id` -> `public.kids(id)`
  parentId: string; // Direct FK `parent_id` -> `public.users(id)`
  familyId?: string; // FK `family_id` -> `public.families(id)`
  childName: string;
  childAgeYears: number;
  obeStageCode: string;
  ageBand: string;
  readinessScore: number;
  deliveryModel: string;
  oneLineSummary: string;
  weeklyTimetable: TimetableSlot[];
  weeklyStats: ReadinessEvaluationResult['weeklyStats'];
  nonInterlockAudit?: ReadinessEvaluationResult['nonInterlockAudit'];
  ruleViolations: string[];
  quizInput: QuizInput;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyProfile {
  id: string;
  ownerId: string;
  userId?: string; // Primary key `id` from `public.users` (used as `parent_id` FK in `public.kids`, `public.guardian`, `public.timetable`, `public.families`)
  fullName?: string;
  phone?: string;
  addressLine?: string;
  pincode?: string;
  neighbourhood?: string;
  cityName?: string;
  stateName?: string;
  encryptedPasswordPreview?: string;
  email: string;
  city: 'Mumbai';
  board: 'NIOS';
  preferredLanguage: SupportedLocale;
  // Whole-family relational fields stored in `public.families`
  parentA?: QuizInput['parentA'];
  parentB?: QuizInput['parentB'];
  kids?: ChildProfile[];
  helpers?: QuizInput['helpers'];
  guardians?: GuardianRecord[];
  createdAt: string;
}

export interface ParentalConsentRecord {
  id: string;
  familyId: string;
  parentUid: string;
  consentVersion: string;
  consentText: string;
  consentedAt: string;
}

export interface ChildProfile {
  id: string;
  parentId?: string; // Foreign Key mapping `parent_id` -> `public.users(id)` in `public.kids`
  familyId: string;
  name: string;
  ageYears?: number;
  dateOfBirth: string; // YYYY-MM-DD
  currentClassLevel: string;
  startingPathway?: 'direct_start' | 'school_transition';
  targetNiosYear?: number;
  pincode?: string;
  neighbourhood?: string;
  city?: string;
  state?: string;
  photoStoragePath?: string;
  createdAt: string;
}

export interface StoredAssessment {
  id: string;
  familyId: string;
  childId: string;
  parentId?: string;
  quizInput: QuizInput;
  evaluation: ReadinessEvaluationResult;
  createdAt: string;
}

export interface OtpProviderConfig {
  /** True when real Brevo email delivery is configured on the backend. */
  brevoConfigured: boolean;
  /** True when OTPs can be delivered (Brevo, or the dev console mailer outside production). */
  deliveryAvailable: boolean;
  provider: 'brevo_api' | 'brevo_smtp' | 'dev_console' | 'unconfigured';
}

/**
 * Public `facts` Table Record (`public.facts`)
 * Seeded by `supabase/migrations/20261108000002_gharshala_facts.sql`
 */
export type FactSection = 'india_schooling' | 'us_research' | 'balancing_note';

export interface ResearchFact {
  id: string;
  display_order: number;
  stat: string;
  claim: string;
  homeschool_answer: string;
  source_name: string;
  source_url: string;
  region: string;
  section: FactSection;
  reviewed_at: string;
}

export interface CompletedChapterRecord {
  chapterKey: string; // `${kidId}::${stageCode}::${subjectCode}::L${lessonNumber}`
  kidId: string;
  parentId?: string;
  stageCode: CatalogStageCode;
  subjectCode: string;
  subjectName: string;
  lessonNumber: number;
  lessonTitle: string;
  completed: boolean;
  completedAt: string;
  savedInDatabase?: boolean;
}

export type ActivityUpsertPayload = Omit<ActivityListing, 'id'>;

export interface NiosCentreRecord {
  id?: string;
  centre_kind: 'study_centre' | 'obe_agency' | string;
  centre_code: string;
  name: string;
  state: string;
  district: string;
  regional_centre: string;
  geo_block: string;
  pincode: string;
  udise_code: string;
  project_type: string;
  project_type_meaning: string;
  access: 'open' | 'programme' | 'restricted' | 'special_needs' | string;
  centre_gender: string;
  offers_secondary: boolean;
  offers_senior_secondary: boolean;
  offers_obe_a: boolean;
  offers_obe_b: boolean;
  offers_obe_c: boolean;
  with_science: boolean;
  medium_of_instruction: string;
  seat_capacity: number | null;
  accreditation_year: number | null;
  renewal_status: string;
}

export interface TutorAccountSession {
  accountId: string;
  tutorKey: string;
  fullName: string;
  email: string;
  phone?: string;
  profileCompleted: boolean;
  /** Held strictly in React memory (never written to localStorage/sessionStorage). */
  sessionToken: string;
  source: 'supabase' | 'preview';
}

export interface TutorDashboardBooking extends TutorBookingRecord {
  parentName?: string;
  parentEmail?: string;
  parentPhone?: string;
}

export interface TutorProfileFormPayload {
  name: string;
  phone?: string;
  headline: string;
  qualification: string;
  experienceYears: number;
  levels: CatalogStageCode[];
  subjects: string[];
  subjectDomains: TutorSubjectDomain[];
  niosSubjectCodes: string[];
  languages: string[];
  deliveryMode: TutorDeliveryMode;
  offlineFormat?: string;
  addressLine1?: string;
  addressLine2?: string;
  landmark?: string;
  area: string;
  pincode: string;
  city: string;
  state?: string;
  travelRadiusKm?: number;
  feeUnit: 'per_month' | 'per_hour';
  feeMinInr: number | null;
  feeMaxInr: number | null;
  monthlyFeeOnlineInr?: number | null;
  monthlyFeeOfflineInr?: number | null;
  trialSessionFeeInr?: number | null;
  weeklyRecurringFeeInr?: number | null;
  hourlyFeeOnlineInr: number;
  hourlyFeeOfflineInr?: number;
  monthlyPack8SessionsInr: number;
  rates: TutorRateTier[];
  bio: string;
  tmaSupport: boolean;
  timingBuckets: TutorTimingBucket[];
  availableSlots: TutorSlotOption[];
  isActive: boolean;
}

export type TutorDocumentCategory = 'degree_certificate' | 'id_proof';

export type TutorVerificationStatus = 'pending' | 'verified' | 'rejected';

export type TutorIdDocumentType = (typeof TUTOR_ID_DOCUMENT_OPTIONS)[number];

export interface TutorVerificationDocument {
  id: string;
  tutorAccountId: string;
  tutorKey: string;
  documentCategory: TutorDocumentCategory;
  documentType: string;
  bucketId: string;
  storageObjectId?: string | null;
  storagePath: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  verificationStatus: TutorVerificationStatus;
  adminNotes?: string | null;
  uploadedAt: string;
  verifiedAt?: string | null;
  persistedToSupabase?: boolean;
}

export interface TutorStructuredAddress {
  addressLine1: string;
  addressLine2: string;
  landmark: string;
  area: string;
  pincode: string;
  city: string;
  state: string;
}

export interface ActivityProviderSession {
  accountId: string;
  providerKey: string;
  ownerName: string;
  businessName: string;
  email: string;
  phone?: string;
  profileCompleted: boolean;
  sessionToken: string;
  source: 'supabase' | 'preview';
}

export interface ActivityProviderProfilePayload {
  ownerName: string;
  businessName: string;
  section: ActivitySectionName;
  category: ActivityCategorySlug;
  categoryName: string;
  offeringTitle: string;
  specialities: string;
  addressLine1?: string;
  addressLine2?: string;
  landmark?: string;
  area: string;
  pincode: string;
  city: string;
  state?: string;
  phone?: string;
  phoneAlt?: string;
  website?: string;
  instagram?: string;
  ageMin: number | null;
  ageMax: number | null;
  priceMinInr: number | null;
  priceMaxInr: number | null;
  priceUnit: string;
  priceNote?: string;
  schedule: string;
  totalSeats: number;
  availableSlots: ActivitySlotOption[];
  feeStructures: ActivityFeeStructure[];
  bookingEnabled: boolean;
  trialAvailable: boolean;
  deliveryFormat: ActivityDeliveryFormat;
  isActive: boolean;
}

export type PasswordResetAccountType = 'tutor' | 'parent' | 'activity';

export interface AdminSession {
  adminId: string;
  fullName: string;
  email: string;
  role: 'super_admin' | 'admin' | string;
  sessionToken: string;
  source: 'supabase' | 'memory';
}

export interface AdminKidRecord {
  id: string;
  name: string;
  ageYears: number;
  dateOfBirth: string;
  currentClassLevel: string;
  startingPathway: string;
  targetNiosYear: number;
  desiredActivities: string[];
  pincode?: string;
  neighbourhood?: string;
  city?: string;
  state?: string;
}

export interface AdminGuardianRecord {
  id: string;
  kidId?: string;
  memberSlot: string;
  name: string;
  roleType: string;
  isParent: boolean;
  isRelative: boolean;
  isGuardian: boolean;
  enabled: boolean;
  jobType?: string;
  days?: string;
  startTime?: string;
  endTime?: string;
  commuteMinutes?: number;
  subjectsSupported: string[];
}

export interface AdminTimetableRecord {
  id: string;
  kidId?: string;
  obeStageCode: string;
  ageBand?: string;
  readinessScore: number;
  deliveryModel?: string;
  oneLineSummary?: string;
  updatedAt?: string;
}

export interface AdminParentRecord {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  addressLine?: string;
  pincode?: string;
  neighbourhood?: string;
  city?: string;
  state?: string;
  preferredLanguage?: string;
  isBlocked: boolean;
  blockedReason?: string | null;
  blockedAt?: string | null;
  deletedAt?: string | null;
  createdAt?: string;
  kids: AdminKidRecord[];
  guardians: AdminGuardianRecord[];
  timetables: AdminTimetableRecord[];
  tutorBookingsCount: number;
  activityBookingsCount: number;
  /** Parent ID verification (admin-reviewed Government ID). */
  verificationStatus?: ParentVerificationStatus;
  verificationNotes?: string | null;
  adminVerifiedAt?: string | null;
  verificationDocuments?: AdminTutorVerificationDoc[];
}

export interface AdminTutorVerificationDoc {
  id: string;
  documentKind: 'degree_certificate' | 'id_proof' | string;
  documentSubtype?: string | null;
  storageBucket: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  verificationStatus: 'pending' | 'verified' | 'rejected' | string;
  reviewerNotes?: string | null;
  reviewedAt?: string | null;
  uploadedAt?: string | null;
}

export interface AdminTutorRecord {
  id: string;
  accountId?: string | null;
  tutorRowId?: string | null;
  tutorKey: string;
  hasPortalAccount: boolean;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  headline?: string | null;
  qualification?: string | null;
  experienceYears: number;
  levels: string[];
  subjects: string[];
  deliveryMode: string;
  area?: string | null;
  pincode?: string | null;
  city?: string | null;
  monthlyFeeOnlineInr?: number | null;
  monthlyFeeOfflineInr?: number | null;
  trialSessionFeeInr?: number | null;
  weeklyRecurringFeeInr?: number | null;
  monthlyPack8SessionsInr?: number | null;
  hourlyFeeOnlineInr?: number | null;
  profileCompleted: boolean;
  kycVerificationStatus: 'unsubmitted' | 'pending' | 'verified' | 'rejected' | string;
  adminVerifiedCredentials: boolean;
  isActive: boolean;
  isBlocked: boolean;
  blockedReason?: string | null;
  blockedAt?: string | null;
  deletedAt?: string | null;
  createdAt?: string | null;
  bookingsCount: number;
  verificationDocuments: AdminTutorVerificationDoc[];
}

export interface AdminActivityProviderRecord {
  id: string;
  providerKey: string;
  ownerName?: string | null;
  businessName: string;
  email?: string | null;
  phone?: string | null;
  accountClaimed: boolean;
  profileCompleted: boolean;
  section: string;
  category: string;
  categoryName: string;
  offeringTitle: string;
  specialities?: string | null;
  deliveryFormat?: string | null;
  area?: string | null;
  pincode?: string | null;
  city?: string | null;
  address?: string | null;
  website?: string | null;
  instagram?: string | null;
  ageMin?: number | null;
  ageMax?: number | null;
  priceMinInr?: number | null;
  priceMaxInr?: number | null;
  priceUnit?: string | null;
  schedule?: string | null;
  totalSeats?: number | null;
  seatsBooked?: number | null;
  remainingSeats?: number | null;
  verificationStatus: string;
  adminVerifiedAt?: string | null;
  certificationNotes?: string | null;
  isActive: boolean;
  isBlocked: boolean;
  blockedReason?: string | null;
  blockedAt?: string | null;
  deletedAt?: string | null;
  createdAt?: string | null;
  bookingsCount: number;
  verificationDocuments: AdminTutorVerificationDoc[];
}

export type AdminNotificationRole = 'parent' | 'tutor' | 'activity_provider' | 'all';

export type AdminNotificationScope = 'specific' | 'all';

export type AdminNotificationPriority = 'info' | 'important' | 'urgent';

export interface AdminNotificationRecord {
  id: string;
  recipientRole: AdminNotificationRole;
  targetScope: AdminNotificationScope;
  targetEntityId?: string | null;
  targetEntityLabel?: string | null;
  title: string;
  message: string;
  priority: AdminNotificationPriority;
  createdByName: string;
  createdAt: string;
  readCount: number;
}

export interface RecipientNotificationRecord {
  id: string;
  recipientRole: AdminNotificationRole;
  targetScope: AdminNotificationScope;
  targetEntityId?: string | null;
  title: string;
  message: string;
  priority: AdminNotificationPriority;
  createdByName: string;
  createdAt: string;
  isRead: boolean;
}

export interface AdminDashboardSnapshot {
  parents: AdminParentRecord[];
  tutors: AdminTutorRecord[];
  activityProviders: AdminActivityProviderRecord[];
  notifications: AdminNotificationRecord[];
  source: 'supabase' | 'preview';
}

/** Activity provider identity document (Government ID proof) reviewed by the admin. */
export interface ActivityProviderVerificationDocument {
  id: string;
  providerAccountId: string;
  providerKey: string;
  documentCategory: 'id_proof';
  documentType: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  verificationStatus: TutorVerificationStatus;
  adminNotes?: string | null;
  uploadedAt: string;
  verifiedAt?: string | null;
}

/** Parent account verification: 'pending' while an admin reviews the uploaded Government ID. */
export type ParentVerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

/** Parent identity document (Government ID proof) reviewed by the admin. */
export interface ParentVerificationDocument {
  id: string;
  parentId: string;
  documentCategory: 'id_proof';
  documentType: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  verificationStatus: TutorVerificationStatus;
  adminNotes?: string | null;
  uploadedAt: string;
  verifiedAt?: string | null;
}

export interface ParentVerification {
  verificationStatus: ParentVerificationStatus;
  verificationNotes?: string | null;
  verifiedAt?: string | null;
  documents: ParentVerificationDocument[];
}
