import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Trash2,
  CheckCircle2,
  Sparkles,
  User,
  Calendar,
  ChevronDown,
  ChevronUp,
  Lock,
} from 'lucide-react';
import { TranslationStrings } from '../i18n/translations.ts';
import {
  ChildProfile,
  saveChildTargetSyllabusWeeks,
} from '../lib/api/index.ts';
import {
  QuizInput,
  JobType,
  DayOfWeek,
  DAYS_OF_WEEK,
  NiosSubject,
  OBE_STAGE_CURRICULUM_MAP,
  resolveObeStageCode,
  getStageSubjectGroups,
  getStageSchemeHint,
  getDefaultParentSubjectsForStage,
  normalizeSubjectsForStage,
  HelperAvailability,
  ChildFixedActivity,
  LearningRhythm,
  PeakEnergyWindow,
  StartingPathway,
  getAgeBandConfig,
  inferChildAgeYears,
  HelperRole,
} from '../engine/timetableEngine.ts';
import { getIdealSyllabusWeeksForStage } from '../data/niosSubjectProjectsCatalog.ts';
import { displaySubjectCode, displaySubjectName, stripSubjectCodes } from '../lib/displayText.ts';

/** Friendly labels for helper role values (stored values stay unchanged). */
const HELPER_ROLE_DISPLAY_LABELS: Record<HelperRole, string> = {
  grandparent: 'Grandparent',
  relative: 'Relative',
  guardian: 'Guardian',
  tutor: 'Tutor',
  pod: 'Learning pod',
};

interface OnboardingQuizProps {
  t: TranslationStrings;
  child: ChildProfile;
  initialInput?: QuizInput;
  onComplete: (quizInput: QuizInput) => void;
  onBackToChildren: () => void;
}

const JOB_TYPE_OPTIONS: { value: JobType; label: string; desc: string }[] = [
  {
    value: 'office_fixed',
    label: 'Office Fixed Hours',
    desc: 'Daily commute to office with predictable start and end times',
  },
  {
    value: 'hybrid_wfh',
    label: 'Hybrid / Work From Home',
    desc: 'Mix of WFH days and office days with flexible commute savings',
  },
  {
    value: 'shift',
    label: 'Fixed Shift Work',
    desc: 'Early morning, afternoon, or US/UK night shift with fixed hours',
  },
  {
    value: 'rotating_duty',
    label: 'Rotating Duty / On-Call',
    desc: 'Healthcare, aviation, media, or operations with changing rosters',
  },
  {
    value: 'self_employed',
    label: 'Self-Employed / Business / Freelance',
    desc: 'Control over calendar blocks with client or studio commitments',
  },
  {
    value: 'not_working',
    label: 'Full-Time Homemaker / Sabbatical',
    desc: 'Available throughout daytime hours for anchoring home education',
  },
];

const NIOS_CLASS_LEVEL_OPTIONS = [
  'NIOS OBE Level A (Equivalent to Class 1 – 3 · Ages 5–8)',
  'NIOS OBE Level B (Equivalent to Class 4 – 5 · Ages 8–10)',
  'NIOS OBE Level C (Equivalent to Class 6 – 8 · Ages 11–13)',
  'NIOS Secondary Course (Class 9 – 10 Board Track · Ages 14–16)',
];

const SUGGESTED_DESIRED_ACTIVITIES: {
  title: string;
  days: DayOfWeek[];
  startTime: string;
  endTime: string;
  category: string;
}[] = [
  {
    title: 'Evening Football / Cricket Batch',
    days: ['Tue', 'Thu', 'Sat'],
    startTime: '17:00',
    endTime: '18:30',
    category: 'Outdoor Team Sport',
  },
  {
    title: 'Swimming Coaching Batch',
    days: ['Mon', 'Wed', 'Fri'],
    startTime: '17:30',
    endTime: '18:30',
    category: 'Fitness & Stamina',
  },
  {
    title: 'Hindustani Classical Music / Tabla / Dance',
    days: ['Wed', 'Sun'],
    startTime: '16:30',
    endTime: '17:30',
    category: 'Performing Arts',
  },
  {
    title: 'Art, Clay Modelling & Maker Studio',
    days: ['Sat'],
    startTime: '15:30',
    endTime: '17:00',
    category: 'Creative Portfolio',
  },
  {
    title: 'Skating / Gymnastics / Martial Arts',
    days: ['Tue', 'Thu'],
    startTime: '16:30',
    endTime: '17:30',
    category: 'Agility & Peer Group',
  },
  {
    title: 'Robotics, Chess & Logic Club',
    days: ['Fri'],
    startTime: '16:30',
    endTime: '18:00',
    category: 'STEM Peer Club',
  },
];

// Full range of NIOS Secondary exam years from 2027 to 2042 (supports 5-year-olds directly starting homeschooling)
const NIOS_EXAM_YEAR_OPTIONS: number[] = Array.from(
  { length: 16 },
  (_, idx) => 2027 + idx
);

export const DEFAULT_QUIZ_INPUT: QuizInput = {
  parentA: {
    enabled: true,
    label: 'Parent A (Mother / Guardian 1)',
    jobType: 'hybrid_wfh',
    workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    workStart: '09:30',
    workEnd: '18:00',
    commuteMinutes: 40,
    sleepStart: '23:00',
    sleepEnd: '06:30',
    subjectsComfortable: [
      'Hindi (B101)',
      'Environmental Studies (B102)',
      'Sanskrit (B116)',
    ],
    isParent: true,
    isRelative: false,
    isGuardian: true,
    isAccountUser: true,
  },
  parentB: {
    enabled: true,
    label: 'Parent B (Father / Guardian 2)',
    jobType: 'office_fixed',
    workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    workStart: '09:30',
    workEnd: '18:30',
    commuteMinutes: 50,
    sleepStart: '23:00',
    sleepEnd: '06:30',
    subjectsComfortable: [
      'Mathematics (B103)',
      'Basic Computer Skills (B104)',
      'Vocational Skills (B149)',
    ],
    isParent: true,
    isRelative: false,
    isGuardian: true,
    isAccountUser: false,
  },
  helpers: [],
  childActivities: [
    {
      id: 'act-default-1',
      title: 'Evening Sports / Football Batch',
      days: ['Tue', 'Thu', 'Sat'],
      startTime: '17:00',
      endTime: '18:30',
    },
  ],
  targetNiosYear: 2033,
  budgetBand: 'mid',
  learningRhythm: 'steady_daily',
  peakEnergyWindow: 'morning',
  childAgeYears: 8,
  startingPathway: 'direct_start',
};

export const OnboardingQuiz: React.FC<OnboardingQuizProps> = ({
  t,
  child,
  initialInput,
  onComplete,
  onBackToChildren,
}) => {
  const [step, setStep] = useState<number>(1);
  const TOTAL_STEPS = 10;

  const initialAge = inferChildAgeYears(
    child.dateOfBirth,
    child.currentClassLevel,
    initialInput?.childAgeYears
  );

  const [quiz, setQuiz] = useState<QuizInput>(() => {
    const base = initialInput || DEFAULT_QUIZ_INPUT;
    const initialChildName =
      base.childName?.trim() ||
      (child.name && child.name !== 'Aarav Deshmukh' ? child.name.trim() : '');
    const resolvedAge = base.childAgeYears || initialAge;
    const resolvedClassLevel = base.childClassLevel || child.currentClassLevel;
    const initialStageCode = resolveObeStageCode(resolvedAge, resolvedClassLevel);
    const stageDefaults = getDefaultParentSubjectsForStage(initialStageCode);
    const customList = base.customSubjects || [];

    const normalizedParentASubjects = normalizeSubjectsForStage(
      base.parentA.subjectsComfortable,
      initialStageCode,
      customList,
      base.parentA.subjectsComfortable.length > 0 ? stageDefaults.parentA : undefined
    );
    const normalizedParentBSubjects = normalizeSubjectsForStage(
      base.parentB.subjectsComfortable,
      initialStageCode,
      customList,
      base.parentB.subjectsComfortable.length > 0 ? stageDefaults.parentB : undefined
    );

    return {
      ...base,
      parentA: {
        ...base.parentA,
        subjectsComfortable: normalizedParentASubjects,
        isParent: base.parentA.isParent ?? true,
        isRelative: base.parentA.isRelative ?? false,
        isGuardian: base.parentA.isGuardian ?? true,
        isAccountUser: base.parentA.isAccountUser ?? true,
      },
      parentB: {
        ...base.parentB,
        subjectsComfortable: normalizedParentBSubjects,
        isParent: base.parentB.isParent ?? true,
        isRelative: base.parentB.isRelative ?? false,
        isGuardian: base.parentB.isGuardian ?? true,
        isAccountUser: base.parentB.isAccountUser ?? false,
      },
      helpers: (base.helpers || []).map((h) => ({
        ...h,
        isParent: h.isParent ?? false,
        isRelative: h.isRelative ?? (h.role === 'grandparent' || h.role === 'relative'),
        isGuardian: h.isGuardian ?? (h.role === 'guardian'),
      })),
      childName: initialChildName,
      childDateOfBirth: base.childDateOfBirth || child.dateOfBirth,
      childClassLevel: resolvedClassLevel,
      childAgeYears: resolvedAge,
      startingPathway: base.startingPathway || 'direct_start',
      learningRhythm: base.learningRhythm || 'steady_daily',
      peakEnergyWindow: base.peakEnergyWindow || 'morning',
    };
  });

  // A subject can be guided by only one parent: Parent A's choices are not available to Parent B.
  // If Parent A takes a subject Parent B already had (going back, or saved answers), Parent B loses it.
  useEffect(() => {
    setQuiz((prev) => {
      const takenByA = new Set(prev.parentA.subjectsComfortable.map((s) => s.toLowerCase()));
      const parentBSubjects = prev.parentB.subjectsComfortable.filter((s) => !takenByA.has(s.toLowerCase()));
      if (parentBSubjects.length === prev.parentB.subjectsComfortable.length) return prev;
      return { ...prev, parentB: { ...prev.parentB, subjectsComfortable: parentBSubjects } };
    });
  }, [quiz.parentA.subjectsComfortable]);

  const [newHelperRole, setNewHelperRole] = useState<
    'grandparent' | 'relative' | 'guardian' | 'tutor' | 'pod'
  >('grandparent');
  const [newHelperLabel, setNewHelperLabel] = useState('');
  const [newHelperDays, setNewHelperDays] = useState<DayOfWeek[]>(['Tue', 'Thu']);
  const [newHelperStart, setNewHelperStart] = useState('15:00');
  const [newHelperEnd, setNewHelperEnd] = useState('16:30');
  const [newHelperIsParent, setNewHelperIsParent] = useState<boolean>(false);
  const [newHelperIsRelative, setNewHelperIsRelative] = useState<boolean>(true);
  const [newHelperIsGuardian, setNewHelperIsGuardian] = useState<boolean>(false);

  const [newActTitle, setNewActTitle] = useState('');
  const [newActDays, setNewActDays] = useState<DayOfWeek[]>(['Mon', 'Wed', 'Fri']);
  const [newActStart, setNewActStart] = useState('17:30');
  const [newActEnd, setNewActEnd] = useState('18:30');
  const [newCustomSubjectInput, setNewCustomSubjectInput] = useState('');
  const [expandedSubjectGroups, setExpandedSubjectGroups] = useState<Record<string, boolean>>({});

  const enteredChildName =
    quiz.childName?.trim() ||
    (child.name && child.name !== 'Aarav Deshmukh' ? child.name.trim() : '');
  const activeChildName = enteredChildName || 'your kid';
  const activeChildPossessive = enteredChildName
    ? `${enteredChildName}’s`
    : 'your kid’s';
  const activeChildTitleName = enteredChildName || 'Your Kid';
  const activeChildAge = quiz.childAgeYears || initialAge;
  const ageBandInfo = getAgeBandConfig(activeChildAge, quiz.childClassLevel);
  const activeObeStageCode = resolveObeStageCode(activeChildAge, quiz.childClassLevel);
  const activeObeStageInfo = OBE_STAGE_CURRICULUM_MAP[activeObeStageCode];

  // Official NIOS Curriculum Map 3-Group subject structure for the active learning stage
  const stageSubjectGroups = getStageSubjectGroups(activeObeStageCode);
  const stageSchemeHint = getStageSchemeHint(activeObeStageCode);

  // Recommended NIOS Class 10 year based on when the child turns 15 (minimum NIOS age is 14)
  const recommendedNiosYear = Math.max(
    2027,
    Math.min(2042, 2026 + Math.max(1, 15 - activeChildAge))
  );

  // Ideal / Recommended weeks to complete the full NIOS syllabus for this child's stage & custom subjects
  const idealWeeksMeta = getIdealSyllabusWeeksForStage(
    activeObeStageCode,
    (quiz.customSubjects || []).length
  );
  const activeTargetSyllabusWeeks =
    quiz.targetSyllabusWeeks || idealWeeksMeta.idealWeeks;

  const toggleDayInList = (list: DayOfWeek[], day: DayOfWeek): DayOfWeek[] => {
    return list.includes(day) ? list.filter((d) => d !== day) : [...list, day];
  };

  const toggleSubjectInList = (
    list: NiosSubject[],
    subj: NiosSubject
  ): NiosSubject[] => {
    return list.includes(subj) ? list.filter((s) => s !== subj) : [...list, subj];
  };

  const syncParentSubjectsForStage = (
    prevQuiz: QuizInput,
    nextAge: number,
    nextClassLevel?: string
  ) => {
    const nextStageCode = resolveObeStageCode(nextAge, nextClassLevel);
    const customList = prevQuiz.customSubjects || [];
    const stageDefaults = getDefaultParentSubjectsForStage(nextStageCode);

    return {
      parentASubjects: normalizeSubjectsForStage(
        prevQuiz.parentA.subjectsComfortable,
        nextStageCode,
        customList,
        stageDefaults.parentA
      ),
      parentBSubjects: normalizeSubjectsForStage(
        prevQuiz.parentB.subjectsComfortable,
        nextStageCode,
        customList,
        stageDefaults.parentB
      ),
    };
  };

  const renderGroupedSubjectSelector = (targetParent: 'parentA' | 'parentB') => {
    const selectedList = quiz[targetParent].subjectsComfortable;
    const customSubjects = quiz.customSubjects || [];
    // On Parent B's step, subjects Parent A already guides are shown but cannot be selected.
    const takenByParentA = new Set(
      targetParent === 'parentB'
        ? quiz.parentA.subjectsComfortable.map((s) => s.toLowerCase())
        : []
    );
    const isTakenByParentA = (subjectLabel: string) => takenByParentA.has(subjectLabel.toLowerCase());
    const takenByParentAText = `Guided by ${quiz.parentA.label}`;

    const handleToggleSubject = (subjectLabel: string) => {
      if (isTakenByParentA(subjectLabel)) return;
      setQuiz((prev) => ({
        ...prev,
        [targetParent]: {
          ...prev[targetParent],
          subjectsComfortable: toggleSubjectInList(
            prev[targetParent].subjectsComfortable,
            subjectLabel
          ),
        },
      }));
    };

    return (
      <div className="space-y-5">
        {/* Active Stage Curriculum Scheme Hint */}
        <div className="px-4 py-3 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span className="text-[var(--text-main)] font-medium leading-relaxed">
            {stripSubjectCodes(stageSchemeHint)}
          </span>
          <span className="font-mono font-bold text-[var(--accent-teal)] shrink-0">
            {selectedList.length} selected
          </span>
        </div>

        {/* 3 Official NIOS Curriculum Map Groups */}
        {stageSubjectGroups.map((group) => {
          const expandKey = `${targetParent}:${activeObeStageCode}:${group.key}`;
          const isExpanded = Boolean(expandedSubjectGroups[expandKey]);
          const moreSubjects = group.moreSubjects || [];
          // Always show any selected subjects from `moreSubjects` even when collapsed so nothing selected is hidden
          const selectedExtraSubjects = moreSubjects.filter((item) =>
            selectedList.includes(item.label)
          );
          const visibleSubjects = isExpanded
            ? [...group.subjects, ...moreSubjects]
            : [
                ...group.subjects,
                ...selectedExtraSubjects.filter(
                  (extra) => !group.subjects.some((s) => s.code === extra.code)
                ),
              ];
          const groupSelectedCount = [...group.subjects, ...moreSubjects].filter((item) =>
            selectedList.includes(item.label)
          ).length;

          return (
            <div
              key={group.key}
              className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-main)]">
                    {group.title}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">{group.ruleHint}</p>
                </div>
                <span className="text-[11px] font-mono font-semibold text-[var(--accent-teal)] shrink-0">
                  {groupSelectedCount} selected
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleSubjects.map((item) => {
                  const takenByA = isTakenByParentA(item.label);
                  const selected = !takenByA && selectedList.includes(item.label);
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => handleToggleSubject(item.label)}
                      disabled={takenByA}
                      title={takenByA ? `${takenByParentAText} — choose a different subject for ${quiz.parentB.label}` : undefined}
                      className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left font-semibold text-sm flex items-center justify-between gap-2 transition-all ${
                        takenByA
                          ? 'bg-amber-50 text-amber-900 border-amber-300 border-dashed cursor-not-allowed'
                          : selected
                            ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] cursor-pointer'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-slate-300 cursor-pointer'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {displaySubjectCode(item.code) && (
                          <span
                            className={`font-mono text-[11px] px-1.5 py-0.5 rounded shrink-0 ${
                              takenByA
                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                : selected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)]'
                            }`}
                          >
                            {displaySubjectCode(item.code)}
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate">{displaySubjectName(item.name)}</span>
                          {item.bookNote && (
                            <span
                              className={`block text-[11px] font-normal leading-snug ${
                                takenByA ? 'text-amber-800/80' : selected ? 'text-white/85' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {item.bookNote}
                            </span>
                          )}
                          {takenByA && (
                            <span className="block text-[11px] font-semibold text-amber-700">
                              {takenByParentAText}
                            </span>
                          )}
                        </span>
                      </span>
                      {takenByA ? (
                        <Lock className="w-4 h-4 shrink-0 text-amber-600" aria-hidden="true" />
                      ) : (
                        selected && <CheckCircle2 className="w-4 h-4 shrink-0" />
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
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer pt-1"
                >
                  {isExpanded ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>
                        Show fewer {group.key === 'GROUP_1' ? 'languages' : 'pre-vocational subjects'}
                      </span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>
                        Show all {group.subjects.length + moreSubjects.length} official{' '}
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

        {/* User-Added Custom Subjects (always remain visible even when toggled off) */}
        {customSubjects.length > 0 && (
          <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--text-main)]">
                Custom Subjects Added by You
              </h3>
              <span className="text-[11px] font-mono font-semibold text-[var(--accent-teal)]">
                {customSubjects.filter((c) => !isTakenByParentA(c) && selectedList.includes(c)).length} selected
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {customSubjects.map((customSubj) => {
                const takenByA = isTakenByParentA(customSubj);
                const selected = !takenByA && selectedList.includes(customSubj);
                return (
                  <button
                    key={customSubj}
                    type="button"
                    onClick={() => handleToggleSubject(customSubj)}
                    disabled={takenByA}
                    title={takenByA ? `${takenByParentAText} — choose a different subject for ${quiz.parentB.label}` : undefined}
                    className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left font-semibold text-sm flex items-center justify-between gap-2 transition-all ${
                      takenByA
                        ? 'bg-amber-50 text-amber-900 border-amber-300 border-dashed cursor-not-allowed'
                        : selected
                          ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] cursor-pointer'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-slate-300 cursor-pointer'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{customSubj}</span>
                      {takenByA && (
                        <span className="block text-[11px] font-semibold text-amber-700">{takenByParentAText}</span>
                      )}
                    </span>
                    {takenByA ? (
                      <Lock className="w-4 h-4 shrink-0 text-amber-600" aria-hidden="true" />
                    ) : (
                      selected && <CheckCircle2 className="w-4 h-4 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const handleAddCustomSubject = (targetParent: 'parentA' | 'parentB') => {
    const trimmed = newCustomSubjectInput.trim();
    if (!trimmed) return;
    setQuiz((prev) => {
      const existingCustom = prev.customSubjects || [];
      const updatedCustom = existingCustom.some(
        (s) => s.toLowerCase() === trimmed.toLowerCase()
      )
        ? existingCustom
        : [...existingCustom, trimmed];

      const parentObj = prev[targetParent];
      const takenByParentA =
        targetParent === 'parentB' &&
        prev.parentA.subjectsComfortable.some((s) => s.toLowerCase() === trimmed.toLowerCase());
      const alreadySelected =
        takenByParentA ||
        parentObj.subjectsComfortable.some((s) => s.toLowerCase() === trimmed.toLowerCase());
      const updatedParentSubjects = alreadySelected
        ? parentObj.subjectsComfortable
        : [...parentObj.subjectsComfortable, trimmed];

      return {
        ...prev,
        customSubjects: updatedCustom,
        [targetParent]: {
          ...parentObj,
          subjectsComfortable: updatedParentSubjects,
        },
      };
    });
    setNewCustomSubjectInput('');
  };

  const handleAgeChange = (newAge: number) => {
    const clamped = Math.max(5, Math.min(16, newAge));
    const approxBirthYear = 2026 - clamped;
    const currentDobSuffix =
      quiz.childDateOfBirth && /^\d{4}-\d{2}-\d{2}$/.test(quiz.childDateOfBirth)
        ? quiz.childDateOfBirth.slice(4)
        : '-06-15';
    const updatedDob = `${approxBirthYear}${currentDobSuffix}`;

    let autoLevel = NIOS_CLASS_LEVEL_OPTIONS[1];
    if (clamped <= 7) autoLevel = NIOS_CLASS_LEVEL_OPTIONS[0];
    else if (clamped <= 10) autoLevel = NIOS_CLASS_LEVEL_OPTIONS[1];
    else if (clamped <= 13) autoLevel = NIOS_CLASS_LEVEL_OPTIONS[2];
    else autoLevel = NIOS_CLASS_LEVEL_OPTIONS[3];

    const suggestedYear = Math.max(2027, Math.min(2042, 2026 + Math.max(1, 15 - clamped)));

    setQuiz((prev) => {
      const synced = syncParentSubjectsForStage(prev, clamped, autoLevel);
      return {
        ...prev,
        childAgeYears: clamped,
        childDateOfBirth: updatedDob,
        childClassLevel: autoLevel,
        targetNiosYear: suggestedYear,
        parentA: {
          ...prev.parentA,
          subjectsComfortable: synced.parentASubjects,
        },
        parentB: {
          ...prev.parentB,
          subjectsComfortable: synced.parentBSubjects,
        },
      };
    });
  };

  const handleNext = () => {
    if (step < TOTAL_STEPS) {
      setStep(step + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      onComplete(quiz);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      onBackToChildren();
    }
  };

  const handleAddHelper = () => {
    if (newHelperDays.length === 0) return;
    const defaultLabel =
      newHelperRole === 'grandparent'
        ? 'Grandfather / Grandmother'
        : newHelperRole === 'relative'
        ? 'Family Relative'
        : newHelperRole === 'guardian'
        ? 'Co-Guardian'
        : newHelperRole === 'pod'
        ? 'Local NIOS Pod'
        : 'Subject Tutor';
    const item: HelperAvailability = {
      id: 'h-' + Date.now(),
      role: newHelperRole,
      label: newHelperLabel.trim() || defaultLabel,
      days: newHelperDays,
      startTime: newHelperStart,
      endTime: newHelperEnd,
      isParent: newHelperIsParent,
      isRelative: newHelperIsRelative,
      isGuardian: newHelperIsGuardian,
    };
    setQuiz((prev) => ({ ...prev, helpers: [...prev.helpers, item] }));
    setNewHelperLabel('');
  };

  const handleRemoveHelper = (id: string) => {
    setQuiz((prev) => ({
      ...prev,
      helpers: prev.helpers.filter((h) => h.id !== id),
    }));
  };

  const handleAddActivity = () => {
    if (!newActTitle.trim() || newActDays.length === 0) return;
    const item: ChildFixedActivity = {
      id: 'act-' + Date.now(),
      title: newActTitle.trim(),
      days: newActDays,
      startTime: newActStart,
      endTime: newActEnd,
    };
    setQuiz((prev) => ({
      ...prev,
      childActivities: [...prev.childActivities, item],
    }));
    setNewActTitle('');
  };

  const handleQuickToggleSuggestedActivity = (preset: {
    title: string;
    days: DayOfWeek[];
    startTime: string;
    endTime: string;
  }) => {
    const exists = quiz.childActivities.some(
      (a) => a.title.toLowerCase() === preset.title.toLowerCase()
    );
    if (exists) {
      setQuiz((prev) => ({
        ...prev,
        childActivities: prev.childActivities.filter(
          (a) => a.title.toLowerCase() !== preset.title.toLowerCase()
        ),
      }));
    } else {
      setQuiz((prev) => ({
        ...prev,
        childActivities: [
          ...prev.childActivities,
          {
            id: 'act-preset-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
            title: preset.title,
            days: preset.days,
            startTime: preset.startTime,
            endTime: preset.endTime,
          },
        ],
      }));
    }
  };

  const handleRemoveActivity = (id: string) => {
    setQuiz((prev) => ({
      ...prev,
      childActivities: prev.childActivities.filter((a) => a.id !== id),
    }));
  };

  const progressPercentage = Math.round((step / TOTAL_STEPS) * 100);

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)] py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Progress Bar Header */}
        <div className="mb-6 gs-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-[var(--text-main)] mb-2.5">
            <span>
              {t.quiz.stepOf
                .replace('{current}', String(step))
                .replace('{total}', String(TOTAL_STEPS))}{' '}
              <span className="text-[var(--text-muted)] font-normal">
                · Planning for {activeChildTitleName} (Age {activeChildAge})
              </span>
            </span>
            <span className="font-mono tabular-nums text-[var(--accent-teal)]">
              {progressPercentage}% Complete
            </span>
          </div>
          <div
            className="w-full h-2.5 bg-[var(--bg-canvas)] rounded-full overflow-hidden border border-[var(--border-subtle)]"
            role="progressbar"
            aria-valuenow={step}
            aria-valuemin={1}
            aria-valuemax={TOTAL_STEPS}
          >
            <div
              className="h-full bg-[var(--accent-teal)] transition-all duration-200 rounded-full"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </div>

        {/* Question Card (One Question Per Screen) */}
        <div className="gs-card rounded-2xl p-6 sm:p-8">
          {/* QUESTION 1: Kid's Details & Homeschooling Starting Point */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                  01 / 10 · Child’s Details & Homeschooling Starting Point
                </p>
                <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
                  Tell us about your child and how they are starting homeschooling
                </h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  We use your child's age to set daily study time and keep sessions short (max 45 minutes for under-10s).
                </p>
              </div>

              {/* Starting Mode Selector: Directly Starting vs Transitioning */}
              <div>
                <span className="block text-sm font-semibold text-[var(--text-main)] mb-2">
                  How is your kid starting their homeschooling journey?
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        id: 'direct_start' as StartingPathway,
                        title: 'Directly Starting Homeschooling',
                        desc: 'Starting fresh from home (no prior formal school or beginning foundational learning directly at home)',
                      },
                      {
                        id: 'school_transition' as StartingPathway,
                        title: 'Transitioning from Regular School',
                        desc: 'Moving from a CBSE, ICSE, IB, or State Board school to a personalised NIOS home schedule',
                      },
                    ] as const
                  ).map((mode) => {
                    const selected = quiz.startingPathway === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setQuiz({ ...quiz, startingPathway: mode.id })}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--text-main)] shadow-2xs'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-main)] hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold text-sm">
                          <span>{mode.title}</span>
                          {selected && (
                            <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                          {mode.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Child Name & Age Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="quiz-child-name"
                    className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Child’s First Name or Nickname
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="quiz-child-name"
                      type="text"
                      value={quiz.childName || ''}
                      onChange={(e) => setQuiz({ ...quiz, childName: e.target.value })}
                      placeholder="e.g., Aarav or Ananya"
                      className="gs-input w-full min-h-[48px] pl-10 pr-4 py-2 rounded-xl text-base"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="quiz-child-age"
                    className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Child’s Current Age (5 – 16 Years)
                  </label>
                  <select
                    id="quiz-child-age"
                    value={activeChildAge}
                    onChange={(e) => handleAgeChange(parseInt(e.target.value, 10))}
                    className="gs-input w-full min-h-[48px] px-4 py-2 rounded-xl font-mono tabular-nums text-base cursor-pointer"
                  >
                    {Array.from({ length: 12 }, (_, idx) => 5 + idx).map((age) => {
                      const cfg = getAgeBandConfig(age);
                      return (
                        <option key={age} value={age}>
                          {age} years old
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Date of Birth & NIOS Level */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="quiz-child-dob"
                    className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Date of Birth
                  </label>
                  <input
                    id="quiz-child-dob"
                    type="date"
                    value={quiz.childDateOfBirth || ''}
                    onChange={(e) => {
                      const dob = e.target.value;
                      const inferred = inferChildAgeYears(dob, undefined);
                      let autoLevel = NIOS_CLASS_LEVEL_OPTIONS[1];
                      if (inferred <= 7) autoLevel = NIOS_CLASS_LEVEL_OPTIONS[0];
                      else if (inferred <= 10) autoLevel = NIOS_CLASS_LEVEL_OPTIONS[1];
                      else if (inferred <= 13) autoLevel = NIOS_CLASS_LEVEL_OPTIONS[2];
                      else autoLevel = NIOS_CLASS_LEVEL_OPTIONS[3];

                      setQuiz((prev) => {
                        const synced = syncParentSubjectsForStage(prev, inferred, autoLevel);
                        return {
                          ...prev,
                          childDateOfBirth: dob,
                          childAgeYears: inferred,
                          childClassLevel: autoLevel,
                          parentA: {
                            ...prev.parentA,
                            subjectsComfortable: synced.parentASubjects,
                          },
                          parentB: {
                            ...prev.parentB,
                            subjectsComfortable: synced.parentBSubjects,
                          },
                        };
                      });
                    }}
                    className="gs-input w-full min-h-[48px] px-4 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="quiz-child-level"
                    className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    NIOS Learning Stage
                  </label>
                  <select
                    id="quiz-child-level"
                    value={quiz.childClassLevel || NIOS_CLASS_LEVEL_OPTIONS[1]}
                    onChange={(e) => {
                      const nextLevel = e.target.value;
                      setQuiz((prev) => {
                        const synced = syncParentSubjectsForStage(
                          prev,
                          prev.childAgeYears || activeChildAge,
                          nextLevel
                        );
                        return {
                          ...prev,
                          childClassLevel: nextLevel,
                          parentA: {
                            ...prev.parentA,
                            subjectsComfortable: synced.parentASubjects,
                          },
                          parentB: {
                            ...prev.parentB,
                            subjectsComfortable: synced.parentBSubjects,
                          },
                        };
                      });
                    }}
                    className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl text-sm cursor-pointer"
                  >
                    {NIOS_CLASS_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Live Age-Band Rule Preview Box */}
              <div className="p-4 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/25 text-xs sm:text-sm text-[var(--text-main)] space-y-1">
                <p className="font-bold text-[var(--accent-teal)]">
                  What this means for {activeChildTitleName}:
                </p>
                <p className="font-mono tabular-nums text-xs">
                  • Focused Daily Study: <strong>{ageBandInfo.minHoursPerDay}–{ageBandInfo.maxHoursPerDay} hours/day</strong>{' '}
                  · Parent-Led Share: <strong>{Math.round(ageBandInfo.parentLedShare * 100)}%</strong>{' '}
                  · Max Block Length: <strong>{ageBandInfo.maxBlockMinutes} mins</strong>
                  {activeChildAge < 10 ? ' (short sessions for under-10s)' : ''}
                </p>
              </div>
            </div>
          )}

          {/* QUESTION 2: Parent A Job Type, Working Days, Hours, Commute & Sleep */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                  02 / 10 · Parent A Work Pattern, Hours & Mumbai Commute
                </p>
                <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
                  What is Parent A’s job type, work hours, commute, and sleep window?
                </h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  We subtract work hours, round-trip Mumbai commute, and sleep so no block ever collides with Parent A’s commitments.
                </p>
              </div>

              <div>
                <label
                  htmlFor="pa-label-input"
                  className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                >
                  Parent A Name / Role Label
                </label>
                <input
                  id="pa-label-input"
                  type="text"
                  value={quiz.parentA.label}
                  onChange={(e) =>
                    setQuiz({
                      ...quiz,
                      parentA: { ...quiz.parentA, label: e.target.value },
                    })
                  }
                  className="gs-input w-full min-h-[48px] px-4 py-2 rounded-xl text-base"
                />
              </div>

              {/* Separate flags for Parent, Relative & Guardian */}
              <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-main)]">
                    How is this person related to {activeChildTitleName}?
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={quiz.parentA.isParent ?? true}
                      onChange={(e) =>
                        setQuiz({
                          ...quiz,
                          parentA: { ...quiz.parentA, isParent: e.target.checked },
                        })
                      }
                      className="w-4 h-4 rounded text-[var(--accent-teal)]"
                    />
                    <span>Parent</span>
                  </label>

                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={quiz.parentA.isRelative ?? false}
                      onChange={(e) =>
                        setQuiz({
                          ...quiz,
                          parentA: { ...quiz.parentA, isRelative: e.target.checked },
                        })
                      }
                      className="w-4 h-4 rounded text-[var(--accent-teal)]"
                    />
                    <span>Relative</span>
                  </label>

                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={quiz.parentA.isGuardian ?? true}
                      onChange={(e) =>
                        setQuiz({
                          ...quiz,
                          parentA: { ...quiz.parentA, isGuardian: e.target.checked },
                        })
                      }
                      className="w-4 h-4 rounded text-[var(--accent-teal)]"
                    />
                    <span>Guardian</span>
                  </label>

                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/30 text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={quiz.parentA.isAccountUser ?? true}
                      onChange={(e) =>
                        setQuiz({
                          ...quiz,
                          parentA: {
                            ...quiz.parentA,
                            isAccountUser: e.target.checked,
                          },
                          parentB: e.target.checked
                            ? { ...quiz.parentB, isAccountUser: false }
                            : quiz.parentB,
                        })
                      }
                      className="w-4 h-4 rounded text-[var(--accent-teal)]"
                    />
                    <span>This is me (I manage this account)</span>
                  </label>
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-[var(--text-main)] mb-2.5">
                  Select Job Type
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {JOB_TYPE_OPTIONS.map((opt) => {
                    const selected = quiz.parentA.jobType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setQuiz({
                            ...quiz,
                            parentA: { ...quiz.parentA, jobType: opt.value },
                          })
                        }
                        className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--text-main)] shadow-2xs'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-main)] hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold text-sm">
                          <span>{opt.label}</span>
                          {selected && (
                            <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-1">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {quiz.parentA.jobType !== 'not_working' && (
                <>
                  <div>
                    <span className="block text-sm font-semibold text-[var(--text-main)] mb-2">
                      Which days of the week does {quiz.parentA.label} work?
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {DAYS_OF_WEEK.map((day) => {
                        const active = quiz.parentA.workDays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() =>
                              setQuiz({
                                ...quiz,
                                parentA: {
                                  ...quiz.parentA,
                                  workDays: toggleDayInList(quiz.parentA.workDays, day),
                                },
                              })
                            }
                            className={`min-h-[44px] min-w-[52px] px-3.5 rounded-xl font-semibold text-sm border transition-all cursor-pointer ${
                              active
                                ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    <div>
                      <label
                        htmlFor="pa-work-start"
                        className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                      >
                        Work Start Time
                      </label>
                      <input
                        id="pa-work-start"
                        type="time"
                        value={quiz.parentA.workStart}
                        onChange={(e) =>
                          setQuiz({
                            ...quiz,
                            parentA: { ...quiz.parentA, workStart: e.target.value },
                          })
                        }
                        className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-base"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="pa-work-end"
                        className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                      >
                        Work End Time
                      </label>
                      <input
                        id="pa-work-end"
                        type="time"
                        value={quiz.parentA.workEnd}
                        onChange={(e) =>
                          setQuiz({
                            ...quiz,
                            parentA: { ...quiz.parentA, workEnd: e.target.value },
                          })
                        }
                        className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-base"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="pa-commute"
                        className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                      >
                        One-Way Commute (mins)
                      </label>
                      <input
                        id="pa-commute"
                        type="number"
                        min={0}
                        max={180}
                        step={5}
                        value={quiz.parentA.commuteMinutes}
                        onChange={(e) =>
                          setQuiz({
                            ...quiz,
                            parentA: {
                              ...quiz.parentA,
                              commuteMinutes: Math.max(0, parseInt(e.target.value, 10) || 0),
                            },
                          })
                        }
                        className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-base"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="pa-sleep-start"
                    className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Usual Bedtime
                  </label>
                  <input
                    id="pa-sleep-start"
                    type="time"
                    value={quiz.parentA.sleepStart}
                    onChange={(e) =>
                      setQuiz({
                        ...quiz,
                        parentA: { ...quiz.parentA, sleepStart: e.target.value },
                      })
                    }
                    className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-base"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pa-sleep-end"
                    className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Usual Wake-Up Time
                  </label>
                  <input
                    id="pa-sleep-end"
                    type="time"
                    value={quiz.parentA.sleepEnd}
                    onChange={(e) =>
                      setQuiz({
                        ...quiz,
                        parentA: { ...quiz.parentA, sleepEnd: e.target.value },
                      })
                    }
                    className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-base"
                  />
                </div>
              </div>
            </div>
          )}

          {/* QUESTION 3: Parent A Subjects Comfortable Teaching */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                  03 / 10 · {quiz.parentA.label} Subject Comfort
                </p>
                <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
                  Which subjects is {quiz.parentA.label} comfortable guiding?
                </h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Subjects below are curated for <strong>{activeObeStageInfo.fullTitle}</strong> ({activeObeStageInfo.formalEquivalent}). Select all subjects you enjoy guiding, or add a new custom subject below.
                </p>
              </div>

              {renderGroupedSubjectSelector('parentA')}

              {/* Add New Subject Option */}
              <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5">
                <label
                  htmlFor="pa-add-custom-subject"
                  className="block text-xs font-semibold text-[var(--text-main)]"
                >
                  Add a New Subject for {activeChildTitleName}
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="pa-add-custom-subject"
                    type="text"
                    value={newCustomSubjectInput}
                    onChange={(e) => setNewCustomSubjectInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomSubject('parentA');
                      }
                    }}
                    placeholder="e.g., Marathi Literature, Sanskrit, Coding, French, Financial Literacy"
                    className="gs-input flex-1 min-h-[44px] px-3.5 py-2 rounded-xl text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCustomSubject('parentA')}
                    className="gs-btn-outline min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[var(--accent-teal)]" />
                    <span>Add New Subject</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* QUESTION 4: Parent B Job Type & Work Days */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                  04 / 10 · Parent B Work Pattern
                </p>
                <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
                  Does a second parent or co-guardian share teaching?
                </h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Configure Parent B’s job type and work days, or toggle off if you are planning as a single-parent household.
                </p>
              </div>

              <div className="flex items-center gap-3 p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <input
                  id="pb-enabled-toggle"
                  type="checkbox"
                  checked={quiz.parentB.enabled}
                  onChange={(e) =>
                    setQuiz({
                      ...quiz,
                      parentB: { ...quiz.parentB, enabled: e.target.checked },
                    })
                  }
                  className="w-5 h-5 rounded border-[var(--border-subtle)] text-[var(--accent-teal)]"
                />
                <label
                  htmlFor="pb-enabled-toggle"
                  className="text-sm font-semibold text-[var(--text-main)] cursor-pointer"
                >
                  Include Parent B / Co-Guardian in the weekly teaching schedule
                </label>
              </div>

              {quiz.parentB.enabled && (
                <>
                  <div>
                    <label
                      htmlFor="pb-label-input"
                      className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                    >
                      Parent B Name / Role Label
                    </label>
                    <input
                      id="pb-label-input"
                      type="text"
                      value={quiz.parentB.label}
                      onChange={(e) =>
                        setQuiz({
                          ...quiz,
                          parentB: { ...quiz.parentB, label: e.target.value },
                        })
                      }
                      className="gs-input w-full min-h-[48px] px-4 py-2 rounded-xl text-base"
                    />
                  </div>

                  {/* Separate flags for Parent, Relative & Guardian */}
                  <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5">
                    <span className="block text-xs font-semibold text-[var(--text-main)]">
                      How is this person related to {activeChildTitleName}?
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={quiz.parentB.isParent ?? true}
                          onChange={(e) =>
                            setQuiz({
                              ...quiz,
                              parentB: { ...quiz.parentB, isParent: e.target.checked },
                            })
                          }
                          className="w-4 h-4 rounded text-[var(--accent-teal)]"
                        />
                        <span>Parent</span>
                      </label>

                      <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={quiz.parentB.isRelative ?? false}
                          onChange={(e) =>
                            setQuiz({
                              ...quiz,
                              parentB: { ...quiz.parentB, isRelative: e.target.checked },
                            })
                          }
                          className="w-4 h-4 rounded text-[var(--accent-teal)]"
                        />
                        <span>Relative</span>
                      </label>

                      <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={quiz.parentB.isGuardian ?? true}
                          onChange={(e) =>
                            setQuiz({
                              ...quiz,
                              parentB: { ...quiz.parentB, isGuardian: e.target.checked },
                            })
                          }
                          className="w-4 h-4 rounded text-[var(--accent-teal)]"
                        />
                        <span>Guardian</span>
                      </label>

                      <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/30 text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={quiz.parentB.isAccountUser ?? false}
                          onChange={(e) =>
                            setQuiz({
                              ...quiz,
                              parentB: {
                                ...quiz.parentB,
                                isAccountUser: e.target.checked,
                              },
                              parentA: e.target.checked
                                ? { ...quiz.parentA, isAccountUser: false }
                                : quiz.parentA,
                            })
                          }
                          className="w-4 h-4 rounded text-[var(--accent-teal)]"
                        />
                        <span>This is me (I manage this account)</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <span className="block text-sm font-semibold text-[var(--text-main)] mb-2.5">
                      Select Parent B Job Type
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {JOB_TYPE_OPTIONS.map((opt) => {
                        const selected = quiz.parentB.jobType === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setQuiz({
                                ...quiz,
                                parentB: { ...quiz.parentB, jobType: opt.value },
                              })
                            }
                            className={`min-h-[64px] p-4 rounded-xl border text-left transition-all cursor-pointer ${
                              selected
                                ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--text-main)] shadow-2xs'
                                : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-main)]'
                            }`}
                          >
                            <div className="flex items-center justify-between font-semibold text-sm">
                              <span>{opt.label}</span>
                              {selected && (
                                <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-[var(--text-muted)] mt-1">{opt.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {quiz.parentB.jobType !== 'not_working' && (
                    <div>
                      <span className="block text-sm font-semibold text-[var(--text-main)] mb-2.5">
                        Parent B Working Days
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {DAYS_OF_WEEK.map((day) => {
                          const active = quiz.parentB.workDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() =>
                                setQuiz({
                                  ...quiz,
                                  parentB: {
                                    ...quiz.parentB,
                                    workDays: toggleDayInList(quiz.parentB.workDays, day),
                                  },
                                })
                              }
                              className={`min-h-[48px] min-w-[56px] px-4 rounded-xl font-semibold text-sm border transition-all cursor-pointer ${
                                active
                                  ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                  : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* QUESTION 5: Parent B Work Hours, Commute & Sleep Window */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                  05 / 10 · {quiz.parentB.label} Hours & Commute
                </p>
                <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
                  {quiz.parentB.enabled
                    ? `What are ${quiz.parentB.label}’s work hours, commute, and sleep window?`
                    : 'Parent B is disabled — click Next to continue'}
                </h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Staggering Parent A and Parent B shifts often unlocks morning and evening 1-on-1 windows.
                </p>
              </div>

              {quiz.parentB.enabled ? (
                <>
                  {quiz.parentB.jobType !== 'not_working' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label
                          htmlFor="pb-work-start"
                          className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                        >
                          Work Start Time
                        </label>
                        <input
                          id="pb-work-start"
                          type="time"
                          value={quiz.parentB.workStart}
                          onChange={(e) =>
                            setQuiz({
                              ...quiz,
                              parentB: { ...quiz.parentB, workStart: e.target.value },
                            })
                          }
                          className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-base"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="pb-work-end"
                          className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                        >
                          Work End Time
                        </label>
                        <input
                          id="pb-work-end"
                          type="time"
                          value={quiz.parentB.workEnd}
                          onChange={(e) =>
                            setQuiz({
                              ...quiz,
                              parentB: { ...quiz.parentB, workEnd: e.target.value },
                            })
                          }
                          className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-base"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="pb-commute"
                          className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                        >
                          One-Way Commute (mins)
                        </label>
                        <input
                          id="pb-commute"
                          type="number"
                          min={0}
                          max={180}
                          step={5}
                          value={quiz.parentB.commuteMinutes}
                          onChange={(e) =>
                            setQuiz({
                              ...quiz,
                              parentB: {
                                ...quiz.parentB,
                                commuteMinutes: Math.max(
                                  0,
                                  parseInt(e.target.value, 10) || 0
                                ),
                              },
                            })
                          }
                          className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-base"
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="pb-sleep-start"
                        className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                      >
                        Usual Bedtime
                      </label>
                      <input
                        id="pb-sleep-start"
                        type="time"
                        value={quiz.parentB.sleepStart}
                        onChange={(e) =>
                          setQuiz({
                            ...quiz,
                            parentB: { ...quiz.parentB, sleepStart: e.target.value },
                          })
                        }
                        className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-base"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="pb-sleep-end"
                        className="block text-sm font-semibold text-[var(--text-main)] mb-1.5"
                      >
                        Usual Wake-Up Time
                      </label>
                      <input
                        id="pb-sleep-end"
                        type="time"
                        value={quiz.parentB.sleepEnd}
                        onChange={(e) =>
                          setQuiz({
                            ...quiz,
                            parentB: { ...quiz.parentB, sleepEnd: e.target.value },
                          })
                        }
                        className="gs-input w-full min-h-[48px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-base"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-muted)]">
                  Single-parent / solo-guardian mode active. We will optimise the timetable around {quiz.parentA.label} and your support helpers.
                </div>
              )}
            </div>
          )}

          {/* QUESTION 6: Parent B Subjects Comfortable Teaching */}
          {step === 6 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                  06 / 10 · {quiz.parentB.label} Subject Comfort
                </p>
                <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
                  {quiz.parentB.enabled
                    ? `Which subjects is ${quiz.parentB.label} comfortable guiding?`
                    : 'Parent B is disabled — click Next to continue'}
                </h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Subjects below match <strong>{activeObeStageInfo.fullTitle}</strong>. Splitting STEM and Languages between parents keeps weekday mornings and evenings balanced.
                </p>
              </div>

              {quiz.parentB.enabled && (
                <>
                  {renderGroupedSubjectSelector('parentB')}

                  {/* Add New Subject Option for Parent B */}
                  <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5">
                    <label
                      htmlFor="pb-add-custom-subject"
                      className="block text-xs font-semibold text-[var(--text-main)]"
                    >
                      Add a New Subject for {activeChildTitleName}
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        id="pb-add-custom-subject"
                        type="text"
                        value={newCustomSubjectInput}
                        onChange={(e) => setNewCustomSubjectInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomSubject('parentB');
                          }
                        }}
                        placeholder="e.g., Robotics, Astronomy, German, Music Theory, Vedic Maths"
                        className="gs-input flex-1 min-h-[44px] px-3.5 py-2 rounded-xl text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddCustomSubject('parentB')}
                        className="gs-btn-outline min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Plus className="w-4 h-4 text-[var(--accent-teal)]" />
                        <span>Add New Subject</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* QUESTION 7: Helpers (Grandfather / Grandmother / Relative / Guardian / Tutor / Pod) */}
          {step === 7 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                  07 / 10 · Family &amp; Helpers
                </p>
                <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
                  Do you have grandparents, relatives, co-guardians, tutors, or a local pod available?
                </h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Tell us who helps and when. You can mark each person as a parent, relative or guardian.
                </p>
              </div>

              {quiz.helpers.length > 0 && (
                <div className="space-y-2.5">
                  {quiz.helpers.map((h) => (
                    <div
                      key={h.id}
                      className="gs-subcard p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <p className="font-semibold text-[var(--text-main)] text-sm">
                          {h.label}{' '}
                          <span className="text-xs font-normal text-[var(--text-muted)]">
                            · {HELPER_ROLE_DISPLAY_LABELS[h.role] || h.role}
                          </span>
                        </p>
                        <p className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                          {h.days.join(', ')} · {h.startTime} – {h.endTime}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <label className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-main)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={h.isParent ?? false}
                              onChange={(e) =>
                                setQuiz((prev) => ({
                                  ...prev,
                                  helpers: prev.helpers.map((item) =>
                                    item.id === h.id
                                      ? { ...item, isParent: e.target.checked }
                                      : item
                                  ),
                                }))
                              }
                              className="w-3.5 h-3.5 rounded text-[var(--accent-teal)]"
                            />
                            <span>Parent</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-main)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={
                                h.isRelative ??
                                (h.role === 'grandparent' || h.role === 'relative')
                              }
                              onChange={(e) =>
                                setQuiz((prev) => ({
                                  ...prev,
                                  helpers: prev.helpers.map((item) =>
                                    item.id === h.id
                                      ? { ...item, isRelative: e.target.checked }
                                      : item
                                  ),
                                }))
                              }
                              className="w-3.5 h-3.5 rounded text-[var(--accent-teal)]"
                            />
                            <span>Relative</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-main)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={h.isGuardian ?? h.role === 'guardian'}
                              onChange={(e) =>
                                setQuiz((prev) => ({
                                  ...prev,
                                  helpers: prev.helpers.map((item) =>
                                    item.id === h.id
                                      ? { ...item, isGuardian: e.target.checked }
                                      : item
                                  ),
                                }))
                              }
                              className="w-3.5 h-3.5 rounded text-[var(--accent-teal)]"
                            />
                            <span>Guardian</span>
                          </label>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveHelper(h.id)}
                        aria-label={`Remove ${h.label}`}
                        className="min-h-[42px] min-w-[42px] rounded-xl text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer self-end sm:self-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="gs-subcard p-5 rounded-xl space-y-4">
                <h2 className="font-display text-sm font-bold text-[var(--text-main)]">
                  Add a Grandfather, Relative, Guardian, or Helper Window
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="helper-role-select"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                    >
                      Member / Helper Type
                    </label>
                    <select
                      id="helper-role-select"
                      value={newHelperRole}
                      onChange={(e) => {
                        const roleVal = e.target.value as
                          | 'grandparent'
                          | 'relative'
                          | 'guardian'
                          | 'tutor'
                          | 'pod';
                        setNewHelperRole(roleVal);
                        if (roleVal === 'grandparent' || roleVal === 'relative') {
                          setNewHelperIsParent(false);
                          setNewHelperIsRelative(true);
                          setNewHelperIsGuardian(false);
                        } else if (roleVal === 'guardian') {
                          setNewHelperIsParent(false);
                          setNewHelperIsRelative(false);
                          setNewHelperIsGuardian(true);
                        } else {
                          setNewHelperIsParent(false);
                          setNewHelperIsRelative(false);
                          setNewHelperIsGuardian(false);
                        }
                      }}
                      className="gs-input w-full min-h-[44px] px-3 py-2 rounded-xl text-sm"
                    >
                      <option value="grandparent">Grandfather / Grandmother</option>
                      <option value="relative">Relative (Uncle / Aunt / Family Member)</option>
                      <option value="guardian">Co-Guardian / Legal Guardian</option>
                      <option value="tutor">Home / Online Tutor</option>
                      <option value="pod">Local Learning Pod / Co-op</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="helper-label-input"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                    >
                      Name / Description
                    </label>
                    <input
                      id="helper-label-input"
                      type="text"
                      value={newHelperLabel}
                      onChange={(e) => setNewHelperLabel(e.target.value)}
                      placeholder="e.g., Dada / Nana, Dadi, Uncle, Maths Tutor"
                      className="gs-input w-full min-h-[44px] px-3 py-2 rounded-xl text-sm"
                    />
                  </div>
                </div>

                {/* Separate Flags for Parent, Relative, and Guardian */}
                <div>
                  <span className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
                    Their role
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newHelperIsParent}
                        onChange={(e) => setNewHelperIsParent(e.target.checked)}
                        className="w-4 h-4 rounded text-[var(--accent-teal)]"
                      />
                      <span>Parent</span>
                    </label>
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newHelperIsRelative}
                        onChange={(e) => setNewHelperIsRelative(e.target.checked)}
                        className="w-4 h-4 rounded text-[var(--accent-teal)]"
                      />
                      <span>Relative</span>
                    </label>
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newHelperIsGuardian}
                        onChange={(e) => setNewHelperIsGuardian(e.target.checked)}
                        className="w-4 h-4 rounded text-[var(--accent-teal)]"
                      />
                      <span>Guardian</span>
                    </label>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
                    Available Days
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {DAYS_OF_WEEK.map((day) => {
                      const active = newHelperDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() =>
                            setNewHelperDays(toggleDayInList(newHelperDays, day))
                          }
                          className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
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
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="helper-start-time"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                    >
                      Start Time
                    </label>
                    <input
                      id="helper-start-time"
                      type="time"
                      value={newHelperStart}
                      onChange={(e) => setNewHelperStart(e.target.value)}
                      className="gs-input w-full min-h-[44px] px-3 py-2 rounded-xl font-mono tabular-nums text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="helper-end-time"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                    >
                      End Time
                    </label>
                    <input
                      id="helper-end-time"
                      type="time"
                      value={newHelperEnd}
                      onChange={(e) => setNewHelperEnd(e.target.value)}
                      className="gs-input w-full min-h-[44px] px-3 py-2 rounded-xl font-mono tabular-nums text-sm"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddHelper}
                  className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[var(--accent-teal)]" />
                  <span>Add Helper Window</span>
                </button>
              </div>
            </div>
          )}

          {/* QUESTION 8: Desired Fixed Activities & Classes to Integrate into Timetable */}
          {step === 8 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                  08 / 10 · Desired Activities, Sports & Classes to Integrate
                </p>
                <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
                  What fixed activities or classes would you like {activeChildName} to attend?
                </h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Select or add the sports, music, art, or peer classes you want integrated into {activeChildPossessive} weekly timetable. We keep these times free first and plan study around them.
                </p>
              </div>

              {/* 1-Click Suggested Activities to Integrate */}
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--accent-teal)] mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Quick-Select Popular Classes to Integrate into Timetable:</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SUGGESTED_DESIRED_ACTIVITIES.map((preset) => {
                    const isAdded = quiz.childActivities.some(
                      (a) => a.title.toLowerCase() === preset.title.toLowerCase()
                    );
                    return (
                      <button
                        key={preset.title}
                        type="button"
                        onClick={() => handleQuickToggleSuggestedActivity(preset)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-2 ${
                          isAdded
                            ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--text-main)]'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-main)] hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-xs sm:text-sm">{preset.title}</p>
                          <p className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                            {preset.days.join(', ')} · {preset.startTime}–{preset.endTime}
                          </p>
                        </div>
                        {isAdded ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                        ) : (
                          <Plus className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Currently Selected Activities to Integrate */}
              {quiz.childActivities.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Classes & Activities Integrated into {activeChildTitleName}’s Timetable ({quiz.childActivities.length}):
                  </p>
                  {quiz.childActivities.map((act) => (
                    <div
                      key={act.id}
                      className="gs-subcard p-4 rounded-xl flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-semibold text-[var(--text-main)] text-sm">
                          {act.title}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                          {act.days.join(', ')} · {act.startTime} – {act.endTime}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveActivity(act.id)}
                        aria-label={`Remove ${act.title}`}
                        className="min-h-[42px] min-w-[42px] rounded-xl text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Custom Activity Builder */}
              <div className="gs-subcard p-5 rounded-xl space-y-4">
                <h2 className="font-display text-sm font-bold text-[var(--text-main)]">
                  Add a Custom Activity or Class You Would Like {activeChildTitleName} to Attend
                </h2>
                <div>
                  <label
                    htmlFor="act-title-input"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                  >
                    Desired Activity / Class Name
                  </label>
                  <input
                    id="act-title-input"
                    type="text"
                    value={newActTitle}
                    onChange={(e) => setNewActTitle(e.target.value)}
                    placeholder="e.g., Cricket at Shivaji Park, Classical Vocal, Swimming, Theatre"
                    className="gs-input w-full min-h-[44px] px-3 py-2 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
                    Preferred Days
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {DAYS_OF_WEEK.map((day) => {
                      const active = newActDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() =>
                            setNewActDays(toggleDayInList(newActDays, day))
                          }
                          className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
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
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="act-start-time"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                    >
                      Preferred Start Time
                    </label>
                    <input
                      id="act-start-time"
                      type="time"
                      value={newActStart}
                      onChange={(e) => setNewActStart(e.target.value)}
                      className="gs-input w-full min-h-[44px] px-3 py-2 rounded-xl font-mono tabular-nums text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="act-end-time"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                    >
                      Preferred End Time
                    </label>
                    <input
                      id="act-end-time"
                      type="time"
                      value={newActEnd}
                      onChange={(e) => setNewActEnd(e.target.value)}
                      className="gs-input w-full min-h-[44px] px-3 py-2 rounded-xl font-mono tabular-nums text-sm"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddActivity}
                  className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[var(--accent-teal)]" />
                  <span>Integrate Activity into Timetable</span>
                </button>
              </div>
            </div>
          )}

          {/* QUESTION 9: Target NIOS Secondary Exam Year (Years Dropdown for Direct Homeschoolers) */}
          {step === 9 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                  09 / 10 · Target NIOS Secondary Milestone (Direct Homeschool & Transition Runway)
                </p>
                <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
                  Which year do you plan for {activeChildName} to appear for the NIOS Secondary (Class 10) exam?
                </h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Because families can start homeschooling directly from age 5 (or transition later), choose any target year from 2027 to 2042. NIOS requires a minimum age of 14 years for Secondary (Class 10) certification.
                </p>
              </div>

              {/* Years Dropdown (<select>) for Full 2027–2042 Runway */}
              <div className="gs-subcard p-5 rounded-xl space-y-4">
                <div>
                  <label
                    htmlFor="target-nios-year-select"
                    className="block text-sm font-semibold text-[var(--text-main)] mb-2 flex items-center gap-2"
                  >
                    <Calendar className="w-4 h-4 text-[var(--accent-teal)]" />
                    <span>Select Target NIOS Class 10 Certification Year</span>
                  </label>
                  <select
                    id="target-nios-year-select"
                    value={quiz.targetNiosYear}
                    onChange={(e) =>
                      setQuiz({
                        ...quiz,
                        targetNiosYear: parseInt(e.target.value, 10) || recommendedNiosYear,
                      })
                    }
                    className="gs-input w-full min-h-[52px] px-4 py-2.5 rounded-xl font-mono tabular-nums text-base font-semibold cursor-pointer"
                  >
                    {NIOS_EXAM_YEAR_OPTIONS.map((yr) => {
                      const projectedAge = activeChildAge + (yr - 2026);
                      const isRecommended = yr === recommendedNiosYear;
                      const eligibilityNote =
                        projectedAge < 14
                          ? `(Child ~${projectedAge} yrs — Early OBE foundation track)`
                          : isRecommended
                          ? `(Child ~${projectedAge} yrs — ★ Recommended Class 10 Target)`
                          : `(Child ~${projectedAge} yrs — Eligible for NIOS Secondary)`;
                      return (
                        <option key={yr} value={yr}>
                          {yr} {eligibilityNote}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
                  <span>
                    Based on {activeChildPossessive} current age ({activeChildAge} yrs), they will turn 15 in{' '}
                    <strong className="font-mono text-[var(--accent-teal)]">{recommendedNiosYear}</strong>.
                  </span>
                  {quiz.targetNiosYear !== recommendedNiosYear && (
                    <button
                      type="button"
                      onClick={() => setQuiz({ ...quiz, targetNiosYear: recommendedNiosYear })}
                      className="font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                    >
                      Use Recommended Year ({recommendedNiosYear})
                    </button>
                  )}
                </div>
              </div>

              {/* Parent Syllabus Pacing Selector: How many weeks should the full syllabus timetable be spread across? */}
              <div className="gs-subcard p-5 rounded-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[var(--text-main)]">
                      Across how many weeks should {activeChildPossessive} full {activeObeStageInfo.shortBadge} syllabus timetable be spread?
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Total Syllabus Volume: <strong className="text-[var(--text-main)]">{idealWeeksMeta.totalLessonsSummary}</strong> ({stripSubjectCodes(idealWeeksMeta.subjectBreakdown).replace(/\b[ABC]\d{3}(?:\s*[/–-]\s*[ABC]?\d{3})*\s+/g, '')}). Every week progresses through the next chapters &amp; weekend projects until 100% of the syllabus is completed.
                    </p>
                  </div>
                  <span className="inline-flex items-center px-3 py-1 rounded-lg bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] text-xs font-mono font-bold whitespace-nowrap shrink-0">
                    ★ Ideal / Recommended: {idealWeeksMeta.idealWeeks} Weeks
                  </span>
                </div>

                {/* Preset Pacing Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        label: 'Fast-Track Pace',
                        weeks: idealWeeksMeta.fastTrackWeeks,
                        desc: `${idealWeeksMeta.fastTrackWeeks} Weeks · Accelerated chapter coverage`,
                        isIdeal: false,
                      },
                      {
                        label: '★ Ideal / Recommended',
                        weeks: idealWeeksMeta.idealWeeks,
                        desc: `${idealWeeksMeta.idealWeeks} Weeks · Balanced working-parent pace`,
                        isIdeal: true,
                      },
                      {
                        label: 'Relaxed Full-Term',
                        weeks: idealWeeksMeta.relaxedWeeks,
                        desc: `${idealWeeksMeta.relaxedWeeks} Weeks (${idealWeeksMeta.relaxedRangeLabel})`,
                        isIdeal: false,
                      },
                    ] as const
                  ).map((preset) => {
                    const isSelected = activeTargetSyllabusWeeks === preset.weeks;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setQuiz({ ...quiz, targetSyllabusWeeks: preset.weeks });
                          saveChildTargetSyllabusWeeks(child.id, preset.weeks);
                        }}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] shadow-xs'
                            : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                        }`}
                      >
                        <div className="text-xs font-bold">{preset.label}</div>
                        <div
                          className={`text-lg font-mono font-bold mt-0.5 tabular-nums ${
                            isSelected ? 'text-white' : 'text-[var(--accent-teal)]'
                          }`}
                        >
                          {preset.weeks} Weeks
                        </div>
                        <div
                          className={`text-[11px] mt-1 ${
                            isSelected ? 'text-white/85' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {preset.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Number of Weeks Input (8 to 52 Weeks — No 8-Week Restriction) */}
                <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label
                    htmlFor="custom-syllabus-weeks-input"
                    className="text-xs font-semibold text-[var(--text-main)]"
                  >
                    Or choose any custom duration (8 to 52 weeks) to spread the syllabus:
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="custom-syllabus-weeks-input"
                      type="range"
                      min={8}
                      max={52}
                      step={1}
                      value={activeTargetSyllabusWeeks}
                      onChange={(e) => {
                        const val = Math.max(
                          8,
                          Math.min(52, parseInt(e.target.value, 10) || idealWeeksMeta.idealWeeks)
                        );
                        setQuiz({ ...quiz, targetSyllabusWeeks: val });
                        saveChildTargetSyllabusWeeks(child.id, val);
                      }}
                      className="w-32 sm:w-44 accent-[var(--accent-teal)] cursor-pointer"
                    />
                    <input
                      type="number"
                      min={8}
                      max={52}
                      value={activeTargetSyllabusWeeks}
                      onChange={(e) => {
                        const val = Math.max(
                          8,
                          Math.min(52, parseInt(e.target.value, 10) || idealWeeksMeta.idealWeeks)
                        );
                        setQuiz({ ...quiz, targetSyllabusWeeks: val });
                        saveChildTargetSyllabusWeeks(child.id, val);
                      }}
                      className="gs-input w-20 min-h-[38px] px-2.5 py-1 rounded-lg font-mono font-bold text-sm text-center tabular-nums"
                    />
                    <span className="text-xs font-mono font-semibold text-[var(--text-muted)]">
                      Weeks
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* QUESTION 10: Child's Learning Rhythm & Peak Energy Window */}
          {step === 10 && (
            <div className="space-y-7">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                  10 / 10 · Learning Rhythm &amp; Peak Energy Window
                </p>
                <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
                  How and when does {child.name || 'your child'} learn best?
                </h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Your choices directly tune block lengths, break spacing, weekday vs. weekend project balance, and when core Maths &amp; Language are scheduled.
                </p>
              </div>

              {/* Part A: Preferred Learning Rhythm & Focus Style */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[var(--text-main)]">
                    A. Preferred Learning Rhythm &amp; Focus Style
                  </h2>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    Shapes block duration &amp; weekend projects
                  </span>
                </div>
                <div className="space-y-3">
                  {(
                    [
                      {
                        id: 'steady_daily' as LearningRhythm,
                        title: 'Steady Daily Routine',
                        meta: `${
                          (quiz.childAgeYears || initialAge) < 10 ? '45-min' : '60-min'
                        } balanced blocks · Mon–Fri`,
                        subtitle:
                          'Consistent weekday study blocks with 15-minute breathers and standard Saturday/Sunday project studio.',
                      },
                      {
                        id: 'short_sprints' as LearningRhythm,
                        title: 'Short Focus Sprints',
                        meta: '30-min micro-blocks + 15-min reset breaks',
                        subtitle:
                          'Shorter, high-focus 30-minute sessions with frequent breaks—ideal for energetic or easily distracted learners.',
                      },
                      {
                        id: 'project_weekend' as LearningRhythm,
                        title: 'Project & Weekend-Heavy',
                        meta: 'Lighter weekdays · Expanded Sat–Sun studio',
                        subtitle:
                          'Keeps weekday academics at a gentle pace and shifts deeper hands-on NIOS projects & portfolio work to weekends.',
                      },
                    ] as const
                  ).map((item) => {
                    const selected =
                      (quiz.learningRhythm || 'steady_daily') === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setQuiz({ ...quiz, learningRhythm: item.id })
                        }
                        className={`w-full p-4 sm:p-5 rounded-2xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] shadow-2xs'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display font-bold text-base text-[var(--text-main)]">
                                {item.title}
                              </span>
                              <span className="text-[11px] font-mono font-semibold text-[var(--accent-teal)]">
                                · {item.meta}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 leading-relaxed">
                              {item.subtitle}
                            </p>
                          </div>
                          {selected && (
                            <CheckCircle2 className="w-5 h-5 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Part B: Child's Peak Energy Window */}
              <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[var(--text-main)]">
                    B. {activeChildPossessive} Peak Energy Window
                  </h2>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    Prioritizes core Maths &amp; Language
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: 'morning' as PeakEnergyWindow,
                        title: 'Morning Focuser',
                        windowLabel: '07:00 AM – 12:00 PM',
                        subtitle:
                          'Fresh and sharpest in the morning; tackles Maths & Languages early.',
                      },
                      {
                        id: 'afternoon' as PeakEnergyWindow,
                        title: 'Afternoon Steady',
                        windowLabel: '12:00 PM – 04:30 PM',
                        subtitle:
                          'Slow morning starter; concentrates best in mid-day or afternoon slots.',
                      },
                      {
                        id: 'evening' as PeakEnergyWindow,
                        title: 'Evening Learner',
                        windowLabel: '04:30 PM – 09:00 PM',
                        subtitle:
                          'Most engaged in late afternoon/evening alongside post-work parent windows.',
                      },
                    ] as const
                  ).map((item) => {
                    const selected =
                      (quiz.peakEnergyWindow || 'morning') === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setQuiz({ ...quiz, peakEnergyWindow: item.id })
                        }
                        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          selected
                            ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] shadow-2xs'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-sm text-[var(--text-main)]">
                              {item.title}
                            </span>
                            {selected && (
                              <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] font-mono font-semibold text-[var(--accent-amber)] mt-1">
                            {item.windowLabel}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">
                            {item.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Parent work, commute, and sleep windows always stay strictly protected — we schedule core subjects in your child&apos;s peak window first wherever an adult or independent slot is free.
                </p>
              </div>
            </div>
          )}

          {/* Navigation Footer inside Quiz Card */}
          <div className="mt-8 pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={handleBack}
              className="gs-btn-outline min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.quiz.backButton}</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="gs-btn-primary min-h-[50px] px-6 py-3 rounded-xl font-semibold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
            >
              <span>
                {step === TOTAL_STEPS ? t.quiz.finishButton : t.quiz.nextButton}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
