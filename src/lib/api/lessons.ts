/**
 * Lessons domain API: AI-generated lesson tests, kid test attempts, chapter completion
 * progress and per-child timetable week preferences.
 *
 * Backend: /api/v1/lessons/* (parent token). The backend is the source of truth; the only
 * browser-side state kept here is:
 *   - UI preferences in localStorage (active week number, target syllabus weeks),
 *   - an in-memory optimistic cache of completed chapters (so the synchronous
 *     `toggleChapterCompletionForKid` / `getCompletedChaptersMapForKid` keep working),
 *   - cross-window change pings (BroadcastChannel + storage event) so the standalone
 *     test window and the dashboard refresh each other.
 */
import type { CatalogStageCode } from '../../data/niosSubjectProjectsCatalog.ts';
import type {
  KidTestAttemptRecord,
  LessonTestRecord,
  RetestMode,
  TestEndedBy,
} from '../../engine/lessonTestEngine.ts';
import { api, ApiError, getErrorMessage } from './client.ts';
import type { CompletedChapterRecord } from './types.ts';

const BASE = '/lessons';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (v?: string | null): v is string => !!v && UUID_RE.test(v.trim());

function warn(context: string, err: unknown): void {
  // eslint-disable-next-line no-console
  console.warn(`[lessons] ${context}: ${getErrorMessage(err)}`);
}

function toError(err: unknown, fallback: string): Error {
  return new Error(getErrorMessage(err, fallback));
}

const isNotFound = (err: unknown) => err instanceof ApiError && err.status === 404;

// ============================================================================
// Timetable week preferences
// ============================================================================

/**
 * Saves the active weekend rotation week for a child: localStorage (read synchronously by the
 * dashboard) and the backend (`public.timetable` / `public.kids.active_week_number`).
 */
export async function saveChildActiveWeekNumber(childId: string, weekNumber: number): Promise<void> {
  const safeWeek = Math.max(1, Math.min(52, Math.round(weekNumber || 1)));
  try {
    localStorage.setItem(`gharshala_active_week_${childId}`, String(safeWeek));
  } catch {
    // ignore storage errors
  }
  if (!isUuid(childId)) return;
  try {
    await api.put(`${BASE}/kids/${encodeURIComponent(childId)}/active-week`, { weekNumber: safeWeek }, { auth: 'parent' });
  } catch (err) {
    // Preference only: the local value still applies; never break the dashboard.
    warn('saving active week failed', err);
  }
}

export function loadChildActiveWeekNumber(childId: string): number {
  try {
    const parsed = parseInt(localStorage.getItem(`gharshala_active_week_${childId}`) || '1', 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 52) return parsed;
  } catch {
    // ignore
  }
  return 1;
}

/** UI preference (localStorage only, as in the original). */
export function saveChildTargetSyllabusWeeks(childId: string, targetWeeks: number): void {
  const safeWeeks = Math.max(8, Math.min(52, Math.round(targetWeeks || 20)));
  try {
    localStorage.setItem(`gharshala_target_weeks_${childId}`, String(safeWeeks));
  } catch {
    // ignore
  }
}

export function loadChildTargetSyllabusWeeks(childId: string, fallbackIdealWeeks: number): number {
  try {
    const parsed = parseInt(localStorage.getItem(`gharshala_target_weeks_${childId}`) || '', 10);
    if (!Number.isNaN(parsed) && parsed >= 8 && parsed <= 52) return parsed;
  } catch {
    // ignore
  }
  return fallbackIdealWeeks;
}

// ============================================================================
// Cross-window sync (dashboard <-> standalone test window)
// ============================================================================

const SYNC_PING_KEY = 'gharshala_test_sync_ping';
const SYNC_CHANNEL = 'gharshala_test_sync';

function notifyTestSyncAcrossWindows(): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.setItem(SYNC_PING_KEY, String(Date.now()));
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(SYNC_CHANNEL);
      bc.postMessage({ type: 'TEST_DATA_UPDATED', timestamp: Date.now() });
      bc.close();
    }
  } catch {
    // ignore
  }
}

export function subscribeToTestSyncAcrossWindows(onSync: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleStorage = (e: StorageEvent) => {
    if (e.key === SYNC_PING_KEY) onSync();
  };
  window.addEventListener('storage', handleStorage);

  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(SYNC_CHANNEL);
      bc.onmessage = () => onSync();
    }
  } catch {
    // ignore
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    try {
      bc?.close();
    } catch {
      // ignore
    }
  };
}

// ============================================================================
// Lesson tests
// ============================================================================

/** Loads one question set (used by the standalone test window). Returns null if missing/inaccessible. */
export async function fetchLessonTestById(testId: string): Promise<LessonTestRecord | null> {
  if (!isUuid(testId)) return null;
  try {
    return await api.get<LessonTestRecord>(`${BASE}/tests/${encodeURIComponent(testId)}`, { auth: 'parent' });
  } catch (err) {
    if (!isNotFound(err)) warn('loading test failed', err);
    return null;
  }
}

/** Deletes one question set. `testKey` is accepted for compatibility (the id identifies the row). */
export async function deleteLessonTestInSupabase(testId: string, _testKey?: string): Promise<void> {
  if (!isUuid(testId)) return;
  try {
    await api.delete(`${BASE}/tests/${encodeURIComponent(testId)}`, { auth: 'parent' });
  } catch (err) {
    if (!isNotFound(err)) throw toError(err, 'Could not delete the question set.');
  }
  notifyTestSyncAcrossWindows();
}

/** Deletes all question sets for a subject + lesson of a child. */
export async function deleteAllLessonTestsForLessonInSupabase(params: {
  stageCode: CatalogStageCode;
  subjectCode: string;
  lessonNumber: number;
  kidId?: string;
}): Promise<void> {
  try {
    await api.delete(`${BASE}/tests`, {
      auth: 'parent',
      query: {
        stageCode: params.stageCode,
        subjectCode: params.subjectCode,
        lessonNumber: params.lessonNumber,
        kidId: isUuid(params.kidId) ? params.kidId : undefined,
      },
    });
  } catch (err) {
    throw toError(err, 'Could not delete the question sets.');
  }
  notifyTestSyncAcrossWindows();
}

/** Deletes a completed attempt. */
export async function deleteKidTestAttemptInSupabase(attemptId: string): Promise<void> {
  if (!isUuid(attemptId)) return;
  try {
    await api.delete(`${BASE}/attempts/${encodeURIComponent(attemptId)}`, { auth: 'parent' });
  } catch (err) {
    if (!isNotFound(err)) throw toError(err, 'Could not delete the attempt.');
  }
  notifyTestSyncAcrossWindows();
}

/**
 * Loads the question sets for a stage: the child's (when `kidId` is given) else the parent's.
 * `parentId` is accepted for compatibility; the backend scopes to the signed-in parent.
 * Returns [] (and logs) if the backend is unreachable so dashboards still render.
 */
export async function fetchLessonTestsForStageOrKid(
  stageCode: CatalogStageCode,
  kidId?: string,
  _parentId?: string
): Promise<LessonTestRecord[]> {
  try {
    return await api.get<LessonTestRecord[]>(`${BASE}/tests`, {
      auth: 'parent',
      query: { stageCode, kidId: isUuid(kidId) ? kidId : undefined },
    });
  } catch (err) {
    warn('loading lesson tests failed', err);
    return [];
  }
}

/** Loads all evaluated attempts of a child (newest first). Returns [] on failure. */
export async function fetchKidTestAttempts(kidId: string, _parentId?: string): Promise<KidTestAttemptRecord[]> {
  if (!isUuid(kidId)) return [];
  try {
    return await api.get<KidTestAttemptRecord[]>(`${BASE}/kids/${encodeURIComponent(kidId)}/attempts`, {
      auth: 'parent',
    });
  } catch (err) {
    warn('loading test attempts failed', err);
    return [];
  }
}

/**
 * Creates or retrieves a question set. With `forceNewSet` the backend generates the next set
 * (Claude or Gemini, with deterministic NIOS fallback) excluding previous questions. Throws on failure.
 */
export async function createOrFetchLessonTestInSupabase(params: {
  stageCode: CatalogStageCode;
  subjectCode: string;
  subjectName: string;
  lessonNumber: number;
  lessonTitle: string;
  durationMinutes: number;
  kidId?: string;
  parentId?: string;
  forceNewSet?: boolean;
  targetSetNumber?: number;
}): Promise<LessonTestRecord> {
  if (!isUuid(params.kidId)) {
    throw new Error('Please select a saved child profile before creating a test.');
  }
  let record: LessonTestRecord;
  try {
    record = await api.post<LessonTestRecord>(
      `${BASE}/tests`,
      {
        stageCode: params.stageCode,
        subjectCode: params.subjectCode,
        subjectName: params.subjectName,
        lessonNumber: params.lessonNumber,
        lessonTitle: params.lessonTitle,
        durationMinutes: params.durationMinutes,
        kidId: params.kidId,
        forceNewSet: Boolean(params.forceNewSet),
        targetSetNumber: params.targetSetNumber,
      },
      // AI generation can take a while.
      { auth: 'parent', timeoutMs: 120_000 }
    );
  } catch (err) {
    throw toError(err, 'Could not create the question set. Please try again.');
  }
  notifyTestSyncAcrossWindows();
  return record;
}

/** Updates the timer duration of a question set. Throws on failure. */
export async function updateLessonTestDurationInSupabase(
  testId: string,
  durationMinutes: number
): Promise<LessonTestRecord> {
  const safeDuration = Math.max(5, Math.min(180, Math.round(durationMinutes || 30)));
  let record: LessonTestRecord;
  try {
    record = await api.patch<LessonTestRecord>(
      `${BASE}/tests/${encodeURIComponent(testId)}`,
      { durationMinutes: safeDuration },
      { auth: 'parent' }
    );
  } catch (err) {
    throw toError(err, 'Could not update the test timer.');
  }
  notifyTestSyncAcrossWindows();
  return record;
}

/**
 * Submits a finished test. The backend grades it against the STORED answer key (AI for the
 * written answers, deterministic rubric fallback) and saves the attempt. Throws on failure so the
 * test window keeps the child's answers for a retry.
 */
export async function evaluateAndSaveKidTestAttemptInSupabase(params: {
  test: LessonTestRecord;
  kidId: string;
  parentId?: string;
  selectedMcqOptions: Record<string, number | null>;
  writtenResponses: Record<string, string>;
  startedAt: string;
  timeSpentSeconds: number;
  endedBy: TestEndedBy;
  retestMode: RetestMode;
}): Promise<KidTestAttemptRecord> {
  if (!isUuid(params.kidId)) throw new Error('Child profile not found.');
  let attempt: KidTestAttemptRecord;
  try {
    attempt = await api.post<KidTestAttemptRecord>(
      `${BASE}/kids/${encodeURIComponent(params.kidId)}/attempts`,
      {
        testId: params.test.id,
        selectedMcqOptions: params.selectedMcqOptions,
        writtenResponses: params.writtenResponses,
        startedAt: params.startedAt,
        timeSpentSeconds: params.timeSpentSeconds,
        endedBy: params.endedBy,
        retestMode: params.retestMode,
        durationMinutes: params.test.durationMinutes,
      },
      { auth: 'parent', timeoutMs: 120_000 }
    );
  } catch (err) {
    throw toError(err, 'Could not evaluate and save the test. Please try again.');
  }
  notifyTestSyncAcrossWindows();
  return attempt;
}

// ============================================================================
// Chapter completion progress
// ============================================================================

export function buildChapterCompletionKey(
  kidId: string,
  stageCode: CatalogStageCode,
  subjectCode: string,
  lessonNumber: number
): string {
  return `${(kidId || 'default').trim()}::${stageCode}::${subjectCode.trim().toUpperCase()}::L${lessonNumber}`;
}

/** In-memory optimistic cache of completed chapters, keyed by full chapter key. */
const completedChaptersCache = new Map<string, CompletedChapterRecord>();

function replaceCachedChaptersForKidStage(
  kidId: string,
  stageCode: CatalogStageCode,
  records: CompletedChapterRecord[]
): void {
  for (const [key, rec] of completedChaptersCache) {
    if (rec.kidId === kidId && rec.stageCode === stageCode) completedChaptersCache.delete(key);
  }
  for (const rec of records) completedChaptersCache.set(rec.chapterKey, rec);
}

/**
 * Returns the cached completed chapters of a kid (optionally for one stage), keyed by
 * `${SUBJECTCODE}::${lessonNumber}`. Populated by `fetchKidLessonProgressFromSupabase`.
 */
export function getCompletedChaptersMapForKid(
  kidId: string,
  stageCode?: CatalogStageCode
): Record<string, CompletedChapterRecord> {
  const cleanKidId = (kidId || 'default').trim();
  const result: Record<string, CompletedChapterRecord> = {};
  for (const rec of completedChaptersCache.values()) {
    if (!rec.completed || rec.kidId !== cleanKidId) continue;
    if (stageCode && rec.stageCode !== stageCode) continue;
    result[`${rec.subjectCode.toUpperCase()}::${rec.lessonNumber}`] = rec;
  }
  return result;
}

/** Un-marks a chapter (deletes the `kid_lesson_progress` row). */
export async function deleteKidLessonProgressInSupabase(params: {
  kidId: string;
  stageCode: CatalogStageCode;
  subjectCode: string;
  lessonNumber: number;
  parentId?: string;
}): Promise<void> {
  const cleanKidId = (params.kidId || 'default').trim();
  if (!isUuid(cleanKidId)) return;
  try {
    await api.delete(`${BASE}/kids/${encodeURIComponent(cleanKidId)}/progress`, {
      auth: 'parent',
      query: {
        stageCode: params.stageCode,
        subjectCode: params.subjectCode.trim().toUpperCase(),
        lessonNumber: params.lessonNumber,
      },
    });
  } catch (err) {
    throw toError(err, 'Could not update chapter progress.');
  }
  completedChaptersCache.delete(
    buildChapterCompletionKey(cleanKidId, params.stageCode, params.subjectCode, params.lessonNumber)
  );
}

/**
 * Marks a chapter complete (backend recomputes report-card metrics) or deletes it when
 * `isCompleted === false`. When `isCompleted` is omitted the cached state is used.
 */
export async function upsertKidLessonProgressInSupabase(params: {
  kidId: string;
  parentId?: string;
  stageCode: CatalogStageCode;
  subjectCode: string;
  subjectName: string;
  lessonNumber: number;
  lessonTitle: string;
  isCompleted?: boolean;
  completedAt?: string | null;
}): Promise<void> {
  const cleanKidId = (params.kidId || 'default').trim();
  if (!isUuid(cleanKidId)) return;
  const key = buildChapterCompletionKey(cleanKidId, params.stageCode, params.subjectCode, params.lessonNumber);
  const isCompleted =
    typeof params.isCompleted === 'boolean' ? params.isCompleted : Boolean(completedChaptersCache.get(key)?.completed);

  let saved: CompletedChapterRecord | null;
  try {
    saved = await api.put<CompletedChapterRecord | null>(
      `${BASE}/kids/${encodeURIComponent(cleanKidId)}/progress`,
      {
        stageCode: params.stageCode,
        subjectCode: params.subjectCode.trim().toUpperCase(),
        subjectName: params.subjectName,
        lessonNumber: params.lessonNumber,
        lessonTitle: params.lessonTitle,
        isCompleted,
        completedAt: params.completedAt || completedChaptersCache.get(key)?.completedAt || null,
      },
      { auth: 'parent' }
    );
  } catch (err) {
    throw toError(err, 'Could not update chapter progress.');
  }
  if (saved) completedChaptersCache.set(saved.chapterKey, saved);
  else completedChaptersCache.delete(key);
}

/**
 * Loads a kid's completed chapters for a stage from the backend, keyed by
 * `${SUBJECTCODE}::${lessonNumber}`. Falls back to the in-memory cache if unreachable.
 */
export async function fetchKidLessonProgressFromSupabase(
  kidId: string,
  stageCode: CatalogStageCode,
  _parentId?: string
): Promise<Record<string, CompletedChapterRecord>> {
  const cleanKidId = (kidId || 'default').trim();
  if (!isUuid(cleanKidId)) return getCompletedChaptersMapForKid(cleanKidId, stageCode);
  try {
    const records = await api.get<CompletedChapterRecord[]>(
      `${BASE}/kids/${encodeURIComponent(cleanKidId)}/progress`,
      { auth: 'parent', query: { stageCode } }
    );
    replaceCachedChaptersForKidStage(cleanKidId, stageCode, records);
  } catch (err) {
    warn('loading lesson progress failed', err);
  }
  return getCompletedChaptersMapForKid(cleanKidId, stageCode);
}

/**
 * Toggles (or explicitly sets) a chapter's completion. Updates the cache optimistically and
 * returns immediately; the backend call runs in the background. If it fails the optimistic
 * change is rolled back and a sync ping makes subscribed views reload from the server.
 */
export function toggleChapterCompletionForKid(params: {
  kidId: string;
  parentId?: string;
  stageCode: CatalogStageCode;
  subjectCode: string;
  subjectName: string;
  lessonNumber: number;
  lessonTitle: string;
  forceCompleted?: boolean;
}): { isCompleted: boolean; updatedMap: Record<string, CompletedChapterRecord> } {
  const cleanKidId = (params.kidId || 'default').trim();
  const fullKey = buildChapterCompletionKey(cleanKidId, params.stageCode, params.subjectCode, params.lessonNumber);
  const previous = completedChaptersCache.get(fullKey);
  const nextCompleted =
    typeof params.forceCompleted === 'boolean' ? params.forceCompleted : !previous?.completed;
  const nowIso = new Date().toISOString();

  if (nextCompleted) {
    completedChaptersCache.set(fullKey, {
      chapterKey: fullKey,
      kidId: cleanKidId,
      parentId: params.parentId,
      stageCode: params.stageCode,
      subjectCode: params.subjectCode.trim().toUpperCase(),
      subjectName: params.subjectName,
      lessonNumber: params.lessonNumber,
      lessonTitle: params.lessonTitle,
      completed: true,
      completedAt: nowIso,
      savedInDatabase: false,
    });
  } else {
    completedChaptersCache.delete(fullKey);
  }

  const request = nextCompleted
    ? upsertKidLessonProgressInSupabase({
        kidId: cleanKidId,
        parentId: params.parentId,
        stageCode: params.stageCode,
        subjectCode: params.subjectCode,
        subjectName: params.subjectName,
        lessonNumber: params.lessonNumber,
        lessonTitle: params.lessonTitle,
        isCompleted: true,
        completedAt: nowIso,
      })
    : deleteKidLessonProgressInSupabase({
        kidId: cleanKidId,
        stageCode: params.stageCode,
        subjectCode: params.subjectCode,
        lessonNumber: params.lessonNumber,
        parentId: params.parentId,
      });

  void request
    .catch((err) => {
      warn('saving chapter completion failed', err);
      if (previous) completedChaptersCache.set(fullKey, previous);
      else completedChaptersCache.delete(fullKey);
    })
    .finally(() => notifyTestSyncAcrossWindows());

  return {
    isCompleted: nextCompleted,
    updatedMap: getCompletedChaptersMapForKid(cleanKidId, params.stageCode),
  };
}
