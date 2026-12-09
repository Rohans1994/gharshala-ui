/**
 * Parent / family API (parent accounts, consent, kids, 10-Q quiz assessments, timetables).
 *
 * Backend endpoints (`/api/v1/parents`):
 *   POST  /register                         sign up (email OTP proof)         -> { token, expiresAt, user, session }
 *   POST  /login                            email + password                  -> { token, expiresAt, user, session }
 *   POST  /logout                           parent
 *   GET   /me                               parent  family session bundle
 *   PATCH /me                               parent  profile + address
 *   POST  /me/consents                      parent  parental consent
 *   POST  /me/kids                          parent  add kid (requires consent)
 *   GET   /me/kids/:kidId/assessment        parent  saved timetable + guardian rows
 *   PUT   /me/kids/:kidId/assessment        parent  persist quiz input + evaluation
 *   PUT   /me/kids/:kidId/timetable         parent  persist edited timetable blocks
 *
 * The readiness evaluation is computed here in the browser by the timetable engine and
 * sent to the backend for persistence.
 *
 * Anonymous pre-sign-up draft: visitors can take the 10-Q quiz before creating an account.
 * That single draft child + assessment is kept in localStorage (`gharshala.parentDraft.v1`)
 * and pushed to the backend once the parent is signed in AND has recorded consent, then cleared.
 */
import {
  evaluateHomeschoolReadiness,
  validateTimetableRules,
  type DayOfWeek,
  type HelperAvailability,
  type ParentScheduleInput,
  type QuizInput,
  type TimetableSlot,
} from '../../engine/timetableEngine.ts';
import { confirmEmailOtp, isValidEmail, normalizeEmail, requestEmailOtp } from './auth.ts';
import { api, ApiError, getErrorMessage } from './client.ts';
import { TUTOR_MAX_DOCUMENT_BYTES } from './constants.ts';
import { readDocumentForUpload } from './documentFile.ts';
import { tokenStore } from './tokenStore.ts';
import type {
  ChildProfile,
  FamilyProfile,
  GuardianRecord,
  ParentalConsentRecord,
  ParentUserRecord,
  ParentVerification,
  StoredAssessment,
  TimetableDbRecord,
} from './types.ts';

// ---------------------------------------------------------------------------
// Backend response shapes
// ---------------------------------------------------------------------------

interface FamilySessionResponse {
  family: FamilyProfile;
  consent: ParentalConsentRecord | null;
  children: ChildProfile[];
  guardians: GuardianRecord[];
  timetables: TimetableDbRecord[];
}

interface ParentAuthResponse {
  token: string;
  expiresAt: string;
  user: Omit<ParentUserRecord, 'encryptedPassword'>;
  session: FamilySessionResponse;
}

interface KidAssessmentResponse {
  timetable: TimetableDbRecord | null;
  guardians: GuardianRecord[];
}

interface SaveAssessmentResponse {
  assessmentId: string;
  familyId: string;
  child: ChildProfile;
  timetable: TimetableDbRecord;
  guardians: GuardianRecord[];
}

export interface FamilySessionState {
  isLoggedIn: boolean;
  family: FamilyProfile | null;
  consent: ParentalConsentRecord | null;
  children: ChildProfile[];
  assessments: Record<string, StoredAssessment>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isServerId = (id?: string | null): id is string => !!id && UUID_RE.test(id);
const isSignedIn = () => tokenStore.has('parent');
const isNamed = (c: ChildProfile) => Boolean(c.name && c.name.trim() !== '');
const kidPath = (kidId: string, leaf: 'assessment' | 'timetable') =>
  `/parents/me/kids/${encodeURIComponent(kidId)}/${leaf}`;

const DEFAULT_CLASS_LEVEL = 'NIOS OBE Level B (Equivalent to Class 4 – 5 · Ages 8–10)';

/** Server-backed assessments for the signed-in parent (in-memory only; cleared on sign-out). */
const assessmentCache = new Map<string, StoredAssessment>();

// ---------------------------------------------------------------------------
// Anonymous pre-sign-up draft (localStorage)
// ---------------------------------------------------------------------------

const DRAFT_STORAGE_KEY = 'gharshala.parentDraft.v1';
/** Pre-split browser data layer bundle (demo data); purged on boot. */
const LEGACY_STORAGE_KEY = 'gharshala_family_state_v6';
const DRAFT_FAMILY_ID = 'draft-family';
const DRAFT_CHILD_ID = 'draft-child';

interface ParentDraft {
  child: ChildProfile;
  assessment: StoredAssessment | null;
}

function draftFamily(): FamilyProfile {
  return {
    id: DRAFT_FAMILY_ID,
    ownerId: 'draft',
    email: '',
    city: 'Mumbai',
    board: 'NIOS',
    preferredLanguage: 'en',
    createdAt: new Date().toISOString(),
  };
}

function defaultDraftChild(): ChildProfile {
  return {
    id: DRAFT_CHILD_ID,
    familyId: DRAFT_FAMILY_ID,
    name: '',
    ageYears: 8,
    dateOfBirth: '2018-06-15',
    currentClassLevel: DEFAULT_CLASS_LEVEL,
    startingPathway: 'direct_start',
    targetNiosYear: 2033,
    createdAt: new Date().toISOString(),
  };
}

function loadDraft(): ParentDraft {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ParentDraft>;
      if (parsed?.child && typeof parsed.child.id === 'string') {
        return {
          child: { ...defaultDraftChild(), ...parsed.child },
          assessment: parsed.assessment?.quizInput && parsed.assessment?.evaluation ? parsed.assessment : null,
        };
      }
    }
  } catch {
    // corrupt draft – start fresh
  }
  return { child: defaultDraftChild(), assessment: null };
}

function saveDraft(draft: ParentDraft): void {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // storage unavailable / quota exceeded
  }
}

function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function purgeLegacyBundle(): void {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function loggedOutSession(): FamilySessionState {
  const draft = loadDraft();
  return {
    isLoggedIn: false,
    family: draftFamily(),
    consent: null,
    children: [draft.child],
    assessments: draft.assessment ? { [draft.child.id]: draft.assessment } : {},
  };
}

/**
 * Pushes the anonymous quiz draft to the signed-in parent's account. Kids can only be saved
 * after parental consent, so without consent the draft is kept for later.
 */
async function flushAnonymousDraft(hasConsent: boolean): Promise<void> {
  const draft = loadDraft();
  if (!draft.assessment || !isNamed(draft.child)) {
    clearDraft();
    return;
  }
  if (!hasConsent) return;

  try {
    const child = await api.post<ChildProfile>(
      '/parents/me/kids',
      {
        name: draft.child.name.trim(),
        ageYears: draft.child.ageYears,
        dateOfBirth: draft.child.dateOfBirth,
        currentClassLevel: draft.child.currentClassLevel,
        startingPathway: draft.child.startingPathway,
        targetNiosYear: draft.child.targetNiosYear,
      },
      { auth: 'parent' }
    );
    await api.put<SaveAssessmentResponse>(
      kidPath(child.id, 'assessment'),
      { quizInput: draft.assessment.quizInput, evaluation: draft.assessment.evaluation },
      { auth: 'parent' }
    );
    clearDraft();
  } catch {
    // Keep the draft; it is retried after the next sign-in / consent.
  }
}

// ---------------------------------------------------------------------------
// Assessment assembly (mirrors the original boot-time logic)
// ---------------------------------------------------------------------------

function hasKeys(obj: unknown): obj is Record<string, unknown> {
  return !!obj && typeof obj === 'object' && Object.keys(obj as object).length > 0;
}

function assembleAssessment(
  family: FamilyProfile,
  kid: ChildProfile,
  timetable: TimetableDbRecord | null | undefined,
  guardians: GuardianRecord[]
): { assessment: StoredAssessment; hasFullWeekInDb: boolean; hasStaleHelperSlots: boolean } {
  const cached = assessmentCache.get(kid.id);
  const rawQuiz = hasKeys(timetable?.quizInput)
    ? (timetable!.quizInput as Partial<QuizInput>)
    : cached?.quizInput || null;
  const quizInput = normalizeQuizInputForChild(family, kid, rawQuiz, guardians);
  const evaluation = evaluateHomeschoolReadiness(quizInput, kid.name, kid.dateOfBirth, kid.currentClassLevel);

  // Prefer the saved full week (it may include parent drag-and-drop edits); a stale or
  // partial week (e.g. the 4-block SQL backfill sample) is replaced by the regenerated one.
  const dbSlots = timetable?.weeklyTimetable;
  const hasStaleHelperSlots =
    quizInput.helpers.length === 0 && Array.isArray(dbSlots) && dbSlots.some((s) => s?.role === 'helper');
  const hasFullWeekInDb = Array.isArray(dbSlots) && dbSlots.length >= 10 && !hasStaleHelperSlots;
  if (hasFullWeekInDb) {
    const validated = validateTimetableRules(dbSlots, quizInput, evaluation.childAgeYears);
    evaluation.weeklyTimetable = validated.annotatedBlocks;
    evaluation.ruleViolations = validated.violations;
  }

  return {
    assessment: {
      id: timetable?.id || cached?.id || `tt-${kid.id}`,
      familyId: timetable?.familyId || family.id,
      childId: kid.id,
      parentId: family.userId,
      quizInput,
      evaluation,
      createdAt: timetable?.createdAt || cached?.createdAt || new Date().toISOString(),
    },
    hasFullWeekInDb,
    hasStaleHelperSlots,
  };
}

function persistAssessmentInBackground(kidId: string, assessment: StoredAssessment): void {
  if (!isServerId(kidId) || !isSignedIn()) return;
  api
    .put<SaveAssessmentResponse>(
      kidPath(kidId, 'assessment'),
      { quizInput: assessment.quizInput, evaluation: assessment.evaluation },
      { auth: 'parent' }
    )
    .catch(() => {
      // best-effort self-heal; the regenerated timetable is still shown
    });
}

function sessionFromBundle(bundle: FamilySessionResponse): FamilySessionState {
  const { family, consent, guardians, timetables } = bundle;
  const children = bundle.children.filter(isNamed);
  const assessments: Record<string, StoredAssessment> = {};

  for (const kid of children) {
    const tt =
      timetables.find((t) => t.kidId === kid.id) ||
      timetables.find((t) => t.childName.trim().toLowerCase() === kid.name.trim().toLowerCase());
    const { assessment, hasStaleHelperSlots } = assembleAssessment(family, kid, tt, guardians);
    assessments[kid.id] = assessment;
    assessmentCache.set(kid.id, assessment);
    // Self-heal timetables that contain helper slots although the quiz has no helpers.
    if (hasStaleHelperSlots) persistAssessmentInBackground(kid.id, assessment);
  }

  return { isLoggedIn: true, family, consent, children, assessments };
}

// ---------------------------------------------------------------------------
// Pure helper: normalise a (partial) quiz input for a child
// ---------------------------------------------------------------------------

/**
 * Normalizes a partial `QuizInput` (from `public.timetable.quiz_input`, `public.families`,
 * or `public.guardian` rows) into a complete, valid `QuizInput` for the given child.
 */
export function normalizeQuizInputForChild(
  family: Partial<FamilyProfile> | null | undefined,
  child: ChildProfile,
  rawQuizInput?: Partial<QuizInput> | null,
  guardianRows?: GuardianRecord[]
): QuizInput {
  const rows = guardianRows || [];
  const paGuardian = rows.find((g) => g.memberSlot === 'parent_a');
  const pbGuardian = rows.find((g) => g.memberSlot === 'parent_b');
  const helperGuardians = rows.filter((g) => g.memberSlot && g.memberSlot.startsWith('helper_'));

  const defaultParentA: ParentScheduleInput = {
    enabled: true,
    label: `${family?.fullName || 'Parent A'} (Mother / Guardian 1)`,
    jobType: 'hybrid_wfh',
    workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    workStart: '09:30',
    workEnd: '18:00',
    commuteMinutes: 40,
    sleepStart: '23:00',
    sleepEnd: '06:30',
    subjectsComfortable: ['Hindi (B101)', 'Environmental Studies (B102)', 'Basic Computer Skills (B104)'],
    isParent: true,
    isRelative: false,
    isGuardian: true,
    isAccountUser: true,
  };

  const defaultParentB: ParentScheduleInput = {
    enabled: true,
    label: 'Parent B (Father / Guardian 2)',
    jobType: 'office_fixed',
    workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    workStart: '09:30',
    workEnd: '18:30',
    commuteMinutes: 50,
    sleepStart: '23:00',
    sleepEnd: '06:30',
    subjectsComfortable: ['Mathematics (B103)', 'Vijnana – Bharatiya Jnana Parampara (B146)'],
    isParent: true,
    isRelative: false,
    isGuardian: true,
    isAccountUser: false,
  };

  const fromGuardian = (
    g: GuardianRecord,
    defaults: ParentScheduleInput,
    accountUserDefault: boolean
  ): Partial<ParentScheduleInput> => ({
    enabled: g.enabled ?? true,
    label: g.name || defaults.label,
    jobType: (g.jobType as ParentScheduleInput['jobType']) || defaults.jobType,
    workDays: Array.isArray(g.days) ? (g.days as DayOfWeek[]) : defaults.workDays,
    workStart: g.startTime || defaults.workStart,
    workEnd: g.endTime || defaults.workEnd,
    commuteMinutes: g.commuteMinutes ?? defaults.commuteMinutes,
    sleepStart: g.sleepStart || defaults.sleepStart,
    sleepEnd: g.sleepEnd || defaults.sleepEnd,
    subjectsComfortable: Array.isArray(g.subjectsSupported)
      ? (g.subjectsSupported as ParentScheduleInput['subjectsComfortable'])
      : defaults.subjectsComfortable,
    isParent: g.isParent ?? true,
    isRelative: g.isRelative ?? false,
    isGuardian: g.isGuardian ?? true,
    isAccountUser: g.isAccountUser ?? accountUserDefault,
  });

  const resolveParent = (
    defaults: ParentScheduleInput,
    fromFamily: ParentScheduleInput | undefined,
    guardian: GuardianRecord | undefined,
    fromQuiz: ParentScheduleInput | undefined,
    accountUserDefault: boolean
  ): ParentScheduleInput => {
    const resolved: ParentScheduleInput = {
      ...defaults,
      ...(fromFamily || {}),
      ...(guardian ? fromGuardian(guardian, defaults, accountUserDefault) : {}),
      ...(fromQuiz || {}),
    };
    resolved.workDays = Array.isArray(resolved.workDays) ? resolved.workDays : defaults.workDays;
    resolved.subjectsComfortable = Array.isArray(resolved.subjectsComfortable)
      ? resolved.subjectsComfortable
      : defaults.subjectsComfortable;
    return resolved;
  };

  const resolvedParentA = resolveParent(defaultParentA, family?.parentA, paGuardian, rawQuizInput?.parentA, true);
  const resolvedParentB = resolveParent(defaultParentB, family?.parentB, pbGuardian, rawQuizInput?.parentB, false);

  const helpersFromGuardianRows: HelperAvailability[] = helperGuardians.map((hg, idx) => ({
    id: hg.id || `h-grd-${idx + 1}`,
    role: (hg.roleType as HelperAvailability['role']) || 'grandparent',
    label: hg.name || `Helper ${idx + 1}`,
    days: Array.isArray(hg.days) ? (hg.days as DayOfWeek[]) : ['Mon', 'Wed', 'Fri'],
    startTime: hg.startTime || '11:00',
    endTime: hg.endTime || '12:30',
    subjectsSupported: Array.isArray(hg.subjectsSupported)
      ? (hg.subjectsSupported as HelperAvailability['subjectsSupported'])
      : (['Hindi (OBE201)'] as HelperAvailability['subjectsSupported']),
    isParent: hg.isParent ?? false,
    isRelative: hg.isRelative ?? true,
    isGuardian: hg.isGuardian ?? false,
  }));

  // Respect intentionally empty `helpers: []` arrays from the 10-Q quiz or family state;
  // never inject default/unselected grandparents or helpers.
  const resolvedHelpers: HelperAvailability[] = Array.isArray(rawQuizInput?.helpers)
    ? rawQuizInput!.helpers
    : Array.isArray(family?.helpers)
      ? family!.helpers!
      : helpersFromGuardianRows;

  return {
    parentA: resolvedParentA,
    parentB: resolvedParentB,
    helpers: resolvedHelpers,
    childActivities: Array.isArray(rawQuizInput?.childActivities) ? rawQuizInput!.childActivities : [],
    customSubjects: Array.isArray(rawQuizInput?.customSubjects) ? rawQuizInput!.customSubjects : [],
    targetNiosYear: rawQuizInput?.targetNiosYear || child.targetNiosYear || 2033,
    budgetBand: rawQuizInput?.budgetBand || 'mid',
    learningRhythm: rawQuizInput?.learningRhythm || 'steady_daily',
    peakEnergyWindow: rawQuizInput?.peakEnergyWindow || 'morning',
    childAgeYears: rawQuizInput?.childAgeYears || child.ageYears || 8,
    childName: child.name || rawQuizInput?.childName || 'Your Child',
    childDateOfBirth: child.dateOfBirth || rawQuizInput?.childDateOfBirth || '2018-06-15',
    childClassLevel: child.currentClassLevel || rawQuizInput?.childClassLevel || DEFAULT_CLASS_LEVEL,
    startingPathway: child.startingPathway || rawQuizInput?.startingPathway || 'direct_start',
  };
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

/**
 * Unified Login / Sign-Up. Sign-up requires the verified 6-digit email OTP
 * (`otpVerificationToken` from `verifyParentBrevoOtp`, or the raw `otpCode`).
 */
export async function authenticateParentAccount(params: {
  mode: 'login' | 'signup';
  email: string;
  password: string;
  otpCode?: string;
  otpVerificationToken?: string;
  parentName?: string;
  phone?: string;
  addressLine?: string;
  pincode?: string;
  neighbourhood?: string;
  city?: string;
  state?: string;
}): Promise<{ family?: FamilyProfile; userRecord?: ParentUserRecord; error?: string }> {
  const email = normalizeEmail(params.email);
  const password = params.password.trim();
  const otpCode = (params.otpCode || '').replace(/\D/g, '');

  if (!isValidEmail(email)) return { error: 'Please enter a valid parent email address.' };
  if (password.length < 6) return { error: 'Please enter a password of at least 6 characters.' };

  let res: ParentAuthResponse;
  try {
    if (params.mode === 'signup') {
      if (otpCode.length !== 6 && !params.otpVerificationToken) {
        return { error: 'Please enter and verify the 6-digit email OTP code before signing up.' };
      }
      res = await api.post<ParentAuthResponse>('/parents/register', {
        email,
        password,
        fullName: params.parentName?.trim() || email.split('@')[0],
        phone: params.phone?.trim() || undefined,
        addressLine: params.addressLine?.trim() || undefined,
        pincode: params.pincode?.replace(/\D/g, '') || undefined,
        neighbourhood: params.neighbourhood?.trim() || undefined,
        city: params.city?.trim() || undefined,
        state: params.state?.trim() || undefined,
        otpCode: otpCode || undefined,
        otpVerificationToken: params.otpVerificationToken || undefined,
      });
    } else {
      res = await api.post<ParentAuthResponse>('/parents/login', { email, password });
    }
  } catch (err) {
    return {
      error: getErrorMessage(
        err,
        params.mode === 'signup'
          ? 'Could not create your parent account. Please try again.'
          : 'Could not sign you in. Please check your details.'
      ),
    };
  }

  tokenStore.set('parent', res.token);
  assessmentCache.clear();
  await flushAnonymousDraft(Boolean(res.session.consent));

  return {
    family: res.session.family,
    userRecord: { ...res.user, encryptedPassword: '' },
  };
}

/** Step 1 of Email OTP sign-up: emails a 6-digit OTP to the parent. */
export async function sendParentEmailOtp(
  email: string,
  options?: { parentName?: string; mode?: 'signup' | 'login' }
): Promise<{
  error?: string;
  sentViaBrevo?: boolean;
  brevoConfigured?: boolean;
  maskedEmail?: string;
  retryAfterSeconds?: number;
}> {
  return requestEmailOtp({
    email,
    accountType: 'parent',
    mode: options?.mode || 'signup',
    recipientName: options?.parentName?.trim() || undefined,
  });
}

/**
 * Step 1b: verifies a sign-up OTP and returns a short-lived verification token.
 * Also used by the tutor and activity-provider sign-up screens (sign-up OTPs are
 * account-type agnostic on the backend).
 */
export async function verifyParentBrevoOtp(
  email: string,
  otpCode: string
): Promise<{ verified: boolean; verificationToken?: string; error?: string }> {
  return confirmEmailOtp({ email, otpCode, accountType: 'parent', mode: 'signup' });
}

export async function signOutParent(): Promise<void> {
  if (isSignedIn()) {
    await api.post('/parents/logout', undefined, { auth: 'parent' }).catch(() => {
      // token may already be expired – clearing locally is enough
    });
  }
  tokenStore.clear('parent');
  assessmentCache.clear();
  clearDraft();
  purgeLegacyBundle();
}

// ---------------------------------------------------------------------------
// Profile, consent & kids
// ---------------------------------------------------------------------------

/** Updates the parent's personal details & structured address (`public.users`). */
export async function updateParentUserProfile(params: {
  email: string;
  fullName: string;
  phone: string;
  addressLine?: string;
  pincode?: string;
  neighbourhood?: string;
  city: string;
  state?: string;
}): Promise<{ family?: FamilyProfile; error?: string }> {
  const fullName = params.fullName.trim();
  if (!fullName) return { error: 'Full name cannot be empty.' };

  try {
    const res = await api.patch<{ family: FamilyProfile }>(
      '/parents/me',
      {
        fullName,
        phone: params.phone.trim() || undefined,
        addressLine: params.addressLine?.trim() || undefined,
        pincode: params.pincode?.replace(/\D/g, '') || undefined,
        neighbourhood: params.neighbourhood?.trim() || undefined,
        city: params.city.trim() || undefined,
        state: params.state?.trim() || undefined,
      },
      { auth: 'parent' }
    );
    return { family: res.family };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not update your parent details.') };
  }
}

/** Records mandatory parental consent (required before saving any child profile). */
export async function recordParentalConsent(
  _family: FamilyProfile,
  consentVersion: string,
  consentText: string
): Promise<{ consent?: ParentalConsentRecord; error?: string }> {
  if (!isSignedIn()) {
    return { error: 'Please sign in to your parent account before recording consent.' };
  }
  try {
    const consent = await api.post<ParentalConsentRecord>(
      '/parents/me/consents',
      { consentVersion, consentText },
      { auth: 'parent' }
    );
    await flushAnonymousDraft(true);
    return { consent };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not record consent. Please try again.') };
  }
}

/** Adds a kid sub-profile under the signed-in parent (`public.kids`). */
export async function addChildSubProfile(
  _family: FamilyProfile,
  consent: ParentalConsentRecord | null,
  input: {
    name: string;
    ageYears?: number;
    dateOfBirth: string;
    currentClassLevel: string;
    startingPathway?: 'direct_start' | 'school_transition';
    targetNiosYear?: number;
    photoFile?: File | null;
  }
): Promise<{ child?: ChildProfile; error?: string }> {
  if (!consent) {
    return { error: 'Parental consent record is required before saving any child profile.' };
  }
  const name = input.name.trim();
  if (!name) return { error: 'Please enter your child’s name.' };
  if (!input.dateOfBirth) return { error: 'Please select your child’s date of birth.' };
  if (!isSignedIn()) return { error: 'Please sign in to your parent account to add a child profile.' };

  try {
    const child = await api.post<ChildProfile>(
      '/parents/me/kids',
      {
        name,
        ageYears: input.ageYears,
        dateOfBirth: input.dateOfBirth,
        currentClassLevel: input.currentClassLevel,
        startingPathway: input.startingPathway,
        targetNiosYear: input.targetNiosYear,
      },
      { auth: 'parent' }
    );
    return { child };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not save child profile.') };
  }
}

// ---------------------------------------------------------------------------
// Quiz, assessments & timetables
// ---------------------------------------------------------------------------

/**
 * Runs the readiness/timetable engine for the 10-Q quiz and persists the result
 * (kids, families, guardian and timetable tables). Before sign-up the result is kept
 * as the anonymous draft and synced after sign-in + consent.
 */
export async function saveQuizAndGenerateReport(
  family: FamilyProfile,
  child: ChildProfile,
  quizInput: QuizInput
): Promise<{ assessment?: StoredAssessment; error?: string }> {
  const evaluation = evaluateHomeschoolReadiness(quizInput, child.name, child.dateOfBirth, child.currentClassLevel);
  const nowIso = new Date().toISOString();

  if (!isSignedIn()) {
    const draftChild: ChildProfile = {
      ...child,
      ageYears: evaluation.childAgeYears,
      startingPathway: quizInput.startingPathway || 'direct_start',
      targetNiosYear: quizInput.targetNiosYear,
    };
    const assessment: StoredAssessment = {
      id: `draft-${draftChild.id}`,
      familyId: family.id,
      childId: draftChild.id,
      quizInput,
      evaluation,
      createdAt: nowIso,
    };
    saveDraft({ child: draftChild, assessment });
    return { assessment };
  }

  try {
    let kidId = child.id;
    if (!isServerId(kidId)) {
      const created = await api.post<ChildProfile>(
        '/parents/me/kids',
        {
          name: child.name.trim(),
          ageYears: evaluation.childAgeYears,
          dateOfBirth: child.dateOfBirth,
          currentClassLevel: child.currentClassLevel,
          startingPathway: quizInput.startingPathway,
          targetNiosYear: quizInput.targetNiosYear,
        },
        { auth: 'parent' }
      );
      kidId = created.id;
    }

    const res = await api.put<SaveAssessmentResponse>(
      kidPath(kidId, 'assessment'),
      {
        quizInput,
        evaluation,
        child: {
          name: child.name.trim() || undefined,
          dateOfBirth: child.dateOfBirth || undefined,
          currentClassLevel: child.currentClassLevel || undefined,
        },
      },
      { auth: 'parent' }
    );

    const assessment: StoredAssessment = {
      id: res.assessmentId,
      familyId: res.familyId,
      childId: res.child.id,
      parentId: res.child.parentId || family.userId,
      quizInput,
      evaluation,
      createdAt: res.timetable.createdAt || nowIso,
    };
    assessmentCache.set(res.child.id, assessment);
    return { assessment };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not save your quiz results. Please try again.') };
  }
}

/**
 * Validates and persists modified timetable blocks (e.g. after drag-to-move).
 * `error` is set when the blocks could not be saved to the server.
 */
export async function saveUpdatedTimetableBlocks(
  family: FamilyProfile,
  child: ChildProfile,
  updatedBlocks: TimetableSlot[]
): Promise<{ annotatedBlocks: TimetableSlot[]; violations: string[]; error?: string }> {
  const signedIn = isSignedIn() && isServerId(child.id);
  const draft = signedIn ? null : loadDraft();
  const existing = signedIn
    ? assessmentCache.get(child.id) || (await fetchOrEnsureChildAssessment(family, child))
    : draft?.assessment && draft.child.id === child.id
      ? draft.assessment
      : null;

  if (!existing) return { annotatedBlocks: updatedBlocks, violations: [] };

  const childAge = existing.evaluation?.childAgeYears || 9;
  const { annotatedBlocks, violations } = validateTimetableRules(updatedBlocks, existing.quizInput, childAge);
  const updated: StoredAssessment = {
    ...existing,
    evaluation: { ...existing.evaluation, weeklyTimetable: annotatedBlocks, ruleViolations: violations },
  };

  if (!signedIn) {
    if (draft) saveDraft({ ...draft, assessment: updated });
    return { annotatedBlocks, violations };
  }

  assessmentCache.set(child.id, updated);
  try {
    await api.put(
      kidPath(child.id, 'timetable'),
      { weeklyTimetable: annotatedBlocks, ruleViolations: violations },
      { auth: 'parent' }
    );
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      // No timetable row yet: persist the full assessment instead.
      try {
        await api.put(
          kidPath(child.id, 'assessment'),
          { quizInput: updated.quizInput, evaluation: updated.evaluation },
          { auth: 'parent' }
        );
        return { annotatedBlocks, violations };
      } catch (inner) {
        return { annotatedBlocks, violations, error: getErrorMessage(inner, 'Could not save your timetable.') };
      }
    }
    return { annotatedBlocks, violations, error: getErrorMessage(err, 'Could not save your timetable.') };
  }
  return { annotatedBlocks, violations };
}

/**
 * Fetches the saved timetable for the selected child (or regenerates it from the quiz
 * input) so the Family Dashboard always shows a full, conflict-free week.
 */
export async function fetchOrEnsureChildAssessment(
  family: FamilyProfile,
  child: ChildProfile
): Promise<StoredAssessment | null> {
  if (!child || !isNamed(child)) return null;

  if (!isSignedIn() || !isServerId(child.id)) {
    const draft = loadDraft();
    if (draft.assessment && draft.child.id === child.id) return draft.assessment;
    return assembleAssessment(family, child, null, []).assessment;
  }

  let remote: KidAssessmentResponse | null = null;
  try {
    remote = await api.get<KidAssessmentResponse>(kidPath(child.id, 'assessment'), { auth: 'parent' });
  } catch {
    remote = null; // fall back to a locally generated timetable below
  }

  const { assessment, hasFullWeekInDb } = assembleAssessment(
    family,
    child,
    remote?.timetable,
    remote?.guardians || []
  );
  assessmentCache.set(child.id, assessment);

  // Persist the regenerated full 7-day schedule when the server copy is missing / partial / stale.
  if (remote && !hasFullWeekInDb) persistAssessmentInBackground(child.id, assessment);

  return assessment;
}

/**
 * Loads the full family session on app boot. Without a parent token this returns the
 * logged-out shape (draft family placeholder + the anonymous quiz draft, if any).
 */
export async function loadInitialFamilySession(): Promise<FamilySessionState> {
  purgeLegacyBundle();
  if (!isSignedIn()) return loggedOutSession();

  try {
    const bundle = await api.get<FamilySessionResponse>('/parents/me', { auth: 'parent' });
    return sessionFromBundle(bundle);
  } catch {
    // 401 clears the token in the API client; other failures fall back to the logged-out view.
    return loggedOutSession();
  }
}

// ============================================================================
// Parent identity verification (Government ID reviewed by GharShala Admin)
// ============================================================================

const PARENT_DOC_MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};
const PARENT_DOC_ALLOWED_MIMES = new Set(Object.values(PARENT_DOC_MIME_BY_EXTENSION));

function resolveParentDocumentMimeType(file: File): string | null {
  const rawMime = String(file.type || '').trim().toLowerCase();
  if (rawMime === 'image/jpg') return 'image/jpeg';
  if (PARENT_DOC_ALLOWED_MIMES.has(rawMime)) return rawMime;
  const ext = String(file.name || '').trim().toLowerCase().split('.').pop() || '';
  return PARENT_DOC_MIME_BY_EXTENSION[ext] || null;
}

/** The parent's verification status and uploaded ID document (null on failure). */
export async function fetchParentVerification(): Promise<ParentVerification | null> {
  try {
    return await api.get<ParentVerification>('/parents/me/verification', { auth: 'parent' });
  } catch {
    return null;
  }
}

/**
 * Uploads or replaces the parent's Government ID (JPEG/PNG/WebP/PDF, <= 5 MB) for admin review.
 * The file is sent as the raw request body; the backend re-checks type, size and file signature.
 */
export async function uploadParentVerificationDocument(params: {
  documentType: string;
  file: File;
}): Promise<{ verification?: ParentVerification; error?: string }> {
  const documentType = params.documentType.trim();
  if (!documentType) return { error: 'Please select a valid identification document type first.' };
  const mimeType = resolveParentDocumentMimeType(params.file);
  if (!mimeType) {
    return { error: 'Unsupported file format. Please attach a JPEG, PNG, WebP image, or a PDF document.' };
  }
  if (params.file.size <= 0 || params.file.size > TUTOR_MAX_DOCUMENT_BYTES) {
    return { error: 'File must be under 5 MB. Please compress or choose a smaller image/PDF.' };
  }
  const fileName = params.file.name.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 200);
  // Read into memory first: a file changed on disk after picking would otherwise fail as a fake network error.
  const prepared = await readDocumentForUpload(params.file, mimeType);
  if (prepared.error !== undefined) return { error: prepared.error };
  const body = prepared.body;
  try {
    const verification = await api.post<ParentVerification>('/parents/me/verification/documents', body, {
      auth: 'parent',
      query: { category: 'id_proof', documentType, fileName },
      timeoutMs: 60_000,
    });
    return { verification };
  } catch (err) {
    return { error: getErrorMessage(err, 'Could not upload your ID document. Please try again.') };
  }
}

export async function removeParentVerificationDocument(): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.delete<void>('/parents/me/verification/documents/id_proof', { auth: 'parent' });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err, 'Could not remove your ID document.') };
  }
}
