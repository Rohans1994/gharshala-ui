import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  MapPin,
  Palette,
  PlayCircle,
  Sprout,
  TrendingUp,
  Users,
} from 'lucide-react';
import { GharShalaLogo } from './GharShalaLogo.tsx';
import '../landing-clay.css';

/**
 * Claymorphism landing hero ("What is GharShalaHub").
 * Replaces the old intro section in LandingPage.tsx. Styles live in src/landing-clay.css.
 */

interface LandingHeroClayProps {
  onStartCheck: () => void;
  onWatchWalkthrough: () => void;
  onOpenCurriculumMap: () => void;
  onOpenFaqPage: () => void;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Adds `is-in` once the element scrolls into view (used for .gs-reveal / .gs-grow). */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [isIn, setIsIn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || isIn) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsIn(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsIn(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isIn]);
  return { ref, isIn };
}

const PLAN_STEPS = [
  { title: 'Office & commute hours blocked', detail: 'Parent A 8:30 am–6:30 pm · Parent B 9:30 am–7 pm' },
  { title: 'Lessons fitted into free time', detail: 'Maths 7:00 am · English 7:30 pm' },
  { title: 'Grandparents & tutor assigned', detail: 'Story time 11 am · Hindi tutor 5 pm' },
  { title: 'Weekend project added', detail: 'Saturday · Kitchen garden (NIOS project)' },
];

/** Day-ribbon blocks for the planning card (6 am – 9 pm). */
const DAY_START = 6;
const DAY_END = 21;
const DAY_BLOCKS = [
  { from: 7, to: 7.75, label: 'Maths', tone: 'bg-[var(--accent-teal-soft)] text-[#075985]' },
  { from: 11, to: 11.75, label: 'Story', tone: 'bg-[var(--accent-amber-soft)] text-[#92400E]' },
  { from: 14.5, to: 15.25, label: 'Self', tone: 'bg-[#E3E8F0] text-[#334155]' },
  { from: 17, to: 17.75, label: 'Hindi', tone: 'bg-[#EDE9FE] text-[#4C1D95]' },
  { from: 19.5, to: 20.25, label: 'English', tone: 'bg-[var(--accent-teal-soft)] text-[#075985]' },
];
const pct = (h: number) => `${((h - DAY_START) / (DAY_END - DAY_START)) * 100}%`;

const FLOATING_NOTES = [
  { text: 'Maths done before office', icon: CheckCircle2, pos: 'left-8 -top-6', period: '7.5s', r: '-2deg', delay: 900 },
  { text: 'Hindi tutor · Tue 5 pm', icon: Users, pos: 'right-10 -bottom-6', period: '9.2s', r: '-1deg', delay: 1500 },
];

/** GharShala services and features: used by the services strip and the orbit. */
const SERVICES = [
  { label: 'Family timetable', icon: CalendarCheck, bg: '#E0F2FE', fg: '#075985' },
  { label: 'NIOS lessons & tests', icon: BookOpen, bg: '#FEF3C7', fg: '#92400E' },
  { label: 'Tutor booking', icon: GraduationCap, bg: '#EDE9FE', fg: '#5B21B6' },
  { label: 'Activities & workshops', icon: Palette, bg: '#FCE7F3', fg: '#9D174D' },
  { label: 'Community circles', icon: Users, bg: '#D1FAE5', fg: '#065F46' },
  { label: 'Book & material exchange', icon: ArrowLeftRight, bg: '#FFEDD5', fg: '#9A3412' },
  { label: 'Weekend projects', icon: Sprout, bg: '#DCFCE7', fg: '#166534' },
  { label: 'Progress & report card', icon: TrendingUp, bg: '#E0E7FF', fg: '#3730A3' },
  { label: 'NIOS centres near you', icon: MapPin, bg: '#CCFBF1', fg: '#115E59' },
  { label: 'Explainer videos', icon: PlayCircle, bg: '#FEE2E2', fg: '#991B1B' },
  { label: '10-minute family check', icon: ClipboardCheck, bg: '#F1F5F9', fg: '#334155' },
];

/** Same day palette as the timetable (TimetableGrid DAY colours): [tint, dark ink]. */
export const DAY_TINTS: Array<[string, string]> = [
  ['#8AE9E5', '#0E383A'],
  ['#CFF5B3', '#18451E'],
  ['#D8CBF8', '#311A57'],
  ['#FCE373', '#5A3905'],
  ['#FA983A', '#4B1D04'],
  ['#FBCFE8', '#641237'],
  ['#C7D2FE', '#1E3A8A'],
];
const tint = (i: number) =>
  ({
    ['--tint' as string]: DAY_TINTS[i % DAY_TINTS.length][0],
    ['--tint-ink' as string]: DAY_TINTS[i % DAY_TINTS.length][1],
  }) as React.CSSProperties;

/** Orbit layout: inner ring 4 services, outer ring 6 (radius in px at full size). */
const ORBIT_INNER = SERVICES.slice(0, 4);
const ORBIT_OUTER = SERVICES.slice(4, 10);

const NIOS_PATH = [
  { level: 'OBE Level A', classes: 'Equal to Classes 1–3' },
  { level: 'OBE Level B', classes: 'Equal to Classes 4–5' },
  { level: 'OBE Level C', classes: 'Equal to Classes 6–8' },
  { level: 'NIOS Secondary', classes: 'Class 10 board exam' },
];

const HOW_IT_HELPS = [
  {
    icon: Clock,
    title: 'Zero-clash timetable',
    body: 'Both parents’ work shifts, Mumbai commutes and sleep are blocked out first. Parent-led lessons go into real free time, at most 2 blocks per parent a day.',
  },
  {
    icon: Users,
    title: 'Grandparents, helpers & tutors',
    body: 'Reading, practice sheets and self-study move into daytime slots with the people who already help at home.',
  },
  {
    icon: CalendarCheck,
    title: 'Chapter pacing & lesson tests',
    body: 'Every NIOS lesson is paced across the weeks you choose, with lesson-by-lesson tests and a live report card.',
  },
  {
    icon: Sprout,
    title: 'Weekend projects & local pods',
    body: 'Weekends stay free of drills: hands-on NIOS projects, and nearby families meeting up so children learn together.',
  },
];

/** Planning card: steps tick in one by one, then the day ribbon fills; loops gently. */
const PlanningCard: React.FC = () => {
  const [step, setStep] = useState(() => (prefersReducedMotion() ? PLAN_STEPS.length : 0));

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const delay = step < PLAN_STEPS.length ? 1100 : 6000;
    const id = window.setTimeout(
      () => setStep((s) => (s < PLAN_STEPS.length ? s + 1 : 0)),
      step === 0 ? 900 : delay
    );
    return () => window.clearTimeout(id);
  }, [step]);

  const ready = step >= PLAN_STEPS.length;

  return (
    <div className="clay-card relative z-[2] p-6 sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[var(--text-muted)]">Sample family · Class 3 · OBE Level A</p>
          <p className="font-display text-lg font-bold text-[var(--text-main)] mt-0.5">
            Planning your family’s week
          </p>
        </div>
        <span
          className="clay-chip inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold whitespace-nowrap"
          aria-live="polite"
        >
          <span
            className={`inline-block w-2 h-2 rounded-full ${
              ready ? 'bg-emerald-500' : 'bg-[var(--accent-teal)] gs-pulse-dot'
            }`}
            aria-hidden="true"
          />
          {ready ? 'Week ready' : 'Planning…'}
        </span>
      </div>

      <ol className="mt-5 space-y-2.5">
        {PLAN_STEPS.map((s, i) => {
          const done = i < step;
          return (
            <li
              key={s.title}
              className={`clay-well flex items-start gap-3 px-4 py-3 transition-opacity duration-500 ${
                done ? 'opacity-100' : 'opacity-45'
              }`}
            >
              <span
                className={`mt-0.5 inline-flex w-6 h-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  done ? 'bg-[var(--accent-teal)] text-white gs-pop-in' : 'bg-white text-[var(--text-muted)]'
                }`}
                aria-hidden="true"
              >
                {done ? '✓' : i + 1}
              </span>
              <span>
                <span className="block text-sm font-bold text-[var(--text-main)]">{s.title}</span>
                <span className="block text-xs text-[var(--text-muted)] mt-0.5">{s.detail}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-5" aria-label="Sample day from 6 am to 9 pm">
        <div className="flex justify-between text-[11px] font-semibold text-[var(--text-muted)] mb-1.5">
          <span>6 am</span>
          <span>12 pm</span>
          <span>6 pm</span>
          <span>9 pm</span>
        </div>
        <div className="clay-well relative h-10 overflow-hidden">
          {DAY_BLOCKS.map((b, i) => (
            <span
              key={b.label + b.from}
              className={`absolute top-1.5 bottom-1.5 rounded-lg px-1.5 flex items-center text-[10px] font-bold whitespace-nowrap overflow-hidden ${b.tone} ${
                ready ? 'gs-pop-in' : 'opacity-0'
              }`}
              style={{
                left: pct(b.from),
                width: pct(DAY_START + (b.to - b.from)),
                ['--d' as string]: `${i * 120}ms`,
              } as React.CSSProperties}
            >
              {b.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export const LandingHeroClay: React.FC<LandingHeroClayProps> = ({
  onStartCheck,
  onWatchWalkthrough,
  onOpenCurriculumMap,
  onOpenFaqPage,
}) => {
  const orbit = useReveal<HTMLDivElement>();
  const path = useReveal<HTMLDivElement>();
  const helps = useReveal<HTMLDivElement>();
  const d = (ms: number) => ({ ['--d' as string]: `${ms}ms` } as React.CSSProperties);

  return (
    <section id="what-is-gharshala" className="gs-landing overflow-hidden">
      {/* Hero */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-16 lg:pb-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6">
          <p
            className="clay-chip gs-fade-up inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--accent-teal)]"
            style={d(0)}
          >
            <span className="inline-block w-2 h-2 rounded-full bg-[var(--accent-teal)] gs-pulse-dot" aria-hidden="true" />
            What Is GharShalaHub · NIOS &amp; OBE Aligned · Built for Working Parents
          </p>

          <h1
            className="gs-fade-up font-display font-extrabold text-[var(--text-main)] tracking-tight leading-[1.08] mt-6 text-balance"
            style={{ ...d(120), fontSize: 'clamp(2.1rem, 4vw, 3.35rem)' }}
          >
            Structured Home Schooling{' '}
            <span className="text-[var(--accent-teal)]">
              Built Around Working Parents &amp; India’s NIOS Board
            </span>
          </h1>

          <p
            className="gs-fade-up text-base sm:text-lg text-[var(--text-muted)] leading-relaxed mt-5 max-w-xl"
            style={d(260)}
          >
            <strong className="text-[var(--text-main)]">GharShalaHub</strong> (literally <em>“Home School”</em>)
            is a guided home-education operating system for Indian families—starting in Mumbai—who want
            deep, joyful, stress-free learning at home without either parent having to quit their career
            or invent a curriculum from scratch.
          </p>

          <div className="gs-fade-up flex flex-wrap items-center gap-3 mt-8" style={d(380)}>
            <button
              type="button"
              onClick={onStartCheck}
              className="clay-btn-primary min-h-[52px] px-6 font-bold text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer"
            >
              Build Your Family Schedule
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onWatchWalkthrough}
              className="clay-btn-soft min-h-[52px] px-5 font-semibold text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer"
            >
              <PlayCircle className="w-5 h-5 text-[var(--accent-teal)]" aria-hidden="true" />
              Watch How It Works (2:38)
            </button>
          </div>

          <p className="gs-fade-up text-xs sm:text-sm text-[var(--text-muted)] mt-4" style={d(500)}>
            Free 10-minute family check ·{' '}
            <button
              type="button"
              onClick={onOpenCurriculumMap}
              className="font-semibold text-[var(--accent-teal)] underline-offset-4 hover:underline cursor-pointer"
            >
              Explore NIOS OBE levels
            </button>
          </p>

          <div className="gs-fade-up clay-well px-5 py-4 mt-8 max-w-xl" style={d(620)}>
            <p className="font-display text-sm sm:text-base font-bold text-[var(--text-main)] leading-snug">
              Lakhs on school fees. Hours in traffic. Still no time with your child?
            </p>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Less money on buildings and commutes. More time and attention for your child, with
              trusted tutors and real-world workshops near you.
            </p>
          </div>
        </div>

        {/* Animated planning card with floating notes */}
        <div className="lg:col-span-6 relative gs-fade-up lg:pl-4" style={d(650)}>
          {/* Overlapping cards peeking out from behind the planning card */}
          <div
            className="clay-peek gs-tint hidden md:block -right-10 -top-20 w-56 p-4 rotate-[6deg]"
            style={tint(3)}
            aria-hidden="true"
          >
            <div className="gs-bob" style={{ ['--period' as string]: '10s', ['--amp' as string]: '-5px' } as React.CSSProperties}>
              <p className="text-[11px] font-semibold text-[var(--text-muted)]">Report card · Level A</p>
              <p className="font-display text-sm font-bold text-[var(--text-main)] mt-1">Maths lesson test</p>
              <div className="clay-well h-2.5 mt-3 overflow-hidden">
                <div className="h-full w-[90%] rounded-full bg-[var(--accent-teal)]" />
              </div>
              <p className="text-[11px] font-bold text-[var(--accent-teal)] mt-1.5">18 / 20 · Well done</p>
            </div>
          </div>
          <div
            className="clay-peek gs-tint hidden md:block -left-10 -bottom-24 w-60 p-4 -rotate-[5deg]"
            style={tint(5)}
            aria-hidden="true"
          >
            <div className="gs-bob" style={{ ['--period' as string]: '11s', ['--amp' as string]: '-6px' } as React.CSSProperties}>
              <p className="text-[11px] font-semibold text-[var(--text-muted)]">Saturday circle</p>
              <p className="font-display text-sm font-bold text-[var(--text-main)] mt-1">Park meet-up · nearby families</p>
              <div className="flex -space-x-2 mt-3">
                {['#BAE6FD', '#FDE68A', '#DDD6FE', '#A7F3D0', '#FBCFE8'].map((c) => (
                  <span key={c} className="w-7 h-7 rounded-full border-2 border-white" style={{ background: c }} />
                ))}
              </div>
            </div>
          </div>
          <PlanningCard />
          {FLOATING_NOTES.map((n) => {
            const Icon = n.icon;
            return (
              <div
                key={n.text}
                className={`hidden md:block absolute z-[3] ${n.pos} gs-pop-in`}
                style={d(n.delay)}
                aria-hidden="true"
              >
                <div
                  className="clay-chip gs-bob flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] whitespace-nowrap"
                  style={{ ['--period' as string]: n.period, ['--r' as string]: n.r } as React.CSSProperties}
                >
                  <Icon className="w-4 h-4 text-[var(--accent-teal)]" />
                  {n.text}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Services strip: coloured pills, faded at both edges */}
      <div className="gs-marquee-wrap relative overflow-hidden py-5 mt-4" aria-label="GharShalaHub services">
        <ul className="gs-marquee flex w-max gap-4 px-2">
          {[...SERVICES, ...SERVICES].map((s, i) => {
            const Icon = s.icon;
            return (
              <li
                key={`${s.label}-${i}`}
                aria-hidden={i >= SERVICES.length ? true : undefined}
                className="clay-chip flex items-center gap-2.5 pl-2 pr-4 py-2 text-sm font-semibold text-[var(--text-main)] whitespace-nowrap"
              >
                <span
                  className="inline-flex w-8 h-8 items-center justify-center rounded-full"
                  style={{ background: s.bg, color: s.fg }}
                  aria-hidden="true"
                >
                  <Icon className="w-4 h-4" />
                </span>
                {s.label}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Services & features orbit */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 lg:pt-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div ref={orbit.ref} className={`gs-reveal ${orbit.isIn ? 'is-in' : ''}`}>
          <p className="clay-chip inline-flex px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--accent-teal)]">
            Everything in one place
          </p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-main)] mt-5 max-w-lg">
            One home for your family’s whole homeschool
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed mt-4 max-w-lg">
            Plan the week, teach the lessons, book help and meet other families, without juggling
            ten different apps and WhatsApp groups.
          </p>
          <ul className="flex flex-wrap gap-3 mt-7" aria-label="GharShalaHub services">
            {SERVICES.map((s, i) => {
              const Icon = s.icon;
              return (
                <li
                  key={s.label}
                  className={`clay-chip inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 text-[13px] font-semibold text-[var(--text-main)] whitespace-nowrap ${
                    orbit.isIn ? 'gs-pop-in' : 'opacity-0'
                  }`}
                  style={d(200 + i * 60)}
                >
                  <span
                    className="inline-flex w-7 h-7 items-center justify-center rounded-full"
                    style={{ background: s.bg, color: s.fg }}
                    aria-hidden="true"
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  {s.label}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="hidden sm:block" aria-hidden="true">
          <div className="gs-orbit">
            <span className="gs-orbit-ring" style={{ inset: '22%' }} />
            <span className="gs-orbit-ring" style={{ inset: '4%' }} />
            <div className="clay-card absolute inset-[37%] rounded-full flex flex-col items-center justify-center gap-1">
              <GharShalaLogo className="w-12 h-12" />
              <span className="font-display text-xs font-bold text-[var(--accent-teal)]">GharShalaHub</span>
            </div>
            {[
              { list: ORBIT_INNER, radius: '128px', period: '70s', rev: false, labels: false },
              { list: ORBIT_OUTER, radius: '212px', period: '110s', rev: true, labels: true },
            ].map((ring) => (
              <div
                key={ring.radius}
                className={`gs-orbit-spin ${ring.rev ? 'rev' : ''}`}
                style={{ ['--period' as string]: ring.period } as React.CSSProperties}
              >
                {ring.list.map((s, i) => {
                  const Icon = s.icon;
                  return (
                    <div
                      key={s.label}
                      className="gs-orbit-item"
                      style={{
                        ['--a' as string]: `${(360 / ring.list.length) * i - 90}deg`,
                        ['--radius' as string]: ring.radius,
                      } as React.CSSProperties}
                    >
                      <div
                        className="gs-orbit-upright flex flex-col items-center gap-1"
                        style={{ ['--period' as string]: ring.period } as React.CSSProperties}
                      >
                        <span
                          className="clay-chip inline-flex w-12 h-12 items-center justify-center"
                          style={{ background: s.bg, color: s.fg }}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        {ring.labels && (
                          <span className="clay-chip px-2.5 py-1 text-[11px] font-bold text-[var(--text-main)] whitespace-nowrap">
                            {s.label}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* One recognised path */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div ref={path.ref} className={`gs-reveal ${path.isIn ? 'is-in' : ''}`}>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] max-w-xl">
              One recognised path, from age 5 to the Class 10 board
            </h2>
            <p className="text-sm text-[var(--text-muted)] max-w-md">
              NIOS (National Institute of Open Schooling) is set up by the Ministry of Education,
              Govt. of India. GharShalaHub plans the learning; NIOS runs the exams and issues
              certificates.
            </p>
          </div>

          <div className="relative mt-8">
            <div
              className={`hidden md:block absolute left-6 right-6 top-[26px] h-1.5 rounded-full bg-[var(--accent-teal)]/70 gs-grow ${
                path.isIn ? 'is-in' : ''
              }`}
              style={d(200)}
              aria-hidden="true"
            />
            <ol className="relative grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5">
              {NIOS_PATH.map((p, i) => (
                <li key={p.level} className={path.isIn ? 'gs-pop-in' : 'opacity-0'} style={d(300 + i * 220)}>
                  <span
                    className={`clay-chip inline-flex w-[52px] h-[52px] items-center justify-center font-display font-extrabold text-lg ${
                      i === NIOS_PATH.length - 1 ? 'text-[var(--accent-amber-hover)]' : 'text-[var(--accent-teal)]'
                    }`}
                    aria-hidden="true"
                  >
                    {i === NIOS_PATH.length - 1 ? '10' : String.fromCharCode(65 + i)}
                  </span>
                  <div className="clay-card clay-lift gs-tint mt-4 p-5" style={tint(i)}>
                    <p className="gs-tint-ink font-display text-lg font-bold">{p.level}</p>
                    <p className="text-sm text-[var(--text-muted)] mt-1">{p.classes}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <p className="text-sm text-[var(--text-muted)] mt-6">
            Unsure about the legal side?{' '}
            <button
              type="button"
              onClick={onOpenFaqPage}
              className="font-semibold text-[var(--accent-teal)] underline-offset-4 hover:underline cursor-pointer"
            >
              Read the homeschooling FAQs for India
            </button>
          </p>
        </div>
      </div>

      {/* How it helps working parents */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 lg:pb-20">
        <div ref={helps.ref} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {HOW_IT_HELPS.map((h, i) => {
            const Icon = h.icon;
            return (
              <article
                key={h.title}
                className={`clay-card clay-lift gs-tint p-6 gs-reveal ${helps.isIn ? 'is-in' : ''}`}
                style={{ ...d(i * 140), ...tint(i + 4) }}
              >
                <span className="gs-tint-well inline-flex w-11 h-11 items-center justify-center rounded-2xl" aria-hidden="true">
                  <Icon className="w-5 h-5" />
                </span>
                <h3 className="font-display text-base font-bold text-[var(--text-main)] mt-4">{h.title}</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed mt-2">{h.body}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
