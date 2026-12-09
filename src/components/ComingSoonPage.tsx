import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Heart,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Plus,
  Sparkles,
} from 'lucide-react';
import { GharShalaLogo } from './GharShalaLogo.tsx';
import {
  joinLaunchWaitlist,
  WAITLIST_FEATURES,
  type WaitlistChildStage,
  type WaitlistFeature,
} from '../lib/api/index.ts';
import { countdownTo, launchConfig, launchMonthLabel } from '../lib/launch.ts';
import { lookupIndianPincode } from '../lib/pincodeApi.ts';
import heroPhoto from '../assets/images/gharshala_intro_home_1794831203611.jpg';
import lessonTestsPhoto from '../assets/images/solution_nios_structured_mastery_1794656641237.jpg';
import videosPhoto from '../assets/images/obe_level_b_intermediate_1794496894474.jpg';
import tutorsPhoto from '../assets/images/reason_personalized_pace_1794837574072.jpg';
import activitiesPhoto from '../assets/images/solution_mumbai_pincode_pods_1794656641859.jpg';
import communityPhoto from '../assets/images/nios_daily_rhythm_socialization_1795170303926.jpg';
import exchangePhoto from '../assets/images/pathway_language_story_1794492052237.jpg';

interface ComingSoonPageProps {
  /** Existing accounts can still sign in before launch. */
  onSignIn: () => void;
}

const STAGE_OPTIONS: { value: WaitlistChildStage; label: string }[] = [
  { value: 'LEVEL_A', label: 'Class 1–3 (NIOS Level A)' },
  { value: 'LEVEL_B', label: 'Class 4–5 (NIOS Level B)' },
  { value: 'LEVEL_C', label: 'Class 6–8 (NIOS Level C)' },
  { value: 'SECONDARY_10', label: 'Class 9–10 (NIOS Secondary)' },
  { value: 'NOT_SURE', label: 'Not sure yet' },
];

const FEATURE_GROUPS = [...new Set(WAITLIST_FEATURES.map((f) => f.group))];

// ---- Sample weeks ---------------------------------------------------------------------------

type PeekKind = 'parent' | 'grandparent' | 'self' | 'project' | 'free';
const PEEK_KIND_STYLE: Record<PeekKind, string> = {
  parent: 'bg-[var(--accent-teal)] text-white',
  grandparent: 'bg-[var(--accent-amber)] text-white',
  self: 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal-hover)]',
  project: 'bg-[#16A34A] text-white',
  free: 'bg-[var(--bg-canvas)] text-[var(--text-muted)]',
};
const PEEK_KIND_LABEL: Record<PeekKind, string> = {
  parent: 'With a parent',
  grandparent: 'With a grandparent',
  self: 'Independent study',
  project: 'Weekend NIOS project',
  free: 'Free time',
};
const PEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type PeekRow = { time: string; weekday: [PeekKind, string]; sat: [PeekKind, string]; sun: [PeekKind, string] };
interface PeekScenario {
  id: string;
  tab: string;
  caption: string;
  summary: string;
  rows: PeekRow[];
}

/** Sample weeks for a Class 3 child under three common family set-ups. */
const PEEK_SCENARIOS: PeekScenario[] = [
  {
    id: 'office',
    tab: 'Both in office',
    caption: 'Both parents: office 9–6',
    summary: 'Lessons before and after office, a grandparent at midday, self-study in the afternoon.',
    rows: [
      { time: '7:00', weekday: ['parent', 'Maths with Mom'], sat: ['free', 'Sleep in'], sun: ['free', 'Sleep in'] },
      { time: '10:30', weekday: ['grandparent', 'Story time with Dadi'], sat: ['project', 'Leaf herbarium'], sun: ['free', 'Family outing'] },
      { time: '1:00', weekday: ['self', 'EVS workbook'], sat: ['free', 'Lunch & rest'], sun: ['project', 'Clay number studio'] },
      { time: '3:30', weekday: ['self', 'Drawing & reading'], sat: ['project', 'Story book'], sun: ['free', 'Play'] },
      { time: '7:30', weekday: ['parent', 'Read-aloud with Papa'], sat: ['free', 'Movie night'], sun: ['parent', 'Week review'] },
    ],
  },
  {
    id: 'wfh',
    tab: 'One works from home',
    caption: 'Mom: office 9–6 · Papa: works from home',
    summary: 'Papa’s breaks become lesson time, so the whole day needs no extra help.',
    rows: [
      { time: '7:00', weekday: ['parent', 'Maths with Mom'], sat: ['free', 'Sleep in'], sun: ['free', 'Sleep in'] },
      { time: '11:00', weekday: ['parent', 'EVS with Papa'], sat: ['project', 'Leaf herbarium'], sun: ['free', 'Family outing'] },
      { time: '1:30', weekday: ['parent', 'Lunch & story with Papa'], sat: ['free', 'Lunch & rest'], sun: ['project', 'Clay number studio'] },
      { time: '3:30', weekday: ['self', 'Computer practice'], sat: ['project', 'Story book'], sun: ['free', 'Play'] },
      { time: '7:30', weekday: ['parent', 'Read-aloud with Mom'], sat: ['free', 'Movie night'], sun: ['parent', 'Week review'] },
    ],
  },
  {
    id: 'shift',
    tab: 'Night shift',
    caption: 'Mom: office 9–6 · Papa: night shift 7 pm–4 am',
    summary: 'Papa teaches once he’s up, Mom takes the evening, and Papa’s sleep stays protected.',
    rows: [
      { time: '8:00', weekday: ['self', 'Breakfast & reading'], sat: ['free', 'Sleep in'], sun: ['free', 'Sleep in'] },
      { time: '12:00', weekday: ['parent', 'Maths with Papa'], sat: ['project', 'Leaf herbarium'], sun: ['free', 'Family outing'] },
      { time: '2:30', weekday: ['parent', 'EVS with Papa'], sat: ['free', 'Lunch & rest'], sun: ['project', 'Clay number studio'] },
      { time: '4:30', weekday: ['self', 'Drawing & reading'], sat: ['project', 'Story book'], sun: ['free', 'Play'] },
      { time: '7:30', weekday: ['parent', 'Read-aloud with Mom'], sat: ['free', 'Movie night'], sun: ['parent', 'Week review'] },
    ],
  },
];

// ---- Locked features & questions -------------------------------------------------------------

const LOCKED_FEATURES: {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  features: WaitlistFeature[];
}[] = [
  {
    title: 'Create lesson tests',
    description: 'A short test for any chapter in a click, with reports that show what has been understood.',
    image: lessonTestsPhoto,
    imageAlt: 'A student checking her test results on a laptop',
    features: ['create_tests', 'progress_reports'],
  },
  {
    title: 'Videos for parents and kids',
    description: 'How to teach each lesson, for you. Short explainers for your child.',
    image: videosPhoto,
    imageAlt: 'A child learning from a lesson on a laptop',
    features: ['parent_videos', 'kid_videos'],
  },
  {
    title: 'Book a tutor',
    description: 'Tutors for the subjects you would rather hand over, at home or online.',
    image: tutorsPhoto,
    imageAlt: 'A tutor working through fractions with a boy at home',
    features: ['book_tutors'],
  },
  {
    title: 'Book activities',
    description: 'Weekend classes and clubs near home, booked from the same place.',
    image: activitiesPhoto,
    imageAlt: 'Children building a robot together in a weekend activity class',
    features: ['book_activities'],
  },
  {
    title: 'Community',
    description: 'Meet homeschooling families near you, for playdates, outings and shared learning.',
    image: communityPhoto,
    imageAlt: 'Children painting and playing together outdoors',
    features: ['community'],
  },
  {
    title: 'Study material exchange',
    description: 'Pass on books and kits your child has outgrown, and find the next ones from other families.',
    image: exchangePhoto,
    imageAlt: 'Children sharing storybooks around a table',
    features: ['study_material_exchange'],
  },
];

/** Questions parents ask, answered now. */
const ANSWERED_QUESTIONS: { question: string; answer: string }[] = [
  {
    question: 'Who teaches maths when both of us are at the office?',
    answer:
      'You do, just never during office hours. GharShalaHub puts parent-led lessons before work and in the evening, gives midday blocks to a grandparent or helper if you have one, and fills the rest with independent study from the NIOS book. For a subject you would rather hand over, you can book a tutor.',
  },
  {
    question: 'What does a Saturday look like when weekends hold projects, not drills?',
    answer:
      'Up to three hands-on projects across the weekend, each tied to a lesson your child studied that week. They come from the NIOS book’s own activities, adapted for children: a family story book, a kitchen compost pot, a sunrise and sunset diary. The rest of the weekend stays free.',
  },
  {
    question: 'How do we know our child is keeping pace with the NIOS syllabus?',
    answer:
      'Every subject is paced lesson by lesson across the number of weeks you choose; at the recommended pace NIOS Level A takes about 16 weeks. Your dashboard shows how many lessons are covered, and each chapter has a short lesson test so you can see what has been understood.',
  },
];

/** Questions held back until launch. */
const LAUNCH_QUESTIONS = [
  'How do we register our child with NIOS, and when are the exams?',
  'Can our child learn alongside other homeschooled children nearby?',
  'What will GharShalaHub cost?',
];

// ---- Shared sign-up state ---------------------------------------------------------------------

interface SignupState {
  joined: boolean;
  childStage: WaitlistChildStage | '';
  features: WaitlistFeature[];
  setJoined: () => void;
  setChildStage: (stage: WaitlistChildStage | '') => void;
  toggleFeature: (feature: WaitlistFeature) => void;
  setFeatures: (features: WaitlistFeature[]) => void;
}

// ---------------------------------------------------------------------------------------------

function Countdown({ tone }: { tone: 'dark' | 'light' }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const parts = countdownTo(launchConfig.launchAt, now);
  if (parts.done) {
    return (
      <p className={tone === 'dark' ? 'text-white/90 text-sm' : 'text-[var(--text-muted)] text-sm'}>
        We’re opening the doors now. Refresh the page in a moment.
      </p>
    );
  }
  const units: [string, number][] = [
    ['Days', parts.days],
    ['Hours', parts.hours],
    ['Minutes', parts.minutes],
    ['Seconds', parts.seconds],
  ];
  return (
    <div
      className="flex items-end gap-2 sm:gap-3"
      role="timer"
      aria-label={`${parts.days} days, ${parts.hours} hours and ${parts.minutes} minutes until GharShalaHub opens`}
    >
      {units.map(([label, value]) => (
        <div
          key={label}
          className={`min-w-[3.75rem] sm:min-w-[4.25rem] rounded-xl px-2.5 py-2 text-center ${
            tone === 'dark'
              ? 'bg-white/10 border border-white/15 backdrop-blur-sm'
              : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)]'
          }`}
        >
          <span
            key={value}
            aria-hidden="true"
            className={`cs-tick block font-mono font-semibold tabular-nums text-xl sm:text-2xl leading-none ${
              tone === 'dark' ? 'text-white' : 'text-[var(--text-main)]'
            }`}
          >
            {String(value).padStart(2, '0')}
          </span>
          <span
            aria-hidden="true"
            className={`mt-1 block text-[10px] font-semibold uppercase tracking-wider ${
              tone === 'dark' ? 'text-white/65' : 'text-[var(--text-muted)]'
            }`}
          >
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Multi-select dropdown of GharShala features, grouped, with checkboxes. */
function FeatureMultiSelect({
  tone,
  selected,
  onToggle,
  onClear,
}: {
  tone: 'dark' | 'light';
  selected: WaitlistFeature[];
  onToggle: (feature: WaitlistFeature) => void;
  onClear: () => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const dark = tone === 'dark';

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const summary =
    selected.length === 0
      ? 'Choose features'
      : selected.length === 1
        ? WAITLIST_FEATURES.find((f) => f.key === selected[0])?.label || '1 feature'
        : `${selected.length} features selected`;

  return (
    <div ref={rootRef} className="relative">
      <span
        id={`${id}-label`}
        className={`block text-xs font-semibold mb-1 ${dark ? 'text-white/75' : 'text-[var(--text-muted)]'}`}
      >
        Features you’d like to explore <span className="font-normal">(optional)</span>
      </span>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-labelledby={`${id}-label ${id}-summary`}
        onClick={() => setOpen((v) => !v)}
        className="gs-input w-full h-11 rounded-xl px-3 text-sm flex items-center justify-between gap-2 text-left"
      >
        <span id={`${id}-summary`} className={`truncate ${selected.length ? '' : 'text-[var(--text-muted)]'}`}>
          {summary}
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {selected.length > 0 && (
            <span className="min-w-5 h-5 px-1.5 rounded-full bg-[var(--accent-teal)] text-white text-[11px] font-bold inline-flex items-center justify-center">
              {selected.length}
            </span>
          )}
          <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </button>

      {open && (
        <div
          id={`${id}-panel`}
          role="group"
          aria-labelledby={`${id}-label`}
          className="cs-pop absolute z-30 left-0 right-0 mt-2 rounded-2xl bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-subtle)] shadow-2xl"
        >
          <div className="max-h-[min(22rem,60vh)] overflow-y-auto p-2">
            {FEATURE_GROUPS.map((group) => (
              <fieldset key={group} className="py-1">
                <legend className="px-2 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {group}
                </legend>
                {WAITLIST_FEATURES.filter((f) => f.group === group).map((f) => {
                  const checked = selected.includes(f.key);
                  return (
                    <label
                      key={f.key}
                      className={`flex items-start gap-2.5 rounded-lg px-2 py-2 text-sm cursor-pointer hover:bg-[var(--bg-canvas)] ${
                        checked ? 'font-semibold' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggle(f.key)}
                        className="mt-0.5 w-4 h-4 accent-[var(--accent-teal)] shrink-0"
                      />
                      <span>{f.label}</span>
                    </label>
                  );
                })}
              </fieldset>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-3 py-2">
            <button
              type="button"
              onClick={onClear}
              disabled={selected.length === 0}
              className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-40"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="gs-btn-primary h-8 rounded-lg px-3 text-xs font-semibold"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function WaitlistForm({ tone, signup }: { tone: 'dark' | 'light'; signup: SignupState }) {
  const fieldId = useId();
  const [email, setEmail] = useState('');
  const [pincode, setPincode] = useState('');
  const [locality, setLocality] = useState<{ pin: string; label: string } | null>(null);
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const dark = tone === 'dark';
  const pinValid = /^[1-9][0-9]{5}$/.test(pincode);

  // Show the locality for a complete PIN ("Andheri West, Mumbai") so parents can spot typos.
  useEffect(() => {
    if (!pinValid) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      const res = await lookupIndianPincode(pincode);
      if (!active) return;
      const d = res.data;
      const place = d ? [d.neighbourhoods[0], d.city || d.district].filter(Boolean).join(', ') : '';
      setLocality({ pin: pincode, label: place ? `${place}${d?.state ? `, ${d.state}` : ''}` : '' });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pincode, pinValid]);

  if (signup.joined) {
    return (
      <div
        role="status"
        className={`cs-pop flex items-start gap-3 rounded-2xl px-4 py-4 ${
          dark ? 'bg-white/10 border border-white/20 text-white' : 'bg-[var(--accent-teal-soft)] text-[var(--text-main)]'
        }`}
      >
        <CheckCircle2 className={`w-6 h-6 shrink-0 ${dark ? 'text-[var(--accent-amber)]' : 'text-[var(--accent-teal)]'}`} />
        <div>
          <p className={`font-display font-bold ${dark ? 'text-white' : 'text-[var(--text-main)]'}`}>You’re on the list.</p>
          <p className={`text-sm ${dark ? 'text-white/80' : 'text-[var(--text-muted)]'}`}>
            We’ll email you before the doors open in {launchMonthLabel()}
            {signup.features.length > 0
              ? `, starting with the ${signup.features.length === 1 ? 'feature' : `${signup.features.length} features`} you picked.`
              : ', with a first look at your child’s week.'}
          </p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    const result = await joinLaunchWaitlist({
      email,
      pincode,
      childStage: signup.childStage || undefined,
      interestedFeatures: signup.features,
      website,
    });
    setSubmitting(false);
    if (result.error) setError(result.error);
    else signup.setJoined();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="relative space-y-3" aria-describedby={`${fieldId}-note`}>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <label htmlFor={`${fieldId}-email`} className="sr-only">
            Your email address
          </label>
          <Mail
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]"
          />
          <input
            id={`${fieldId}-email`}
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${fieldId}-error` : undefined}
            className="gs-input w-full h-12 rounded-xl pl-10 pr-3 text-[15px]"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="gs-btn-amber h-12 rounded-xl px-5 font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-amber)]"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Saving your spot…
            </>
          ) : (
            <>
              Notify me at launch <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>

      <div>
        <label
          htmlFor={`${fieldId}-pin`}
          className={`block text-xs font-semibold mb-1 ${dark ? 'text-white/75' : 'text-[var(--text-muted)]'}`}
        >
          Your PIN code <span aria-hidden="true">*</span>
        </label>
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
          <div className="relative sm:w-48">
            <MapPin
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]"
            />
            <input
              id={`${fieldId}-pin`}
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              required
              maxLength={6}
              pattern="[1-9][0-9]{5}"
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="e.g. 400053"
              aria-describedby={`${fieldId}-pin-hint`}
              className="gs-input w-full h-11 rounded-xl pl-10 pr-3 text-sm font-mono tracking-wider"
            />
          </div>
          <p id={`${fieldId}-pin-hint`} className={`text-xs ${dark ? 'text-white/65' : 'text-[var(--text-muted)]'}`} aria-live="polite">
            {pinValid && locality?.pin === pincode && locality.label ? (
              <span className={`inline-flex items-center gap-1 font-semibold ${dark ? 'text-[#FCD34D]' : 'text-[var(--accent-teal)]'}`}>
                <Check className="w-3.5 h-3.5" aria-hidden="true" /> {locality.label}
              </span>
            ) : (
              'So we can open the first neighbourhood circles where families are waiting.'
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-2.5">
        <div>
          <label
            htmlFor={`${fieldId}-stage`}
            className={`block text-xs font-semibold mb-1 ${dark ? 'text-white/75' : 'text-[var(--text-muted)]'}`}
          >
            Your child is in <span className="font-normal">(optional)</span>
          </label>
          <select
            id={`${fieldId}-stage`}
            value={signup.childStage}
            onChange={(e) => signup.setChildStage(e.target.value as WaitlistChildStage | '')}
            className="gs-input w-full h-11 rounded-xl px-3 text-sm"
          >
            <option value="">Choose a class</option>
            {STAGE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <FeatureMultiSelect
          tone={tone}
          selected={signup.features}
          onToggle={signup.toggleFeature}
          onClear={() => signup.setFeatures([])}
        />
      </div>

      {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
        <label htmlFor={`${fieldId}-website`}>Website</label>
        <input
          id={`${fieldId}-website`}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div aria-live="polite">
        {error && (
          <p id={`${fieldId}-error`} className={`text-sm font-medium ${dark ? 'text-[#FECACA]' : 'text-[#B91C1C]'}`}>
            {error}
          </p>
        )}
      </div>
      <p id={`${fieldId}-note`} className={`text-xs ${dark ? 'text-white/60' : 'text-[var(--text-muted)]'}`}>
        We’ll only email you about the GharShalaHub launch. No spam.
      </p>
    </form>
  );
}

function TimetablePeek() {
  const [scenarioId, setScenarioId] = useState(PEEK_SCENARIOS[0].id);
  const [hovered, setHovered] = useState<{ row: number; col: number } | null>(null);
  const tabsId = useId();
  const scenario = PEEK_SCENARIOS.find((s) => s.id === scenarioId) || PEEK_SCENARIOS[0];

  const cellsFor = (row: PeekRow): [PeekKind, string][] => [
    ...Array<[PeekKind, string]>(5).fill(row.weekday),
    row.sat,
    row.sun,
  ];
  const usedKinds = (Object.keys(PEEK_KIND_STYLE) as PeekKind[]).filter(
    (k) => k !== 'free' && scenario.rows.some((r) => cellsFor(r).some(([kind]) => kind === k))
  );
  const hoveredCell = hovered ? cellsFor(scenario.rows[hovered.row])[hovered.col] : null;

  const onTabKey = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + PEEK_SCENARIOS.length) % PEEK_SCENARIOS.length;
    setScenarioId(PEEK_SCENARIOS[next].id);
    document.getElementById(`${tabsId}-tab-${PEEK_SCENARIOS[next].id}`)?.focus();
  };

  return (
    <figure className="gs-card rounded-3xl p-4 sm:p-5">
      <div role="tablist" aria-label="Family set-up" className="flex flex-wrap gap-1.5 mb-4">
        {PEEK_SCENARIOS.map((s, idx) => {
          const active = s.id === scenario.id;
          return (
            <button
              key={s.id}
              id={`${tabsId}-tab-${s.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`${tabsId}-panel`}
              tabIndex={active ? 0 : -1}
              onClick={() => setScenarioId(s.id)}
              onKeyDown={(e) => onTabKey(e, idx)}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-teal)] ${
                active
                  ? 'bg-[var(--text-main)] text-white'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-main)] border border-[var(--border-subtle)]'
              }`}
            >
              {s.tab}
            </button>
          );
        })}
      </div>

      <div id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-tab-${scenario.id}`}>
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-3">
          <span className="font-display font-bold text-[var(--text-main)]">A Class 3 child’s week</span>
          <span className="text-[11px] font-mono font-semibold text-[var(--text-muted)]">{scenario.caption}</span>
        </figcaption>

        <div className="overflow-x-auto">
          <div
            key={scenario.id}
            className="cs-swap grid grid-cols-[2.5rem_repeat(7,minmax(3.25rem,1fr))] gap-1.5 min-w-[26rem]"
            onMouseLeave={() => setHovered(null)}
            role="table"
            aria-label={`Weekly timetable. ${scenario.caption}`}
          >
            <span role="presentation" />
            {PEEK_DAYS.map((d, col) => (
              <span
                key={d}
                role="columnheader"
                className={`text-center text-[11px] font-semibold transition-colors ${
                  hovered?.col === col ? 'text-[var(--accent-teal)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {d}
              </span>
            ))}
            {scenario.rows.map((row, r) => (
              <React.Fragment key={row.time}>
                <span
                  role="rowheader"
                  className={`text-[10px] font-mono pt-1.5 transition-colors ${
                    hovered?.row === r ? 'text-[var(--accent-teal)] font-semibold' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {row.time}
                </span>
                {cellsFor(row).map(([kind, label], col) => {
                  const isHovered = hovered?.row === r && hovered?.col === col;
                  const inCross = hovered && (hovered.row === r || hovered.col === col);
                  return (
                    <span
                      key={`${row.time}-${col}`}
                      role="cell"
                      tabIndex={0}
                      onMouseEnter={() => setHovered({ row: r, col })}
                      onFocus={() => setHovered({ row: r, col })}
                      onBlur={() => setHovered(null)}
                      aria-label={`${PEEK_DAYS[col]} ${row.time}: ${label} (${PEEK_KIND_LABEL[kind]})`}
                      className={`cs-cell rounded-lg px-1.5 py-2 text-[11px] leading-tight font-semibold min-h-[3rem] outline-none ${PEEK_KIND_STYLE[kind]} ${
                        isHovered ? 'cs-cell-active' : hovered && !inCross ? 'opacity-55' : ''
                      }`}
                    >
                      {label}
                    </span>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>

        <p className="mt-3 min-h-[2.5rem] text-xs text-[var(--text-muted)] leading-relaxed" aria-live="polite">
          {hoveredCell && hovered ? (
            <>
              <span className="font-semibold text-[var(--text-main)]">
                {PEEK_DAYS[hovered.col]} {scenario.rows[hovered.row].time} · {hoveredCell[1]}
              </span>{' '}
              — {PEEK_KIND_LABEL[hoveredCell[0]].toLowerCase()}.
            </>
          ) : (
            scenario.summary
          )}
        </p>

        <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
          {usedKinds.map((kind) => (
            <li key={kind} className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className={`w-3 h-3 rounded-[4px] shrink-0 ${PEEK_KIND_STYLE[kind]}`} aria-hidden="true" />
              {PEEK_KIND_LABEL[kind]}
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

function LockedFeatureCard({
  feature,
  signup,
}: {
  feature: (typeof LOCKED_FEATURES)[number];
  signup: SignupState;
}) {
  // Wishlisted when any of the card's features is selected (e.g. tests OR progress reports).
  const wanted = feature.features.some((f) => signup.features.includes(f));
  const toggle = () => {
    if (wanted) signup.setFeatures(signup.features.filter((f) => !feature.features.includes(f)));
    else signup.setFeatures([...new Set([...signup.features, ...feature.features])]);
  };
  return (
    <li className={`cs-feature gs-card rounded-3xl overflow-hidden flex flex-col ${wanted ? 'ring-2 ring-[var(--accent-teal)]' : ''}`}>
      <div className="relative aspect-[4/3] overflow-hidden">
        <img src={feature.image} alt={feature.imageAlt} loading="lazy" className="cs-feature-img w-full h-full object-cover" />
        <div className="absolute inset-0 bg-[rgba(8,20,40,0.45)]" aria-hidden="true" />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--text-main)]/90 text-white px-3 py-1.5 text-xs font-semibold">
          <Lock className="cs-lock w-3.5 h-3.5" aria-hidden="true" /> Unlocks in {launchMonthLabel()}
        </span>
      </div>
      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-display font-bold text-[var(--text-main)]">{feature.title}</h3>
        <p className="mt-1 text-sm text-[var(--text-muted)] leading-relaxed flex-1">{feature.description}</p>
        <button
          type="button"
          aria-pressed={wanted}
          onClick={toggle}
          disabled={signup.joined}
          className={`mt-4 h-10 rounded-xl px-3 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-teal)] ${
            wanted
              ? 'bg-[var(--accent-teal)] text-white'
              : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
          }`}
        >
          {wanted ? (
            <>
              <Check className="w-4 h-4" aria-hidden="true" /> On my wishlist
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" aria-hidden="true" /> I want this
            </>
          )}
        </button>
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------------------------

export const ComingSoonPage: React.FC<ComingSoonPageProps> = ({ onSignIn }) => {
  const [joined, setJoined] = useState(false);
  const [childStage, setChildStage] = useState<WaitlistChildStage | ''>('');
  const [features, setFeatures] = useState<WaitlistFeature[]>([]);
  const [openQuestion, setOpenQuestion] = useState(0);
  const month = launchMonthLabel();

  const signup: SignupState = {
    joined,
    childStage,
    features,
    setJoined: () => setJoined(true),
    setChildStage,
    setFeatures,
    toggleFeature: (f) => setFeatures((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f])),
  };

  const scrollToForm = () => {
    const el = document.getElementById('cs-join');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => el?.querySelector<HTMLInputElement>('input[type="email"]')?.focus({ preventScroll: true }), 450);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-main)]">
      {/* ---- Hero ------------------------------------------------------------------------- */}
      <header className="relative min-h-[100svh] text-white flex flex-col">
        {/* Photo + wash are clipped on their own so the feature dropdown can extend below the hero. */}
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={heroPhoto}
            alt="A mother, father and son reading NIOS study books together at the dining table at home"
            className="cs-zoom absolute inset-0 w-full h-full object-cover object-[70%_center]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[rgba(8,20,40,0.8)] lg:bg-transparent lg:[background:linear-gradient(90deg,rgba(8,20,40,0.95)_0%,rgba(8,20,40,0.86)_40%,rgba(8,20,40,0.35)_70%,rgba(8,20,40,0.12)_100%)]"
          />
        </div>

        <div className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 flex items-center justify-between">
          <span className="inline-flex items-center gap-2.5">
            <GharShalaLogo className="w-9 h-9 shrink-0" />
            <span className="font-display font-extrabold text-lg tracking-tight text-white">GharShalaHub</span>
          </span>
          <button
            type="button"
            onClick={onSignIn}
            className="text-sm font-semibold text-white/85 hover:text-white underline-offset-4 hover:underline rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Sign in
          </button>
        </div>

        <div className="relative z-20 flex-1 flex items-center">
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="max-w-xl">
              <p
                className="cs-rise inline-flex items-center gap-2 rounded-full bg-[var(--accent-amber)]/15 border border-[var(--accent-amber)]/40 px-3 py-1 text-xs font-mono font-semibold text-[#FCD34D]"
                style={{ '--cs-delay': '0ms' } as React.CSSProperties}
              >
                <span className="cs-pulse w-2 h-2 rounded-full bg-[var(--accent-amber)]" aria-hidden="true" />
                Opening {month}
              </p>

              <h1
                className="cs-rise font-display font-extrabold tracking-tight leading-[1.08] mt-5 text-balance text-white"
                style={{ fontSize: 'clamp(2.25rem, 5vw, 3.75rem)', '--cs-delay': '90ms' } as React.CSSProperties}
              >
                A school day that fits around <span className="text-[#FCD34D]">yours.</span>
              </h1>

              <p
                className="cs-rise mt-5 text-base sm:text-lg text-white/85 leading-relaxed max-w-lg"
                style={{ '--cs-delay': '180ms' } as React.CSSProperties}
              >
                For working parents choosing NIOS homeschooling. Tell us when you’re both busy, and GharShalaHub plans
                your child’s whole week around it. We can’t wait to show you how.
              </p>

              {/* relative z-20: the fade-in animation gives each block its own layer, so the form must sit
                  above the countdown below it or the feature dropdown opens underneath it. */}
              <div id="cs-join" className="cs-rise relative z-20 mt-8 scroll-mt-24" style={{ '--cs-delay': '270ms' } as React.CSSProperties}>
                <WaitlistForm tone="dark" signup={signup} />
              </div>

              <div className="cs-rise mt-8" style={{ '--cs-delay': '360ms' } as React.CSSProperties}>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">Doors open in</p>
                <Countdown tone="dark" />
              </div>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* ---- First look --------------------------------------------------------------- */}
        <section aria-labelledby="cs-peek-title" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-3">A first look</p>
              <h2
                id="cs-peek-title"
                className="font-display font-bold tracking-tight leading-tight text-balance"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)' }}
              >
                One real week. Two busy parents. Not a single missed lesson.
              </h2>
              <p className="mt-4 text-[var(--text-muted)] leading-relaxed">
                Pick the set-up closest to your family and watch the week change. Every block is matched to who is
                actually at home, every lesson comes from the NIOS books, and the weekend is for projects and family
                time.
              </p>
              <p className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent-teal)]">
                <Sparkles className="w-4 h-4" aria-hidden="true" /> Hover or tap a block to see who it’s with.
              </p>
            </div>
            <div className="lg:col-span-7">
              <TimetablePeek />
            </div>
          </div>
        </section>

        {/* ---- Locked features ---------------------------------------------------------- */}
        <section aria-labelledby="cs-features-title" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-3">Also arriving in {month}</p>
              <h2
                id="cs-features-title"
                className="font-display font-bold tracking-tight max-w-2xl text-balance"
                style={{ fontSize: 'clamp(1.5rem, 2.6vw, 2rem)' }}
              >
                The timetable is only the beginning.
              </h2>
              <p className="mt-2 text-sm text-[var(--text-muted)]">
                Tell us what you want first. The most wanted features get built first.
              </p>
            </div>
            <button
              type="button"
              onClick={scrollToForm}
              className={`cs-wish inline-flex items-center gap-2 h-10 rounded-full px-4 text-sm font-semibold border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-teal)] ${
                features.length
                  ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--accent-teal-hover)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <Heart className={`w-4 h-4 ${features.length ? 'fill-current' : ''}`} aria-hidden="true" />
              {joined
                ? 'Wishlist saved'
                : features.length
                  ? `Wishlist: ${features.length} · save it with your email`
                  : 'Your wishlist is empty'}
            </button>
          </div>
          <ul className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {LOCKED_FEATURES.map((f) => (
              <LockedFeatureCard key={f.title} feature={f} signup={signup} />
            ))}
          </ul>
        </section>

        {/* ---- Questions ------------------------------------------------------------------- */}
        <section aria-labelledby="cs-questions-title" className="bg-[var(--bg-surface)] border-y border-[var(--border-subtle)]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
            <h2
              id="cs-questions-title"
              className="font-display font-bold tracking-tight"
              style={{ fontSize: 'clamp(1.5rem, 2.6vw, 2rem)' }}
            >
              Questions parents ask us
            </h2>
            <ol className="mt-8 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {ANSWERED_QUESTIONS.map((item, i) => {
                const open = openQuestion === i;
                const panelId = `cs-answer-${i}`;
                return (
                  <li key={item.question}>
                    <h3>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => setOpenQuestion(open ? -1 : i)}
                        className="cs-question w-full grid grid-cols-[3rem_1fr_auto] sm:grid-cols-[4rem_1fr_auto] items-center gap-x-4 py-6 text-left rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-teal)]"
                      >
                        <span className="font-mono font-semibold text-[var(--accent-teal)] text-lg tabular-nums" aria-hidden="true">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span className="font-display font-semibold text-lg sm:text-xl text-[var(--text-main)] leading-snug">
                          {item.question}
                        </span>
                        <span
                          className={`w-8 h-8 rounded-full border border-[var(--border-subtle)] inline-flex items-center justify-center transition-transform duration-300 ${
                            open ? 'rotate-45 bg-[var(--accent-teal)] border-[var(--accent-teal)] text-white' : 'text-[var(--text-muted)]'
                          }`}
                          aria-hidden="true"
                        >
                          <Plus className="w-4 h-4" />
                        </span>
                      </button>
                    </h3>
                    <div id={panelId} className={`cs-answer grid ${open ? 'cs-answer-open' : ''}`}>
                      <div className="overflow-hidden">
                        <p className="pb-6 pl-[4rem] sm:pl-[5rem] pr-10 text-[var(--text-muted)] leading-relaxed max-w-4xl">
                          {item.answer}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            <h3 className="mt-12 font-display font-bold text-lg text-[var(--text-main)]">
              Answered when we open in {month}
            </h3>
            <ol className="mt-4 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]" start={ANSWERED_QUESTIONS.length + 1}>
              {LAUNCH_QUESTIONS.map((q, i) => (
                <li key={q} className="cs-question grid grid-cols-[3rem_1fr] sm:grid-cols-[4rem_1fr_auto] items-center gap-x-4 gap-y-1 py-5">
                  <span className="font-mono font-semibold text-[var(--text-muted)] text-lg tabular-nums" aria-hidden="true">
                    {String(ANSWERED_QUESTIONS.length + i + 1).padStart(2, '0')}
                  </span>
                  <p className="font-display font-semibold text-lg text-[var(--text-main)] leading-snug">{q}</p>
                  <span className="col-start-2 sm:col-start-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" /> Answer at launch
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---- Final call ------------------------------------------------------------------ */}
        <section aria-labelledby="cs-final-title" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 text-center">
          <GharShalaLogo className="w-12 h-12 mx-auto" />
          <h2
            id="cs-final-title"
            className="mt-5 font-display font-bold tracking-tight text-balance"
            style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)' }}
          >
            Be one of the first families in.
          </h2>
          <p className="mt-3 text-[var(--text-muted)]">
            Leave your email and we’ll write to you before the doors open in {month}.
          </p>
          <div className="relative z-20 mt-8 text-left max-w-xl mx-auto">
            <WaitlistForm tone="light" signup={signup} />
          </div>
          <div className="mt-10 flex justify-center">
            <Countdown tone="light" />
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
        © {new Date().getFullYear()} GharShalaHub · NIOS homeschooling for working parents
      </footer>
    </div>
  );
};
