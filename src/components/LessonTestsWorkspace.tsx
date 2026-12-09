import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  FileText,
  Award,
  Eye,
  PlusCircle,
  Trash2,
  ExternalLink,
  Layers,
  Lock,
} from 'lucide-react';
import {
  CatalogStageCode,
  NIOS_SUBJECT_SYLLABUS_LESSONS,
} from '../data/niosSubjectProjectsCatalog.ts';
import {
  getStageSubjectGroups,
  normalizeSubjectsForStage,
  StageSubjectItem,
} from '../engine/timetableEngine.ts';
import {
  LessonTestRecord,
  KidTestAttemptRecord,
  RetestMode,
} from '../engine/lessonTestEngine.ts';
import {
  fetchLessonTestsForStageOrKid,
  fetchKidTestAttempts,
  createOrFetchLessonTestInSupabase,
  updateLessonTestDurationInSupabase,
  deleteLessonTestInSupabase,
  deleteAllLessonTestsForLessonInSupabase,
  deleteKidTestAttemptInSupabase,
  subscribeToTestSyncAcrossWindows,
  CompletedChapterRecord,
  getCompletedChaptersMapForKid,
  fetchKidLessonProgressFromSupabase,
  toggleChapterCompletionForKid,
} from '../lib/api/index.ts';
import {
  displayLessonTitle,
  displayLessonTopic,
  displaySubjectCode,
  displaySubjectName,
} from '../lib/displayText.ts';

/** Lesson topic only, also for "{Subject} · Lesson N: Topic" titles without a code. */
const lessonTopicOnly = (title: string | null | undefined): string =>
  displayLessonTopic(String(title || '').replace(/^[^·:]*·\s*(?=Lesson\s+\d+\s*:)/i, ''));

/** Single NIOS subject-code chip (renders nothing for custom / pseudo codes). */
const SubjectCodeChip: React.FC<{ code?: string | null }> = ({ code }) => {
  const text = displaySubjectCode(code);
  if (!text) return null;
  return (
    <span className="px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[10px] font-mono font-semibold text-[var(--text-muted)]">
      {text}
    </span>
  );
};

interface LessonTestsWorkspaceProps {
  kidId: string;
  kidName: string;
  parentId?: string;
  initialStageCode: CatalogStageCode;
  selectedSubjects?: string[];
  customSubjects?: string[];
  hasMultipleChildren?: boolean;
}

interface SubjectMetaItem {
  code: string;
  name: string;
  stageCode: CatalogStageCode;
  lessons: string[];
}

const STAGE_SUBJECT_METADATA: Record<
  CatalogStageCode,
  { code: string; name: string }[]
> = {
  LEVEL_A: [
    { code: 'A103', name: 'Mathematics (A103)' },
    { code: 'A101', name: 'Hindi Language (A101)' },
    { code: 'A102', name: 'Environmental Studies (EVS · A102)' },
    { code: 'A104', name: 'Basic Computer Skills (A104)' },
    { code: 'A145/A146', name: 'Veda, Vijnana & Sanskrit (A145/A146 · A116)' },
    { code: 'A147/A149', name: 'Yoga & Vocational Skills (A147 / A149)' },
  ],
  LEVEL_B: [
    { code: 'B103', name: 'Mathematics (B103)' },
    { code: 'B101', name: 'Hindi Language (B101)' },
    { code: 'B102', name: 'Environmental Studies (EVS · B102)' },
    { code: 'B104', name: 'Basic Computer Skills (B104)' },
    { code: 'B145/B146', name: 'Veda, Vijnana & Sanskrit (B145/B146 · B116)' },
    { code: 'B147/B149', name: 'Yoga & Vocational Craft (B147 / B149)' },
  ],
  LEVEL_C: [
    { code: 'C103', name: 'Mathematics & Vedic Math (C103)' },
    { code: 'C105', name: 'Science (C105)' },
    { code: 'C102', name: 'Social Science (C102)' },
    { code: 'C109', name: 'My Book of English (C109)' },
    { code: 'C104', name: 'Basic Computer Skills (C104)' },
    { code: 'C145/C146', name: 'Veda, Vijnana & Sanskrit (C145/C146 · C116)' },
    { code: 'C147/C149', name: 'Yoga & Vocational Skills (C147 / C149)' },
  ],
  SECONDARY_10: [
    { code: 'NIOS 211', name: 'Secondary Mathematics (211)' },
    { code: 'NIOS 212', name: 'Science & Technology with Lab (212)' },
    { code: 'NIOS 213', name: 'Social Science (213)' },
    { code: 'NIOS 202', name: 'English Secondary (202)' },
    { code: 'NIOS 229', name: 'Data Entry Operations (229)' },
    { code: 'NIOS 214/215', name: 'Economics & Business Studies (214 / 215)' },
    { code: 'NIOS 223/225', name: 'Bharatiya Darshan, Painting & Home Science' },
  ],
};

const STAGE_LABELS: Record<CatalogStageCode, string> = {
  LEVEL_A: 'OBE Level A (Class 3 Equiv. · Min Age 7)',
  LEVEL_B: 'OBE Level B (Class 5 Equiv. · Min Age 9)',
  LEVEL_C: 'OBE Level C (Class 8 Equiv. · Min Age 12)',
  SECONDARY_10: 'Secondary Class 10 Board (Ages 14+)',
};

const TIMER_PRESETS = [30, 45, 60];

function getSyllabusLessonsForCatalogCode(code: string): string[] {
  if (NIOS_SUBJECT_SYLLABUS_LESSONS[code]?.length) {
    return NIOS_SUBJECT_SYLLABUS_LESSONS[code];
  }
  if (code === 'NIOS 214/215') {
    return NIOS_SUBJECT_SYLLABUS_LESSONS['NIOS 215/223'] || [];
  }
  if (code === 'NIOS 223/225') {
    return NIOS_SUBJECT_SYLLABUS_LESSONS['NIOS 225'] || [];
  }
  return [];
}

function buildDefaultLessonsForSelectedSubject(
  subjectName: string,
  group?: StageSubjectItem['group']
): string[] {
  if (group === 'GROUP_1') {
    return [
      `${subjectName} · Lesson 1: Reading Comprehension, Key Vocabulary & Pronunciation`,
      `${subjectName} · Lesson 2: Sentence Structure, Parts of Speech & Core Grammar`,
      `${subjectName} · Lesson 3: Prose & Short Story Understanding (Theme & Character)`,
      `${subjectName} · Lesson 4: Poetry Appreciation, Rhythm & Everyday Expressions`,
      `${subjectName} · Lesson 5: Guided Paragraph & Letter Writing Practice`,
      `${subjectName} · Lesson 6: Everyday Conversation, Listening & Oral Narration`,
      `${subjectName} · Lesson 7: Cultural Stories, Idioms & Creative Composition`,
      `${subjectName} · Lesson 8: Revision Workshop & Applied Language Assessment`,
    ];
  }
  return [
    `${subjectName} · Lesson 1: Introduction, Core Foundations & Key Terminology`,
    `${subjectName} · Lesson 2: Essential Concepts, Tools & Everyday Applications`,
    `${subjectName} · Lesson 3: Guided Practice Techniques & Step-by-Step Methods`,
    `${subjectName} · Lesson 4: Real-Life Observation, Case Examples & Safety`,
    `${subjectName} · Lesson 5: Applied Problem Solving & Skill Building`,
    `${subjectName} · Lesson 6: Hands-On Mini-Project & Practical Demonstration`,
    `${subjectName} · Lesson 7: Creative Extension, Portfolio Log & Self-Review`,
    `${subjectName} · Lesson 8: Comprehensive Revision & Mastery Assessment`,
  ];
}

function findMatchingCatalogSubject(
  stageCode: CatalogStageCode,
  officialCode: string
): { code: string; name: string } | null {
  const catalogList =
    STAGE_SUBJECT_METADATA[stageCode] || STAGE_SUBJECT_METADATA.LEVEL_B;
  const upper = officialCode.trim().toUpperCase();

  const exact = catalogList.find((c) => {
    const cUpper = c.code.toUpperCase();
    return cUpper === upper || cUpper === `NIOS ${upper}`;
  });
  if (exact) return exact;

  // Map OBE composite catalog entries (Veda/Vijnana/Sanskrit and Yoga/Vocational)
  if (stageCode === 'LEVEL_A' || stageCode === 'LEVEL_B' || stageCode === 'LEVEL_C') {
    const prefix = stageCode === 'LEVEL_A' ? 'A' : stageCode === 'LEVEL_B' ? 'B' : 'C';
    if (
      upper === `${prefix}145` ||
      upper === `${prefix}146` ||
      upper === `${prefix}116`
    ) {
      return (
        catalogList.find((c) => c.code.toUpperCase() === `${prefix}145/${prefix}146`) ||
        null
      );
    }
    if (
      upper === `${prefix}147` ||
      upper === `${prefix}149` ||
      (stageCode === 'LEVEL_C' && upper === 'C106')
    ) {
      return (
        catalogList.find((c) => c.code.toUpperCase() === `${prefix}147/${prefix}149`) ||
        null
      );
    }
  }

  // Map Secondary 10 composite catalog entries
  if (stageCode === 'SECONDARY_10') {
    if (upper === '214' || upper === '215' || upper === 'NIOS 214' || upper === 'NIOS 215') {
      return catalogList.find((c) => c.code === 'NIOS 214/215') || null;
    }
    if (upper === '223' || upper === '225' || upper === 'NIOS 223' || upper === 'NIOS 225') {
      return catalogList.find((c) => c.code === 'NIOS 223/225') || null;
    }
  }

  return null;
}

export const LessonTestsWorkspace: React.FC<LessonTestsWorkspaceProps> = ({
  kidId,
  kidName,
  parentId,
  initialStageCode,
  selectedSubjects = [],
  customSubjects = [],
  hasMultipleChildren = false,
}) => {
  // Locked strictly to the active child's current NIOS level (no cross-level dropdown)
  const stageCode: CatalogStageCode = initialStageCode;

  const stageSubjects: SubjectMetaItem[] = useMemo(() => {
    const defaultCatalogList =
      STAGE_SUBJECT_METADATA[stageCode] || STAGE_SUBJECT_METADATA.LEVEL_B;
    const allOfficialStageItems: StageSubjectItem[] = getStageSubjectGroups(
      stageCode
    ).flatMap((g) => [...g.subjects, ...(g.moreSubjects || [])]);

    const cleanCustomSubjects = (customSubjects || [])
      .map((s) => String(s || '').trim())
      .filter(Boolean);

    const rawCombinedSelection = [
      ...(selectedSubjects || []),
      ...cleanCustomSubjects,
    ];

    const normalizedSelectedLabels = normalizeSubjectsForStage(
      rawCombinedSelection,
      stageCode,
      cleanCustomSubjects
    );

    // Fallback to the child's current stage catalog if no subjects have been selected yet
    if (normalizedSelectedLabels.length === 0) {
      return defaultCatalogList.map((item) => ({
        code: item.code,
        name: item.name,
        stageCode,
        lessons: getSyllabusLessonsForCatalogCode(item.code),
      }));
    }

    const resolved: SubjectMetaItem[] = [];
    const seenCodes = new Set<string>();

    const pushSubject = (item: SubjectMetaItem) => {
      const key = item.code.trim().toUpperCase();
      if (seenCodes.has(key)) return;
      seenCodes.add(key);
      resolved.push(item);
    };

    for (const label of normalizedSelectedLabels) {
      const officialItem = allOfficialStageItems.find(
        (s) => s.label.toLowerCase() === label.toLowerCase()
      );

      if (officialItem) {
        const catalogMatch = findMatchingCatalogSubject(stageCode, officialItem.code);
        if (catalogMatch) {
          pushSubject({
            code: catalogMatch.code,
            name: catalogMatch.name,
            stageCode,
            lessons: getSyllabusLessonsForCatalogCode(catalogMatch.code),
          });
        } else {
          const subjectCode =
            stageCode === 'SECONDARY_10' && /^\d+$/.test(officialItem.code)
              ? `NIOS ${officialItem.code}`
              : officialItem.code;
          const syllabusLessons = getSyllabusLessonsForCatalogCode(subjectCode);
          pushSubject({
            code: subjectCode,
            name: officialItem.label,
            stageCode,
            lessons:
              syllabusLessons.length > 0
                ? syllabusLessons
                : buildDefaultLessonsForSelectedSubject(
                    officialItem.label,
                    officialItem.group
                  ),
          });
        }
      } else {
        // Explicit custom subject added for this child
        const slug = label
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 18);
        const customCode = `CUSTOM-${slug || 'SUBJ'}`;
        pushSubject({
          code: customCode,
          name: label,
          stageCode,
          lessons: buildDefaultLessonsForSelectedSubject(label),
        });
      }
    }

    if (resolved.length === 0) {
      return defaultCatalogList.map((item) => ({
        code: item.code,
        name: item.name,
        stageCode,
        lessons: getSyllabusLessonsForCatalogCode(item.code),
      }));
    }

    return resolved;
  }, [stageCode, selectedSubjects, customSubjects]);

  const [selectedSubjectCode, setSelectedSubjectCode] = useState<string>(
    () => stageSubjects[0]?.code || 'B103'
  );

  useEffect(() => {
    if (!stageSubjects.some((s) => s.code === selectedSubjectCode)) {
      setSelectedSubjectCode(stageSubjects[0]?.code || 'B103');
    }
  }, [stageSubjects, selectedSubjectCode]);

  const activeSubject =
    stageSubjects.find((s) => s.code === selectedSubjectCode) ||
    stageSubjects[0];

  const [testsList, setTestsList] = useState<LessonTestRecord[]>([]);
  const [attemptsList, setAttemptsList] = useState<KidTestAttemptRecord[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(true);

  // Per-lesson selected timer duration (default 30 mins, changeable to 45 or 60 mins)
  const [lessonDurationPrefs, setLessonDurationPrefs] = useState<
    Record<string, number>
  >({});

  // Per-lesson selected Question Set number (`subjectCode::lessonNumber` -> setNumber)
  const [selectedSetByLesson, setSelectedSetByLesson] = useState<
    Record<string, number>
  >({});

  // Loading state when creating a test or generating a new set
  const [creatingLessonKey, setCreatingLessonKey] = useState<string | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Modal / Drawer states for viewing an Evaluated Attempt Report or Parent Answer Key
  const [viewingAttemptReport, setViewingAttemptReport] =
    useState<KidTestAttemptRecord | null>(null);
  const [previewingAnswerKeyTest, setPreviewingAnswerKeyTest] =
    useState<LessonTestRecord | null>(null);

  // Which lesson's "Retest & Question Set List" panel is currently expanded (`subjectCode::lessonNumber`)
  const [expandedRetestKey, setExpandedRetestKey] = useState<string | null>(
    null
  );

  const getSelectedTestSetForLesson = (
    subjectCode: string,
    lessonNum: number,
    sets: LessonTestRecord[]
  ): LessonTestRecord | null => {
    if (sets.length === 0) return null;
    const key = `${subjectCode.toUpperCase()}::${lessonNum}`;
    const chosenSetNumber = selectedSetByLesson[key];
    if (typeof chosenSetNumber === 'number') {
      const match = sets.find((s) => s.setNumber === chosenSetNumber);
      if (match) return match;
    }
    return sets[sets.length - 1];
  };

  const handleSelectSetForLesson = (
    subjectCode: string,
    lessonNum: number,
    setNumber: number
  ) => {
    const key = `${subjectCode.toUpperCase()}::${lessonNum}`;
    setSelectedSetByLesson((prev) => ({ ...prev, [key]: setNumber }));
  };

  const [completedChaptersMap, setCompletedChaptersMap] = useState<
    Record<string, CompletedChapterRecord>
  >({});

  const reloadTestsAndAttempts = useCallback(async () => {
    const [loadedTests, loadedAttempts, loadedProgressMap] = await Promise.all([
      fetchLessonTestsForStageOrKid(stageCode, kidId, parentId),
      fetchKidTestAttempts(kidId, parentId),
      fetchKidLessonProgressFromSupabase(kidId, stageCode, parentId),
    ]);
    setTestsList(loadedTests);
    setAttemptsList(loadedAttempts);
    setCompletedChaptersMap(loadedProgressMap);
    setLoadingData(false);
  }, [stageCode, kidId, parentId]);

  const handleToggleChapterComplete = (params: {
    subjectCode: string;
    subjectName: string;
    lessonNumber: number;
    lessonTitle: string;
  }) => {
    const res = toggleChapterCompletionForKid({
      kidId,
      parentId,
      stageCode,
      subjectCode: params.subjectCode,
      subjectName: params.subjectName,
      lessonNumber: params.lessonNumber,
      lessonTitle: params.lessonTitle,
    });
    setCompletedChaptersMap(res.updatedMap);
  };

  // Initial load + reload when stage/kid/parent changes
  useEffect(() => {
    setLoadingData(true);
    reloadTestsAndAttempts();
  }, [reloadTestsAndAttempts]);

  // Subscribe to cross-window BroadcastChannel / storage updates so when a test is completed in a new browser window, the dashboard updates immediately
  useEffect(() => {
    return subscribeToTestSyncAcrossWindows(() => {
      reloadTestsAndAttempts();
    });
  }, [reloadTestsAndAttempts]);

  /**
   * Builds the URL for opening the test in a dedicated New Browser Window (`?testWindow=1&testId=...`)
   */
  const buildNewWindowTestUrl = (
    test: LessonTestRecord,
    mode: RetestMode,
    durationMins?: number
  ): string => {
    const params = new URLSearchParams();
    params.set('testWindow', '1');
    params.set('testId', test.id);
    params.set('kidId', kidId);
    params.set('kidName', kidName);
    if (parentId) params.set('parentId', parentId);
    params.set('mode', mode);
    params.set(
      'duration',
      String(durationMins || test.durationMinutes || 30)
    );
    const basePath =
      typeof window !== 'undefined' ? window.location.pathname : '/';
    return `${basePath}?${params.toString()}`;
  };

  const getLessonPrefDuration = (
    subjectCode: string,
    lessonNum: number
  ): number => {
    const key = `${subjectCode}::${lessonNum}`;
    if (lessonDurationPrefs[key]) return lessonDurationPrefs[key];
    const existing = testsList.find(
      (t) =>
        t.subjectCode.toUpperCase() === subjectCode.toUpperCase() &&
        t.lessonNumber === lessonNum
    );
    return existing?.durationMinutes || 30;
  };

  const handleSetLessonDuration = async (
    subjectCode: string,
    lessonNum: number,
    minutes: number
  ) => {
    const key = `${subjectCode}::${lessonNum}`;
    setLessonDurationPrefs((prev) => ({ ...prev, [key]: minutes }));

    const matchingTests = testsList.filter(
      (t) =>
        t.subjectCode.toUpperCase() === subjectCode.toUpperCase() &&
        t.lessonNumber === lessonNum
    );
    if (matchingTests.length > 0) {
      const latestSet = matchingTests[matchingTests.length - 1];
      const updated = await updateLessonTestDurationInSupabase(
        latestSet.id,
        minutes
      );
      setTestsList((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    }
  };

  /**
   * Creates Initial Question Set (#1) OR Generates a New Question Set (#2, #3...)
   * WITHOUT automatically starting the test!
   */
  const handleCreateOrGenerateQuestionSet = async (params: {
    subjectCode: string;
    subjectName: string;
    lessonNum: number;
    lessonTitle: string;
    forceNewSet: boolean;
  }): Promise<LessonTestRecord | null> => {
    const busyKey = `${params.subjectCode}::${params.lessonNum}`;
    setCreatingLessonKey(busyKey);
    setStatusMessage(null);
    try {
      const duration = getLessonPrefDuration(
        params.subjectCode,
        params.lessonNum
      );
      const created = await createOrFetchLessonTestInSupabase({
        stageCode,
        subjectCode: params.subjectCode,
        subjectName: params.subjectName,
        lessonNumber: params.lessonNum,
        lessonTitle: params.lessonTitle,
        durationMinutes: duration,
        kidId,
        parentId,
        forceNewSet: params.forceNewSet,
      });

      setTestsList((prev) => {
        const filtered = prev.filter(
          (t) => t.id !== created.id && t.testKey !== created.testKey
        );
        return [...filtered, created].sort((a, b) => a.setNumber - b.setNumber);
      });

      // Select the newly created Question Set in the dropdown for this lesson
      handleSelectSetForLesson(
        params.subjectCode,
        params.lessonNum,
        created.setNumber
      );

      // Automatically expand the Question Sets panel so the user sees the newly created set in the list
      setExpandedRetestKey(busyKey);
      setStatusMessage(
        params.forceNewSet
          ? `New Question Set #${created.setNumber} generated for "${displayLessonTitle(params.lessonTitle)}"! Select it in the Question Set dropdown and click "Start Test in New Window" whenever ${kidName} is ready.`
          : `Question Set #${created.setNumber} created for "${displayLessonTitle(params.lessonTitle)}"! Click "Start Test in New Window" whenever ${kidName} is ready.`
      );
      return created;
    } finally {
      setCreatingLessonKey(null);
    }
  };

  /**
   * Deletes a single Question Set (`Set #X`) from Supabase and localStorage
   */
  const handleDeleteSingleQuestionSet = async (test: LessonTestRecord) => {
    await deleteLessonTestInSupabase(test.id, test.testKey);
    setTestsList((prev) =>
      prev.filter((t) => t.id !== test.id && t.testKey !== test.testKey)
    );
    if (previewingAnswerKeyTest?.id === test.id) {
      setPreviewingAnswerKeyTest(null);
    }
    setStatusMessage(
      `Deleted Question Set #${test.setNumber} for "${displayLessonTitle(test.lessonTitle)}".`
    );
  };

  /**
   * Deletes all Question Sets for a specific Subject + Lesson
   */
  const handleDeleteAllSetsForLesson = async (
    subjectCode: string,
    lessonNumber: number,
    lessonTitle: string
  ) => {
    await deleteAllLessonTestsForLessonInSupabase({
      stageCode,
      subjectCode,
      lessonNumber,
      kidId,
    });
    setTestsList((prev) =>
      prev.filter(
        (t) =>
          !(
            t.subjectCode.toUpperCase() === subjectCode.toUpperCase() &&
            t.lessonNumber === lessonNumber
          )
      )
    );
    setStatusMessage(`Deleted all created test sets for "${displayLessonTitle(lessonTitle)}".`);
  };

  /**
   * Deletes a completed attempt record
   */
  const handleDeleteAttempt = async (attemptId: string) => {
    await deleteKidTestAttemptInSupabase(attemptId);
    setAttemptsList((prev) => prev.filter((a) => a.id !== attemptId));
    if (viewingAttemptReport?.id === attemptId) {
      setViewingAttemptReport(null);
    }
  };

  // Group all created tests by lesson (`subjectCode::lessonNumber`) for the top "Created Tests" section
  const createdLessonGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        groupKey: string;
        subjectCode: string;
        subjectName: string;
        lessonNumber: number;
        lessonTitle: string;
        sets: LessonTestRecord[];
      }
    >();

    testsList.forEach((t) => {
      const key = `${t.subjectCode.toUpperCase()}::${t.lessonNumber}`;
      const existing = map.get(key);
      if (existing) {
        existing.sets.push(t);
        existing.sets.sort((a, b) => a.setNumber - b.setNumber);
      } else {
        map.set(key, {
          groupKey: key,
          subjectCode: t.subjectCode,
          subjectName: t.subjectName,
          lessonNumber: t.lessonNumber,
          lessonTitle: t.lessonTitle,
          sets: [t],
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.subjectCode !== b.subjectCode) {
        return a.subjectCode.localeCompare(b.subjectCode);
      }
      return a.lessonNumber - b.lessonNumber;
    });
  }, [testsList]);

  // ==========================================================================
  // VIEW 1: IMMEDIATE EVALUATION REPORT VIEW (For any completed test attempt)
  // ==========================================================================
  if (viewingAttemptReport) {
    const matchingTest = testsList.find(
      (t) =>
        t.id === viewingAttemptReport.testId ||
        (t.subjectCode.toUpperCase() ===
          viewingAttemptReport.subjectCode.toUpperCase() &&
          t.lessonNumber === viewingAttemptReport.lessonNumber &&
          t.setNumber === viewingAttemptReport.setNumber)
    );

    return (
      <div className="space-y-6">
        <div className="gs-card rounded-2xl p-6 border-2 border-[var(--accent-teal)]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1.5">
                <span>Immediate Evaluation Report</span>
                <span>·</span>
                <span>
                  Attempt #{viewingAttemptReport.attemptNumber} (Question Set #
                  {viewingAttemptReport.setNumber})
                </span>
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]">
                {displaySubjectName(viewingAttemptReport.subjectName)} —{' '}
                {displayLessonTitle(viewingAttemptReport.lessonTitle)}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Learner: <strong>{kidName}</strong> · Completed:{' '}
                {new Date(viewingAttemptReport.completedAt).toLocaleString(
                  'en-IN'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {matchingTest && (
                <a
                  href={buildNewWindowTestUrl(
                    matchingTest,
                    'same_set',
                    viewingAttemptReport.durationMinutes
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gs-btn-primary min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>
                    Retake Question Set #{viewingAttemptReport.setNumber} (New
                    Window ↗)
                  </span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  const key = `${viewingAttemptReport.subjectCode.toUpperCase()}::${viewingAttemptReport.lessonNumber}`;
                  setSelectedSubjectCode(viewingAttemptReport.subjectCode);
                  setExpandedRetestKey(key);
                  setViewingAttemptReport(null);
                }}
                className="gs-btn-outline min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                <span>Manage Question Sets / Generate New Set</span>
              </button>

              <button
                type="button"
                onClick={() => setViewingAttemptReport(null)}
                className="gs-btn-outline min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                ← Back to All Lesson Tests
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6">
            <div className="gs-subcard rounded-xl p-4">
              <p className="text-xs font-mono text-[var(--text-muted)]">
                Total Score
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[var(--accent-teal)] mt-1">
                {viewingAttemptReport.totalScore} /{' '}
                {viewingAttemptReport.maxScore}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {viewingAttemptReport.percentage}% Overall
              </p>
            </div>

            <div className="gs-subcard rounded-xl p-4">
              <p className="text-xs font-mono text-[var(--text-muted)]">
                Part A: 20 MCQs
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[var(--text-main)] mt-1">
                {viewingAttemptReport.mcqScore} / 20
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                1 mark per correct option
              </p>
            </div>

            <div className="gs-subcard rounded-xl p-4">
              <p className="text-xs font-mono text-[var(--text-muted)]">
                Part B: 10 Written
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[var(--text-main)] mt-1">
                {viewingAttemptReport.writtenScore} / 20
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                2 marks max per written answer
              </p>
            </div>

            <div className="gs-subcard rounded-xl p-4">
              <p className="text-xs font-mono text-[var(--text-muted)]">
                Evaluated Grade
              </p>
              <p className="font-display text-xl font-bold text-[var(--accent-amber)] mt-1">
                {viewingAttemptReport.grade}
              </p>
              <p className="text-xs font-mono text-[var(--text-muted)] mt-0.5">
                Time:{' '}
                {Math.max(
                  1,
                  Math.round(viewingAttemptReport.timeSpentSeconds / 60)
                )}{' '}
                mins
              </p>
            </div>
          </div>

          <div className="mt-5 p-4 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/25 text-xs sm:text-sm text-[var(--text-main)]">
            <strong className="text-[var(--accent-teal)]">
              Evaluator Summary:
            </strong>{' '}
            {viewingAttemptReport.overallFeedback}
          </div>
        </div>

        {/* Evaluated Part B: 10 Written Answers Breakdown */}
        <div className="gs-card rounded-2xl p-6">
          <h4 className="font-display text-lg font-bold text-[var(--text-main)] mb-4">
            Part B Evaluation · 10 Written Reflections (
            {viewingAttemptReport.writtenScore} / 20 Marks)
          </h4>
          <div className="space-y-4">
            {viewingAttemptReport.writtenAnswers.map((wa, idx) => {
              const promptText =
                matchingTest?.writtenQuestions[idx]?.prompt ||
                `Q${wa.questionNumber}. Written Reflection Question`;
              return (
                <div
                  key={wa.questionId}
                  className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)] space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-display text-sm font-bold text-[var(--text-main)]">
                      {promptText}
                    </p>
                    <span className="font-mono text-xs font-bold text-[var(--accent-teal)] shrink-0">
                      {wa.marksAwarded} / {wa.maxMarks} Marks
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--bg-canvas)] text-xs text-[var(--text-main)]">
                    <strong className="text-[var(--text-muted)] block mb-0.5">
                      {kidName}’s Written Answer:
                    </strong>
                    {wa.writtenResponse ? (
                      <span>{wa.writtenResponse}</span>
                    ) : (
                      <span className="italic text-[var(--text-muted)]">
                        No written answer submitted for this question.
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--accent-teal)] font-medium">
                    <strong>Evaluator Feedback:</strong> {wa.evaluatorFeedback}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    <strong>Reference Model Answer:</strong> {wa.modelAnswer}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Evaluated Part A: 20 MCQs Breakdown */}
        <div className="gs-card rounded-2xl p-6">
          <h4 className="font-display text-lg font-bold text-[var(--text-main)] mb-4">
            Part A Evaluation · 20 Multiple-Choice Questions (
            {viewingAttemptReport.mcqScore} / 20 Marks)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {viewingAttemptReport.mcqAnswers.map((ma, idx) => {
              const qObj = matchingTest?.mcqQuestions[idx];
              const letters = ['A', 'B', 'C', 'D'];
              const kidPick =
                ma.selectedOptionIndex !== null
                  ? `${letters[ma.selectedOptionIndex]} (${qObj?.options[ma.selectedOptionIndex] || ''})`
                  : 'Not Answered';
              const correctPick = `${letters[ma.correctOptionIndex]} (${qObj?.options[ma.correctOptionIndex] || ''})`;

              return (
                <div
                  key={ma.questionId}
                  className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                    ma.isCorrect
                      ? 'bg-emerald-50/50 border-emerald-200'
                      : 'bg-red-50/40 border-red-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-[var(--text-main)]">
                      {qObj?.question || `Q${ma.questionNumber}`}
                    </p>
                    {ma.isCorrect ? (
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 1/1
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-red-700 shrink-0">
                        <XCircle className="w-3.5 h-3.5" /> 0/1
                      </span>
                    )}
                  </div>
                  <p className="text-[var(--text-muted)]">
                    <strong>Kid’s Choice:</strong> {kidPick}
                  </p>
                  {!ma.isCorrect && (
                    <p className="text-[var(--accent-teal)] font-medium">
                      <strong>Correct Answer:</strong> {correctPick}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // VIEW 2: MAIN SUBJECT & LESSON TEST MANAGER
  //   1. Dedicated "Created Tests for {kidName}" Panel (with Delete & Start in New Window)
  //   2. Retest & Question Set Manager (lists all previous Question Sets + Generate New Set without auto-starting)
  //   3. Subject Syllabus Browser (to create new tests for any lesson)
  // ==========================================================================
  return (
    <div className="space-y-6">
      {/* Top Overview Header & Level Selector */}
      <div className="gs-card rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
          <div>
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
              Lesson Tests
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]">
              Lesson-Wise Tests for {kidName} (20 MCQs + 10 Written Questions)
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-3xl">
              Create tests for any subject and lesson, manage multiple Question
              Sets per lesson, delete unwanted test sets, and start any test in
              a dedicated <strong>New Browser Window</strong> with live parent
              timer controls.
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2.5 text-[11px] font-mono text-[var(--text-muted)]">
              <span className="px-2 py-0.5 rounded bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]">
                {testsList.length} Created Question Set(s) ·{' '}
                {attemptsList.length} Evaluated Attempt(s)
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[var(--accent-teal)] uppercase">
              <Lock className="w-3.5 h-3.5" />
              <span>{kidName}’s Current NIOS Level</span>
            </span>
            <div className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--accent-teal)]/35 bg-[var(--accent-teal-soft)] text-xs sm:text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <span>{STAGE_LABELS[stageCode]}</span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] lg:text-right max-w-xs">
              Locked to {kidName}’s level &amp; {stageSubjects.length} selected{' '}
              {stageSubjects.length === 1 ? 'subject' : 'subjects'}
              {hasMultipleChildren
                ? '. Switch child above to manage another child’s tests.'
                : '.'}
            </p>
          </div>
        </div>

        {statusMessage && (
          <div className="mt-4 p-3.5 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/30 flex items-center justify-between gap-3 text-xs sm:text-sm text-[var(--text-main)]">
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-xs font-mono text-[var(--accent-teal)] font-bold cursor-pointer shrink-0"
            >
              Dismiss ✕
            </button>
          </div>
        )}
      </div>

      {/* ====================================================================
          SECTION 1: CREATED TESTS FOR {kidName} (Displays ONLY Created Tests + Delete Option)
          ==================================================================== */}
      <div className="gs-card rounded-2xl p-6 border-2 border-[var(--accent-teal)]/35">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-0.5">
              Created Tests Bank · {createdLessonGroups.length} Lesson(s) with
              Created Question Sets ({testsList.length} Total Set(s))
            </p>
            <h4 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)]">
              Created Tests for {kidName}
            </h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Only tests that have been created are listed here. You can launch
              any test in a <strong>New Window</strong>, click{' '}
              <strong>Retest &amp; Question Sets</strong> to view previous sets
              or generate a new set, or <strong>Delete</strong> any test.
            </p>
          </div>
        </div>

        {createdLessonGroups.length === 0 ? (
          <div className="mt-4 p-6 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center space-y-1.5">
            <p className="font-display text-sm font-bold text-[var(--text-main)]">
              No Created Tests Yet for {kidName} in{' '}
              {STAGE_LABELS[stageCode]}
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-xl mx-auto">
              Select a subject in the <strong>NIOS Subject Syllabus</strong>{' '}
              section below and click <strong>Create Test for Lesson</strong> on
              any lesson when {kidName} starts studying it.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] mt-2">
            {createdLessonGroups.map((group) => {
              const activeSet =
                getSelectedTestSetForLesson(
                  group.subjectCode,
                  group.lessonNumber,
                  group.sets
                ) || group.sets[group.sets.length - 1];
              const duration = getLessonPrefDuration(
                group.subjectCode,
                group.lessonNumber
              );
              const busyKey = `${group.subjectCode}::${group.lessonNumber}`;
              const isBusy = creatingLessonKey === busyKey;
              const isRetestOpen =
                expandedRetestKey?.toUpperCase() ===
                group.groupKey.toUpperCase();

              const lessonAttempts = attemptsList
                .filter(
                  (a) =>
                    a.subjectCode.toUpperCase() ===
                      group.subjectCode.toUpperCase() &&
                    a.lessonNumber === group.lessonNumber
                )
                .sort((a, b) => b.attemptNumber - a.attemptNumber);

              const latestAttempt = lessonAttempts[0] || null;

              return (
                <div key={group.groupKey} className="py-5 space-y-3.5">
                  {/* Top Row: Lesson Info on Left + Set Dropdown, Timer & Start Button on Right */}
                  <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <SubjectCodeChip code={group.subjectCode} />
                        <span className="px-2 py-0.5 rounded bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-bold">
                          {displaySubjectName(group.subjectName)}
                        </span>
                        <span className="font-bold text-[var(--text-main)]">
                          Lesson {String(group.lessonNumber).padStart(2, '0')}
                        </span>
                        <span>·</span>
                        <span className="text-emerald-700 font-semibold">
                          {group.sets.length} Question{' '}
                          {group.sets.length === 1 ? 'Set' : 'Sets'} Created (
                          {group.sets.map((s) => `Set #${s.setNumber}`).join(', ')})
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-0.5">
                        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={Boolean(
                              completedChaptersMap[
                                `${group.subjectCode.toUpperCase()}::${group.lessonNumber}`
                              ]
                            )}
                            onChange={() =>
                              handleToggleChapterComplete({
                                subjectCode: group.subjectCode,
                                subjectName: group.subjectName,
                                lessonNumber: group.lessonNumber,
                                lessonTitle: group.lessonTitle,
                              })
                            }
                            className="w-4 h-4 rounded border-[var(--border-subtle)] accent-[var(--accent-teal)] cursor-pointer"
                          />
                          <span
                            className={`font-display text-base font-bold ${
                              completedChaptersMap[
                                `${group.subjectCode.toUpperCase()}::${group.lessonNumber}`
                              ]
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-main)]'
                            }`}
                          >
                            {lessonTopicOnly(group.lessonTitle)}
                          </span>
                        </label>
                        {completedChaptersMap[
                          `${group.subjectCode.toUpperCase()}::${group.lessonNumber}`
                        ] && (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-[11px] font-semibold">
                            Chapter Completed ✓
                          </span>
                        )}
                      </div>

                      {latestAttempt && (
                        <p className="text-xs text-[var(--text-muted)]">
                          Latest Attempt Score:{' '}
                          <strong className="text-[var(--accent-teal)] font-mono">
                            {latestAttempt.totalScore}/{latestAttempt.maxScore} (
                            {latestAttempt.percentage}% · {latestAttempt.grade})
                          </strong>{' '}
                          on Set #{latestAttempt.setNumber} ({lessonAttempts.length}{' '}
                          total{' '}
                          {lessonAttempts.length === 1 ? 'attempt' : 'attempts'})
                        </p>
                      )}
                    </div>

                    {/* Primary Controls: Question Set Dropdown + Timer + Start Test in New Window */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="flex items-center gap-1.5">
                        <label className="text-[11px] font-mono font-semibold text-[var(--text-muted)]">
                          Set:
                        </label>
                        <select
                          value={activeSet.setNumber}
                          onChange={(e) =>
                            handleSelectSetForLesson(
                              group.subjectCode,
                              group.lessonNumber,
                              Number(e.target.value)
                            )
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-mono font-bold text-[var(--text-main)] cursor-pointer"
                          title="Choose which Question Set to take or preview"
                        >
                          {group.sets.map((s) => {
                            const setAtts = lessonAttempts.filter(
                              (a) => a.setNumber === s.setNumber
                            );
                            const bestScore =
                              setAtts.length > 0
                                ? Math.max(...setAtts.map((a) => a.totalScore))
                                : null;
                            return (
                              <option key={s.id} value={s.setNumber}>
                                Question Set #{s.setNumber} (
                                {bestScore !== null
                                  ? `Best: ${bestScore}/40`
                                  : 'Not Attempted'}
                                )
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                        <Clock className="w-3.5 h-3.5 text-[var(--accent-teal)] ml-1.5 mr-0.5" />
                        {TIMER_PRESETS.map((mins) => (
                          <button
                            key={mins}
                            type="button"
                            onClick={() =>
                              handleSetLessonDuration(
                                group.subjectCode,
                                group.lessonNumber,
                                mins
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                              duration === mins
                                ? 'bg-[var(--accent-teal)] text-white'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                            }`}
                          >
                            {mins}m
                          </button>
                        ))}
                      </div>

                      <a
                        href={buildNewWindowTestUrl(
                          activeSet,
                          latestAttempt ? 'same_set' : 'initial',
                          duration
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="gs-btn-primary min-h-[38px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>
                          Start Test in New Window (Set #{activeSet.setNumber})
                        </span>
                      </a>
                    </div>
                  </div>

                  {/* Second Row Toolbar: Retest & Question Sets, Answer Key, View Marks, and Delete Test */}
                  <div className="pt-2.5 border-t border-[var(--border-subtle)]/60 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRetestKey(
                            isRetestOpen ? null : group.groupKey
                          )
                        }
                        className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                          isRetestOpen
                            ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--accent-teal)]'
                            : 'gs-btn-outline'
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                        <span>
                          Retest &amp; Question Sets ({group.sets.length})
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPreviewingAnswerKeyTest(activeSet)}
                        className="gs-btn-outline min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                        <span>Answer Key (Set #{activeSet.setNumber})</span>
                      </button>

                      {latestAttempt && (
                        <button
                          type="button"
                          onClick={() => setViewingAttemptReport(latestAttempt)}
                          className="gs-btn-outline min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                          <span>
                            View Marks ({latestAttempt.totalScore}/40)
                          </span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteAllSetsForLesson(
                          group.subjectCode,
                          group.lessonNumber,
                          group.lessonTitle
                        )
                      }
                      className="gs-btn-outline min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-red-700 border-red-200 hover:bg-red-50 inline-flex items-center gap-1.5 cursor-pointer"
                      title="Delete this test and all its question sets"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Test</span>
                    </button>
                  </div>

                  {/* RETEST & PREVIOUS QUESTION SETS DRAWER (Does NOT auto-start when generating a new set) */}
                  {isRetestOpen && (
                    <div className="gs-subcard rounded-2xl p-5 border-2 border-[var(--accent-teal)]/35 bg-[var(--bg-canvas)] space-y-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                        <div>
                          <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
                            Retest &amp; Question Set Manager ·{' '}
                            {displaySubjectName(group.subjectName)} · Lesson {group.lessonNumber}
                          </p>
                          <h6 className="font-display text-sm sm:text-base font-bold text-[var(--text-main)]">
                            Select Any Previous Question Set Below or Generate a
                            New Question Set
                          </h6>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            Generating a new question set adds{' '}
                            <strong>Set #{group.sets.length + 1}</strong> to the
                            list below without starting the test immediately—so{' '}
                            {kidName} can start it in a new window whenever
                            ready.
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleCreateOrGenerateQuestionSet({
                              subjectCode: group.subjectCode,
                              subjectName: group.subjectName,
                              lessonNum: group.lessonNumber,
                              lessonTitle: group.lessonTitle,
                              forceNewSet: true,
                            })
                          }
                          className="gs-btn-primary min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {isBusy
                              ? 'Generating New Question Set...'
                              : `+ Generate New Question Set (Set #${
                                  Math.max(
                                    ...group.sets.map((s) => s.setNumber)
                                  ) + 1
                                })`}
                          </span>
                        </button>
                      </div>

                      {/* List of All Previous Question Sets */}
                      <div className="space-y-2.5">
                        <p className="text-xs font-mono font-semibold text-[var(--text-muted)] uppercase">
                          Available Question Sets for This Lesson (
                          {group.sets.length}):
                        </p>
                        {group.sets.map((qSet) => {
                          const attemptsForThisSet = lessonAttempts.filter(
                            (a) => a.setNumber === qSet.setNumber
                          );
                          const bestAttemptForSet =
                            attemptsForThisSet.length > 0
                              ? [...attemptsForThisSet].sort(
                                  (a, b) => b.totalScore - a.totalScore
                                )[0]
                              : null;

                          return (
                            <div
                              key={qSet.id}
                              className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                                  <span className="px-2 py-0.5 rounded bg-[var(--accent-teal)] text-white font-bold">
                                    Question Set #{qSet.setNumber}
                                  </span>
                                  <span className="text-[var(--text-muted)]">
                                    20 MCQs + 10 Written (40 Marks)
                                  </span>
                                  <span>·</span>
                                  <span className="text-[var(--text-muted)]">
                                    Created{' '}
                                    {new Date(
                                      qSet.createdAt
                                    ).toLocaleDateString('en-IN')}
                                  </span>
                                </div>
                                <p className="text-xs text-[var(--text-muted)]">
                                  {bestAttemptForSet ? (
                                    <>
                                      Attempted {attemptsForThisSet.length}{' '}
                                      {attemptsForThisSet.length === 1
                                        ? 'time'
                                        : 'times'}{' '}
                                      · Best Score:{' '}
                                      <strong className="text-[var(--accent-teal)] font-mono">
                                        {bestAttemptForSet.totalScore}/40 (
                                        {bestAttemptForSet.percentage}%)
                                      </strong>
                                    </>
                                  ) : (
                                    <span>
                                      Not attempted yet · Ready for {kidName} to
                                      start in a new window
                                    </span>
                                  )}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <a
                                  href={buildNewWindowTestUrl(
                                    qSet,
                                    attemptsForThisSet.length > 0
                                      ? 'same_set'
                                      : 'new_set',
                                    duration
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="gs-btn-primary min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>
                                    Start Set #{qSet.setNumber} (New Window ↗)
                                  </span>
                                </a>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewingAnswerKeyTest(qSet)
                                  }
                                  className="gs-btn-outline min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                                  <span>Answer Key</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteSingleQuestionSet(qSet)
                                  }
                                  className="gs-btn-outline min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold text-red-700 border-red-200 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                                  title={`Delete Question Set #${qSet.setNumber}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete Set #{qSet.setNumber}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Parent Answer Key Modal Preview (if open) */}
      {previewingAnswerKeyTest && (
        <div className="gs-card rounded-2xl p-6 border-2 border-[var(--accent-amber)]">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-amber)]">
                Parent Answer Key &amp; Rubric Preview · Question Set #
                {previewingAnswerKeyTest.setNumber}
              </p>
              <h4 className="font-display text-lg font-bold text-[var(--text-main)]">
                {displaySubjectName(previewingAnswerKeyTest.subjectName)} —{' '}
                {displayLessonTitle(previewingAnswerKeyTest.lessonTitle)}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setPreviewingAnswerKeyTest(null)}
              className="gs-btn-outline min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Close Answer Key ✕
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 max-h-[460px] overflow-y-auto pr-2">
            <div>
              <h5 className="font-display text-sm font-bold text-[var(--text-main)] mb-2.5">
                20 Multiple-Choice Questions &amp; Correct Options
              </h5>
              <div className="space-y-2.5 text-xs">
                {previewingAnswerKeyTest.mcqQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  >
                    <p className="font-semibold text-[var(--text-main)]">
                      {q.question}
                    </p>
                    <p className="text-[var(--accent-teal)] font-mono mt-1">
                      Correct Answer: Option{' '}
                      {['A', 'B', 'C', 'D'][q.correctOptionIndex]} —{' '}
                      {q.options[q.correctOptionIndex]}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h5 className="font-display text-sm font-bold text-[var(--text-main)] mb-2.5">
                10 Written Prompts &amp; Reference Model Answers
              </h5>
              <div className="space-y-2.5 text-xs">
                {previewingAnswerKeyTest.writtenQuestions.map((wq) => (
                  <div
                    key={wq.id}
                    className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  >
                    <p className="font-semibold text-[var(--text-main)]">
                      {wq.prompt}
                    </p>
                    <p className="text-[var(--text-muted)] mt-1">
                      <strong>Model Answer:</strong> {wq.modelAnswer}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SECTION 2: NIOS SUBJECT SYLLABUS BROWSER (Create New Lesson Tests)
          ==================================================================== */}
      {activeSubject && (
        <div className="gs-card rounded-2xl p-6">
          <div className="pb-5 border-b border-[var(--border-subtle)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                  NIOS Curriculum Syllabus Browser · Create New Tests Per Lesson
                </p>
                <h4 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)]">
                  Select a Subject &amp; Lesson to Create a Test for {kidName}
                </h4>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Showing {kidName}’s selected subjects for{' '}
                  <strong>{STAGE_LABELS[stageCode]}</strong>. Click{' '}
                  <strong>Create Test for Lesson</strong> on any topic to
                  generate and save its Question Set.
                </p>
              </div>
              <div className="text-xs font-mono text-[var(--text-muted)] flex items-center gap-1.5 shrink-0">
                <FileText className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                <span>
                  {loadingData
                    ? 'Loading…'
                    : `${testsList.length} tests saved`}
                </span>
              </div>
            </div>

            {/* Subject Selector Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {stageSubjects.map((sub) => {
                const isSelected = sub.code === activeSubject?.code;
                const createdCountForSub = testsList.filter(
                  (t) => t.subjectCode.toUpperCase() === sub.code.toUpperCase()
                ).length;
                const completedCountForSub = sub.lessons.filter(
                  (_, lIdx) =>
                    Boolean(
                      completedChaptersMap[
                        `${sub.code.toUpperCase()}::${lIdx + 1}`
                      ]
                    )
                ).length;
                return (
                  <button
                    key={sub.code}
                    type="button"
                    onClick={() => setSelectedSubjectCode(sub.code)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                      isSelected
                        ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                        : 'bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-main)] hover:border-[var(--accent-teal)]'
                    }`}
                  >
                    <span>{displaySubjectName(sub.name)}</span>
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                      }`}
                    >
                      {completedCountForSub}/{sub.lessons.length} Done
                      {createdCountForSub > 0
                        ? ` · ${createdCountForSub} Tests`
                        : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {activeSubject.lessons.map((lessonTitle, idx) => {
              const lessonNum = idx + 1;
              const groupKey = `${activeSubject.code.toUpperCase()}::${lessonNum}`;
              const busyKey = `${activeSubject.code}::${lessonNum}`;
              const isCreatingThis = creatingLessonKey === busyKey;

              const setsForLesson = testsList
                .filter(
                  (t) =>
                    t.subjectCode.toUpperCase() ===
                      activeSubject.code.toUpperCase() &&
                    t.lessonNumber === lessonNum
                )
                .sort((a, b) => a.setNumber - b.setNumber);

              const activeTestSet = getSelectedTestSetForLesson(
                activeSubject.code,
                lessonNum,
                setsForLesson
              );

              const attemptsForLesson = attemptsList
                .filter(
                  (a) =>
                    a.subjectCode.toUpperCase() ===
                      activeSubject.code.toUpperCase() &&
                    a.lessonNumber === lessonNum
                )
                .sort((a, b) => b.attemptNumber - a.attemptNumber);

              const latestAttempt =
                attemptsForLesson.length > 0 ? attemptsForLesson[0] : null;

              const selectedDuration = getLessonPrefDuration(
                activeSubject.code,
                lessonNum
              );
              const isRetestOpen =
                expandedRetestKey?.toUpperCase() === groupKey;

              return (
                <div key={lessonNum} className="py-5 flex flex-col gap-3.5">
                  {/* Top Row: Lesson Info on Left + Set Dropdown, Timer & Create/Start Button on Right */}
                  <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span className="font-bold text-[var(--accent-teal)]">
                          Lesson {String(lessonNum).padStart(2, '0')}
                        </span>
                        <span>·</span>
                        {activeTestSet ? (
                          <span className="text-emerald-700 font-semibold">
                            Test Created ({setsForLesson.length}{' '}
                            {setsForLesson.length === 1
                              ? 'Question Set'
                              : 'Question Sets'}{' '}
                            · 20 MCQs + 10 Written · 40 Marks)
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">
                            Syllabus Topic Only (No test created yet)
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-0.5">
                        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={Boolean(completedChaptersMap[groupKey])}
                            onChange={() =>
                              handleToggleChapterComplete({
                                subjectCode: activeSubject.code,
                                subjectName: activeSubject.name,
                                lessonNumber: lessonNum,
                                lessonTitle,
                              })
                            }
                            className="w-4 h-4 rounded border-[var(--border-subtle)] accent-[var(--accent-teal)] cursor-pointer"
                          />
                          <span
                            className={`font-display text-base font-bold ${
                              completedChaptersMap[groupKey]
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-main)]'
                            }`}
                          >
                            {lessonTopicOnly(lessonTitle)}
                          </span>
                        </label>

                        <button
                          type="button"
                          onClick={() =>
                            handleToggleChapterComplete({
                              subjectCode: activeSubject.code,
                              subjectName: activeSubject.name,
                              lessonNumber: lessonNum,
                              lessonTitle,
                            })
                          }
                          className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono font-semibold border transition-colors cursor-pointer ${
                            completedChaptersMap[groupKey]
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--accent-teal)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          {completedChaptersMap[groupKey]
                            ? '✓ Completed (Click to Unmark)'
                            : 'Mark Chapter Complete'}
                        </button>
                      </div>

                      {latestAttempt && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)] pt-1">
                          <span className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1">
                            <Award className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                            <span>
                              Latest Score: {latestAttempt.totalScore}/
                              {latestAttempt.maxScore} (
                              {latestAttempt.percentage}% ·{' '}
                              {latestAttempt.grade})
                            </span>
                          </span>
                          <span>·</span>
                          <span className="font-mono">
                            Set #{latestAttempt.setNumber} ·{' '}
                            {attemptsForLesson.length}{' '}
                            {attemptsForLesson.length === 1
                              ? 'Attempt'
                              : 'Attempts'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Primary Controls: Question Set Dropdown + Timer + Create/Start Button */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      {activeTestSet && (
                        <div className="flex items-center gap-1.5">
                          <label className="text-[11px] font-mono font-semibold text-[var(--text-muted)]">
                            Set:
                          </label>
                          <select
                            value={activeTestSet.setNumber}
                            onChange={(e) =>
                              handleSelectSetForLesson(
                                activeSubject.code,
                                lessonNum,
                                Number(e.target.value)
                              )
                            }
                            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-mono font-bold text-[var(--text-main)] cursor-pointer"
                            title="Choose which Question Set to take or preview"
                          >
                            {setsForLesson.map((s) => {
                              const setAtts = attemptsForLesson.filter(
                                (a) => a.setNumber === s.setNumber
                              );
                              const bestScore =
                                setAtts.length > 0
                                  ? Math.max(...setAtts.map((a) => a.totalScore))
                                  : null;
                              return (
                                <option key={s.id} value={s.setNumber}>
                                  Question Set #{s.setNumber} (
                                  {bestScore !== null
                                    ? `Best: ${bestScore}/40`
                                    : 'Not Attempted'}
                                  )
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      )}

                      <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                        <Clock className="w-3.5 h-3.5 text-[var(--accent-teal)] ml-1.5 mr-0.5" />
                        {TIMER_PRESETS.map((mins) => (
                          <button
                            key={mins}
                            type="button"
                            onClick={() =>
                              handleSetLessonDuration(
                                activeSubject.code,
                                lessonNum,
                                mins
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                              selectedDuration === mins
                                ? 'bg-[var(--accent-teal)] text-white'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                            }`}
                          >
                            {mins}m
                          </button>
                        ))}
                      </div>

                      {!activeTestSet ? (
                        <button
                          type="button"
                          disabled={isCreatingThis}
                          onClick={() =>
                            handleCreateOrGenerateQuestionSet({
                              subjectCode: activeSubject.code,
                              subjectName: activeSubject.name,
                              lessonNum,
                              lessonTitle,
                              forceNewSet: false,
                            })
                          }
                          className="gs-btn-primary min-h-[38px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <PlusCircle className="w-4 h-4" />
                          <span>
                            {isCreatingThis
                              ? 'Generating 30 Questions...'
                              : 'Create Test for Lesson'}
                          </span>
                        </button>
                      ) : (
                        <a
                          href={buildNewWindowTestUrl(
                            activeTestSet,
                            latestAttempt ? 'same_set' : 'initial',
                            selectedDuration
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="gs-btn-primary min-h-[38px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>
                            Start Test (Set #{activeTestSet.setNumber} · New
                            Window ↗)
                          </span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Second Row Toolbar (only when test exists): Retest, Answer Key, View Marks, Delete */}
                  {activeTestSet && (
                    <div className="pt-2.5 border-t border-[var(--border-subtle)]/60 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRetestKey(
                              isRetestOpen ? null : groupKey
                            )
                          }
                          className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                            isRetestOpen
                              ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--accent-teal)]'
                              : 'gs-btn-outline'
                          }`}
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                          <span>
                            Retest &amp; Question Sets ({setsForLesson.length})
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setPreviewingAnswerKeyTest(activeTestSet)
                          }
                          className="gs-btn-outline min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                          <span>Answer Key (Set #{activeTestSet.setNumber})</span>
                        </button>

                        {latestAttempt && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewingAttemptReport(latestAttempt)
                            }
                            className="gs-btn-outline min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                            <span>
                              View Marks ({latestAttempt.totalScore}/40)
                            </span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteAllSetsForLesson(
                            activeSubject.code,
                            lessonNum,
                            lessonTitle
                          )
                        }
                        className="gs-btn-outline min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-red-700 border-red-200 hover:bg-red-50 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Test</span>
                      </button>
                    </div>
                  )}

                  {/* Retest & Previous Question Set List Panel */}
                  {isRetestOpen && activeTestSet && (
                    <div className="gs-subcard rounded-2xl p-5 border-2 border-[var(--accent-teal)]/35 bg-[var(--bg-canvas)] space-y-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                        <div>
                          <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
                            Retest &amp; Question Set Manager · Lesson{' '}
                            {lessonNum} ({selectedDuration}m timer)
                          </p>
                          <h6 className="font-display text-sm sm:text-base font-bold text-[var(--text-main)]">
                            Previous Question Sets ({setsForLesson.length}) &amp;
                            Generate New Question Set
                          </h6>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            Pick any previous Question Set below to start in a
                            new window, or click{' '}
                            <strong>Generate New Question Set</strong> to add{' '}
                            <strong>Set #{setsForLesson.length + 1}</strong> to
                            this list without starting the test automatically.
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={isCreatingThis}
                          onClick={() =>
                            handleCreateOrGenerateQuestionSet({
                              subjectCode: activeSubject.code,
                              subjectName: activeSubject.name,
                              lessonNum,
                              lessonTitle,
                              forceNewSet: true,
                            })
                          }
                          className="gs-btn-primary min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {isCreatingThis
                              ? 'Generating New Set...'
                              : `+ Generate New Question Set (Set #${
                                  Math.max(
                                    ...setsForLesson.map((s) => s.setNumber)
                                  ) + 1
                                })`}
                          </span>
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {setsForLesson.map((qSet) => {
                          const setAttempts = attemptsForLesson.filter(
                            (a) => a.setNumber === qSet.setNumber
                          );
                          return (
                            <div
                              key={qSet.id}
                              className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                                  <span className="px-2 py-0.5 rounded bg-[var(--accent-teal)] text-white font-bold">
                                    Question Set #{qSet.setNumber}
                                  </span>
                                  <span className="text-[var(--text-muted)]">
                                    20 MCQs + 10 Written · {selectedDuration}m
                                  </span>
                                  <span>·</span>
                                  <span className="text-[var(--text-muted)]">
                                    {setAttempts.length}{' '}
                                    {setAttempts.length === 1
                                      ? 'attempt'
                                      : 'attempts'}
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <a
                                  href={buildNewWindowTestUrl(
                                    qSet,
                                    setAttempts.length > 0
                                      ? 'same_set'
                                      : 'new_set',
                                    selectedDuration
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="gs-btn-primary min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>
                                    Start Set #{qSet.setNumber} (New Window ↗)
                                  </span>
                                </a>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewingAnswerKeyTest(qSet)
                                  }
                                  className="gs-btn-outline min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                                  <span>Answer Key</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteSingleQuestionSet(qSet)
                                  }
                                  className="gs-btn-outline min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold text-red-700 border-red-200 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete Set #{qSet.setNumber}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ====================================================================
          SECTION 3: COMPLETED TEST ATTEMPTS LEDGER (`public.kid_test_attempts`)
          ==================================================================== */}
      <div className="gs-card rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
          <div>
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
              Marks history
            </p>
            <h4 className="font-display text-lg font-bold text-[var(--text-main)]">
              All Completed Test Attempts for {kidName} ({attemptsList.length})
            </h4>
          </div>
        </div>

        {attemptsList.length === 0 ? (
          <div className="p-6 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center text-xs sm:text-sm text-[var(--text-muted)]">
            No test attempts completed yet for {kidName}. Create a test for any
            lesson above and click <strong>Start Test in New Window</strong>{' '}
            when ready!
          </div>
        ) : (
          <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    <th className="py-3 px-4">Subject &amp; Lesson</th>
                    <th className="py-3 px-4">Attempt &amp; Question Set</th>
                    <th className="py-3 px-4">MCQ Score</th>
                    <th className="py-3 px-4">Written Score</th>
                    <th className="py-3 px-4">Total &amp; Grade</th>
                    <th className="py-3 px-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                  {attemptsList.map((att) => (
                    <tr
                      key={att.id}
                      className="hover:bg-[var(--bg-canvas)]/70 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <span className="text-xs text-[var(--accent-teal)] font-semibold flex flex-wrap items-center gap-1.5">
                          <SubjectCodeChip code={att.subjectCode} />
                          <span>{displaySubjectName(att.subjectName)}</span>
                        </span>
                        <span className="font-medium text-[var(--text-main)]">
                          {displayLessonTitle(att.lessonTitle)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">
                        <div>
                          Attempt #{att.attemptNumber} · Question Set #
                          {att.setNumber}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {att.retestMode === 'same_set'
                            ? 'Same Set Retest'
                            : att.retestMode === 'new_set'
                              ? 'New Set Retest'
                              : 'Initial Test'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-semibold">
                        {att.mcqScore} / 20
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-semibold">
                        {att.writtenScore} / 20
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono tabular-nums font-bold text-[var(--accent-teal)]">
                          {att.totalScore} / {att.maxScore} ({att.percentage}%)
                        </span>
                        <span className="block text-xs font-semibold text-[var(--accent-amber)]">
                          {att.grade}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setViewingAttemptReport(att)}
                            className="gs-btn-outline min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            View Evaluation →
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAttempt(att.id)}
                            className="gs-btn-outline min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-red-700 border-red-200 hover:bg-red-50 cursor-pointer"
                            title="Delete Attempt"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
