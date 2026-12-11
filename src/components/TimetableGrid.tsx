import React, { useState, useEffect } from 'react';
import {
  DayOfWeek,
  DAYS_OF_WEEK,
  WEEKDAYS,
  TimetableSlot,
  SlotRole,
  QuizInput,
  ScheduleRowCategory,
  OBE_STAGE_CURRICULUM_MAP,
  buildSelectedSubjectPlan,
  resolveObeStageCode,
  formatParentBusyWindowSummary,
  validateTimetableRules,
  repairParentOverlapsInSlots,
  findConflictFreeShiftedTime,
  generateTimetableIcs,
  buildWhatsAppShareUrl,
  timeToMinutes,
} from '../engine/timetableEngine.ts';
import {
  LayoutGrid,
  ListFilter,
  Clock,
  Download,
  Printer,
  Share2,
  GripVertical,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Copy,
  Check,
  Table2,
  Sparkles,
  BookOpen,
  PenTool,
  Compass,
  Palette,
  ShieldCheck,
  ChevronDown,
} from 'lucide-react';
import { displayLessonTitle, displaySubjectName, stripSubjectCodes } from '../lib/displayText.ts';
import { ALL_OBE_PROSPECTUS_SUBJECTS } from '../data/niosObeProspectusCatalog.ts';
import { subjectTint } from '../lib/subjectColors.ts';
import { DAY_TINTS } from './LandingHeroClay.tsx';

/** Official OBE subject name by code (e.g. B101 -> Hindi, B111 -> Marathi, B132 -> Painting). */
const OBE_SUBJECT_NAME_BY_CODE = new Map<string, string>(
  ALL_OBE_PROSPECTUS_SUBJECTS.flatMap((subj) =>
    [subj.codeA, subj.codeB, subj.codeC].filter((c): c is string => Boolean(c)).map((c) => [c.toUpperCase(), subj.name] as [string, string])
  )
);
/** Codes with their own chip rules below (Maths, EVS, Computer, Science, Social Science, English, IKT, Yoga/Vocational). */
const CODES_WITH_OWN_CHIP = /^[ABC](10[2-5]|109|116|14[5-9])$/;

/** Parent-facing wording for engine-generated slot text (stored values stay unchanged). */
const cleanPlannerText = (text: string | null | undefined): string =>
  stripSubjectCodes(
    String(text || '')
      .replace(/Extracted from\s+[^\s(:]+\.pdf/gi, 'From the NIOS book')
      .replace(/Self-Instructional Material/gi, 'NIOS study book')
      .replace(/\bIndependent SIM\b/g, 'Independent study')
      .replace(/\bSIM\b/g, 'NIOS study material')
      .replace(/"([^"]+)"/g, (_m, title: string) => `"${displayLessonTitle(title)}"`)
  );

const slotTitle = (slot: TimetableSlot): string => displayLessonTitle(slot.subject);
const slotLedBy = (slot: TimetableSlot): string => cleanPlannerText(slot.ledBy || slot.mentorLabel);
const slotConflictText = (slot: TimetableSlot, sep = ' · '): string =>
  (slot.conflictReasons || []).map(cleanPlannerText).join(sep);

interface TimetableGridProps {
  slots: TimetableSlot[];
  childName: string;
  oneLineSummary?: string;
  quizInput?: QuizInput;
  childAgeYears?: number;
  hideExportAndAudit?: boolean;
  onSlotsChange?: (updatedSlots: TimetableSlot[]) => void;
}

const DAY_FULL_NAMES: Record<DayOfWeek, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

/**
 * List view day groups: same colours as the landing page's "Challenge by challenge"
 * cards and the Courses subject chips (DAY_TINTS, the timetable's day palette).
 * Soft tinted panel, a stronger tint behind the day label, dark-shade text.
 */
const LEDGER_DAY_ORDER: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LEDGER_DAY_PALETTE = Object.fromEntries(
  LEDGER_DAY_ORDER.map((day, i) => {
    const [tint, ink] = DAY_TINTS[i % DAY_TINTS.length];
    return [
      day,
      {
        pill: `color-mix(in srgb, ${tint} 70%, #ffffff)`,
        panel: `color-mix(in srgb, ${tint} 40%, #f5f9ff)`,
        text: ink,
      },
    ];
  })
) as Record<DayOfWeek, { pill: string; panel: string; text: string }>;

/**
 * Colourful Day Column Header styles inspired by the Camp Khan Kids reference schedule
 */
const DAY_BOARD_HEADERS: Record<
  DayOfWeek,
  {
    headerBg: string;
    headerText: string;
    accentBadgeBg: string;
    accentBadgeText: string;
  }
> = {
  Mon: {
    headerBg: 'bg-[#8AE9E5]',
    headerText: 'text-[#0E383A]',
    accentBadgeBg: 'bg-[#0E383A]/10',
    accentBadgeText: 'text-[#0E383A]',
  },
  Tue: {
    headerBg: 'bg-[#CFF5B3]',
    headerText: 'text-[#18451E]',
    accentBadgeBg: 'bg-[#18451E]/10',
    accentBadgeText: 'text-[#18451E]',
  },
  Wed: {
    headerBg: 'bg-[#D8CBF8]',
    headerText: 'text-[#311A57]',
    accentBadgeBg: 'bg-[#311A57]/10',
    accentBadgeText: 'text-[#311A57]',
  },
  Thu: {
    headerBg: 'bg-[#FCE373]',
    headerText: 'text-[#5A3905]',
    accentBadgeBg: 'bg-[#5A3905]/10',
    accentBadgeText: 'text-[#5A3905]',
  },
  Fri: {
    headerBg: 'bg-[#FA983A]',
    headerText: 'text-[#4B1D04]',
    accentBadgeBg: 'bg-[#4B1D04]/10',
    accentBadgeText: 'text-[#4B1D04]',
  },
  Sat: {
    headerBg: 'bg-[#FBCFE8]',
    headerText: 'text-[#641237]',
    accentBadgeBg: 'bg-[#641237]/10',
    accentBadgeText: 'text-[#641237]',
  },
  Sun: {
    headerBg: 'bg-[#C7D2FE]',
    headerText: 'text-[#1E3A8A]',
    accentBadgeBg: 'bg-[#1E3A8A]/10',
    accentBadgeText: 'text-[#1E3A8A]',
  },
};

/**
 * 5 Learning Row Categories inspired by the reference schedule (Learn, Read, Write, Discover, Play)
 * mapped to NIOS OBE Level A, B, C & Secondary curriculum domains.
 */
const SCHEDULE_BOARD_ROWS: {
  id: ScheduleRowCategory;
  label: string;
  sublabel: string;
  rowBgClass: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'learn',
    label: 'Learn',
    sublabel: 'Concepts & Problem Solving',
    rowBgClass: 'bg-[#E3F3FB]',
    icon: <Sparkles className="w-4 h-4 text-[#0284C7]" />,
  },
  {
    id: 'read',
    label: 'Read',
    sublabel: 'Languages, Stories & EVS',
    rowBgClass: 'bg-white',
    icon: <BookOpen className="w-4 h-4 text-[#0F766E]" />,
  },
  {
    id: 'write',
    label: 'Write',
    sublabel: 'Writing, Workbooks & Computer',
    rowBgClass: 'bg-[#E3F3FB]',
    icon: <PenTool className="w-4 h-4 text-[#0284C7]" />,
  },
  {
    id: 'discover',
    label: 'Discover',
    sublabel: 'Exploring & Heritage',
    rowBgClass: 'bg-white',
    icon: <Compass className="w-4 h-4 text-[#D97706]" />,
  },
  {
    id: 'play',
    label: 'Play',
    sublabel: 'Arts, Crafts & Movement',
    rowBgClass: 'bg-[#E3F3FB]',
    icon: <Palette className="w-4 h-4 text-[#059669]" />,
  },
];

const ROLE_STYLES: Record<
  SlotRole,
  {
    border: string;
    bg: string;
    titleColor: string;
    tagText: string;
    indicatorColor: string;
  }
> = {
  parent_a: {
    border: 'border-[var(--accent-teal)]/30',
    bg: 'bg-[var(--accent-teal-soft)]',
    titleColor: 'text-[var(--text-main)]',
    tagText: 'Parent A Led',
    indicatorColor: 'text-[var(--accent-teal)]',
  },
  parent_b: {
    border: 'border-[var(--accent-teal)]/25',
    bg: 'bg-[var(--accent-teal-soft)]/70',
    titleColor: 'text-[var(--text-main)]',
    tagText: 'Parent B Led',
    indicatorColor: 'text-[var(--accent-teal)]',
  },
  helper: {
    border: 'border-[var(--accent-amber)]/30',
    bg: 'bg-[var(--accent-amber-soft)]',
    titleColor: 'text-[var(--text-main)]',
    tagText: 'Helper Covered',
    indicatorColor: 'text-amber-800',
  },
  self_study: {
    border: 'border-[var(--border-subtle)]',
    bg: 'bg-[var(--bg-canvas)]',
    titleColor: 'text-[var(--text-main)]',
    tagText: 'Self / Kids Session',
    indicatorColor: 'text-[var(--text-muted)]',
  },
  activity: {
    border: 'border-emerald-700/25',
    bg: 'bg-emerald-50/60',
    titleColor: 'text-[var(--text-main)]',
    tagText: 'Fixed Activity',
    indicatorColor: 'text-emerald-700',
  },
};

function resolveSlotSubjectFilterInfo(slot: TimetableSlot): {
  id: string;
  label: string;
} {
  const code = (slot.obeCode || '').trim().toUpperCase();
  const title = (slot.subject || '').trim();
  const lowerTitle = title.toLowerCase();

  // Official OBE languages and pre-vocational subjects (Hindi B101, Marathi B111, Painting B132 …)
  // are named by their code, so lesson titles never become chip labels.
  const officialName = !CODES_WITH_OWN_CHIP.test(code) ? OBE_SUBJECT_NAME_BY_CODE.get(code) : undefined;
  if (officialName) {
    return { id: `SUBJ_OBE_${code.slice(1)}`, label: officialName };
  }

  if (
    code === 'A103' ||
    code === 'B103' ||
    code === 'C103' ||
    code === 'NIOS 211' ||
    lowerTitle.includes('math')
  ) {
    const badge = code || 'MATH';
    return { id: `SUBJ_MATH_${badge}`, label: 'Mathematics' };
  }
  if (
    code === 'C105' ||
    code === 'NIOS 212' ||
    lowerTitle.includes('science & tech') ||
    lowerTitle.includes('science (c105)')
  ) {
    const badge = code || 'SCI';
    return { id: `SUBJ_SCI_${badge}`, label: 'Science & Tech' };
  }
  if (
    code === 'A102' ||
    code === 'B102' ||
    lowerTitle.includes('environmental studies') ||
    lowerTitle.includes('evs')
  ) {
    const badge = code || 'EVS';
    return { id: `SUBJ_EVS_${badge}`, label: 'EVS' };
  }
  if (
    code === 'C102' ||
    code === 'NIOS 213' ||
    lowerTitle.includes('social science')
  ) {
    const badge = code || 'SOC';
    return { id: `SUBJ_SOC_${badge}`, label: 'Social Science' };
  }
  if (
    code === 'C109' ||
    code === 'C-ENG' ||
    code === 'NIOS 202' ||
    lowerTitle.includes('english') ||
    lowerTitle.includes('early reading')
  ) {
    const badge = code || 'ENG';
    return { id: `SUBJ_ENG_${badge}`, label: 'English' };
  }
  if (
    code === 'A104' ||
    code === 'B104' ||
    code === 'C104' ||
    code === 'NIOS 229' ||
    lowerTitle.includes('computer') ||
    lowerTitle.includes('data entry')
  ) {
    const badge = code || 'COMP';
    return { id: `SUBJ_COMP_${badge}`, label: 'Computer Skills' };
  }
  if (
    code.includes('145') ||
    code.includes('146') ||
    code.includes('116') ||
    code.includes('148') ||
    lowerTitle.includes('veda') ||
    lowerTitle.includes('vijnana') ||
    lowerTitle.includes('sanskrit') ||
    lowerTitle.includes('ramayana')
  ) {
    // One chip for the whole Indian Knowledge Tradition (weekday B145/B146 and weekend B145 alike).
    return { id: 'SUBJ_IKT', label: 'Indian Knowledge & Sanskrit' };
  }
  if (
    code.includes('147') ||
    code.includes('149') ||
    lowerTitle.includes('yoga') ||
    lowerTitle.includes('vocational')
  ) {
    return { id: 'SUBJ_YOGA', label: 'Yoga & Vocational' };
  }
  if (
    code.includes('214') ||
    code.includes('215') ||
    lowerTitle.includes('economics') ||
    lowerTitle.includes('business')
  ) {
    return { id: 'SUBJ_ECON_214', label: 'Economics & Business' };
  }
  if (
    code.includes('223') ||
    code.includes('225') ||
    lowerTitle.includes('darshan') ||
    lowerTitle.includes('home science')
  ) {
    return {
      id: 'SUBJ_DARSHAN_223',
      label: 'Darshan & Home Science',
    };
  }
  if (slot.type === 'buffer' || lowerTitle.includes('buffer')) {
    return { id: 'SUBJ_BUFFER', label: 'Weekend Buffer & Review' };
  }
  if (slot.role === 'activity' || slot.type === 'activity') {
    return { id: 'SUBJ_ACTIVITY', label: 'Sports & Activities' };
  }

  const fallbackLabel =
    title.split('—')[0].split(':')[0].trim() || 'General Study';
  const fallbackDisplayLabel =
    displaySubjectName(displayLessonTitle(title).split('—')[0].split(':')[0]) || 'General Study';
  const fallbackId = `SUBJ_OTHER_${fallbackLabel
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')}`;
  return { id: fallbackId, label: fallbackDisplayLabel };
}

export const TimetableGrid: React.FC<TimetableGridProps> = ({
  slots,
  childName,
  oneLineSummary,
  quizInput,
  childAgeYears = 9,
  hideExportAndAudit = false,
  onSlotsChange,
}) => {
  const [localSlots, setLocalSlots] = useState<TimetableSlot[]>(slots);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek | 'ALL'>('ALL');
  const [roleFilter, setRoleFilter] = useState<SlotRole | 'ALL'>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'board' | 'cards' | 'ledger'>('ledger'); // List view opens by default
  const [boardShowWeekends, setBoardShowWeekends] = useState<boolean>(false);
  const [density, setDensity] = useState<'comfortable' | 'compact'>('compact');
  // List view: each day's group starts collapsed; parents tap a day to expand it.
  const [expandedLedgerDays, setExpandedLedgerDays] = useState<Partial<Record<DayOfWeek, boolean>>>({});
  const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
  const [dragOverDay, setDragOverDay] = useState<DayOfWeek | null>(null);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  const obeStageCode = resolveObeStageCode(
    childAgeYears,
    quizInput?.childClassLevel
  );
  const obeStageInfo = OBE_STAGE_CURRICULUM_MAP[obeStageCode];

  useEffect(() => {
    if (quizInput) {
      const repaired = repairParentOverlapsInSlots(slots, quizInput, childAgeYears);
      const { annotatedBlocks } = validateTimetableRules(repaired, quizInput, childAgeYears);
      setLocalSlots(annotatedBlocks);
    } else {
      setLocalSlots(slots);
    }
  }, [slots, quizInput, childAgeYears]);

  const applySlotMutation = (nextSlots: TimetableSlot[]) => {
    const sorted = [...nextSlots].sort((a, b) => {
      const dayDiff = DAYS_OF_WEEK.indexOf(a.day) - DAYS_OF_WEEK.indexOf(b.day);
      if (dayDiff !== 0) return dayDiff;
      return timeToMinutes(a.start || a.startTime) - timeToMinutes(b.start || b.startTime);
    });

    if (quizInput) {
      const repaired = repairParentOverlapsInSlots(sorted, quizInput, childAgeYears);
      const { annotatedBlocks } = validateTimetableRules(repaired, quizInput, childAgeYears);
      setLocalSlots(annotatedBlocks);
      onSlotsChange?.(annotatedBlocks);
    } else {
      setLocalSlots(sorted);
      onSlotsChange?.(sorted);
    }
  };

  // Move a block to a target day (via Drag-and-Drop or Day dropdown)
  const handleMoveBlockToDay = (blockId: string, targetDay: DayOfWeek) => {
    const updated = localSlots.map((b) =>
      b.id === blockId ? { ...b, day: targetDay } : b
    );
    applySlotMutation(updated);
  };

  // Shift a block's start/end time by deltaMinutes while skipping parent work/commute/sleep windows
  const handleShiftBlockTime = (blockId: string, deltaMinutes: number) => {
    const updated = localSlots.map((b) => {
      if (b.id !== blockId) return b;
      const shifted = findConflictFreeShiftedTime(b, localSlots, deltaMinutes, quizInput);
      return {
        ...b,
        start: shifted.start,
        end: shifted.end,
        startTime: shifted.start,
        endTime: shifted.end,
      };
    });
    applySlotMutation(updated);
  };

  const handleResetSchedule = () => {
    if (quizInput) {
      const repaired = repairParentOverlapsInSlots(slots, quizInput, childAgeYears);
      const { annotatedBlocks } = validateTimetableRules(repaired, quizInput, childAgeYears);
      setLocalSlots(annotatedBlocks);
      onSlotsChange?.(annotatedBlocks);
    } else {
      setLocalSlots(slots);
      onSlotsChange?.(slots);
    }
  };

  // Export .ics Calendar File
  const handleDownloadIcs = () => {
    const summaryText =
      oneLineSummary || `${childName} ${obeStageInfo.shortBadge} Weekly Timetable`;
    const icsContent = generateTimetableIcs(localSlots, childName, summaryText);
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gharshala-${childName.toLowerCase().replace(/\s+/g, '-')}-timetable.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Export / Print PDF
  const handlePrintPdf = () => {
    window.print();
  };

  const computedSummary =
    oneLineSummary ||
    (() => {
      const pa = (
        localSlots
          .filter((s) => s.role === 'parent_a')
          .reduce((a, b) => a + b.durationMinutes, 0) / 60
      ).toFixed(1);
      const pb = (
        localSlots
          .filter((s) => s.role === 'parent_b')
          .reduce((a, b) => a + b.durationMinutes, 0) / 60
      ).toFixed(1);
      const h = (
        localSlots
          .filter((s) => s.role === 'helper')
          .reduce((a, b) => a + b.durationMinutes, 0) / 60
      ).toFixed(1);
      const self = (
        localSlots
          .filter((s) => s.role === 'self_study' && s.type !== 'buffer')
          .reduce((a, b) => a + b.durationMinutes, 0) / 60
      ).toFixed(1);
      return `Parent A: ${pa}h/wk · Parent B: ${pb}h/wk · Helpers: ${h}h/wk · Independent: ${self}h/wk`;
    })();

  const whatsAppUrl = buildWhatsAppShareUrl(childName, computedSummary, localSlots);

  const handleCopyWhatsAppSummary = async () => {
    try {
      await navigator.clipboard.writeText(
        `GharShalaHub NIOS Timetable (${childName}): ${computedSummary}`
      );
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2500);
    } catch {
      // ignore clipboard error
    }
  };

  // Extract distinct subjects present in localSlots for the Subject Filter bar
  const subjectFilterOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const s of localSlots) {
      const info = resolveSlotSubjectFilterInfo(s);
      if (!map.has(info.id)) {
        map.set(info.id, info.label);
      }
    }
    return [
      { id: 'ALL', label: 'All Subjects' },
      ...Array.from(map.entries()).map(([id, label]) => ({ id, label })),
    ];
  }, [localSlots]);

  useEffect(() => {
    if (
      subjectFilter !== 'ALL' &&
      !subjectFilterOptions.some((opt) => opt.id === subjectFilter)
    ) {
      setSubjectFilter('ALL');
    }
  }, [subjectFilter, subjectFilterOptions]);

  const filteredSlots = localSlots.filter((s) => {
    if (selectedDay !== 'ALL' && s.day !== selectedDay) return false;
    if (roleFilter !== 'ALL' && s.role !== roleFilter) return false;
    if (
      subjectFilter !== 'ALL' &&
      resolveSlotSubjectFilterInfo(s).id !== subjectFilter
    ) {
      return false;
    }
    return true;
  });

  const activeDays = selectedDay === 'ALL' ? DAYS_OF_WEEK : [selectedDay];
  const boardColumns: DayOfWeek[] = boardShowWeekends ? DAYS_OF_WEEK : WEEKDAYS;

  const totalAcademicMinutes = filteredSlots
    .filter((s) => s.role !== 'activity' && s.type !== 'buffer')
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  const conflictingBlocks = localSlots.filter((s) => s.hasConflict);

  // The stage is already shown in the header; drop it from the start of the summary line.
  const displaySummary = cleanPlannerText(
    computedSummary.startsWith(`${obeStageInfo.shortBadge} · `)
      ? computedSummary.slice(`${obeStageInfo.shortBadge} · `.length)
      : computedSummary
  );
  const rowCategoryLabel = (slot: TimetableSlot): string =>
    SCHEDULE_BOARD_ROWS.find((r) => r.id === (slot.rowCategory || 'read'))?.label || 'Read';

  return (
    <div className="space-y-5">
      {/* One-Line Summary of Hours Per Person + Export (.ics, PDF, WhatsApp) Bar */}
      {!hideExportAndAudit && (
        <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--accent-teal)]">
              {obeStageInfo.fullTitle} · Weekly plan
            </div>
            <p className="text-xs sm:text-sm font-mono tabular-nums font-semibold text-[var(--text-main)]">
              {displaySummary}
            </p>
          </div>

          {/* Export to .ics, PDF, and Share-to-WhatsApp Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadIcs}
              className="gs-btn-outline min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              title="Download .ics calendar file for Google / Apple / Outlook Calendar"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
              <span>Export .ics</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="gs-btn-outline min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              title="Print or Save as PDF"
            >
              <Printer className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
              <span>Export PDF</span>
            </button>

            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="gs-btn-primary min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share to WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleCopyWhatsAppSummary}
              className="gs-btn-outline min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer"
              title="Copy summary text"
            >
              {copiedWhatsApp ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Parent working, commuting & sleeping hours kept free */}
      {!hideExportAndAudit && quizInput && (
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-[var(--text-main)]">
              <ShieldCheck className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
              <span>
                Your work, commute and sleep hours are kept free
              </span>
            </div>
            <span className="font-mono text-[11px] font-semibold text-[var(--accent-teal)]">
              Subjects:{' '}
              {(() => {
                const plan = buildSelectedSubjectPlan(obeStageCode, quizInput);
                return plan.length > 0
                  ? plan.map((p) => p.name).join(' · ')
                  : obeStageInfo.coreSubjectNames.map(displaySubjectName).join(' · ');
              })()}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold text-[var(--text-main)]">
                {quizInput.parentA.label || 'Parent A'}'s busy hours (kept free):
              </span>
              <span className="font-mono">
                Work+Commute: {formatParentBusyWindowSummary(quizInput.parentA)} · Sleep:{' '}
                {quizInput.parentA.sleepStart}–{quizInput.parentA.sleepEnd}
              </span>
            </div>

            {quizInput.parentB.enabled && (
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-[var(--text-main)]">
                  {quizInput.parentB.label || 'Parent B'}'s busy hours (kept free):
                </span>
                <span className="font-mono">
                  Work+Commute: {formatParentBusyWindowSummary(quizInput.parentB)} · Sleep:{' '}
                  {quizInput.parentB.sleepStart}–{quizInput.parentB.sleepEnd}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Live Conflict Detection Banner (Red Outline Alert if user drags/shifts a block into a forbidden window) */}
      {conflictingBlocks.length > 0 ? (
        <div className="p-4 rounded-xl bg-red-50 border-2 border-red-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs sm:text-sm font-bold text-red-900">
                {conflictingBlocks.length} session(s) clash with busy hours (shown in red)
              </p>
              <ul className="mt-1 text-xs text-red-800 space-y-0.5 list-disc list-inside">
                {conflictingBlocks.map((cb) => (
                  <li key={cb.id}>
                    <span className="font-mono font-semibold">
                      {cb.day} {cb.start || cb.startTime}–{cb.end || cb.endTime} ({displayLessonTitle(cb.subject)}):
                    </span>{' '}
                    {slotConflictText(cb)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetSchedule}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white border border-red-300 text-red-800 text-xs font-semibold hover:bg-red-100 flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo changes</span>
          </button>
        </div>
      ) : (
        !hideExportAndAudit && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/25 text-xs text-[var(--text-main)]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
              <span>
                <strong>All checks passed:</strong>{' '}
                no clashes with your busy hours, short sessions, weekends kept for projects.
              </span>
            </div>
          </div>
        )
      )}

      {/* Control Toolbar: View Switcher (List view | Visual Schedule Board | Day Cards) & Filters */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        {/* Left: View Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setViewMode('ledger')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'ledger'
                ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <ListFilter className="w-3.5 h-3.5" />
            <span>List view</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'board'
                ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>Visual Schedule Board</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              viewMode === 'cards'
                ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Day Cards (Drag &amp; Drop)</span>
          </button>

        </div>

        {/* Right: Contextual Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'board' ? (
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs">
              <button
                type="button"
                onClick={() => setBoardShowWeekends(false)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  !boardShowWeekends
                    ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                Mon – Fri (5-Day Board)
              </button>
              <button
                type="button"
                onClick={() => setBoardShowWeekends(true)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  boardShowWeekends
                    ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                Mon – Sun (+ Weekend Projects)
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedDay('ALL')}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  selectedDay === 'ALL'
                    ? 'bg-[var(--accent-teal)] text-white'
                    : 'gs-btn-outline text-[var(--text-main)]'
                }`}
              >
                All 7 Days
              </button>
              {DAYS_OF_WEEK.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    selectedDay === day
                      ? 'bg-[var(--accent-teal)] text-white'
                      : 'gs-btn-outline text-[var(--text-main)]'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          )}

          {/* Mentor / Role Filter */}
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            {(
              [
                { id: 'ALL', label: 'All Mentors' },
                { id: 'parent_a', label: 'Parent A' },
                { id: 'parent_b', label: 'Parent B' },
                { id: 'helper', label: 'Helpers' },
                { id: 'self_study', label: 'Self / Kids' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRoleFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  roleFilter === f.id
                    ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Subject Filter Bar (Similar to Parent A, Parent B, Helpers, Self / Kids Filter) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2">
        <div className="flex flex-wrap items-center gap-1 p-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] w-full">
          <span className="px-2.5 py-1 text-[11px] font-mono uppercase tracking-wider font-semibold text-[var(--accent-teal)] shrink-0">
            Filter by Subject:
          </span>
          {subjectFilterOptions.map((subj) => (
            <button
              key={subj.id}
              type="button"
              onClick={() => setSubjectFilter(subj.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                subjectFilter === subj.id
                  ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              {subj.label}
            </button>
          ))}
        </div>
      </div>

      {/* ========================================================================
          VIEW MODE 1: VISUAL SCHEDULE BOARD (Inspired by Camp Khan Kids Reference)
         ======================================================================== */}
      {viewMode === 'board' && (
        <div className="rounded-3xl bg-gradient-to-b from-[#7CC7F8] via-[#8AD2FA] to-[#74C0F3] p-4 sm:p-6 lg:p-8 shadow-md border-2 border-[#5BB2EC] relative overflow-hidden">
          {/* Top Illustrated Schedule Board Header Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 relative z-10">
            <div className="flex items-center gap-3.5">
              {/* Tilted Polaroid-Style Level Emblem Badge */}
              <div className="hidden sm:flex flex-col items-center justify-center w-16 h-16 rounded-xl bg-white p-1.5 shadow-md -rotate-3 border-2 border-white shrink-0">
                <div className="w-full h-full rounded-lg bg-[#E3F3FB] flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-[10px] font-bold text-[#0284C7] leading-none">
                    NIOS
                  </span>
                  <span className="font-display text-xs font-extrabold text-[#0F172A] mt-0.5 leading-tight">
                    {obeStageCode === 'LEVEL_A'
                      ? 'LVL A'
                      : obeStageCode === 'LEVEL_B'
                      ? 'LVL B'
                      : obeStageCode === 'LEVEL_C'
                      ? 'LVL C'
                      : 'STD 10'}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B2545] tracking-tight">
                  {childName}’s {obeStageInfo.shortBadge}: Weekly Schedule
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-[#0F365E] mt-0.5">
                  {obeStageInfo.formalEquivalent} · Planned around your work &amp; sleep hours
                </p>
              </div>
            </div>

            {/* Right Brand & Curriculum Lockup */}
            <div className="flex flex-col md:items-end shrink-0">
              <span className="font-display text-lg sm:text-xl font-extrabold text-[#0B2545] tracking-tight">
                GharShalaHub Kids
              </span>
              <span className="text-xs font-bold text-[#0D4A3E] bg-white/80 px-2.5 py-0.5 rounded-md mt-0.5">
                NIOS study material · English medium
              </span>
            </div>
          </div>

          {/* Main 2D Schedule Board Table (Categories on Left × Colourful Days Across Top) */}
          <div className="rounded-2xl overflow-hidden shadow-lg border-2 border-white/90 bg-white relative z-10">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[780px]">
                <thead>
                  <tr>
                    {/* Top-Left Corner Cell */}
                    <th className="w-36 sm:w-44 py-4 px-4 bg-[#9ADAF8] border-b border-r border-[#B8E2F4] text-left align-middle">
                      <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[#0B2545] block">
                        Daily Rhythm
                      </span>
                      <span className="text-[11px] font-semibold text-[#16426B] font-normal">
                        Subject areas
                      </span>
                    </th>

                    {/* Colourful Day Column Headers */}
                    {boardColumns.map((day) => {
                      const dayHeader = DAY_BOARD_HEADERS[day];
                      const daySlots = localSlots.filter(
                        (s) =>
                          s.day === day &&
                          (roleFilter === 'ALL' ? true : s.role === roleFilter) &&
                          (subjectFilter === 'ALL'
                            ? true
                            : resolveSlotSubjectFilterInfo(s).id === subjectFilter)
                      );
                      const dayFocusedMins = daySlots
                        .filter((s) => s.role !== 'activity' && s.type !== 'buffer')
                        .reduce((acc, b) => acc + b.durationMinutes, 0);

                      return (
                        <th
                          key={day}
                          className={`py-3.5 px-3 ${dayHeader.headerBg} ${dayHeader.headerText} border-b border-r last:border-r-0 border-[#B8E2F4] text-center align-middle`}
                        >
                          <div className="font-display text-lg sm:text-xl font-extrabold tracking-tight">
                            {DAY_FULL_NAMES[day]}
                          </div>
                          <div
                            className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums ${dayHeader.accentBadgeBg} ${dayHeader.accentBadgeText}`}
                          >
                            {(dayFocusedMins / 60).toFixed(1)}h study
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody>
                  {SCHEDULE_BOARD_ROWS.map((row) => (
                    <tr
                      key={row.id}
                      className={`${row.rowBgClass} border-b last:border-b-0 border-[#C5E4F3]`}
                    >
                      {/* Left Category Header Cell (Learn, Read, Write, Discover, Play) */}
                      <td className="py-5 px-4 border-r border-[#C5E4F3] align-middle bg-[#DDF0FA]/70">
                        <div className="flex items-center gap-2">
                          {row.icon}
                          <span className="font-display text-lg sm:text-xl font-extrabold text-[#112A46]">
                            {row.label}
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-[#3B5B7C] mt-0.5 leading-snug">
                          {row.sublabel}
                        </p>
                      </td>

                      {/* Day Cells for this Row Category */}
                      {boardColumns.map((day) => {
                        const cellBlocks = localSlots.filter((s) => {
                          if (s.day !== day) return false;
                          if (roleFilter !== 'ALL' && s.role !== roleFilter) return false;
                          if (
                            subjectFilter !== 'ALL' &&
                            resolveSlotSubjectFilterInfo(s).id !== subjectFilter
                          ) {
                            return false;
                          }
                          return (s.rowCategory || 'read') === row.id;
                        });

                        return (
                          <td
                            key={`${row.id}-${day}`}
                            className="p-3 border-r last:border-r-0 border-[#C5E4F3] align-middle text-center min-w-[148px]"
                          >
                            {cellBlocks.length === 0 ? (
                              <div className="py-3 text-[11px] text-slate-400 font-medium">
                                {day === 'Sat' || day === 'Sun'
                                  ? 'Free / Family Rest'
                                  : 'Free Window'}
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                {cellBlocks.map((slot) => {
                                  const isConflict = Boolean(slot.hasConflict);
                                  const isParentLed =
                                    slot.role === 'parent_a' || slot.role === 'parent_b';

                                  return (
                                    <div
                                      key={slot.id}
                                      className={`group rounded-xl p-2.5 transition-all text-center ${
                                        isConflict
                                          ? 'bg-red-50 border-2 border-red-600 ring-2 ring-red-400/30'
                                          : 'hover:bg-white/90 hover:shadow-xs border border-transparent hover:border-[#9ADAF8]'
                                      }`}
                                    >
                                      {/* Topic / Activity Title (Clean centered prose like reference image) */}
                                      <p className="font-sans text-xs sm:text-[13px] font-bold text-[#102A43] leading-snug">
                                        {slotTitle(slot)}
                                      </p>

                                      {/* Time Window & OBE Code */}
                                      <p className="mt-1 font-mono tabular-nums text-[11px] font-semibold text-[#0284C7]">
                                        {slot.start || slot.startTime} – {slot.end || slot.endTime}{' '}
                                        <span className="text-[#486581]">
                                          ({slot.durationMinutes}m)
                                        </span>
                                      </p>

                                      {/* Mentor / Parent Attribution */}
                                      <p
                                        className={`mt-0.5 text-[11px] font-semibold ${
                                          isConflict
                                            ? 'text-red-700'
                                            : isParentLed
                                            ? 'text-[#0F766E]'
                                            : slot.role === 'helper'
                                            ? 'text-[#B45309]'
                                            : 'text-[#486581]'
                                        }`}
                                      >
                                        {slotLedBy(slot)}
                                      </p>

                                      {/* Conflict Reason if any */}
                                      {isConflict && slot.conflictReasons && (
                                        <p className="mt-1 text-[10px] font-bold text-red-700 bg-red-100 rounded px-1.5 py-0.5">
                                          {slotConflictText(slot)}
                                        </p>
                                      )}

                                      {/* Quick Time Shift Controls (-30m / +30m) */}
                                      <div className="mt-1.5 pt-1.5 border-t border-slate-200/70 flex items-center justify-center gap-1.5 opacity-85 group-hover:opacity-100">
                                        <button
                                          type="button"
                                          onClick={() => handleShiftBlockTime(slot.id, -30)}
                                          className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[10px] font-semibold text-slate-700 hover:border-[#0284C7] cursor-pointer"
                                          title="Shift 30 minutes earlier"
                                        >
                                          -30m
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleShiftBlockTime(slot.id, 30)}
                                          className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[10px] font-semibold text-slate-700 hover:border-[#0284C7] cursor-pointer"
                                          title="Shift 30 minutes later"
                                        >
                                          +30m
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bottom Weekend Summary Strip inside the Schedule Board when in 5-Day Mode */}
          {!boardShowWeekends && (
            <div className="mt-4 rounded-2xl bg-white/95 p-4 border border-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#102A43]">
              <div className="space-y-0.5">
                <span className="font-display font-bold text-sm text-[#0B2545] block">
                  Weekend Projects &amp; Free Sunday Half-Day
                </span>
                <span>
                  <strong>Saturday:</strong> {stripSubjectCodes(obeStageInfo.saturdayProjectTitle)} ·{' '}
                  <strong>Sunday:</strong> Free Half-Day (09:00–12:00) &amp;{' '}
                  {stripSubjectCodes(obeStageInfo.sundayProjectTitle)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setBoardShowWeekends(true)}
                className="px-3.5 py-2 rounded-xl bg-[#0284C7] text-white font-bold text-xs cursor-pointer whitespace-nowrap shrink-0 hover:bg-[#0369A1]"
              >
                Show Sat &amp; Sun Columns →
              </button>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================
          VIEW MODE 2: LIST VIEW TABLE
         ======================================================================== */}
      {viewMode === 'ledger' && (
        <div className="gs-card rounded-3xl p-4 sm:p-6 bg-[var(--bg-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <p className="text-sm text-[var(--text-muted)]">
              Showing <span className="font-semibold text-[var(--text-main)]">{filteredSlots.length} blocks</span> for {childName}
            </p>
            <button
              type="button"
              onClick={() =>
                setDensity(density === 'compact' ? 'comfortable' : 'compact')
              }
              className="gs-btn-outline min-h-[40px] px-4 rounded-full text-xs font-semibold cursor-pointer"
            >
              Row density: {density === 'compact' ? 'Compact' : 'Comfortable'}
            </button>
          </div>

          <div className="space-y-3">
            {DAYS_OF_WEEK
              .map((day) => ({ day, slots: filteredSlots.filter((s) => s.day === day) }))
              .filter((group) => group.slots.length > 0)
              .map((group) => {
                const dayColours = LEDGER_DAY_PALETTE[group.day];
                const isOpen = Boolean(expandedLedgerDays[group.day]);
                const panelId = `ledger-day-${group.day}`;
                return (
                <section
                  key={group.day}
                  aria-label={`${group.day} schedule`}
                  className="rounded-2xl overflow-hidden"
                  style={{ backgroundColor: dayColours.panel }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedLedgerDays((prev) => ({ ...prev, [group.day]: !prev[group.day] }))
                    }
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className="w-full flex items-center gap-3 px-3 sm:px-4 py-3 text-left cursor-pointer"
                  >
                    <span
                      className="inline-flex items-center min-h-[34px] px-4 rounded-full text-sm font-bold"
                      style={{ backgroundColor: dayColours.pill, color: dayColours.text }}
                    >
                      {group.day}
                    </span>
                    <span className="text-xs font-semibold" style={{ color: dayColours.text }}>
                      {group.slots.length} {group.slots.length === 1 ? 'block' : 'blocks'} ·{' '}
                      {group.slots.reduce((sum, s) => sum + (s.durationMinutes || 0), 0)} min
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`ml-auto w-5 h-5 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      style={{ color: dayColours.text }}
                    />
                  </button>

                  {isOpen && (
                  <ul id={panelId} className={`px-3 sm:px-4 pb-3 sm:pb-4 ${density === 'compact' ? 'space-y-2.5' : 'space-y-4'}`}>
                    {group.slots.map((slot) => {
                      const style = ROLE_STYLES[slot.role];
                      const subjectInfo = resolveSlotSubjectFilterInfo(slot);
                      const tint = subjectTint(subjectInfo.id);
                      const words = subjectInfo.label.split(/[\s&]+/).filter(Boolean);
                      const abbr = (
                        words.length > 1 ? words[0][0] + words[1][0] : subjectInfo.label.slice(0, 2)
                      ).toUpperCase();
                      const pad = density === 'compact' ? 'p-3 sm:p-3.5' : 'p-4 sm:p-5';
                      return (
                        <li
                          key={slot.id}
                          className={`gs-ledger-row rounded-2xl ${pad} flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 ${
                            slot.hasConflict ? 'gs-ledger-row-conflict' : ''
                          }`}
                        >
                          <div className="sm:w-28 shrink-0">
                            <p className="font-mono tabular-nums text-sm font-bold text-[var(--text-main)] whitespace-nowrap">
                              {slot.start || slot.startTime} – {slot.end || slot.endTime}
                            </p>
                            <p className="font-mono tabular-nums text-xs text-[var(--text-muted)]">
                              {slot.durationMinutes} min
                            </p>
                          </div>

                          <div className="flex items-center gap-3.5 flex-1 min-w-0">
                            <span
                              aria-hidden="true"
                              className="gs-subject-blob w-11 h-11 shrink-0 rounded-2xl grid place-items-center text-white text-sm font-extrabold"
                              style={{ backgroundColor: tint.solid }}
                            >
                              {abbr}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold" style={{ color: tint.deep }}>
                                {subjectInfo.label}
                                <span className="font-semibold text-[var(--text-muted)]"> · {rowCategoryLabel(slot)}</span>
                              </p>
                              <p className="font-semibold text-[var(--text-main)] leading-snug">
                                {slotTitle(slot)}
                              </p>
                              {slot.hasConflict ? (
                                <p className="text-xs font-semibold text-red-700 mt-0.5">
                                  Clashes with: {slotConflictText(slot, ', ')}
                                </p>
                              ) : (
                                cleanPlannerText(slot.notes) && (
                                  <p className="text-xs text-[var(--text-muted)] mt-0.5">{cleanPlannerText(slot.notes)}</p>
                                )
                              )}
                            </div>
                          </div>

                          <span className={`gs-ledger-lead self-start sm:self-center shrink-0 inline-flex items-center min-h-[32px] px-3.5 rounded-full gap-2 text-xs font-semibold text-[var(--text-main)]`}>
                            <span aria-hidden="true" className={`w-2 h-2 rounded-full bg-current ${style.indicatorColor}`} />
                            {slotLedBy(slot)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  )}
                </section>
                );
              })}
          </div>
        </div>
      )}

      {/* ========================================================================
          VIEW MODE 3: DAY CARDS (DRAG & DROP)
         ======================================================================== */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {activeDays.map((day) => {
            const daySlots = filteredSlots.filter((s) => s.day === day);
            const totalDayMins = daySlots
              .filter((s) => s.role !== 'activity' && s.type !== 'buffer')
              .reduce((acc, s) => acc + s.durationMinutes, 0);
            const isDropTarget = dragOverDay === day;

            return (
              <div
                key={day}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverDay !== day) setDragOverDay(day);
                }}
                onDragLeave={() => {
                  if (dragOverDay === day) setDragOverDay(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverDay(null);
                  if (draggedBlockId) {
                    handleMoveBlockToDay(draggedBlockId, day);
                    setDraggedBlockId(null);
                  }
                }}
                className={`gs-card rounded-xl p-4 flex flex-col justify-between transition-all ${
                  isDropTarget
                    ? 'ring-2 ring-[var(--accent-teal)] bg-[var(--accent-teal-soft)]/40'
                    : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--border-subtle)]">
                    <div>
                      <h3 className="font-display font-bold text-base text-[var(--text-main)]">
                        {DAY_FULL_NAMES[day]}
                      </h3>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {day === 'Sat' || day === 'Sun'
                          ? 'Projects & free time'
                          : 'Daily schedule'}
                      </span>
                    </div>
                    <span className="text-xs font-mono tabular-nums font-semibold text-[var(--accent-teal)]">
                      {(totalDayMins / 60).toFixed(1)}h focused
                    </span>
                  </div>

                  {daySlots.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                      Drop a block here or adjust filters.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {daySlots.map((slot) => {
                        const style = ROLE_STYLES[slot.role];
                        const isConflict = Boolean(slot.hasConflict);
                        return (
                          <div
                            key={slot.id}
                            draggable
                            onDragStart={() => setDraggedBlockId(slot.id)}
                            onDragEnd={() => {
                              setDraggedBlockId(null);
                              setDragOverDay(null);
                            }}
                            className={`p-3 rounded-lg transition-all cursor-grab active:cursor-grabbing ${
                              isConflict
                                ? 'border-2 border-red-600 bg-red-50/95 ring-2 ring-red-500/20'
                                : `border ${style.border} ${style.bg}`
                            }`}
                          >
                            {/* Top Row: Time Window + Block Type */}
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="font-mono tabular-nums font-semibold text-[var(--text-main)] flex items-center gap-1">
                                <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                                <Clock className="w-3 h-3 text-[var(--accent-teal)] shrink-0" />
                                {slot.start || slot.startTime} – {slot.end || slot.endTime}
                              </span>
                              <span
                                className={`font-mono text-[10px] uppercase font-bold ${
                                  isConflict ? 'text-red-700' : style.indicatorColor
                                }`}
                              >
                                {slot.durationMinutes}m
                              </span>
                            </div>

                            {/* Subject Title */}
                            <p className={`font-semibold text-sm ${style.titleColor} leading-snug`}>
                              {slotTitle(slot)}
                            </p>

                            {/* LedBy */}
                            <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                              Led by:{' '}
                              <span className="font-medium text-[var(--text-main)]">
                                {slotLedBy(slot)}
                              </span>
                            </p>

                            {/* Red Conflict Explanation if violated */}
                            {isConflict && slot.conflictReasons && (
                              <div className="mt-2 p-2 rounded bg-red-100/90 border border-red-300 text-[11px] font-semibold text-red-900 flex items-start gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 text-red-700 shrink-0 mt-0.5" />
                                <span>{slotConflictText(slot)}</span>
                              </div>
                            )}

                            {/* Interactive Controls: Shift Time (±30m) or Move Day */}
                            <div className="mt-2 pt-2 border-t border-[var(--border-subtle)]/70 flex items-center justify-between gap-2 text-[11px]">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleShiftBlockTime(slot.id, -30)}
                                  className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono text-[10px] hover:border-[var(--accent-teal)] cursor-pointer"
                                  title="Move 30 minutes earlier"
                                >
                                  -30m
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleShiftBlockTime(slot.id, 30)}
                                  className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono text-[10px] hover:border-[var(--accent-teal)] cursor-pointer"
                                  title="Move 30 minutes later"
                                >
                                  +30m
                                </button>
                              </div>

                              <label className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                                <span>Day:</span>
                                <select
                                  value={slot.day}
                                  onChange={(e) =>
                                    handleMoveBlockToDay(slot.id, e.target.value as DayOfWeek)
                                  }
                                  className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-1 py-0.5 font-semibold text-[var(--text-main)] cursor-pointer"
                                >
                                  {DAYS_OF_WEEK.map((d) => (
                                    <option key={d} value={d}>
                                      {d}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
