import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Calendar,
  BookOpen,
  Users,
  Repeat,
  Compass,
  FolderCheck,
  UserPlus,
  RotateCcw,
  FileText,
  CheckCircle2,
  Clock,
  Award,
  ExternalLink,
  LayoutGrid,
  GraduationCap,
  PlayCircle,
  ChevronDown,
} from 'lucide-react';
import { DAY_TINTS } from './LandingHeroClay.tsx';
import { TranslationStrings } from '../i18n/translations.ts';
import {
  FamilyProfile,
  ChildProfile,
  StoredAssessment,
  normalizeQuizInputForChild,
  saveUpdatedTimetableBlocks,
  fetchNiosSubjectProjectsFromSupabase,
  loadChildActiveWeekNumber,
  saveChildActiveWeekNumber,
  loadChildTargetSyllabusWeeks,
  saveChildTargetSyllabusWeeks,
  CompletedChapterRecord,
  STAGE_SUBJECT_CATALOG_META,
  getCompletedChaptersMapForKid,
  fetchKidLessonProgressFromSupabase,
  fetchLessonTestsForStageOrKid,
  fetchKidTestAttempts,
  subscribeToTestSyncAcrossWindows,
  fetchLessonVideos,
  formatLessonVideoDuration,
  LESSON_VIDEO_LANGUAGE_LABELS,
  type LessonVideo,
  type LessonVideoStage,
} from '../lib/api/index.ts';
import {
  LessonTestRecord,
  KidTestAttemptRecord,
} from '../engine/lessonTestEngine.ts';
import {
  evaluateHomeschoolReadiness,
  resolveObeStageCode,
  inferChildAgeYears,
  applyDynamicWeekProjectsToTimetable,
  buildSelectedSubjectPlan,
  listScheduledWeekendProjects,
} from '../engine/timetableEngine.ts';
import {
  NIOS_SUBJECT_PROJECTS_CATALOG,
  NiosSubjectProjectItem,
  getIdealSyllabusWeeksForStage,
  NIOS_SUBJECT_SYLLABUS_LESSONS,
  NIOS_SUBJECT_PDF_URLS,
} from '../data/niosSubjectProjectsCatalog.ts';
import { TimetableGrid } from './TimetableGrid.tsx';
import {
  displayLessonTitle,
  displayLessonTopic,
  displaySubjectCode,
  displaySubjectName,
  formatDisplayDate,
  stripSubjectCodes,
} from '../lib/displayText.ts';
import { LessonTestsWorkspace } from './LessonTestsWorkspace.tsx';
import { ActivitiesDirectorySection } from './ActivitiesDirectorySection.tsx';
import { TutorsBookingSection } from './TutorsBookingSection.tsx';
import { LessonVideoPlayerDialog } from './LessonVideoPlayerDialog.tsx';
import { CommunityCirclesSection, type CommunityOpenTarget } from './CommunityCirclesSection.tsx';
import { CircleNotificationBell } from './CircleNotificationBell.tsx';
import { AdminNotificationsBanner } from './AdminNotificationsBanner.tsx';
import communityComingSoonImage from '../assets/images/solution_mumbai_pincode_pods_1794656641859.jpg';
import exchangeComingSoonImage from '../assets/images/nios_class10_admission_docs_1795170303618.jpg';

export type DashboardTab =
  | 'timetable'
  | 'tests'
  | 'courses'
  | 'community'
  | 'exchange'
  | 'workshops'
  | 'activities'
  | 'tutors'
  | 'progress';

interface FamilyDashboardProps {
  t: TranslationStrings;
  /** Controlled active tab (driven by the URL, e.g. `/dashboard/activities`). */
  activeTab?: DashboardTab;
  onActiveTabChange?: (tab: DashboardTab) => void;
  family: FamilyProfile;
  childrenList: ChildProfile[];
  activeChild: ChildProfile;
  assessments: Record<string, StoredAssessment>;
  onSelectChild: (child: ChildProfile) => void;
  onAddAnotherChild: () => void;
  onRunQuizForChild: (child: ChildProfile) => void;
  onViewResultReport: () => void;
  /** Opens the parent account page (PIN code, ID verification). */
  onOpenAccount?: () => void;
}

/** Single NIOS subject-code chip (renders nothing for custom / pseudo codes). */
const SubjectCodeChip: React.FC<{ code?: string | null; className?: string }> = ({
  code,
  className = '',
}) => {
  const text = displaySubjectCode(code);
  if (!text) return null;
  return (
    <span
      className={`inline-block px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[10px] font-mono font-semibold text-[var(--text-muted)] ${className}`}
    >
      {text}
    </span>
  );
};

/** Lesson topic only, also for "{Subject} · Lesson N: Topic" titles without a code. */
/**
 * The child's selected subjects as course rows. Reuses the stage catalog row (with its lessons,
 * PDF and projects) where one exists, e.g. B145/B146/B116 -> "Veda, Vijnana & Sanskrit".
 * Returns null when no subject was selected, so callers keep the stage's default list.
 */
function selectedCourseRows(
  stageCode: keyof typeof STAGE_SUBJECT_CATALOG_META,
  quizInput: Parameters<typeof buildSelectedSubjectPlan>[1] | null | undefined,
  includeCustom: boolean
): { code: string; name: string }[] | null {
  if (!quizInput) return null;
  const plan = buildSelectedSubjectPlan(stageCode, quizInput);
  if (plan.length === 0) return null;
  const meta = STAGE_SUBJECT_CATALOG_META[stageCode] || [];
  const tokensOf = (code: string) => code.split('/').map((t) => t.replace(/^NIOS\s*/i, '').trim().toUpperCase());
  const rows: { code: string; name: string }[] = [];
  let customIdx = 0;
  for (const item of plan) {
    if (item.code === 'CUSTOM') {
      customIdx++;
      if (includeCustom) rows.push({ code: `CUSTOM-${customIdx}`, name: item.label });
      continue;
    }
    const token = item.code.replace(/^NIOS\s*/i, '').toUpperCase();
    const ikt = /116$|148$/.test(token);
    const metaRow = meta.find((m) => {
      const t = tokensOf(m.code);
      return t.includes(token) || (ikt && t.some((x) => /145$/.test(x)));
    });
    const row = metaRow ? { code: metaRow.code, name: metaRow.name } : { code: item.code, name: item.label };
    if (!rows.some((r) => r.code === row.code)) rows.push(row);
  }
  return rows;
}

const lessonTopicOnly = (title: string | null | undefined): string =>
  displayLessonTopic(String(title || '').replace(/^[^·:]*·\s*(?=Lesson\s+\d+\s*:)/i, ''));

/** "Self / Kids (Independent SIM)" -> "Self / Kids (Independent study)" for display only. */
const cleanLedBy = (label: string | null | undefined): string =>
  String(label || '')
    .replace(/\bIndependent SIM\b/g, 'Independent study')
    .replace(/\bSIM\b/g, 'NIOS study material');

/** Project notes without internal PDF file names / subject codes. */
const cleanProjectNotes = (notes: string | null | undefined): string =>
  stripSubjectCodes(
    String(notes || '').replace(/Extracted from\s+[^\s(:]+\.pdf/gi, 'From the NIOS book')
  );

/** Dashboard modules that are announced but not yet live. */
const COMING_SOON_MODULES: Partial<
  Record<DashboardTab, { image: string; imageAlt: string; message: string }>
> = {
  community: {
    image: communityComingSoonImage,
    imageAlt: 'Illustration of Mumbai homeschooling families learning together',
    message:
      'We are building verified neighbourhood circles so working parents can find nearby NIOS families, join weekday park meetups and share learning pods. We will notify you here as soon as a circle opens near you.',
  },
  exchange: {
    image: exchangeComingSoonImage,
    imageAlt: 'Illustration of textbooks, notebooks and study materials',
    message:
      'Soon you will be able to swap, borrow and pass along NCERT / NIOS textbooks, lab kits and learning materials with verified families in your PIN code — with zero platform commission.',
  },
};

const MODULE_PREVIEW_DATA: Record<
  Exclude<DashboardTab, 'timetable' | 'tests' | 'activities' | 'tutors' | 'courses' | 'progress'>,
  {
    sprintTag: string;
    title: string;
    description: string;
    highlights: string[];
    ledgerHeaders: string[];
    ledgerRows: string[][];
  }
> = {
  community: {
    sprintTag: 'Peer Ecosystem · Neighbourhood Circles',
    title: 'Mumbai Working-Parent Homeschooling Community Groups',
    description:
      'Connect with verified NIOS homeschooling parents across Mumbai micro-localities—Bandra/Khar, Andheri/Juhu, Powai/Ghatkopar, Dadar/Matunga, Thane, and Navi Mumbai—for morning park meetups and co-op study sessions.',
    highlights: [
      'Parent-only verified neighbourhood circles (children never have chat or login access)',
      'Weekly weekday-morning sports & park socialisation meetups',
      'Shared tutor and learning-pod discovery with nearby NIOS families',
    ],
    ledgerHeaders: ['Neighbourhood Circle', 'Active Families', 'Weekly Meetup Window', 'Verification'],
    ledgerRows: [
      ['Andheri West · Lokhandwala / Juhu', '34 Families', 'Wed & Sat · 08:30 AM', 'Parent-Verified Only'],
      ['Bandra · Shivaji Park / Khar', '41 Families', 'Tue & Thu · 04:30 PM', 'Parent-Verified Only'],
      ['Powai · Hiranandani / Ghatkopar', '28 Families', 'Fri · 09:00 AM', 'Parent-Verified Only'],
      ['Thane · Ghodbunder / Mulund', '22 Families', 'Sat · 09:00 AM', 'Parent-Verified Only'],
    ],
  },
  exchange: {
    sprintTag: 'Resource Stewardship · Mumbai Peer Swap',
    title: 'NIOS Book, Lab Kit & Learning Material Exchange',
    description:
      'Swap, borrow, or pass along gently used NCERT textbooks, NIOS Secondary guides, mathematics manipulatives, and microscope/chemistry kits with families in your Mumbai pin code.',
    highlights: [
      'Filter by NIOS OBE Level A/B/C and Secondary (Class 10) subject codes',
      'Local station/locality pickup coordination between verified parent accounts',
      'Zero platform commission',
    ],
    ledgerHeaders: ['Resource / Kit Title', 'NIOS Level', 'Locality Pin', 'Exchange Mode'],
    ledgerRows: [
      ['NCERT + NIOS Class 6–8 Complete Set', 'OBE Level C', '400053 · Andheri W', 'Free Peer Swap'],
      ['Compound Microscope & Slide Kit', 'Secondary 212', '400050 · Bandra W', '2-Month Lending'],
      ['NIOS 211 Mathematics Practical Kit', 'Secondary 211', '400076 · Powai', 'Free Peer Swap'],
      ['Marathi & Hindi Graded Readers (Set of 18)', 'OBE Level B/C', '400028 · Dadar', 'Free Peer Swap'],
    ],
  },
  workshops: {
    sprintTag: 'Practical Learning Credits · Mentor-Conducted Projects',
    title: 'Mumbai Educator Projects & Practical Labs',
    description:
      'Weekend and afternoon hands-on projects hosted by vetted Mumbai educators, scientists, artists, and makers—designed so working parents can accompany their child or drop in for practical portfolio credits.',
    highlights: [
      'Saturday Science & Electronics practicals aligned with NIOS Secondary lab manuals',
      'Mumbai heritage walks, nature trails at SGNP/Maharashtra Nature Park, and theatre labs',
      'Small batch sizes (8–12 learners) sorted by age band',
    ],
    ledgerHeaders: ['Project Session', 'Schedule Window'],
    ledgerRows: [
      ['NIOS Physics & Optics Lab Practical', 'Saturday · 10:00 – 12:30'],
      ['SGNP Botany & Biodiversity Field Log', 'Sunday · 07:30 – 10:00'],
      ['Applied Geometry & Origami Architecture', 'Saturday · 15:00 – 17:00'],
    ],
  },
};

export const FamilyDashboard: React.FC<FamilyDashboardProps> = ({
  t,
  family,
  childrenList,
  activeChild,
  assessments,
  onSelectChild,
  onAddAnotherChild,
  onRunQuizForChild,
  onViewResultReport,
  onOpenAccount,
  activeTab: controlledTab,
  onActiveTabChange,
}) => {
  const [uncontrolledTab, setUncontrolledTab] = useState<DashboardTab>('timetable');
  const activeTab = controlledTab ?? uncontrolledTab;
  const setActiveTab = (tab: DashboardTab) => {
    if (onActiveTabChange) onActiveTabChange(tab);
    else setUncontrolledTab(tab);
  };
  // Where a tapped circle notification should take the parent inside the Community tab.
  const [communityTarget, setCommunityTarget] = useState<CommunityOpenTarget | null>(null);
  const [activeWeekNumber, setActiveWeekNumber] = useState<number>(() =>
    loadChildActiveWeekNumber(activeChild.id)
  );
  const [subjectProjectsCatalog, setSubjectProjectsCatalog] = useState<
    NiosSubjectProjectItem[]
  >(NIOS_SUBJECT_PROJECTS_CATALOG);

  const activeStageMeta = useMemo(() => {
    const stored = assessments[activeChild.id];
    const childAge =
      stored?.evaluation?.childAgeYears ??
      inferChildAgeYears(
        activeChild.dateOfBirth,
        activeChild.currentClassLevel,
        activeChild.ageYears
      );
    const stageCode =
      stored?.evaluation?.obeStageCode ??
      resolveObeStageCode(childAge, activeChild.currentClassLevel);
    const customSubjectsCount = Array.isArray(stored?.quizInput?.customSubjects)
      ? stored.quizInput.customSubjects.filter((s) => s && s.trim() !== '').length
      : 0;
    return {
      stageCode,
      ...getIdealSyllabusWeeksForStage(stageCode, customSubjectsCount),
    };
  }, [assessments, activeChild]);

  const [targetSyllabusWeeks, setTargetSyllabusWeeks] = useState<number>(() => {
    const storedWeeks = assessments[activeChild.id]?.quizInput?.targetSyllabusWeeks;
    if (typeof storedWeeks === 'number' && storedWeeks >= 8 && storedWeeks <= 52) {
      return storedWeeks;
    }
    return loadChildTargetSyllabusWeeks(activeChild.id, activeStageMeta.idealWeeks);
  });

  useEffect(() => {
    const storedWeeks = assessments[activeChild.id]?.quizInput?.targetSyllabusWeeks;
    const loadedTarget =
      typeof storedWeeks === 'number' && storedWeeks >= 8 && storedWeeks <= 52
        ? storedWeeks
        : loadChildTargetSyllabusWeeks(activeChild.id, activeStageMeta.idealWeeks);
    setTargetSyllabusWeeks(loadedTarget);
    const loadedWeek = loadChildActiveWeekNumber(activeChild.id);
    setActiveWeekNumber(Math.min(loadedWeek, loadedTarget));
  }, [activeChild.id, assessments, activeStageMeta.idealWeeks]);

  useEffect(() => {
    let mounted = true;
    fetchNiosSubjectProjectsFromSupabase().then((items) => {
      if (mounted && Array.isArray(items) && items.length > 0) {
        setSubjectProjectsCatalog(items);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Per-child Subject-Wise Completed Chapters & Report Card state
  // (Updated from Subject & Lesson Tests -> stored in `public.kid_lesson_progress`, `public.lesson_tests`, `public.kid_test_attempts`)
  const [completedChaptersMap, setCompletedChaptersMap] = useState<
    Record<string, CompletedChapterRecord>
  >({});
  const [reportCardTests, setReportCardTests] = useState<LessonTestRecord[]>(
    []
  );
  const [reportCardAttempts, setReportCardAttempts] = useState<
    KidTestAttemptRecord[]
  >([]);
  const [progressSubjectFilter, setProgressSubjectFilter] =
    useState<string>('ALL');
  const [progressStatusFilter, setProgressStatusFilter] = useState<
    'ALL' | 'COMPLETED_LESSONS' | 'TESTS_EVALUATED' | 'TESTS_PENDING'
  >('ALL');
  const [coursesSubjectFilter, setCoursesSubjectFilter] =
    useState<string>('ALL');
  // Courses tab: the three section cards and each subject inside them start collapsed.
  const [openCourseCards, setOpenCourseCards] = useState<Record<string, boolean>>({});
  const [openCourseSubjects, setOpenCourseSubjects] = useState<Record<string, boolean>>({});
  const toggleCourseCard = (key: string) =>
    setOpenCourseCards((prev) => ({ ...prev, [key]: !prev[key] }));
  const toggleCourseSubject = (key: string) =>
    setOpenCourseSubjects((prev) => ({ ...prev, [key]: !prev[key] }));

  const reloadProgressAndReportCardData = React.useCallback(async () => {
    const parentId = family.userId || family.ownerId;
    const [loadedProgressMap, loadedTests, loadedAttempts] = await Promise.all([
      fetchKidLessonProgressFromSupabase(
        activeChild.id,
        activeStageMeta.stageCode,
        parentId
      ),
      fetchLessonTestsForStageOrKid(
        activeStageMeta.stageCode,
        activeChild.id,
        parentId
      ),
      fetchKidTestAttempts(activeChild.id, parentId),
    ]);
    setCompletedChaptersMap(loadedProgressMap);
    setReportCardTests(loadedTests);
    setReportCardAttempts(loadedAttempts);
  }, [activeChild.id, activeStageMeta.stageCode, family.userId, family.ownerId]);

  useEffect(() => {
    setProgressSubjectFilter('ALL');
    setCoursesSubjectFilter('ALL');
    reloadProgressAndReportCardData();
  }, [reloadProgressAndReportCardData, activeTab]);

  useEffect(() => {
    return subscribeToTestSyncAcrossWindows(() => {
      reloadProgressAndReportCardData();
    });
  }, [reloadProgressAndReportCardData]);

  const computeGradeFromPercentage = (pct: number): string => {
    if (pct >= 90) return 'A+ (Outstanding)';
    if (pct >= 80) return 'A (Excellent)';
    if (pct >= 70) return 'B+ (Very Good)';
    if (pct >= 60) return 'B (Good)';
    if (pct >= 45) return 'C (Satisfactory)';
    return 'Needs Practice';
  };

  const stageSubjectsReportCard = useMemo(() => {
    const list =
      selectedCourseRows(
        activeStageMeta.stageCode,
        normalizeQuizInputForChild(family, activeChild, assessments[activeChild.id]?.quizInput || null),
        false
      ) ||
      STAGE_SUBJECT_CATALOG_META[activeStageMeta.stageCode] ||
      STAGE_SUBJECT_CATALOG_META.LEVEL_B;

    return list.map((sub) => {
      const lessons = NIOS_SUBJECT_SYLLABUS_LESSONS[sub.code] || [];
      const subCodeUpper = sub.code.toUpperCase();

      const lessonRows = lessons.map((lessonTitle, idx) => {
        const lessonNumber = idx + 1;
        const progressRec =
          completedChaptersMap[`${subCodeUpper}::${lessonNumber}`] || null;
        const isLessonCompleted = Boolean(progressRec?.completed);
        const completedAt = progressRec?.completedAt || null;

        const createdSets = reportCardTests
          .filter(
            (t) =>
              t.subjectCode.toUpperCase() === subCodeUpper &&
              t.lessonNumber === lessonNumber
          )
          .sort((a, b) => a.setNumber - b.setNumber);

        const attempts = reportCardAttempts
          .filter(
            (a) =>
              a.subjectCode.toUpperCase() === subCodeUpper &&
              a.lessonNumber === lessonNumber
          )
          .sort((a, b) => b.attemptNumber - a.attemptNumber);

        const latestAttempt = attempts[0] || null;
        const bestAttempt =
          attempts.length > 0
            ? [...attempts].sort((a, b) => b.totalScore - a.totalScore)[0]
            : null;

        const testStatus:
          | 'evaluated'
          | 'created_pending'
          | 'not_created_pending' =
          attempts.length > 0
            ? 'evaluated'
            : createdSets.length > 0
              ? 'created_pending'
              : 'not_created_pending';

        return {
          lessonNumber,
          lessonTitle,
          isLessonCompleted,
          completedAt,
          savedInDatabase: Boolean(progressRec?.savedInDatabase),
          createdSetsCount: createdSets.length,
          createdSetNumbers: createdSets.map((s) => s.setNumber),
          attemptsCount: attempts.length,
          latestAttempt,
          bestAttempt,
          testStatus,
        };
      });

      const totalCount = lessonRows.length;
      const completedCount = lessonRows.filter(
        (r) => r.isLessonCompleted
      ).length;
      const completionPct =
        totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

      const evaluatedRows = lessonRows.filter(
        (r) => r.testStatus === 'evaluated' && r.bestAttempt
      );
      const createdPendingCount = lessonRows.filter(
        (r) => r.testStatus === 'created_pending'
      ).length;
      const notCreatedPendingCount = lessonRows.filter(
        (r) => r.testStatus === 'not_created_pending'
      ).length;
      const totalPendingTestsCount =
        createdPendingCount + notCreatedPendingCount;
      const testsTakenCount = evaluatedRows.length;

      const mcqObtained = evaluatedRows.reduce(
        (acc, r) => acc + (r.bestAttempt?.mcqScore || 0),
        0
      );
      const writtenObtained = evaluatedRows.reduce(
        (acc, r) => acc + (r.bestAttempt?.writtenScore || 0),
        0
      );
      const totalMarksObtained = evaluatedRows.reduce(
        (acc, r) => acc + (r.bestAttempt?.totalScore || 0),
        0
      );
      const totalMaxMarks = testsTakenCount * 40;
      const subjectTestPct =
        totalMaxMarks > 0
          ? Math.round((totalMarksObtained / totalMaxMarks) * 100)
          : null;
      const subjectGrade =
        subjectTestPct !== null
          ? computeGradeFromPercentage(subjectTestPct)
          : 'Pending Tests';

      return {
        code: sub.code,
        name: sub.name,
        lessonRows,
        totalCount,
        completedCount,
        completionPct,
        testsTakenCount,
        createdPendingCount,
        notCreatedPendingCount,
        totalPendingTestsCount,
        mcqObtained,
        writtenObtained,
        totalMarksObtained,
        totalMaxMarks,
        subjectTestPct,
        subjectGrade,
      };
    });
  }, [
    activeStageMeta.stageCode,
    assessments,
    family,
    activeChild,
    completedChaptersMap,
    reportCardTests,
    reportCardAttempts,
  ]);

  const overallReportCardTotals = useMemo(() => {
    const totalChapters = stageSubjectsReportCard.reduce(
      (acc, s) => acc + s.totalCount,
      0
    );
    const totalCompletedChapters = stageSubjectsReportCard.reduce(
      (acc, s) => acc + s.completedCount,
      0
    );
    const chapterCompletionPct =
      totalChapters > 0
        ? Math.round((totalCompletedChapters / totalChapters) * 100)
        : 0;

    const totalTestsTaken = stageSubjectsReportCard.reduce(
      (acc, s) => acc + s.testsTakenCount,
      0
    );
    const totalCreatedPendingTests = stageSubjectsReportCard.reduce(
      (acc, s) => acc + s.createdPendingCount,
      0
    );
    const totalNotCreatedPendingTests = stageSubjectsReportCard.reduce(
      (acc, s) => acc + s.notCreatedPendingCount,
      0
    );
    const totalPendingTests =
      totalCreatedPendingTests + totalNotCreatedPendingTests;

    const totalMarksObtained = stageSubjectsReportCard.reduce(
      (acc, s) => acc + s.totalMarksObtained,
      0
    );
    const totalMaxMarks = stageSubjectsReportCard.reduce(
      (acc, s) => acc + s.totalMaxMarks,
      0
    );
    const overallTestPct =
      totalMaxMarks > 0
        ? Math.round((totalMarksObtained / totalMaxMarks) * 100)
        : null;
    const overallGrade =
      overallTestPct !== null
        ? computeGradeFromPercentage(overallTestPct)
        : 'No Tests Taken Yet';

    return {
      totalChapters,
      totalCompletedChapters,
      chapterCompletionPct,
      totalTestsTaken,
      totalCreatedPendingTests,
      totalNotCreatedPendingTests,
      totalPendingTests,
      totalMarksObtained,
      totalMaxMarks,
      overallTestPct,
      overallGrade,
    };
  }, [stageSubjectsReportCard]);

  const handleSelectWeekNumber = (weekNum: number) => {
    const clamped = Math.max(1, Math.min(targetSyllabusWeeks, Math.round(weekNum)));
    setActiveWeekNumber(clamped);
    saveChildActiveWeekNumber(activeChild.id, clamped);
  };

  const handleSelectTargetSyllabusWeeks = (weeks: number) => {
    const clamped = Math.max(8, Math.min(52, Math.round(weeks)));
    setTargetSyllabusWeeks(clamped);
    saveChildTargetSyllabusWeeks(activeChild.id, clamped);
    if (activeWeekNumber > clamped) {
      setActiveWeekNumber(clamped);
      saveChildActiveWeekNumber(activeChild.id, clamped);
    }
  };

  const validChildren = useMemo(
    () => childrenList.filter((c) => c.name && c.name.trim() !== ''),
    [childrenList]
  );

  const currentAssessmentBundle = useMemo(() => {
    const stored = assessments[activeChild.id];
    const baseQuizInput = normalizeQuizInputForChild(
      family,
      activeChild,
      stored?.quizInput || null
    );
    const quizInputWithWeek = {
      ...baseQuizInput,
      activeWeekNumber,
      targetSyllabusWeeks,
    };

    if (
      stored &&
      Array.isArray(stored.evaluation?.weeklyTimetable) &&
      stored.evaluation.weeklyTimetable.length >= 10
    ) {
      const childAge =
        stored.evaluation.childAgeYears ??
        inferChildAgeYears(
          activeChild.dateOfBirth,
          activeChild.currentClassLevel,
          activeChild.ageYears
        );
      const stageCode =
        stored.evaluation.obeStageCode ??
        resolveObeStageCode(childAge, activeChild.currentClassLevel);

      const { updatedSlots, syllabusProgress, weekendProjectSlotIds } = applyDynamicWeekProjectsToTimetable({
        slots: stored.evaluation.weeklyTimetable,
        stageCode,
        quizInput: quizInputWithWeek,
        weekNumber: activeWeekNumber,
        targetSyllabusWeeks,
        catalogOverride: subjectProjectsCatalog,
      });

      return {
        assessment: {
          ...stored,
          quizInput: quizInputWithWeek,
          evaluation: {
            ...stored.evaluation,
            weeklyTimetable: updatedSlots,
          },
        } as StoredAssessment,
        syllabusProgress,
        weekendProjectSlotIds,
      };
    }

    if (!activeChild.name || !activeChild.name.trim()) {
      return {
        assessment: stored || null,
        syllabusProgress: null,
        weekendProjectSlotIds: [] as string[],
      };
    }

    const evaluation = evaluateHomeschoolReadiness(
      quizInputWithWeek,
      activeChild.name,
      activeChild.dateOfBirth,
      activeChild.currentClassLevel
    );
    const { updatedSlots, syllabusProgress, weekendProjectSlotIds } = applyDynamicWeekProjectsToTimetable({
      slots: evaluation.weeklyTimetable,
      stageCode: evaluation.obeStageCode,
      quizInput: quizInputWithWeek,
      weekNumber: activeWeekNumber,
      targetSyllabusWeeks,
      catalogOverride: subjectProjectsCatalog,
    });

    return {
      assessment: {
        id: stored?.id || `tt-${activeChild.id}`,
        familyId: family.id,
        childId: activeChild.id,
        parentId: family.userId || activeChild.parentId,
        quizInput: quizInputWithWeek,
        evaluation: {
          ...evaluation,
          weeklyTimetable: updatedSlots,
        },
        createdAt: stored?.createdAt || new Date().toISOString(),
      } as StoredAssessment,
      syllabusProgress,
      weekendProjectSlotIds,
    };
  }, [
    assessments,
    activeChild,
    family,
    activeWeekNumber,
    targetSyllabusWeeks,
    subjectProjectsCatalog,
  ]);

  const currentAssessment = currentAssessmentBundle.assessment;
  const syllabusProgress = currentAssessmentBundle.syllabusProgress;

  /**
   * Weekend projects for the active week = exactly the Sat/Sun project sessions scheduled in the
   * timetable shown on the Timetable tab (same `currentAssessment` slots, same week). A project
   * scheduled in more than one session is listed once with all of its time windows.
   */
  const workshopWeekendProjectEntries = useMemo(
    () =>
      listScheduledWeekendProjects(
        currentAssessment?.evaluation?.weeklyTimetable || [],
        currentAssessmentBundle.weekendProjectSlotIds
      ),
    [currentAssessment, currentAssessmentBundle.weekendProjectSlotIds]
  );

  const activeKidSelectedSubjects = useMemo<string[]>(() => {
    const quizInput =
      currentAssessment?.quizInput ||
      normalizeQuizInputForChild(family, activeChild, null);
    const combined: string[] = [
      ...(quizInput?.parentA?.subjectsComfortable || []),
      ...(quizInput?.parentB?.enabled
        ? quizInput?.parentB?.subjectsComfortable || []
        : []),
      ...((quizInput?.helpers || []).flatMap(
        (h) => h.subjectsSupported || []
      )),
      ...(quizInput?.customSubjects || []),
    ];

    const seen = new Set<string>();
    const unique: string[] = [];
    for (const raw of combined) {
      const clean = String(raw || '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(clean);
      }
    }
    return unique;
  }, [currentAssessment, family, activeChild]);

  const childCoursesAndProjectsData = useMemo(() => {
    const childAge =
      currentAssessment?.evaluation?.childAgeYears ??
      inferChildAgeYears(
        activeChild.dateOfBirth,
        activeChild.currentClassLevel,
        activeChild.ageYears
      );
    const stageCode =
      currentAssessment?.evaluation?.obeStageCode ??
      activeStageMeta.stageCode;
    const timetableSlots =
      currentAssessment?.evaluation?.weeklyTimetable || [];

    // The child's selected subjects (catalog rows where available); stage defaults if none chosen.
    const selectedRows = selectedCourseRows(stageCode, currentAssessment?.quizInput, false);
    const baseStageSubjects =
      selectedRows ||
      STAGE_SUBJECT_CATALOG_META[stageCode] ||
      STAGE_SUBJECT_CATALOG_META.LEVEL_B;

    const customSubjectsRaw = Array.isArray(
      currentAssessment?.quizInput?.customSubjects
    )
      ? currentAssessment.quizInput.customSubjects.filter(
          (s) => s && s.trim() !== ''
        )
      : [];

    const stageProjectsPool = subjectProjectsCatalog.filter(
      (item) => item.stageCode === stageCode
    );

    const doesSlotMatchSubject = (
      slot: (typeof timetableSlots)[number],
      subCode: string,
      subName: string
    ): boolean => {
      if (slot.type === 'buffer' || slot.role === 'activity') return false;
      const slotCode = (slot.obeCode || '').trim().toUpperCase();
      const slotSubjectLower = (slot.subject || '').toLowerCase();
      const codeUpper = subCode.toUpperCase();

      const expandedCodes = codeUpper.includes('/')
        ? codeUpper.split('/').map((c) => c.trim())
        : [codeUpper];

      if (codeUpper.endsWith('145/A146') || codeUpper.endsWith('145/B146') || codeUpper.endsWith('145/C146')) {
        const prefix = codeUpper[0];
        expandedCodes.push(`${prefix}145`, `${prefix}146`, `${prefix}148`);
      }
      if (codeUpper.endsWith('147/A149') || codeUpper.endsWith('147/B149') || codeUpper.endsWith('147/C149')) {
        const prefix = codeUpper[0];
        expandedCodes.push(`${prefix}147`, `${prefix}149`);
      }

      if (slotCode && expandedCodes.some((c) => slotCode === c || slotCode.includes(c))) {
        return true;
      }
      if (expandedCodes.some((c) => c.length >= 3 && slotSubjectLower.includes(c.toLowerCase()))) {
        return true;
      }

      const nameLower = subName.toLowerCase();
      if (nameLower.includes('math') && slotSubjectLower.includes('math')) return true;
      if (
        (nameLower.includes('evs') || nameLower.includes('environmental')) &&
        (slotSubjectLower.includes('evs') || slotSubjectLower.includes('environmental'))
      )
        return true;
      if (
        nameLower.includes('science') &&
        !nameLower.includes('social') &&
        !nameLower.includes('home') &&
        slotSubjectLower.includes('science') &&
        !slotSubjectLower.includes('social')
      )
        return true;
      if (nameLower.includes('social') && slotSubjectLower.includes('social')) return true;
      if (nameLower.includes('english') && slotSubjectLower.includes('english')) return true;
      if (
        (nameLower.includes('computer') || nameLower.includes('data entry')) &&
        (slotSubjectLower.includes('computer') || slotSubjectLower.includes('data entry'))
      )
        return true;
      if (
        (nameLower.includes('veda') || nameLower.includes('vijnana') || nameLower.includes('sanskrit')) &&
        (slotSubjectLower.includes('veda') ||
          slotSubjectLower.includes('vijnana') ||
          slotSubjectLower.includes('sanskrit'))
      )
        return true;
      if (
        (nameLower.includes('yoga') || nameLower.includes('vocational')) &&
        (slotSubjectLower.includes('yoga') || slotSubjectLower.includes('vocational'))
      )
        return true;
      if (
        (nameLower.includes('economics') || nameLower.includes('business')) &&
        (slotSubjectLower.includes('economics') || slotSubjectLower.includes('business'))
      )
        return true;
      if (
        (nameLower.includes('painting') || nameLower.includes('darshan')) &&
        (slotSubjectLower.includes('painting') ||
          slotSubjectLower.includes('darshan') ||
          slotSubjectLower.includes('culture'))
      )
        return true;

      return false;
    };

    const getProjectsForSubject = (
      subCode: string,
      subName: string
    ): NiosSubjectProjectItem[] => {
      const codeUpper = subCode.toUpperCase();
      const directMatches = stageProjectsPool.filter(
        (p) => p.subjectCode.toUpperCase() === codeUpper
      );
      if (directMatches.length > 0) {
        return directMatches;
      }

      // Handle composite IKT (145/146/148) & Yoga/Vocational (147/149) codes
      if (codeUpper.includes('145') || codeUpper.includes('146')) {
        const prefix = codeUpper[0];
        const iktPool = stageProjectsPool.filter(
          (p) =>
            p.subjectCode.toUpperCase() === `${prefix}145` &&
            (p.lessonTitle.includes('145') ||
              p.lessonTitle.includes('146') ||
              p.lessonTitle.includes('148') ||
              p.projectTitle.includes('Vijnana') ||
              p.projectTitle.includes('Sanskrit') ||
              p.projectTitle.includes('Veda'))
        );
        if (iktPool.length > 0) return iktPool;
      }

      if (codeUpper.includes('147') || codeUpper.includes('149')) {
        const prefix = codeUpper[0];
        const vocPool = stageProjectsPool.filter(
          (p) =>
            p.subjectCode.toUpperCase() === `${prefix}145` &&
            (p.lessonTitle.includes('147') ||
              p.lessonTitle.includes('149') ||
              p.projectTitle.includes('Yoga') ||
              p.projectTitle.includes('Vocational') ||
              p.projectTitle.includes('Craft'))
        );
        if (vocPool.length > 0) return vocPool;
      }

      if (codeUpper === 'NIOS 214/215') {
        return [
          {
            id: 'proj-214-w1',
            stageCode: 'SECONDARY_10',
            subjectCode: 'NIOS 214/215',
            subjectName: subName,
            weekNumber: 1,
            lessonNumber: 1,
            lessonTitle: 'Module 1–2: Household Budget Survey, Market Supply & Banking (RBI)',
            projectTitle: 'NIOS 214/215 Economics (TMA 1): Monthly Family Expense & Local Retail Price Index Audit',
            projectNotes: 'Aligned to NIOS Secondary 214/215 TMA: Track 15 essential household commodities across local markets and chart price elasticity.',
            pdfUrl: NIOS_SUBJECT_PDF_URLS['NIOS 214/215'],
          },
        ];
      }

      if (codeUpper === 'NIOS 223/225') {
        return [
          {
            id: 'proj-225-w1',
            stageCode: 'SECONDARY_10',
            subjectCode: 'NIOS 223/225',
            subjectName: subName,
            weekNumber: 1,
            lessonNumber: 1,
            lessonTitle: 'Unit 1–4: Indian Folk Art Portfolio, Still-Life Shading & Cultural Heritage',
            projectTitle: 'NIOS 223/225 Art & Heritage (Practical): Warli/Madhubani Canvas & Still-Life Folio',
            projectNotes: 'Aligned to NIOS Secondary 225 70-Mark Practical Portfolio: Complete 5 graded sheets covering colour theory, nature study, and Indian folk motifs.',
            pdfUrl: NIOS_SUBJECT_PDF_URLS['NIOS 223/225'],
          },
        ];
      }

      // Custom subjects have no catalog projects; their scheduled weekend projects are added
      // below straight from the timetable so the wording matches it exactly.
      return [];
    };

    const allSubjectsMeta = [
      ...baseStageSubjects,
      ...customSubjectsRaw.map((customName, idx) => ({
        code: `CUSTOM-${idx + 1}`,
        name: customName.trim(),
      })),
    ];

    const subjectRows = allSubjectsMeta.map((sub) => {
      const lessons =
        NIOS_SUBJECT_SYLLABUS_LESSONS[sub.code] ||
        (sub.code === 'NIOS 214/215'
          ? NIOS_SUBJECT_SYLLABUS_LESSONS['NIOS 215/223']
          : sub.code === 'NIOS 223/225'
          ? NIOS_SUBJECT_SYLLABUS_LESSONS['NIOS 225']
          : []) ||
        [];

      const matchingSlots = timetableSlots.filter((slot) =>
        doesSlotMatchSubject(slot, sub.code, sub.name)
      );

      const weekdaySlots = matchingSlots.filter(
        (s) => s.day !== 'Sat' && s.day !== 'Sun'
      );
      const weekendSlots = matchingSlots.filter(
        (s) => s.day === 'Sat' || s.day === 'Sun'
      );

      const totalMinutesPerWeek = matchingSlots.reduce(
        (sum, s) => sum + (s.durationMinutes || 0),
        0
      );
      const weeklyHours = Number((totalMinutesPerWeek / 60).toFixed(1));

      const scheduledDays = Array.from(
        new Set(matchingSlots.map((s) => s.day))
      );

      const slotWindowsSummary = matchingSlots
        .slice(0, 4)
        .map((s) => `${s.day} ${s.start || s.startTime}–${s.end || s.endTime}`)
        .join(', ');

      const mentorsList = Array.from(
        new Set(
          matchingSlots
            .map((s) => s.ledBy || s.mentorLabel)
            .filter((m): m is string => Boolean(m && m.trim()))
        )
      );

      const activeWeekTopic =
        weekdaySlots.find((s) => s.lessonTitle)?.lessonTitle ||
        matchingSlots.find((s) => s.lessonTitle)?.lessonTitle ||
        lessons[
          Math.min(
            Math.max(0, lessons.length - 1),
            Math.floor(
              ((activeWeekNumber - 1) / Math.max(1, targetSyllabusWeeks)) *
                Math.max(1, lessons.length)
            )
          )
        ] ||
        `${sub.name} — Week ${activeWeekNumber} Guided Study`;

      const pdfKey =
        NIOS_SUBJECT_PDF_URLS[sub.code]
          ? sub.code
          : sub.code.includes('/')
          ? sub.code.split('/')[0]
          : sub.code;
      const pdfUrl =
        NIOS_SUBJECT_PDF_URLS[pdfKey] ||
        matchingSlots.find((s) => s.pdfUrl)?.pdfUrl;

      const projects = getProjectsForSubject(sub.code, sub.name);

      return {
        code: sub.code,
        name: sub.name,
        totalLessonsCount: lessons.length || 12,
        lessons,
        weeklyHours,
        sessionsCount: matchingSlots.length,
        weekdaySessionsCount: weekdaySlots.length,
        weekendSessionsCount: weekendSlots.length,
        scheduledDays,
        slotWindowsSummary:
          slotWindowsSummary || 'Rotated across weekly timetable blocks',
        mentorsList:
          mentorsList.length > 0
            ? mentorsList
            : ['Parent / Self-Study Rotation'],
        activeWeekTopic,
        pdfUrl,
        projects,
      };
    });

    // The weekend projects actually placed in this week's timetable (same source as the
    // Timetable tab and the Projects tab), keyed by their exact title.
    const scheduledWeekendEntries = listScheduledWeekendProjects(
      timetableSlots,
      currentAssessmentBundle.weekendProjectSlotIds
    );
    const titleKey = (title: string) => title.trim().toLowerCase();
    const scheduledByTitle = new Map(scheduledWeekendEntries.map((e) => [titleKey(e.title), e]));
    const scheduleLabel = (e: (typeof scheduledWeekendEntries)[number]) =>
      e.ledBy ? `${e.windowLabel} (${e.ledBy})` : e.windowLabel;

    const catalogProjectRows = subjectRows.flatMap((sub) =>
      sub.projects.map((proj, pIdx) => {
        // Scheduled only if this exact project is in a Sat/Sun slot of the active week.
        const scheduled = scheduledByTitle.get(titleKey(proj.projectTitle));
        return {
          ...proj,
          displaySubjectCode: sub.code,
          displaySubjectName: sub.name,
          projectCycleIndex: pIdx + 1,
          totalProjectsForSubject: sub.projects.length,
          scheduledWeekendSlot: scheduled ? scheduleLabel(scheduled) : null,
          subjectMentors: sub.mentorsList.join(', '),
        };
      })
    );

    // Scheduled weekend projects without a catalog row (custom subjects): list them as scheduled,
    // using the timetable's own title and notes.
    const listedTitles = new Set(catalogProjectRows.map((r) => titleKey(r.projectTitle)));
    const timetableOnlyRows = scheduledWeekendEntries
      .filter((e) => !listedTitles.has(titleKey(e.title)))
      .map((e, idx) => {
        const customName = e.title.replace(/\s*\((?:Week|Weekend)[^)]*\).*$/, '').trim();
        const sub =
          allSubjectsMeta.find((m) => e.subjectCode && m.code.toUpperCase() === e.subjectCode.toUpperCase()) ||
          allSubjectsMeta.find((m) => m.name.toLowerCase() === customName.toLowerCase());
        const subjectRow = subjectRows.find((r) => r.code === sub?.code);
        const lessonNo = Number((e.title.match(/\b(?:Lesson|Mod)\s+(\d+)/) || [])[1] || 1);
        const row: NiosSubjectProjectItem = {
          id: `scheduled-${idx}-${titleKey(e.title).slice(0, 24)}`,
          stageCode,
          subjectCode: e.subjectCode || sub?.code || 'CUSTOM',
          subjectName: sub?.name || customName,
          weekNumber: activeWeekNumber,
          lessonNumber: lessonNo,
          lessonTitle: e.lessonTitle || '',
          projectTitle: e.title,
          projectNotes: e.notes || '',
          pdfUrl: e.pdfUrl || '',
        };
        return {
          ...row,
          displaySubjectCode: sub?.code || row.subjectCode,
          displaySubjectName: sub?.name || customName,
          projectCycleIndex: 1,
          totalProjectsForSubject: 1,
          scheduledWeekendSlot: scheduleLabel(e),
          subjectMentors: subjectRow?.mentorsList.join(', ') || e.ledBy || '',
        };
      });

    const allProjectRows = [...catalogProjectRows, ...timetableOnlyRows];

    const formalEquivalentMap: Record<string, string> = {
      LEVEL_A: 'Classes I–III Equivalent (Ages 5–7)',
      LEVEL_B: 'Classes IV–V Equivalent (Ages 8–10)',
      LEVEL_C: 'Classes VI–VIII Equivalent (Ages 11–13)',
      SECONDARY_10: 'Class IX–X Board Track (Ages 14–16)',
    };

    return {
      childAge,
      stageCode,
      stageLabel: activeStageMeta.stageLabel,
      formalEquivalent:
        formalEquivalentMap[stageCode] || activeStageMeta.stageLabel,
      subjectRows,
      allProjectRows,
    };
  }, [
    currentAssessment,
    activeChild,
    activeStageMeta,
    subjectProjectsCatalog,
    activeWeekNumber,
    targetSyllabusWeeks,
    currentAssessmentBundle.weekendProjectSlotIds,
  ]);

  // Lesson explainer videos (English, Bunny Stream) for the child's NIOS level, keyed "A104:1".
  const [lessonVideos, setLessonVideos] = useState<LessonVideo[]>([]);
  const [playingLessonVideo, setPlayingLessonVideo] = useState<{ video: LessonVideo; contextLabel: string } | null>(null);
  const closeLessonVideo = useCallback(() => setPlayingLessonVideo(null), []);
  const lessonVideoStage = childCoursesAndProjectsData.stageCode as LessonVideoStage;
  useEffect(() => {
    let cancelled = false;
    fetchLessonVideos(lessonVideoStage, 'en').then((videos) => {
      if (!cancelled) setLessonVideos(videos);
    });
    return () => {
      cancelled = true;
    };
  }, [lessonVideoStage]);
  const kidLessonVideoByKey = useMemo(() => {
    const map = new Map<string, LessonVideo>();
    for (const v of lessonVideos) if (v.audience === 'kid') map.set(`${v.subjectCode}:${v.lessonNumber}`, v);
    return map;
  }, [lessonVideos]);
  const parentLessonVideoByKey = useMemo(() => {
    const map = new Map<string, LessonVideo>();
    for (const v of lessonVideos) if (v.audience === 'parent') map.set(`${v.subjectCode}:${v.lessonNumber}`, v);
    return map;
  }, [lessonVideos]);

  const navItems: { id: DashboardTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'timetable',
      label: t.dashboard.tabs.timetable,
      icon: <Calendar className="w-4 h-4" />,
    },
    {
      id: 'tests',
      label: 'Subject & Lesson Tests',
      icon: <FileText className="w-4 h-4" />,
    },
    {
      id: 'courses',
      label: t.dashboard.tabs.courses,
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'community',
      label: t.dashboard.tabs.community,
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'exchange',
      label: t.dashboard.tabs.exchange,
      icon: <Repeat className="w-4 h-4" />,
    },
    {
      id: 'workshops',
      label: t.dashboard.tabs.workshops,
      icon: <Compass className="w-4 h-4" />,
    },
    {
      id: 'activities',
      label: t.dashboard.tabs.activities,
      icon: <LayoutGrid className="w-4 h-4" />,
    },
    {
      id: 'tutors',
      label: t.dashboard.tabs.tutors,
      icon: <GraduationCap className="w-4 h-4" />,
    },
    {
      id: 'progress',
      label: t.dashboard.tabs.progress,
      icon: <FolderCheck className="w-4 h-4" />,
    },
  ];

  return (
    <div className="gs-clay min-h-screen bg-[var(--bg-canvas)] pb-24 lg:pb-14">
      {/* Top Family Context Strip */}
      <div className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              {t.dashboard.welcomePrefix} · {family.email} · NIOS Board Only
            </p>
            <h1 className="font-display text-2xl font-bold text-[var(--text-main)] mt-0.5">
              {activeChild.name || 'Your Child'}’s Academic Workspace
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 font-mono tabular-nums">
              {activeChild.currentClassLevel} · DOB: {formatDisplayDate(activeChild.dateOfBirth)}
            </p>
          </div>

          {/* Child Sub-Profile Switcher & Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {validChildren.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectChild(c)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                  c.id === activeChild.id
                    ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] shadow-xs'
                    : 'gs-btn-outline'
                }`}
              >
                {c.name}
              </button>
            ))}

            <button
              type="button"
              onClick={onAddAnotherChild}
              className="gs-btn-outline min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>+ Child</span>
            </button>

            <button
              type="button"
              onClick={() => onRunQuizForChild(activeChild)}
              className="gs-btn-outline min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
              <span>Recalibrate Schedule</span>
            </button>

            <CircleNotificationBell
              onOpen={(n) => {
                setCommunityTarget({ circleId: n.circleId, tab: n.linkTab, nonce: Date.now() });
                setActiveTab('community');
              }}
            />
          </div>
        </div>
      </div>

      {/* Admin Notifications Inbox */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
        <AdminNotificationsBanner
          role="parent"
          entityId={family.userId || family.id}
          secondaryId={family.id}
        />
      </div>

      {/* Main Layout: Desktop Left Sidebar + Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Desktop Navigation Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 space-y-5">
          <nav
            aria-label="Family Dashboard Modules"
            className="gs-card rounded-2xl p-3 space-y-1"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                  }}
                  className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                      : 'text-[var(--text-main)] hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                  {item.id === 'timetable' && currentAssessment && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        isActive ? 'text-white/90' : 'text-[var(--accent-teal)]'
                      }`}
                    >
                      {currentAssessment.evaluation.readinessScore}/100
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* 60-Second Executive Readiness Audit Card in Sidebar */}
          {currentAssessment && (
            <div className="gs-card rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-1">
                <span>Readiness Score</span>
                <Award className="w-4 h-4 text-[var(--accent-amber)]" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono tabular-nums text-3xl font-bold text-[var(--accent-teal)]">
                  {currentAssessment.evaluation.readinessScore}
                </span>
                <span className="text-xs text-[var(--text-muted)] font-mono">/ 100</span>
              </div>
              <p className="text-xs font-semibold text-[var(--text-main)] mt-2">
                {currentAssessment.evaluation.deliveryModelTitle}
              </p>

              <dl className="mt-4 pt-3 border-t border-[var(--border-subtle)] space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[var(--text-muted)]">Parent A Guided</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[var(--text-main)]">
                    {currentAssessment.evaluation.weeklyStats.parentAHours} hrs/wk
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-muted)]">Parent B Guided</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[var(--text-main)]">
                    {currentAssessment.evaluation.weeklyStats.parentBHours} hrs/wk
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-muted)]">Helpers & Tutors</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[var(--accent-amber)]">
                    {currentAssessment.evaluation.weeklyStats.helperHours} hrs/wk
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-muted)]">Self / Kids</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[var(--text-main)]">
                    {currentAssessment.evaluation.weeklyStats.selfStudyHours} hrs/wk
                  </dd>
                </div>
                <div className="flex justify-between pt-1 border-t border-[var(--border-subtle)]">
                  <dt className="font-semibold text-[var(--text-main)]">Total Academic</dt>
                  <dd className="font-mono tabular-nums font-bold text-[var(--accent-teal)]">
                    {currentAssessment.evaluation.weeklyStats.totalLearningHours} hrs/wk
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </aside>

        {/* Main Tab Content Area */}
        <main className="lg:col-span-9 space-y-6">
          {activeTab === 'timetable' ? (
            <div className="gs-card rounded-2xl p-6 sm:p-8">
              {currentAssessment ? (
                <>
                  {/* Top 4-Metric Quick Audit Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pb-6 mb-6 border-b border-[var(--border-subtle)]">
                    <div className="gs-subcard p-3.5 rounded-xl">
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">
                        Weekly Academic Load
                      </p>
                      <p className="font-mono tabular-nums text-xl font-bold text-[var(--accent-teal)] mt-0.5">
                        {currentAssessment.evaluation.weeklyStats.totalLearningHours} hrs
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Target: 14–16 hrs/wk
                      </p>
                    </div>

                    <div className="gs-subcard p-3.5 rounded-xl">
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">
                        Parent-Led Instruction
                      </p>
                      <p className="font-mono tabular-nums text-xl font-bold text-[var(--text-main)] mt-0.5">
                        {(
                          currentAssessment.evaluation.weeklyStats.parentAHours +
                          currentAssessment.evaluation.weeklyStats.parentBHours
                        ).toFixed(1)}{' '}
                        hrs
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Combined A + B shifts
                      </p>
                    </div>

                    <div className="gs-subcard p-3.5 rounded-xl">
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">
                        Helper / Tutor Support
                      </p>
                      <p className="font-mono tabular-nums text-xl font-bold text-[var(--accent-amber)] mt-0.5">
                        {currentAssessment.evaluation.weeklyStats.helperHours} hrs
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Grandparent & mentors
                      </p>
                    </div>

                    <div className="gs-subcard p-3.5 rounded-xl">
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">
                        Target NIOS Exam
                      </p>
                      <p className="font-mono tabular-nums text-xl font-bold text-[var(--text-main)] mt-0.5">
                        {currentAssessment.quizInput.targetNiosYear}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Secondary Certification
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                    <div>
                      <p className="text-xs font-semibold text-[var(--accent-teal)] mb-1">
                        This week's NIOS schedule
                      </p>
                      <h2 className="font-display text-2xl font-bold text-[var(--text-main)]">
                        {activeChild.name}’s Weekly Timetable
                      </h2>
                      <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                        {currentAssessment.evaluation.deliveryModelTitle} · Switch between list view, board and day cards below
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={onViewResultReport}
                        className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Readiness Report ({currentAssessment.evaluation.readinessScore}/100)
                      </button>
                    </div>
                  </div>

                  {/* Multi-Week Full-Syllabus Pacing & Progressive Lesson Rotation Control */}
                  <div className="gs-subcard p-4 sm:p-5 rounded-xl mb-6 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 pb-3.5 border-b border-[var(--border-subtle)]">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                            Full-Syllabus Multi-Week Pacing · Week {activeWeekNumber} of {targetSyllabusWeeks}
                          </p>
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[var(--accent-teal)]/10 text-[var(--accent-teal)] font-mono text-[11px] font-bold">
                            ★ Ideal Recommended: {activeStageMeta.idealWeeks} Weeks ({activeStageMeta.totalLessonsCount} Lessons)
                          </span>
                        </div>
                      </div>

                      {/* Parent Target Syllabus Duration Selector */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <span className="text-[11px] font-semibold text-[var(--text-muted)] mr-1">
                          Target Weeks:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSelectTargetSyllabusWeeks(activeStageMeta.fastTrackWeeks)}
                          className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-all cursor-pointer ${
                            targetSyllabusWeeks === activeStageMeta.fastTrackWeeks
                              ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                          }`}
                        >
                          Fast ({activeStageMeta.fastTrackWeeks}w)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectTargetSyllabusWeeks(activeStageMeta.idealWeeks)}
                          className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-all cursor-pointer ${
                            targetSyllabusWeeks === activeStageMeta.idealWeeks
                              ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                          }`}
                        >
                          ★ Ideal ({activeStageMeta.idealWeeks}w)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectTargetSyllabusWeeks(activeStageMeta.relaxedWeeks)}
                          className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-all cursor-pointer ${
                            targetSyllabusWeeks === activeStageMeta.relaxedWeeks
                              ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                          }`}
                        >
                          Relaxed ({activeStageMeta.relaxedWeeks}w)
                        </button>
                        <div className="inline-flex items-center gap-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-2 py-0.5">
                          <label
                            htmlFor="dashboard-target-weeks-input"
                            className="text-[10px] font-mono text-[var(--text-muted)]"
                          >
                            Custom:
                          </label>
                          <input
                            id="dashboard-target-weeks-input"
                            type="number"
                            min={8}
                            max={52}
                            value={targetSyllabusWeeks}
                            onChange={(e) => {
                              const parsed = parseInt(e.target.value, 10);
                              if (!Number.isNaN(parsed)) {
                                handleSelectTargetSyllabusWeeks(parsed);
                              }
                            }}
                            className="w-12 text-center font-mono text-xs font-bold text-[var(--accent-teal)] bg-transparent focus:outline-none"
                          />
                          <span className="text-[10px] font-mono text-[var(--text-muted)]">wks</span>
                        </div>
                      </div>
                    </div>

                    {/* Syllabus Completion Progress Bar + Week 1..N Navigator */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      {syllabusProgress && (
                        <div className="flex-1 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className="font-semibold text-[var(--text-main)]">
                              Cumulative Syllabus Completion by Week {activeWeekNumber}:{' '}
                              <span className="text-[var(--accent-teal)] font-bold">
                                {syllabusProgress.completionPercentage}%
                              </span>
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {syllabusProgress.completedLessonsCount} / {syllabusProgress.totalLessonsCount} NIOS Lessons Covered
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--accent-teal)] transition-all duration-300"
                              style={{ width: `${syllabusProgress.completionPercentage}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={activeWeekNumber <= 1}
                          onClick={() => handleSelectWeekNumber(activeWeekNumber - 1)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)] disabled:opacity-40 cursor-pointer"
                        >
                          ◀ Prev
                        </button>
                        <select
                          aria-label="Select Active Syllabus Week"
                          value={activeWeekNumber}
                          onChange={(e) =>
                            handleSelectWeekNumber(parseInt(e.target.value, 10) || 1)
                          }
                          className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-[var(--accent-teal)] text-white border border-[var(--accent-teal)] cursor-pointer"
                        >
                          {Array.from({ length: targetSyllabusWeeks }, (_, idx) => idx + 1).map(
                            (wk) => (
                              <option
                                key={wk}
                                value={wk}
                                className="bg-[var(--bg-surface)] text-[var(--text-main)]"
                              >
                                Week {wk} of {targetSyllabusWeeks} (
                                {Math.min(100, Math.round((wk / targetSyllabusWeeks) * 100))}%)
                              </option>
                            )
                          )}
                        </select>
                        <button
                          type="button"
                          disabled={activeWeekNumber >= targetSyllabusWeeks}
                          onClick={() => handleSelectWeekNumber(activeWeekNumber + 1)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)] disabled:opacity-40 cursor-pointer"
                        >
                          Next ▶
                        </button>
                      </div>
                    </div>
                  </div>

                  <TimetableGrid
                    key={`${activeChild.id}-wk-${activeWeekNumber}-of-${targetSyllabusWeeks}`}
                    slots={currentAssessment.evaluation.weeklyTimetable}
                    childName={activeChild.name}
                    oneLineSummary={currentAssessment.evaluation.oneLineSummary}
                    quizInput={currentAssessment.quizInput}
                    childAgeYears={currentAssessment.evaluation.childAgeYears}
                    hideExportAndAudit={true}
                    onSlotsChange={(updated) => {
                      saveUpdatedTimetableBlocks(family, activeChild, updated);
                    }}
                  />
                </>
              ) : (
                <div className="py-12 px-6 text-center max-w-lg mx-auto">
                  <Calendar className="w-10 h-10 text-[var(--accent-teal)] mx-auto mb-3" />
                  <h2 className="font-display text-xl font-bold text-[var(--text-main)] mb-2">
                    No Weekly Timetable Generated for {activeChild.name} Yet
                  </h2>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-6">
                    Complete the 10-question family work & schedule check for{' '}
                    {activeChild.name} to generate their personalised NIOS weekly timetable and readiness report.
                  </p>
                  <button
                    type="button"
                    onClick={() => onRunQuizForChild(activeChild)}
                    className="gs-btn-primary min-h-[48px] px-6 py-3 rounded-xl font-semibold text-sm cursor-pointer"
                  >
                    Take the 10-Minute Check for {activeChild.name}
                  </button>
                </div>
              )}
            </div>
          ) : activeTab === 'tests' ? (
            <LessonTestsWorkspace
              key={`${activeChild.id}::${activeStageMeta.stageCode}`}
              kidId={activeChild.id}
              kidName={activeChild.name || 'Your Child'}
              parentId={family.userId || family.ownerId}
              initialStageCode={activeStageMeta.stageCode}
              selectedSubjects={activeKidSelectedSubjects}
              customSubjects={currentAssessment?.quizInput?.customSubjects || []}
              hasMultipleChildren={validChildren.length > 1}
            />
          ) : activeTab === 'progress' ? (
            /* ================================================================
               PROGRESS SECTION: Subject-Wise & Lesson-Wise Academic Report Card
               (Displays read-only lesson completion from `public.kid_lesson_progress`
                updated via Subject & Lesson Tests + full test report card & pending tests)
               ================================================================ */
            <div className="space-y-6">
              {/* Top Executive Report Card Banner */}
              <div className="gs-card rounded-2xl p-6 sm:p-8">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
                  <div>
                    <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                      Report card · updates automatically
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
                      {activeChild.name}’s Subject &amp; Lesson Report Card (
                      {stripSubjectCodes(activeStageMeta.stageLabel)})
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-3xl">
                      Lesson completion statuses below are updated directly when
                      marked complete in the{' '}
                      <strong>Subject &amp; Lesson Tests</strong> section. Review
                      completed lessons, pending tests to take, and evaluated
                      marks (20 MCQs + 10 Written = 40 Marks per lesson) like a
                      report card.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('tests')}
                    className="gs-btn-primary min-h-[42px] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    <span>
                      Update Lesson Completion / Take Tests →
                    </span>
                  </button>
                </div>

                {/* 4 Executive Report Card KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6">
                  {/* Card 1: Lessons Completed (from Subject & Lesson Tests) */}
                  <div className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)]">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                      Lessons Marked Complete
                    </p>
                    <p className="font-mono tabular-nums text-2xl font-bold text-[var(--accent-teal)] mt-1">
                      {overallReportCardTotals.totalCompletedChapters} /{' '}
                      {overallReportCardTotals.totalChapters}
                    </p>
                    <div className="w-full h-2 rounded-full bg-[var(--bg-canvas)] overflow-hidden mt-2 border border-[var(--border-subtle)]">
                      <div
                        className="h-full bg-[var(--accent-teal)]"
                        style={{
                          width: `${overallReportCardTotals.chapterCompletionPct}%`,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
                      {overallReportCardTotals.chapterCompletionPct}% Syllabus
                      Completed
                    </p>
                  </div>

                  {/* Card 2: Tests Taken & Evaluated */}
                  <div className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)]">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                      Lesson Tests Completed
                    </p>
                    <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
                      {overallReportCardTotals.totalTestsTaken} /{' '}
                      {overallReportCardTotals.totalChapters}
                    </p>
                    <p className="text-xs text-[var(--text-main)] font-semibold mt-1.5">
                      {reportCardAttempts.length} Total Evaluated Attempt(s)
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Across {stageSubjectsReportCard.length} NIOS Subjects
                    </p>
                  </div>

                  {/* Card 3: Tests Pending to Take */}
                  <div className="gs-subcard rounded-xl p-4 border border-amber-300/80 bg-amber-50/40">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-amber-900 font-semibold">
                      Tests Pending to Take
                    </p>
                    <p className="font-mono tabular-nums text-2xl font-bold text-[var(--accent-amber)] mt-1">
                      {overallReportCardTotals.totalPendingTests} Pending
                    </p>
                    <p className="text-xs text-[var(--text-main)] font-semibold mt-1.5">
                      {overallReportCardTotals.totalCreatedPendingTests} Created
                      &amp; Ready to Take
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {overallReportCardTotals.totalNotCreatedPendingTests}{' '}
                      Lessons Awaiting Test Creation
                    </p>
                  </div>

                  {/* Card 4: Cumulative Report Card Score & Grade */}
                  <div className="gs-subcard rounded-xl p-4 border border-[var(--accent-teal)]/35">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                      Cumulative Report Card Score
                    </p>
                    <p className="font-mono tabular-nums text-2xl font-bold text-[var(--accent-teal)] mt-1">
                      {overallReportCardTotals.totalMaxMarks > 0
                        ? `${overallReportCardTotals.totalMarksObtained} / ${overallReportCardTotals.totalMaxMarks}`
                        : '— / —'}
                    </p>
                    <p className="text-xs font-bold text-[var(--accent-amber)] mt-1.5">
                      {overallReportCardTotals.overallTestPct !== null
                        ? `${overallReportCardTotals.overallTestPct}% · ${overallReportCardTotals.overallGrade}`
                        : overallReportCardTotals.overallGrade}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Based on best attempt per lesson
                    </p>
                  </div>
                </div>

                {/* Subject-Wise Consolidated Report Card Summary Table */}
                <div className="mt-7 pt-6 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div>
                      <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)]">
                        Consolidated Subject-Wise Report Card Summary
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        Click any subject row below to filter the detailed
                        lesson-by-lesson report card table.
                      </p>
                    </div>
                    {progressSubjectFilter !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setProgressSubjectFilter('ALL')}
                        className="text-xs font-mono font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                      >
                        Show All Subjects ({stageSubjectsReportCard.length})
                      </button>
                    )}
                  </div>

                  <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                            <th className="py-3 px-4">Subject</th>
                            <th className="py-3 px-4">Lessons Completed</th>
                            <th className="py-3 px-4">Tests Taken</th>
                            <th className="py-3 px-4">Tests Pending to Take</th>
                            <th className="py-3 px-4">MCQ / Written</th>
                            <th className="py-3 px-4">Total Marks &amp; %</th>
                            <th className="py-3 px-4">Subject Grade</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                          {stageSubjectsReportCard.map((sub) => {
                            const isSelected =
                              progressSubjectFilter === sub.code;
                            return (
                              <tr
                                key={sub.code}
                                onClick={() =>
                                  setProgressSubjectFilter(
                                    isSelected ? 'ALL' : sub.code
                                  )
                                }
                                className={`cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-[var(--accent-teal-soft)] font-semibold'
                                    : 'hover:bg-[var(--bg-canvas)]/70'
                                }`}
                              >
                                <td className="py-3.5 px-4">
                                  <span className="block"><SubjectCodeChip code={sub.code} /></span>
                                  <span className="font-semibold text-[var(--text-main)]">
                                    {displaySubjectName(sub.name)}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 font-mono tabular-nums">
                                  <span className="font-bold text-[var(--text-main)]">
                                    {sub.completedCount} / {sub.totalCount}
                                  </span>{' '}
                                  <span className="text-xs text-[var(--text-muted)]">
                                    ({sub.completionPct}%)
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 font-mono tabular-nums">
                                  <span className="font-bold text-emerald-700">
                                    {sub.testsTakenCount} / {sub.totalCount}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 font-mono text-xs">
                                  <span className="font-bold text-[var(--accent-amber)]">
                                    {sub.totalPendingTestsCount} Pending
                                  </span>
                                  <span className="block text-[11px] text-[var(--text-muted)]">
                                    {sub.createdPendingCount} created ·{' '}
                                    {sub.notCreatedPendingCount} not created
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 font-mono tabular-nums text-xs">
                                  {sub.testsTakenCount > 0 ? (
                                    <>
                                      <span>
                                        MCQ: {sub.mcqObtained}/
                                        {sub.testsTakenCount * 20}
                                      </span>
                                      <span className="block text-[var(--text-muted)]">
                                        Written: {sub.writtenObtained}/
                                        {sub.testsTakenCount * 20}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-[var(--text-muted)]">
                                      —
                                    </span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 font-mono tabular-nums">
                                  {sub.testsTakenCount > 0 ? (
                                    <>
                                      <span className="font-bold text-[var(--accent-teal)]">
                                        {sub.totalMarksObtained} /{' '}
                                        {sub.totalMaxMarks}
                                      </span>
                                      <span className="block text-xs text-[var(--text-muted)]">
                                        {sub.subjectTestPct}%
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-[var(--text-muted)]">
                                      Not Attempted
                                    </span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span
                                    className={`inline-block px-2.5 py-0.5 rounded-md font-mono text-xs font-bold ${
                                      sub.subjectTestPct !== null
                                        ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]'
                                        : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border border-[var(--border-subtle)]'
                                    }`}
                                  >
                                    {sub.subjectGrade}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Filter Controls: Subject Filter + Report Card Row Filter */}
                <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  {/* Subject Filter Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                    <span className="px-2 py-1 text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--accent-teal)]">
                      Subject:
                    </span>
                    <button
                      type="button"
                      onClick={() => setProgressSubjectFilter('ALL')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        progressSubjectFilter === 'ALL'
                          ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      All Subjects
                    </button>
                    {stageSubjectsReportCard.map((sub) => (
                      <button
                        key={sub.code}
                        type="button"
                        onClick={() => setProgressSubjectFilter(sub.code)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          progressSubjectFilter === sub.code
                            ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        {displaySubjectName(sub.name)}
                      </button>
                    ))}
                  </div>

                  {/* Report Card Status Filter */}
                  <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] shrink-0">
                    {(
                      [
                        { id: 'ALL', label: 'All Lessons' },
                        {
                          id: 'COMPLETED_LESSONS',
                          label: 'Completed Lessons',
                        },
                        {
                          id: 'TESTS_EVALUATED',
                          label: 'Tests Taken (Evaluated)',
                        },
                        {
                          id: 'TESTS_PENDING',
                          label: 'Tests Pending to Take',
                        },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setProgressStatusFilter(st.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          progressStatusFilter === st.id
                            ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Per-Subject Detailed Lesson-Wise Report Card Tables (Read-Only Statuses + Marks Breakdown) */}
              {stageSubjectsReportCard
                .filter((sub) =>
                  progressSubjectFilter === 'ALL'
                    ? true
                    : sub.code === progressSubjectFilter
                )
                .map((sub) => {
                  const filteredRows = sub.lessonRows.filter((row) => {
                    if (progressStatusFilter === 'COMPLETED_LESSONS') {
                      return row.isLessonCompleted;
                    }
                    if (progressStatusFilter === 'TESTS_EVALUATED') {
                      return row.testStatus === 'evaluated';
                    }
                    if (progressStatusFilter === 'TESTS_PENDING') {
                      return row.testStatus !== 'evaluated';
                    }
                    return true;
                  });

                  return (
                    <div
                      key={sub.code}
                      className="gs-card rounded-2xl p-6 space-y-4"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--accent-teal)] font-semibold">
                            <span>Subject Report Card</span>
                            <span>·</span>
                            <span>
                              {sub.completedCount}/{sub.totalCount} Lessons
                              Completed
                            </span>
                            <span>·</span>
                            <span className="text-emerald-700">
                              {sub.testsTakenCount} Tests Taken
                            </span>
                            <span>·</span>
                            <span className="text-[var(--accent-amber)]">
                              {sub.totalPendingTestsCount} Tests Pending (
                              {sub.createdPendingCount} Created,{' '}
                              {sub.notCreatedPendingCount} Not Created)
                            </span>
                          </div>
                          <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] mt-1">
                            <SubjectCodeChip code={sub.code} className="mr-2 align-middle" />
                            {displaySubjectName(sub.name)} — Lesson-Wise Report Card
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <div className="px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-mono">
                            <span className="text-[var(--text-muted)]">
                              Subject Score:{' '}
                            </span>
                            <strong className="text-[var(--accent-teal)]">
                              {sub.testsTakenCount > 0
                                ? `${sub.totalMarksObtained}/${sub.totalMaxMarks} (${sub.subjectTestPct}% · ${sub.subjectGrade})`
                                : 'No Tests Attempted Yet'}
                            </strong>
                          </div>
                        </div>
                      </div>

                      {filteredRows.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)] py-5 text-center">
                          No lessons in {displaySubjectName(sub.name)} match the selected filter.
                        </p>
                      ) : (
                        <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                                  <th className="py-3 px-4">
                                    Lesson &amp; Chapter Title
                                  </th>
                                  <th className="py-3 px-4">
                                    Lesson Completion Status
                                  </th>
                                  <th className="py-3 px-4">
                                    Test Status &amp; Sets
                                  </th>
                                  <th className="py-3 px-4">
                                    Part A (MCQ / 20)
                                  </th>
                                  <th className="py-3 px-4">
                                    Part B (Written / 20)
                                  </th>
                                  <th className="py-3 px-4">
                                    Total Marks (/ 40)
                                  </th>
                                  <th className="py-3 px-4">
                                    Grade &amp; Remarks
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                                {filteredRows.map((row) => (
                                  <tr
                                    key={row.lessonNumber}
                                    className="hover:bg-[var(--bg-canvas)]/70 transition-colors"
                                  >
                                    {/* Column 1: Lesson Number & Title */}
                                    <td className="py-3.5 px-4">
                                      <span className="font-mono text-xs font-bold text-[var(--accent-teal)] block">
                                        Lesson{' '}
                                        {String(row.lessonNumber).padStart(
                                          2,
                                          '0'
                                        )}
                                      </span>
                                      <span className="font-semibold text-[var(--text-main)]">
                                        {lessonTopicOnly(row.lessonTitle)}
                                      </span>
                                    </td>

                                    {/* Column 2: Read-Only Lesson Completion Status (Synced from Subject & Lesson Tests) */}
                                    <td className="py-3.5 px-4">
                                      {row.isLessonCompleted ? (
                                        <div className="space-y-0.5">
                                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-mono text-[11px] font-semibold">
                                            <CheckCircle2 className="w-3 h-3" />
                                            <span>Completed</span>
                                          </span>
                                          {row.completedAt && (
                                            <span className="block text-[11px] font-mono text-[var(--text-muted)]">
                                              {new Date(
                                                row.completedAt
                                              ).toLocaleDateString('en-IN')}
                                            </span>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="inline-block px-2.5 py-0.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-mono text-[11px]">
                                          In Progress / Pending
                                        </span>
                                      )}
                                    </td>

                                    {/* Column 3: Test Status (Taken vs Created & Pending vs Not Created) */}
                                    <td className="py-3.5 px-4">
                                      {row.testStatus === 'evaluated' ? (
                                        <div className="space-y-0.5">
                                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-[11px] font-bold">
                                            ✓ Test Evaluated
                                          </span>
                                          <span className="block text-[11px] font-mono text-[var(--text-muted)]">
                                            {row.attemptsCount}{' '}
                                            {row.attemptsCount === 1
                                              ? 'Attempt'
                                              : 'Attempts'}{' '}
                                            · {row.createdSetsCount} Set(s)
                                          </span>
                                        </div>
                                      ) : row.testStatus ===
                                        'created_pending' ? (
                                        <div className="space-y-0.5">
                                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-amber-800 font-mono text-[11px] font-bold">
                                            ⏳ Test Created · Pending to Take
                                          </span>
                                          <span className="block text-[11px] font-mono text-[var(--text-muted)]">
                                            Ready:{' '}
                                            {row.createdSetNumbers
                                              .map((n) => `Set #${n}`)
                                              .join(', ')}
                                          </span>
                                        </div>
                                      ) : (
                                        <div className="space-y-0.5">
                                          <span className="inline-block px-2.5 py-0.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-mono text-[11px]">
                                            Pending (No Test Created)
                                          </span>
                                        </div>
                                      )}
                                    </td>

                                    {/* Column 4: Part A MCQ Marks */}
                                    <td className="py-3.5 px-4 font-mono tabular-nums">
                                      {row.bestAttempt ? (
                                        <span className="font-semibold text-[var(--text-main)]">
                                          {row.bestAttempt.mcqScore} / 20
                                        </span>
                                      ) : (
                                        <span className="text-[var(--text-muted)]">
                                          —
                                        </span>
                                      )}
                                    </td>

                                    {/* Column 5: Part B Written Marks */}
                                    <td className="py-3.5 px-4 font-mono tabular-nums">
                                      {row.bestAttempt ? (
                                        <span className="font-semibold text-[var(--text-main)]">
                                          {row.bestAttempt.writtenScore} / 20
                                        </span>
                                      ) : (
                                        <span className="text-[var(--text-muted)]">
                                          —
                                        </span>
                                      )}
                                    </td>

                                    {/* Column 6: Total Marks & Percentage */}
                                    <td className="py-3.5 px-4 font-mono tabular-nums">
                                      {row.bestAttempt ? (
                                        <div>
                                          <span className="font-bold text-[var(--accent-teal)]">
                                            {row.bestAttempt.totalScore} /{' '}
                                            {row.bestAttempt.maxScore}
                                          </span>
                                          <span className="block text-[11px] text-[var(--text-muted)]">
                                            {row.bestAttempt.percentage}% (Set #
                                            {row.bestAttempt.setNumber})
                                          </span>
                                        </div>
                                      ) : (
                                        <span className="text-xs text-[var(--accent-amber)] font-semibold">
                                          Test Pending
                                        </span>
                                      )}
                                    </td>

                                    {/* Column 7: Grade & Evaluator Summary */}
                                    <td className="py-3.5 px-4">
                                      {row.bestAttempt ? (
                                        <div className="space-y-0.5">
                                          <span className="inline-block px-2 py-0.5 rounded bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-mono text-xs font-bold">
                                            {row.bestAttempt.grade}
                                          </span>
                                          <span className="block text-[11px] text-[var(--text-muted)] line-clamp-1 max-w-[220px]">
                                            {row.bestAttempt.overallFeedback}
                                          </span>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setActiveTab('tests')}
                                          className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                                        >
                                          {row.testStatus === 'created_pending'
                                            ? 'Take Pending Test →'
                                            : 'Create & Take Test →'}
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          ) : activeTab === 'courses' ? (
            /* ================================================================
               COURSES SECTION: Subject & Project Details in Table Format
               Based on the current child's age/stage and generated timetable
               ================================================================ */
            <div className="space-y-6">
              <div className="gs-card rounded-2xl p-6 sm:p-8 space-y-6">
                {/* Top Header Banner */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
                  <div>
                    <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                      {childCoursesAndProjectsData.stageLabel.replace(/\s*\([^)]*\)\s*$/, '')} ·{' '}
                      {childCoursesAndProjectsData.formalEquivalent
                        .replace(/\s*\([^)]*\)\s*$/, '')
                        .replace(/\s*Equivalent$/, '')}{' '}
                      · Age {childCoursesAndProjectsData.childAge}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
                      {activeChild.name}’s Subjects &amp; Practical Projects
                      Schedule
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-3xl">
                      Complete breakdown of the NIOS subjects, weekly timetable
                      hours, assigned mentors, syllabus lessons, and weekend
                      practical projects that {activeChild.name} goes through
                      based on age ({childCoursesAndProjectsData.childAge} yrs)
                      and the generated weekly timetable (Week{' '}
                      {activeWeekNumber} of {targetSyllabusWeeks}).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab('timetable')}
                      className="gs-btn-outline min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                      <span>View Weekly Timetable</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('tests')}
                      className="gs-btn-primary min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Subject &amp; Lesson Tests →</span>
                    </button>
                  </div>
                </div>

                {/* Subject Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                  <span className="px-2 py-1 text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--accent-teal)]">
                    Filter by Subject:
                  </span>
                  <button
                    type="button"
                    onClick={() => setCoursesSubjectFilter('ALL')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      coursesSubjectFilter === 'ALL'
                        ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    All Subjects ({childCoursesAndProjectsData.subjectRows.length})
                  </button>
                  {childCoursesAndProjectsData.subjectRows.map((sub) => (
                    <button
                      key={sub.code}
                      type="button"
                      onClick={() => setCoursesSubjectFilter(sub.code)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        coursesSubjectFilter === sub.code
                          ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      {displaySubjectName(sub.name)}
                    </button>
                  ))}
                </div>

                {/* Courses tab cards (collapsible, closed by default): 1 chapters, 2 projects, 3 allocation */}
                <section className="gs-card rounded-3xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleCourseCard('chapters')}
                    aria-expanded={Boolean(openCourseCards['chapters'])}
                    aria-controls="courses-card-chapters"
                    className="w-full flex items-start justify-between gap-4 p-5 sm:p-6 text-left cursor-pointer"
                  >
                    <span className="block">
                      <span className="block font-display text-lg font-bold text-[var(--text-main)]">
                        1. Chapter-Wise Curriculum, Mapped Projects &amp; Video Links
                      </span>
                      <span className="block text-xs text-[var(--text-muted)] mt-1">
                      Chapter-by-chapter breakdown for{' '}
                      {stripSubjectCodes(childCoursesAndProjectsData.stageLabel)} subjects showing
                      each chapter title, mapped weekend projects, and video
                      lecture links.
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`w-5 h-5 mt-1 shrink-0 text-[var(--accent-teal)] transition-transform duration-200 ${
                        openCourseCards['chapters'] ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openCourseCards['chapters'] && (
                    <div id="courses-card-chapters" className="px-5 sm:px-6 pb-6 space-y-4">
                  <div className="space-y-3">
                    {childCoursesAndProjectsData.subjectRows
                      .filter((sub) =>
                        coursesSubjectFilter === 'ALL'
                          ? true
                          : sub.code === coursesSubjectFilter
                      )
                      .map((sub, subIdx) => {
                        const [chipTint, chipInk] = DAY_TINTS[subIdx % DAY_TINTS.length];
                        const chapterList =
                          sub.lessons.length > 0
                            ? sub.lessons
                            : [`${displaySubjectName(sub.name)} — Foundational Modules`];

                        return (
                          <div
                            key={`chapter-video-table-${sub.code}`}
                            className="gs-subcard rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden"
                          >
                            <button
                              type="button"
                              onClick={() => toggleCourseSubject(`ch:${sub.code}`)}
                              aria-expanded={Boolean(openCourseSubjects[`ch:${sub.code}`])}
                              className="w-full flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left cursor-pointer"
                              style={{ background: `color-mix(in srgb, ${chipTint} 40%, #f5f9ff)` }}
                            >
                              <span className="block">
                                <SubjectCodeChip code={sub.code} />
                                <span className="block font-display text-base sm:text-lg font-bold" style={{ color: chipInk }}>
                                  {displaySubjectName(sub.name)}
                                </span>
                              </span>
                              <span className="inline-flex items-center gap-2 text-xs font-mono font-semibold" style={{ color: chipInk }}>
                                {chapterList.length} Chapters
                                <ChevronDown
                                  aria-hidden="true"
                                  className={`w-5 h-5 transition-transform duration-200 ${
                                    openCourseSubjects[`ch:${sub.code}`] ? 'rotate-180' : ''
                                  }`}
                                />
                              </span>
                            </button>

                            {openCourseSubjects[`ch:${sub.code}`] && (
                            <div className="mx-4 sm:mx-5 mb-4 sm:mb-5 border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                              <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                  <thead>
                                    <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                                      <th className="py-3 px-4">
                                        Chapter Title
                                      </th>
                                      <th className="py-3 px-4">
                                        Mapped Subject Projects (Sat / Sun)
                                      </th>
                                      <th className="py-3 px-4">Video Link</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                                    {chapterList.map((chapterTitle, idx) => {
                                      const lessonNumber = idx + 1;
                                      const lessonMatchedProjects =
                                        sub.projects.filter(
                                          (p) => p.lessonNumber === lessonNumber
                                        );

                                      return (
                                        <tr
                                          key={`${sub.code}-ch-${lessonNumber}`}
                                          className="hover:bg-[var(--bg-canvas)]/70 transition-colors align-top"
                                        >
                                          {/* Column 1: Chapter Title */}
                                          <td className="py-3.5 px-4">
                                            <span className="font-mono text-xs font-bold text-[var(--accent-teal)] block">
                                              Lesson{' '}
                                              {String(lessonNumber).padStart(
                                                2,
                                                '0'
                                              )}
                                            </span>
                                            <span className="font-semibold text-[var(--text-main)]">
                                              {lessonTopicOnly(chapterTitle)}
                                            </span>
                                          </td>

                                          {/* Column 2: Mapped Subject Projects (Sat / Sun) */}
                                          <td className="py-3.5 px-4">
                                            {lessonMatchedProjects.length > 0 ? (
                                              <div>
                                                <span className="inline-block px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 font-mono text-[11px] font-bold mb-1">
                                                  {lessonMatchedProjects.length}{' '}
                                                  Mapped Project
                                                  {lessonMatchedProjects.length ===
                                                  1
                                                    ? ''
                                                    : 's'}
                                                </span>
                                                <ul className="space-y-1 text-[11px] text-[var(--text-muted)]">
                                                  {lessonMatchedProjects.map(
                                                    (p) => (
                                                      <li
                                                        key={p.id}
                                                        className="leading-snug"
                                                      >
                                                        •{' '}
                                                        <span className="font-medium text-[var(--text-main)]">
                                                          {displayLessonTopic(p.projectTitle)}
                                                        </span>
                                                      </li>
                                                    )
                                                  )}
                                                </ul>
                                              </div>
                                            ) : sub.projects.length > 0 ? (
                                              <span className="text-xs text-[var(--text-muted)]">
                                                Covered via Sat/Sun subject
                                                project cycle
                                              </span>
                                            ) : (
                                              <span className="text-xs text-[var(--text-muted)]">
                                                —
                                              </span>
                                            )}
                                          </td>

                                          {/* Column 3: Video Link (lesson explainer videos, Bunny Stream) */}
                                          <td className="py-3.5 px-4">
                                            {(() => {
                                              const videoKey = `${sub.code}:${lessonNumber}`;
                                              const kidVideo = kidLessonVideoByKey.get(videoKey);
                                              const parentVideo = parentLessonVideoByKey.get(videoKey);
                                              const contextLabel = `${displaySubjectName(sub.name)} · Lesson ${String(lessonNumber).padStart(2, '0')}`;
                                              if (!kidVideo && !parentVideo) {
                                                return (
                                                  <span className="inline-block px-2.5 py-1 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono text-[11px] text-[var(--text-muted)]">
                                                    Video coming soon
                                                  </span>
                                                );
                                              }
                                              return (
                                                <div className="flex flex-wrap gap-1.5">
                                                  {[kidVideo, parentVideo].filter((v): v is LessonVideo => Boolean(v)).map((v) => {
                                                    const duration = formatLessonVideoDuration(v.durationSeconds);
                                                    const languageLabel = LESSON_VIDEO_LANGUAGE_LABELS[v.language] ?? v.language;
                                                    return (
                                                      <button
                                                        key={v.id}
                                                        type="button"
                                                        onClick={() => setPlayingLessonVideo({ video: v, contextLabel })}
                                                        aria-label={`Watch ${v.audience === 'parent' ? 'parent guide' : 'video'} for ${lessonTopicOnly(chapterTitle)} (${languageLabel}${duration ? `, ${duration}` : ''})`}
                                                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[var(--accent-teal)] hover:opacity-90 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                                      >
                                                        <PlayCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                                        <span>{v.audience === 'parent' ? 'Parent guide' : 'Watch'}</span>
                                                        <span className="hidden sm:inline font-normal opacity-90">· {languageLabel}{duration ? ` · ${duration}` : ''}</span>
                                                      </button>
                                                    );
                                                  })}
                                                </div>
                                              );
                                            })()}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                    </div>
                  )}
                </section>

                <section className="gs-card rounded-3xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleCourseCard('projects')}
                    aria-expanded={Boolean(openCourseCards['projects'])}
                    aria-controls="courses-card-projects"
                    className="w-full flex items-start justify-between gap-4 p-5 sm:p-6 text-left cursor-pointer"
                  >
                    <span className="block">
                      <span className="block font-display text-lg font-bold text-[var(--text-main)]">
                        2. Subject-Wise Practical &amp; Weekend Projects Table
                      </span>
                      <span className="block text-xs text-[var(--text-muted)] mt-1">
                      Detailed list of all chapter-sequenced practical projects
                      from {activeChild.name}’s NIOS books, rotated across Saturday &amp; Sunday project slots on the
                      timetable.
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`w-5 h-5 mt-1 shrink-0 text-[var(--accent-teal)] transition-transform duration-200 ${
                        openCourseCards['projects'] ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openCourseCards['projects'] && (
                    <div id="courses-card-projects" className="px-5 sm:px-6 pb-6 space-y-4">
                  <div className="space-y-3">
                    {(() => {
                      const projectRows = childCoursesAndProjectsData.allProjectRows
                            .filter((proj) =>
                              coursesSubjectFilter === 'ALL'
                                ? true
                                : proj.displaySubjectCode ===
                                  coursesSubjectFilter
                            );
                      const groups: { code: string; name: string; rows: typeof projectRows }[] = [];
                      projectRows.forEach((row) => {
                        let group = groups.find(
                          (g) => g.code === row.displaySubjectCode && g.name.toLowerCase() === row.displaySubjectName.toLowerCase()
                        );
                        if (!group) {
                          group = { code: row.displaySubjectCode, name: row.displaySubjectName, rows: [] };
                          groups.push(group);
                        }
                        group.rows.push(row);
                      });
                      return groups.map((group, groupIdx) => {
                        const subjectKey = `pj:${group.code}:${group.name}`;
                        const [chipTint, chipInk] = DAY_TINTS[groupIdx % DAY_TINTS.length];
                        const isOpen = Boolean(openCourseSubjects[subjectKey]);
                        return (
                          <div
                            key={`projects-${group.code}`}
                            className="gs-subcard rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden"
                          >
                            <button
                              type="button"
                              onClick={() => toggleCourseSubject(subjectKey)}
                              aria-expanded={isOpen}
                              className="w-full flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left cursor-pointer"
                              style={{ background: `color-mix(in srgb, ${chipTint} 40%, #f5f9ff)` }}
                            >
                              <span className="block">
                                <SubjectCodeChip code={group.code} />
                                <span className="block font-display text-base sm:text-lg font-bold" style={{ color: chipInk }}>
                                  {displaySubjectName(group.name)}
                                </span>
                              </span>
                              <span className="inline-flex items-center gap-2 text-xs font-mono font-semibold" style={{ color: chipInk }}>
                                {group.rows.length} {group.rows.length === 1 ? 'Project' : 'Projects'}
                                <ChevronDown
                                  aria-hidden="true"
                                  className={`w-5 h-5 transition-transform duration-200 ${
                                    isOpen ? 'rotate-180' : ''
                                  }`}
                                />
                              </span>
                            </button>
                            {isOpen && (
                              <div className="mx-4 sm:mx-5 mb-4 sm:mb-5 border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                            <th className="py-3 px-4">Subject</th>
                            <th className="py-3 px-4">
                              Source Chapter / Lesson
                            </th>
                            <th className="py-3 px-4">
                              Project Title &amp; Practical Activity Details
                            </th>
                            <th className="py-3 px-4">
                              Timetable Weekend Schedule (Week {activeWeekNumber})
                            </th>
                            <th className="py-3 px-4">
                              NIOS study book (PDF)
                            </th>
                          </tr>
                        </thead>
                                    <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                                      {group.rows.map((proj) => (
                              <tr
                                key={`${proj.displaySubjectCode}-${proj.id}`}
                                className={`transition-colors align-top ${
                                  proj.scheduledWeekendSlot
                                    ? 'bg-[var(--accent-teal-soft)]/30 hover:bg-[var(--accent-teal-soft)]/50'
                                    : 'hover:bg-[var(--bg-canvas)]/70'
                                }`}
                              >
                                {/* Col 1: Subject */}
                                <td className="py-3.5 px-4">
                                  <span className="block">
                                    <SubjectCodeChip code={proj.displaySubjectCode} />
                                  </span>
                                  <span className="font-semibold text-[var(--text-main)]">
                                    {displaySubjectName(proj.displaySubjectName)}
                                  </span>
                                </td>

                                {/* Col 2: Source Lesson */}
                                <td className="py-3.5 px-4">
                                  <span className="inline-block px-2 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono text-[11px] font-semibold text-[var(--text-main)] mb-1">
                                    Project {proj.projectCycleIndex} of{' '}
                                    {proj.totalProjectsForSubject} · Lesson{' '}
                                    {proj.lessonNumber}
                                  </span>
                                  <span className="block text-xs text-[var(--text-muted)]">
                                    {lessonTopicOnly(proj.lessonTitle)}
                                  </span>
                                </td>

                                {/* Col 3: Project Title & Practical Notes */}
                                <td className="py-3.5 px-4 max-w-md">
                                  <span className="font-semibold text-[var(--text-main)] block">
                                    {displayLessonTopic(proj.projectTitle)}
                                  </span>
                                  <span className="text-xs text-[var(--text-muted)] block mt-1 leading-relaxed whitespace-pre-line">
                                    {cleanProjectNotes(proj.projectNotes)}
                                  </span>
                                </td>

                                {/* Col 4: Weekend Timetable Schedule / Rotation */}
                                <td className="py-3.5 px-4 font-mono text-xs">
                                  {proj.scheduledWeekendSlot ? (
                                    <div className="space-y-1">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>
                                          Active in Week {activeWeekNumber}{' '}
                                          Timetable
                                        </span>
                                      </span>
                                      <span className="block text-[var(--text-main)] font-semibold">
                                        {cleanLedBy(stripSubjectCodes(proj.scheduledWeekendSlot))}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="space-y-0.5">
                                      <span className="inline-block px-2 py-0.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                                        Sat / Sun weekend rotation
                                      </span>
                                      <span className="block text-[11px] text-[var(--text-muted)]">
                                        Guided by: {cleanLedBy(proj.subjectMentors)}
                                      </span>
                                    </div>
                                  )}
                                </td>

                                {/* Col 5: PDF Link */}
                                <td className="py-3.5 px-4">
                                  {proj.pdfUrl ? (
                                    <a
                                      href={
                                        proj.pageAnchor
                                          ? `${proj.pdfUrl}#page=${proj.pageAnchor}`
                                          : proj.pdfUrl
                                      }
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-teal)] hover:underline"
                                    >
                                      <span>
                                        Open NIOS PDF
                                        {proj.pageAnchor
                                          ? ` (p.${proj.pageAnchor})`
                                          : ''}
                                      </span>
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  ) : (
                                    <span className="text-xs text-[var(--text-muted)]">
                                      —
                                    </span>
                                  )}
                                </td>
                              </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      });
                    })()}
                  </div>
                    </div>
                  )}
                </section>

                <section className="gs-card rounded-3xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleCourseCard('allocation')}
                    aria-expanded={Boolean(openCourseCards['allocation'])}
                    aria-controls="courses-card-allocation"
                    className="w-full flex items-start justify-between gap-4 p-5 sm:p-6 text-left cursor-pointer"
                  >
                    <span className="block">
                      <span className="block font-display text-lg font-bold text-[var(--text-main)]">
                        3. Subject Curriculum &amp; Weekly Timetable Allocation
                      </span>
                      <span className="block text-xs text-[var(--text-muted)] mt-1">
                      Subjects assigned to {activeChild.name} for{' '}
                      {stripSubjectCodes(childCoursesAndProjectsData.stageLabel)} along with their
                      timetable hours, scheduled days, guiding mentors, and
                      associated weekend projects.
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`w-5 h-5 mt-1 shrink-0 text-[var(--accent-teal)] transition-transform duration-200 ${
                        openCourseCards['allocation'] ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openCourseCards['allocation'] && (
                    <div id="courses-card-allocation" className="px-5 sm:px-6 pb-6 space-y-4">
                  <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                            <th className="py-3 px-4">Subject</th>
                            <th className="py-3 px-4">
                              Timetable Weekly Hours &amp; Slots
                            </th>
                            <th className="py-3 px-4">
                              Assigned Mentor(s) on Timetable
                            </th>
                            <th className="py-3 px-4">
                              Syllabus Lessons &amp; Week {activeWeekNumber} Focus
                            </th>
                            <th className="py-3 px-4">
                              Mapped Subject Projects (Sat / Sun)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                          {childCoursesAndProjectsData.subjectRows
                            .filter((sub) =>
                              coursesSubjectFilter === 'ALL'
                                ? true
                                : sub.code === coursesSubjectFilter
                            )
                            .map((sub) => (
                              <tr
                                key={sub.code}
                                className="hover:bg-[var(--bg-canvas)]/70 transition-colors align-top"
                              >
                                {/* Col 1: Subject Code, Name & PDF Link */}
                                <td className="py-3.5 px-4">
                                  <span className="block"><SubjectCodeChip code={sub.code} /></span>
                                  <span className="font-semibold text-[var(--text-main)] block">
                                    {displaySubjectName(sub.name)}
                                  </span>
                                  {sub.pdfUrl && (
                                    <a
                                      href={sub.pdfUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-teal)] hover:underline mt-1"
                                    >
                                      <span>
                                        {/101$/.test(String(sub.code))
                                          ? 'NIOS Hindi book (PDF, in Hindi)'
                                          : 'NIOS study book (PDF)'}
                                      </span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </td>

                                {/* Col 2: Timetable Weekly Hours & Scheduled Days */}
                                <td className="py-3.5 px-4 font-mono tabular-nums">
                                  <span className="font-bold text-[var(--text-main)] block">
                                    {sub.weeklyHours > 0
                                      ? `${sub.weeklyHours} hrs/wk (${sub.sessionsCount} blocks)`
                                      : 'Weekend / Rotational Track'}
                                  </span>
                                  <span className="text-[11px] text-[var(--text-muted)] block mt-0.5">
                                    {sub.scheduledDays.length > 0
                                      ? `Days: ${sub.scheduledDays.join(', ')}`
                                      : 'Scheduled via weekly rotation'}
                                  </span>
                                  {sub.sessionsCount > 0 && (
                                    <span className="text-[11px] text-[var(--text-muted)] block mt-0.5">
                                      {sub.slotWindowsSummary}
                                    </span>
                                  )}
                                </td>

                                {/* Col 3: Assigned Mentors */}
                                <td className="py-3.5 px-4">
                                  <div className="flex flex-wrap gap-1">
                                    {sub.mentorsList.map((mentor, mIdx) => (
                                      <span
                                        key={mIdx}
                                        className="inline-block px-2 py-0.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-main)]"
                                      >
                                        {cleanLedBy(mentor)}
                                      </span>
                                    ))}
                                  </div>
                                </td>

                                {/* Col 4: Syllabus Lessons & Current Week Topic */}
                                <td className="py-3.5 px-4">
                                  <span className="font-mono text-xs font-bold text-[var(--accent-teal)] block">
                                    {sub.totalLessonsCount} Total Lessons (
                                    {targetSyllabusWeeks}-Wk Pacing)
                                  </span>
                                  <span className="text-xs text-[var(--text-main)] font-medium block mt-0.5">
                                    {displayLessonTitle(sub.activeWeekTopic)}
                                  </span>
                                </td>

                                {/* Col 5: Mapped Subject Projects Summary */}
                                <td className="py-3.5 px-4">
                                  <span className="inline-block px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-mono text-[11px] font-bold mb-1">
                                    {sub.projects.length} Practical Project
                                    {sub.projects.length === 1 ? '' : 's'}
                                  </span>
                                  <ul className="space-y-1 text-[11px] text-[var(--text-muted)]">
                                    {sub.projects.map((p) => (
                                      <li key={p.id} className="leading-snug">
                                        •{' '}
                                        <span className="font-medium text-[var(--text-main)]">
                                          {displayLessonTopic(p.projectTitle)}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                    </div>
                  )}
                </section>

                {playingLessonVideo && (
                  <LessonVideoPlayerDialog
                    video={playingLessonVideo.video}
                    contextLabel={playingLessonVideo.contextLabel}
                    onClose={closeLessonVideo}
                  />
                )}

              </div>
            </div>
          ) : activeTab === 'activities' ? (
            <ActivitiesDirectorySection
              kidId={activeChild.id}
              childName={activeChild.name || 'Your Child'}
              childAge={childCoursesAndProjectsData.childAge}
              familyPincode={family.pincode}
              parentId={family.userId || activeChild.parentId}
              parentName={family.fullName}
              parentEmail={family.email}
              parentPhone={family.phone}
            />
          ) : activeTab === 'tutors' ? (
            <TutorsBookingSection
              kidId={activeChild.id}
              childName={activeChild.name || 'Your Child'}
              parentId={family.userId || activeChild.parentId}
              activeStageCode={childCoursesAndProjectsData.stageCode}
              activeStageLabel={childCoursesAndProjectsData.stageLabel}
              selectedKidSubjects={activeKidSelectedSubjects}
              familyPincode={family.pincode}
              familyLocality={family.neighbourhood}
            />
          ) : activeTab === 'community' ? (
            <CommunityCirclesSection onOpenAccount={onOpenAccount} openTarget={communityTarget} />
          ) : (
            /* Structured Scholarly Preview & Audit Table for Community, Exchange, Projects */
            <div className="gs-card rounded-2xl p-6 sm:p-9">
              {(() => {
                const info = MODULE_PREVIEW_DATA[activeTab];
                const comingSoon = COMING_SOON_MODULES[activeTab];
                return (
                  <div className="space-y-6">
                    <div className="max-w-3xl">
                      <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] tracking-wide mb-1.5">
                        {info.sprintTag}
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] mb-2.5">
                        {info.title}
                      </h2>
                      <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
                        {info.description}
                      </p>
                    </div>

                    {activeTab === 'workshops' && (
                      <div className="gs-subcard p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold text-[var(--text-main)]">
                            Active Weekend Rotation · Week {activeWeekNumber} of {targetSyllabusWeeks} ({activeChild.currentClassLevel})
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Showing projects from {activeChild.name}’s NIOS books for Week {activeWeekNumber} (★ Ideal: {activeStageMeta.idealWeeks} Weeks).
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={activeWeekNumber <= 1}
                            onClick={() => handleSelectWeekNumber(activeWeekNumber - 1)}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)] disabled:opacity-40 cursor-pointer"
                          >
                            ◀ Prev
                          </button>
                          <select
                            aria-label="Select Active Workshop Week"
                            value={activeWeekNumber}
                            onChange={(e) =>
                              handleSelectWeekNumber(parseInt(e.target.value, 10) || 1)
                            }
                            className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-[var(--accent-teal)] text-white border border-[var(--accent-teal)] cursor-pointer"
                          >
                            {Array.from(
                              { length: targetSyllabusWeeks },
                              (_, idx) => idx + 1
                            ).map((wk) => (
                              <option
                                key={wk}
                                value={wk}
                                className="bg-[var(--bg-surface)] text-[var(--text-main)]"
                              >
                                Week {wk} of {targetSyllabusWeeks}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={activeWeekNumber >= targetSyllabusWeeks}
                            onClick={() => handleSelectWeekNumber(activeWeekNumber + 1)}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)] disabled:opacity-40 cursor-pointer"
                          >
                            Next ▶
                          </button>
                        </div>
                      </div>
                    )}

                    {comingSoon && (
                      <div className="gs-subcard rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
                        <div className="relative min-h-[200px] md:min-h-[260px] bg-[var(--bg-canvas)]">
                          <img
                            src={comingSoon.image}
                            alt={comingSoon.imageAlt}
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-amber)] text-white text-[11px] font-mono font-bold uppercase tracking-wider shadow-sm">
                            <Clock className="w-3.5 h-3.5" />
                            Coming Soon
                          </span>
                        </div>
                        <div className="p-6 sm:p-8 flex flex-col justify-center gap-3">
                          <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] tracking-wide">
                            Feature in development
                          </p>
                          <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]">
                            Coming soon to GharShalaHub
                          </h3>
                          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                            {comingSoon.message}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Structured Preview Table so parents can audit upcoming module structure in < 60s */}
                    {!comingSoon && (
                    <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                              {info.ledgerHeaders.map((h, idx) => (
                                <th key={idx} className="py-3 px-4">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                            {activeTab === 'workshops'
                              ? workshopWeekendProjectEntries.map((entry, rIdx) => (
                                  <tr
                                    key={rIdx}
                                    className="hover:bg-[var(--bg-canvas)]/60 transition-colors"
                                  >
                                    <td className="py-3 px-4">
                                      <div className="font-semibold text-[var(--text-main)]">
                                        {displayLessonTopic(entry.title)}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-2 mt-1">
                                        <SubjectCodeChip code={entry.subjectCode} />
                                        {entry.lessonTitle && (
                                          <span className="text-[11px] text-[var(--text-muted)]">
                                            {displayLessonTitle(entry.lessonTitle)}
                                          </span>
                                        )}
                                        {entry.pdfUrl && (
                                          <a
                                            href={entry.pdfUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-teal)] hover:underline"
                                          >
                                            <span>NIOS book (PDF)</span>
                                            <ExternalLink className="w-3 h-3" />
                                          </a>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-3 px-4 font-mono tabular-nums text-[var(--text-main)] whitespace-nowrap">
                                      {entry.windowLabel}
                                    </td>
                                  </tr>
                                ))
                              : info.ledgerRows.map((row, rIdx) => (
                                  <tr
                                    key={rIdx}
                                    className="hover:bg-[var(--bg-canvas)]/60 transition-colors"
                                  >
                                    {row.map((cell, cIdx) => (
                                      <td
                                        key={cIdx}
                                        className={`py-3 px-4 ${
                                          cIdx === 0
                                            ? 'font-semibold text-[var(--text-main)]'
                                            : cIdx === 1
                                            ? 'font-mono tabular-nums text-[var(--text-main)]'
                                            : cIdx === 2
                                            ? 'text-[var(--text-muted)]'
                                            : 'font-medium text-[var(--accent-teal)]'
                                        }`}
                                      >
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    )}

                    <div className="gs-subcard p-5 rounded-xl">
                      <h3 className="font-display text-sm font-bold text-[var(--text-main)] mb-3">
                        {comingSoon
                          ? `What's coming for ${activeChild.name}:`
                          : `What's included for ${activeChild.name}:`}
                      </h3>
                      <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-muted)]">
                        {info.highlights.map((h, i) => (
                          <li key={i} className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('timetable')}
                        className="gs-btn-outline min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
                      >
                        Return to Weekly Timetable
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Family Dashboard Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)]"
      >
        <div className="flex items-center overflow-x-auto h-16 px-1.5 gap-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                }}
                className={`min-h-[48px] min-w-[66px] flex-1 flex flex-col items-center justify-center py-1 rounded-lg transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'text-[var(--accent-teal)] font-bold'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {item.icon}
                <span className="text-[10px] tracking-tight mt-1 whitespace-nowrap px-1">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
