import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  BookOpen,
  HelpCircle,
  Clock,
  Users,
  Compass,
  Calendar,
  PlayCircle,
} from 'lucide-react';
import { TranslationStrings } from '../i18n/translations.ts';
import { INDIA_HOMESCHOOL_FAQS_2025, FaqCategory } from './FaqPage.tsx';
import {
  GharShalaExplainerPlayer,
  GharShalaExplainerPlayerHandle,
} from './GharShalaExplainerPlayer.tsx';

interface LandingPageProps {
  t: TranslationStrings;
  onStartCheck: () => void;
  onOpenWhyHomeschooling: () => void;
  onOpenChallenges?: () => void;
  onOpenCurriculumMap: () => void;
  onOpenFaqPage: () => void;
  highlightedFaqId?: string | null;
}

const GHARSHALA_VISUAL_SOLUTIONS = [
  {
    id: 'shared-timetable',
    solvesBadge: 'Helps with workload & income',
    title: 'Shared 15-Minute Family Timetable That Protects Careers',
    image: '/src/assets/images/solution_shared_timetable_engine_1794656640214.jpg',
    imageAlt:
      'Indian working mother and father reviewing a color-coded daily schedule on a tablet before office hours while a grandmother guides their child at a study table',
    problemSolved:
      'Eliminates single-parent role overload, clinical burnout, and the forced loss of a second income.',
    howItWorksPoints: [
      'Splits instruction across Mother, Father, and Grandparent/Helper around exact Mumbai office & commute hours.',
      'Enforces a strict Max 2 Parent-Led Blocks/Day cap per adult + a mandatory Sunday Buffer Half-Day for rest.',
      'Auto-generates week-by-week lesson plans (Week 1 to Week N) so parents spend zero hours planning curriculum at night.',
    ],
  },
  {
    id: 'pincode-pods',
    solvesBadge: 'Helps with emotional balance & friendships',
    title: 'Mumbai 6-Digit PIN-Code Pods & External Mentor Workshops',
    image: '/src/assets/images/solution_mumbai_pincode_pods_1794656641859.jpg',
    imageAlt:
      'Four Indian children collaborating at a weekend neighbourhood science and robotics maker table in Mumbai guided by a workshop mentor',
    problemSolved:
      'Prevents "too much togetherness," parental sacrifice guilt, narrow peer echo chambers, and missed group milestones.',
    howItWorksPoints: [
      'Matches families by India Post 6-digit PIN code into local Saturday maker, science, robotics, and sports cohorts.',
      'Gives children healthy exposure to non-parental mentors, external deadlines, teamwork, and diverse peers.',
      'Replaces passive classroom drills with 71 chapter-linked weekend hands-on group projects and shared milestones.',
    ],
  },
  {
    id: 'nios-mastery-portfolio',
    solvesBadge: 'Helps with tough subjects, labs & board rules',
    title: 'Full NIOS Syllabus Sequencer, Lab Kits & Verifiable Academic Portfolio',
    image: '/src/assets/images/solution_nios_structured_mastery_1794656641237.jpg',
    imageAlt:
      'Organized Indian homeschool study desk with NIOS science and math books, a laptop showing a week-by-week syllabus completion chart, microscope, and academic portfolio binder',
    problemSolved:
      'Closes the 40%+ parent subject blind spot in STEM/languages and eliminates anxiety over college/school documentation.',
    howItWorksPoints: [
      'Maps all 28+ NIOS OBE (Levels A, B, C) & Secondary Class X subjects into a trackable 16-to-32 week completion roadmap.',
      'Flags advanced STEM & language modules for morning high-focus windows or specialist tutor/study-centre lab sessions.',
      'Builds a continuous record of completed lessons, Tutor Marked Assignments (TMAs), and Govt. of India NIOS board equivalence for JEE, NEET & universities.',
    ],
  },
];

const SEQUENTIAL_CHALLENGE_SOLUTIONS = [
  {
    number: '01',
    challengeTitle: 'Heavy Parental Workload & Burnout',
    rawProblem:
      'Parents juggle 6+ roles (teacher, planner, evaluator), suffer clinical burnout, and face friction from "too much togetherness."',
    gharshalaSolution: 'Automated Multi-Week Lesson Sequencer + Shared Adult Load',
    mechanismDetail:
      'Pre-sequences every chapter from Week 1 to N, caps each parent at max 2 blocks/day, routes independent practice to helper/grandparent windows, and locks in a Sunday rest buffer.',
  },
  {
    number: '02',
    challengeTitle: 'Family Dynamics & Emotional Burden on the Child',
    rawProblem:
      'Children internalize guilt/perfectionism when parents quit careers, and miss coping skills for external authority or boredom.',
    gharshalaSolution: 'Dual-Career Preservation + External Workshop Mentors',
    mechanismDetail:
      'Because GharShalaHub plans around full-time office & commute blocks, parents keep their careers and identity—while Saturday cohorts expose kids to external mentors, rules, and group deadlines.',
  },
  {
    number: '03',
    challengeTitle: 'Financial Costs & Inability to Work',
    rawProblem:
      'One parent often pauses work (lost income) while paying out-of-pocket for private tutors, courses, books, and co-op transit.',
    gharshalaSolution: 'Zero-Overlap Work Scheduling + Free NIOS Study Material',
    mechanismDetail:
      'Protects dual-parent household income by never placing parent-led blocks during office hours, uses free official NIOS study material, and pools workshop costs locally by PIN code.',
  },
  {
    number: '04',
    challengeTitle: 'Curriculum Gaps & Advanced Subject Limitations',
    rawProblem:
      'Over 40% of parents struggle with advanced math, lab sciences, or languages, and homes lack school science labs and workshops.',
    gharshalaSolution: 'Complete NIOS Syllabus Planner + 71 Weekend Lab Projects',
    mechanismDetail:
      'Tracks every single lesson across Maths, Science, EVS, Languages & Vocational subjects so no topic is skipped, paired with Saturday hands-on science/maker lab workshops.',
  },
  {
    number: '05',
    challengeTitle: 'Socialization Concerns & Peer Exposure',
    rawProblem:
      'Without daily school peers, children risk narrow social circles mirroring family worldviews and miss shared group milestones.',
    gharshalaSolution: 'India Post 6-Digit PIN-Code Neighbourhood Pods',
    mechanismDetail:
      'Automatically connects homeschooling families in the same Mumbai locality (e.g., Powai, Bandra, Andheri, Dadar, Thane) for weekly collaborative projects, debates, sports, and group exhibitions.',
  },
  {
    number: '06',
    challengeTitle: 'Social Pressure, Judgment & Legal Compliance',
    rawProblem:
      'Relatives question legitimacy, and universities or school re-entry require rigorous multi-year portfolios and board records.',
    gharshalaSolution: 'Govt. of India NIOS Board Equivalence + Live Progress Portfolio',
    mechanismDetail:
      'Anchors learning to the official NIOS board (accepted for IIT JEE, NEET, CUET & universities worldwide) with exportable PDF & calendar schedules, TMA tracking, and RTE legal documentation.',
  },
];

type AgeStageId = '5-7' | '8-10' | '11-13' | '14-16';

const AGE_STAGE_CONFIG: {
  id: AgeStageId;
  label: string;
  niosLevel: string;
  dailyHours: string;
  parentShare: string;
  helperShare: string;
  maxBlockRule: string;
  morningFocus: string;
  weekendActivity: string;
}[] = [
  {
    id: '5-7',
    label: 'Ages 5–7',
    niosLevel: 'NIOS OBE Level A (Classes 1–3)',
    dailyHours: '1.5 – 2.0 hrs / day',
    parentShare: '70% Parent-Led',
    helperShare: '30% Guided Play & Practice',
    maxBlockRule: 'Max 45 mins per block (under-10 rule)',
    morningFocus: 'Hands-on Number Sense, Phonics & Multilingual Storytelling',
    weekendActivity: 'Saturday Nature Walk & Neighbourhood Art Pod',
  },
  {
    id: '8-10',
    label: 'Ages 8–10',
    niosLevel: 'NIOS OBE Level B (Classes 4–5)',
    dailyHours: '2.0 – 3.0 hrs / day',
    parentShare: '50% Parent-Led',
    helperShare: '50% Independent & Helper-Covered',
    maxBlockRule: 'Max 45 mins per block (under-10 rule)',
    morningFocus: 'Fractions, Mental Maths & Reading Comprehension in Morning Windows',
    weekendActivity: 'Saturday Hands-On Science Terrarium & Maker Workshop',
  },
  {
    id: '11-13',
    label: 'Ages 11–13',
    niosLevel: 'NIOS OBE Level C (Classes 6–8)',
    dailyHours: '3.0 – 4.0 hrs / day',
    parentShare: '30% Parent-Led',
    helperShare: '70% Self-Paced Study & Practice',
    maxBlockRule: '45 – 60 mins structured study blocks',
    morningFocus: 'Pre-Algebra, Scientific Inquiry & Structured Essay Writing',
    weekendActivity: 'Saturday Robotics, Coding & Local Neighbourhood Debate Pod',
  },
  {
    id: '14-16',
    label: 'Ages 14–16',
    niosLevel: 'NIOS Secondary (Class 10 Board)',
    dailyHours: '4.0 – 5.0 hrs / day',
    parentShare: '15% Parent-Led',
    helperShare: '85% Independent Mastery & Past Papers',
    maxBlockRule: '60 mins deep-focus blocks + Sunday buffer half-day',
    morningFocus: 'NIOS Class 10 Core Subjects, Lab Portfolio & Exam Strategy',
    weekendActivity: 'Saturday Portfolio Project & Peer Study Group by PIN Code',
  },
];

type PathwayFilter = 'all' | 'math' | 'language' | 'workshop';

const LEARNING_PATHWAYS = [
  {
    id: 'math' as const,
    kicker: 'Morning Parent Window · Core Priority 01',
    title: 'Mathematics & Logical Reasoning',
    image: '/src/assets/images/pathway_math_logic_1794492050264.jpg',
    imageAlt:
      'Colourful wooden abacus, geometric tangram blocks, fraction tiles, and math notebook on a bright blue desk',
    scheduleRule: 'Placed first in morning parent-free windows · 30–45 min blocks',
    description:
      'Visual, mastery-paced mathematics scheduled when both parent and child are freshest—before office hours begin.',
    modules: [
      'Visual Number Sense, Abacus & Fractions (OBE Levels A & B)',
      'Word Problems, Geometry & Data Interpretation (OBE Level C)',
      'NIOS Secondary Mathematics & Quantitative Readiness',
    ],
  },
  {
    id: 'language' as const,
    kicker: 'Morning & Helper Window · Core Priority 02',
    title: 'Multilingual Reading & Storytelling',
    image: '/src/assets/images/pathway_language_story_1794492052237.jpg',
    imageAlt:
      'Children reading illustrated storybooks and vocabulary flashcards around a warm study table',
    scheduleRule: 'Parent-led concept session + helper-supervised reading practice',
    description:
      'Builds deep reading fluency and expressive writing across English, Hindi, and Marathi without textbook rote memorisation.',
    modules: [
      'Phonics, Read-Aloud Comprehension & Vocabulary Building',
      'Bilingual Story Journaling & Grammar in Context',
      'NIOS Language Papers & Structured Communication',
    ],
  },
  {
    id: 'workshop' as const,
    kicker: 'Weekend Project & PIN-Code Pod · Core Priority 03',
    title: 'Hands-On Science & Neighbourhood Workshops',
    image: '/src/assets/images/pathway_weekend_workshop_1794492052360.jpg',
    imageAlt:
      'Indian children in a neighbourhood workshop building a science terrarium and botanical leaf journal together',
    scheduleRule: 'Weekends hold projects, not drills · Grouped by 6-digit PIN code',
    description:
      'Every timetable automatically reserves a Saturday hands-on project and a Sunday buffer half-day, connecting kids in the same Mumbai PIN code.',
    modules: [
      'Saturday Maker Projects: Botany, Terrariums & Paper Engineering',
      'Neighbourhood Micro-Pods grouped by India Post PIN Code',
      'Sunday Buffer Half-Day for rest, catch-up, and family outings',
    ],
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  t,
  onStartCheck,
  onOpenWhyHomeschooling,
  onOpenChallenges,
  onOpenCurriculumMap,
  onOpenFaqPage,
  highlightedFaqId,
}) => {
  const [selectedAgeStage, setSelectedAgeStage] = useState<AgeStageId>('8-10');
  const [pathwayFilter, setPathwayFilter] = useState<PathwayFilter>('all');
  const [selectedFaqCat, setSelectedFaqCat] = useState<FaqCategory>('ALL');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [introImgFailed, setIntroImgFailed] = useState<Record<string, boolean>>({});
  const [pathwayImgFailed, setPathwayImgFailed] = useState<Record<string, boolean>>({});
  const [solutionImgFailed, setSolutionImgFailed] = useState<Record<string, boolean>>({});

  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({
    legal: true,
    registration: true,
    'nios-certificate': true,
    'how-to-start': true,
    ...(highlightedFaqId ? { [highlightedFaqId]: true } : {}),
  });

  const explainerRef = useRef<GharShalaExplainerPlayerHandle | null>(null);

  const handleWatchWalkthrough = () => {
    const el = document.getElementById('gharshala-walkthrough-video');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    explainerRef.current?.startPlayback(0);
  };

  const toggleFaq = (id: string) => {
    setOpenFaqIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeStage =
    AGE_STAGE_CONFIG.find((s) => s.id === selectedAgeStage) ||
    AGE_STAGE_CONFIG[1];

  const visiblePathways = LEARNING_PATHWAYS.filter((p) =>
    pathwayFilter === 'all' ? true : p.id === pathwayFilter
  );

  const visibleFaqs = INDIA_HOMESCHOOL_FAQS_2025.filter((f) =>
    selectedFaqCat === 'ALL' ? true : f.category === selectedFaqCat
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-main)]">
      {/* What is GharShala? Introduction, NIOS & OBE Alignment, and Working-Parent Support */}
      <section
        id="what-is-gharshala"
        className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-12 lg:pb-14">
          {/* Top Editorial Split: What is GharShala? + Balanced 16:9 Home Learning Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)] mb-3">
                  <span>What Is GharShalaHub</span>
                  <span aria-hidden="true">·</span>
                  <span>NIOS &amp; OBE Aligned</span>
                  <span aria-hidden="true">·</span>
                  <span>Built for Working Parents</span>
                </div>

                <h1
                  className="font-display font-bold text-[var(--text-main)] tracking-tight leading-[1.15] mb-4 text-balance"
                  style={{ fontSize: 'clamp(1.9rem, 3.3vw, 2.85rem)' }}
                >
                  Structured Home Schooling Built Around Working Parents &amp; India’s NIOS Board
                </h1>

                <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed mb-4">
                  <strong className="text-[var(--text-main)]">GharShalaHub</strong> (literally{' '}
                  <em>“Home School”</em>) is a guided home-education operating system for Indian
                  families—starting in Mumbai—who want deep, joyful, stress-free learning at home
                  without either parent having to quit their career or invent a curriculum from
                  scratch.
                </p>
              </div>

              <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-5 py-4 space-y-2.5">
                <p className="font-display text-base sm:text-lg font-bold text-[var(--text-main)] leading-snug">
                  “Lakhs on school fees. Hours in traffic. Still no time with your child? There’s
                  another way.”
                </p>
                <p className="font-display text-sm sm:text-base font-bold text-[var(--accent-teal)] leading-snug">
                  Give your child a better education, without the school-fee burden.
                </p>
                <p className="text-sm sm:text-[15px] text-[var(--text-muted)] leading-relaxed">
                  Every year, parents spend lakhs on admission, fees, transport and tuition, and
                  still worry whether their child is really learning. GharShalaHub helps working
                  parents homeschool with confidence: a NIOS-recognised path, a timetable that fits
                  your job, trusted tutors, and real-world workshops near you, from pottery to
                  football. Less money on buildings. More time and attention for your child.
                </p>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-between gap-4">
              <div className="gs-card rounded-3xl overflow-hidden flex flex-col w-full">
                <div className="aspect-[16/9] w-full bg-[var(--accent-teal-soft)] overflow-hidden">
                  {!introImgFailed.introHome ? (
                    <img
                      src="/src/assets/images/gharshala_intro_home_1794831203611.jpg"
                      alt="Working Indian parents reading and guiding their child together at a sunlit wooden study table in Mumbai"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setIntroImgFailed((prev) => ({ ...prev, introHome: true }))
                      }
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                      <BookOpen className="w-10 h-10 text-[var(--accent-teal)] mb-2" />
                      <p className="font-display font-bold text-base text-[var(--text-main)]">
                        GharShalaHub Home Learning Workspace
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-4 sm:p-5 bg-[var(--bg-canvas)] border-t border-[var(--border-subtle)] grid grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="font-mono font-bold text-[var(--accent-teal)] tabular-nums block">
                      Ages 5–16
                    </span>
                    <span className="text-[var(--text-muted)]">
                      OBE Levels A–C &amp; Class 10
                    </span>
                  </div>
                  <div>
                    <span className="font-mono font-bold text-[var(--accent-amber)] tabular-nums block">
                      100% Recognised
                    </span>
                    <span className="text-[var(--text-muted)]">
                      Govt. of India NIOS Board
                    </span>
                  </div>
                  <div>
                    <span className="font-mono font-bold text-[var(--accent-teal)] tabular-nums block">
                      Zero Work Clash
                    </span>
                    <span className="text-[var(--text-muted)]">
                      Built around office hours
                    </span>
                  </div>
                </div>

                <div className="p-4 sm:p-5 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)]">
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                    Instead of unstructured tuition or rigid school commutes, GharShalaHub pairs
                    official{' '}
                    <strong className="text-[var(--text-main)]">
                      National Institute of Open Schooling (NIOS)
                    </strong>{' '}
                    and{' '}
                    <strong className="text-[var(--text-main)]">
                      Open Basic Education (OBE)
                    </strong>{' '}
                    academics with a family-first weekly scheduler, automated chapter pacing, lesson
                    assessments, and weekend neighbourhood project pods.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onStartCheck}
                  className="gs-btn-primary min-h-[46px] px-5 py-2.5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap flex-1 sm:flex-none"
                >
                  <span>Build Your Family Schedule</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={handleWatchWalkthrough}
                  className="gs-btn-outline min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap flex-1 sm:flex-none"
                >
                  <PlayCircle className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
                  <span>Watch How It Works (2:38)</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCurriculumMap}
                  className="gs-btn-outline min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap flex-1 sm:flex-none"
                >
                  <BookOpen className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
                  <span>Explore NIOS OBE Levels</span>
                </button>
              </div>
            </div>
          </div>

          {/* Two Detailed Pillar Cards with 4:3 Visuals: How It Follows NIOS/OBE & How It Helps Working Parents */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Pillar 1: How GharShala Follows NIOS & OBE */}
            <article className="gs-card rounded-3xl overflow-hidden flex flex-col justify-between bg-[var(--bg-canvas)]">
              <div>
                <div className="aspect-4/3 w-full bg-[var(--accent-teal-soft)] overflow-hidden border-b border-[var(--border-subtle)]">
                  {!introImgFailed.niosObe ? (
                    <img
                      src="/src/assets/images/nios_obe_pathway_1794831224305.jpg"
                      alt="Organized oak study desk with NIOS math and science workbooks, colour-coded subject dividers, wooden geometric solids, and weekly timetable"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setIntroImgFailed((prev) => ({ ...prev, niosObe: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                      <ShieldCheck className="w-10 h-10 text-[var(--accent-teal)] mb-2" />
                      <p className="font-display font-bold text-base text-[var(--text-main)]">
                        Official NIOS &amp; OBE Academic Roadmap
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-6">
                  <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1.5">
                    01 · Official Academic &amp; Certification Framework
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)] mb-2.5">
                    How GharShalaHub Follows NIOS &amp; OBE Step by Step
                  </h2>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-4">
                    Homeschooling is 100% legal in India under the Right to Education (RTE) framework,
                    and <strong className="text-[var(--text-main)]">NIOS</strong> (established by the
                    Ministry of Education, Govt. of India) provides formal equivalence at every stage.
                  </p>

                  <ul className="space-y-2.5 text-xs sm:text-sm text-[var(--text-main)] border-t border-[var(--border-subtle)] pt-4">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                      <span>
                        <strong>NIOS Open Basic Education (OBE):</strong> Maps children ages 5–13
                        across <strong>Level A</strong> (Classes 1–3), <strong>Level B</strong>{' '}
                        (Classes 4–5), and <strong>Level C</strong> (Classes 6–8) using official
                        NIOS Self-Learning Materials (EVS, Maths, Science, Social Science, English,
                        Computer &amp; IKT/Vocational modules).
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                      <span>
                        <strong>NIOS Secondary (Class 10 Board):</strong> Transitions teens ages
                        14–16 smoothly into NIOS Class 10 subjects, Tutor Marked Assignments (20%
                        TMA), and practical lab logs—recognised identically to CBSE/ICSE for IIT JEE,
                        NEET, CUET, and universities.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                      <span>
                        <strong>Chapter Pacing &amp; Lesson Tests:</strong> Sequences every official
                        NIOS textbook lesson across your chosen completion weeks, complete with
                        lesson-by-lesson tests (20 MCQs + 10 Written) and a live Report Card.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </article>

            {/* Pillar 2: How GharShala Helps Working Parents */}
            <article className="gs-card rounded-3xl overflow-hidden flex flex-col justify-between bg-[var(--bg-canvas)]">
              <div>
                <div className="aspect-4/3 w-full bg-[var(--accent-amber-soft)] overflow-hidden border-b border-[var(--border-subtle)]">
                  {!introImgFailed.parentSupport ? (
                    <img
                      src="/src/assets/images/working_parents_support_1794831204514.jpg"
                      alt="Indian working mother and father reviewing study notes with their child and grandmother in a sunlit Mumbai home"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setIntroImgFailed((prev) => ({ ...prev, parentSupport: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                      <Users className="w-10 h-10 text-[var(--accent-amber)] mb-2" />
                      <p className="font-display font-bold text-base text-[var(--text-main)]">
                        Shared Family Support Without Career Sacrifice
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-6">
                  <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1.5">
                    02 · Built for working parents &amp; shared caregiving
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)] mb-2.5">
                    How GharShalaHub Helps Busy Working Parents Succeed
                  </h2>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-4">
                    Most working couples assume homeschooling requires one parent to leave their job.
                    GharShalaHub removes that trade-off by planning around real office, commute, and
                    family support schedules.
                  </p>

                  <ul className="space-y-2.5 text-xs sm:text-sm text-[var(--text-main)] border-t border-[var(--border-subtle)] pt-4">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                      <span>
                        <strong>Zero-Clash 15-Minute Timetable:</strong> Locks out both parents’
                        work shifts, Mumbai traffic commute buffers, and sleep windows—scheduling
                        parent-led core concepts strictly in free morning or evening slots (max 2
                        blocks per parent/day).
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                      <span>
                        <strong>Grandparent, Helper &amp; Independent Slots:</strong> Shifts
                        practice worksheets, reading fluency, and self-study into daytime slots
                        supervised by grandparents, home helpers, or tutors, alongside age-calibrated
                        self-study.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                      <span>
                        <strong>Weekend Projects &amp; Local PIN-Code Pods:</strong> Keeps weekends
                        free of dry drills—assigning hands-on NIOS PDF projects on Saturdays/Sundays
                        and connecting nearby Mumbai families for peer socialisation.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Interactive HD English Walkthrough Video Player (with Timetable Deep-Dive & WebM Export) */}
      <GharShalaExplainerPlayer ref={explainerRef} onStartQuiz={onStartCheck} />

      {/* Kids Academy-Inspired Split Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column: Headline, Interactive Grade/Age Tabs, Live Stage Preview & CTAs */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[var(--accent-teal)] tracking-wide mb-2.5">
                {t.landing.kicker} · Ages 5–16 Interactive Planner
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-[var(--text-main)] tracking-tight leading-[1.14] mb-4">
                {t.landing.headline}
              </h1>
              <p className="text-base sm:text-lg text-[var(--text-muted)] leading-relaxed mb-6 max-w-2xl">
                {t.landing.subheadline}
              </p>

              {/* Kids Academy-Style Interactive Age-Stage Selector Tabs */}
              <div className="mb-6">
                <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">
                  Select your child’s age stage to preview their daily NIOS study rhythm:
                </p>
                <div
                  role="tablist"
                  aria-label="Child Age Stage Preview"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                >
                  {AGE_STAGE_CONFIG.map((stage) => {
                    const isSelected = stage.id === selectedAgeStage;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setSelectedAgeStage(stage.id)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-canvas)]'
                        }`}
                      >
                        {stage.label}
                      </button>
                    );
                  })}
                </div>

                {/* Live Interactive Age-Stage Curriculum Card */}
                <div className="mt-3 gs-card rounded-2xl p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                    <span className="font-display font-bold text-sm sm:text-base text-[var(--text-main)]">
                      {activeStage.niosLevel}
                    </span>
                    <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-[var(--accent-teal)]">
                      {activeStage.dailyHours} · {activeStage.parentShare}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 text-xs sm:text-sm">
                    <div>
                      <span className="font-semibold text-[var(--text-main)] block">
                        Morning Priority Blocks:
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {activeStage.morningFocus}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[var(--text-main)] block">
                        Pacing &amp; Weekend Pod:
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {activeStage.maxBlockRule} · {activeStage.weekendActivity}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tactile Primary & Secondary CTAs */}
            <div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 mb-5">
                <button
                  type="button"
                  onClick={onStartCheck}
                  className="gs-btn-primary min-h-[52px] px-5 sm:px-7 py-3.5 rounded-2xl font-bold text-base flex items-center justify-center gap-2.5 cursor-pointer text-center sm:whitespace-nowrap"
                >
                  <span>{t.landing.primaryCta}</span>
                  <ArrowRight className="w-5 h-5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={onOpenWhyHomeschooling}
                  className="gs-btn-outline min-h-[52px] px-6 py-3.5 rounded-2xl font-semibold text-base flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
                  <span>Why families homeschool</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-[var(--text-muted)] pt-3 border-t border-[var(--border-subtle)]">
                <span className="font-medium text-[var(--text-main)]">
                  Mumbai Launch City
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenCurriculumMap}
                  className="text-[var(--accent-teal)] font-semibold hover:underline cursor-pointer"
                >
                  Explore NIOS OBE Curriculum Map (Levels A, B &amp; C) →
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenWhyHomeschooling}
                  className="text-[var(--accent-teal)] font-semibold hover:underline cursor-pointer"
                >
                  View Indian &amp; US Research Data →
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: High-Craft Kids Academy-Style Illustrated Hero Card (True 16:9 Ratio) */}
          <div className="lg:col-span-5">
            <div className="gs-card rounded-3xl overflow-hidden flex flex-col w-full">
              <div className="aspect-[16/9] w-full bg-[var(--accent-teal-soft)] overflow-hidden">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_gharshala_kids_academy_1794492049884.jpg"
                    alt="Indian mother and father guiding their child through hands-on math and geography learning at home in Mumbai"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                    <BookOpen className="w-12 h-12 text-[var(--accent-teal)] mb-3" />
                    <p className="font-display font-bold text-lg text-[var(--text-main)]">
                      Joyful Home Learning for Working Mumbai Families
                    </p>
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] flex items-center justify-between gap-4">
                <div className="text-xs text-[var(--text-muted)]">
                  <span className="font-semibold text-[var(--text-main)] block">
                    Ready in 3 minutes
                  </span>
                  <span>10 questions · Instant weekly grid + PDF &amp; calendar export</span>
                </div>
                <button
                  type="button"
                  onClick={onStartCheck}
                  className="gs-btn-amber min-h-[42px] px-4 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Try Quiz Now →
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Highlights Strip Below Hero Split */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[var(--accent-teal)] mb-1">
              <Clock className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">PLANNED IN 15-MIN SLOTS</span>
            </div>
            <p className="font-display font-bold text-base text-[var(--text-main)]">
              15-Minute Slot Precision
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Zero study blocks during parent work, commute, or sleep windows.
            </p>
          </div>

          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[var(--accent-amber)] mb-1">
              <Calendar className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">AGES 5–16 PACING</span>
            </div>
            <p className="font-display font-bold text-base text-[var(--text-main)]">
              Age-Matched Focus Cap
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Max 45-minute blocks for under-10s and max 2 parent-led blocks/adult/day.
            </p>
          </div>

          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[var(--accent-teal)] mb-1">
              <Compass className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">INDIA POST PIN CODES</span>
            </div>
            <p className="font-display font-bold text-base text-[var(--text-main)]">
              Neighbourhood Pods
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Automatically groups kids by 6-digit PIN code &amp; locality for weekend workshops.
            </p>
          </div>

          <div className="gs-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[var(--accent-amber)] mb-1">
              <Users className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">GOVT. OF INDIA BOARD</span>
            </div>
            <p className="font-display font-bold text-base text-[var(--text-main)]">
              100% NIOS Recognised
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Accepted for IIT JEE, NEET, CUET, and universities across India &amp; abroad.
            </p>
          </div>
        </div>
      </section>

      {/* NEW SEPARATE SECTION: How GharShala Systematically Solves Every Homeschooling Challenge (01–06) */}
      <section
        id="gharshala-solutions"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 border-b border-[var(--border-subtle)]"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-3xl">
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] tracking-wide mb-2">
              How GharShalaHub helps · Challenges 01–06
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] mb-2">
              How GharShalaHub Systematically Solves the 6 Core Homeschooling Challenges
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
              Unstructured homeschooling often fails when one parent bears the entire teaching load, quits their job, or struggles with advanced STEM labs and peer socialization. Here is how GharShalaHub solves all six challenges step by step.
            </p>
          </div>

          {onOpenChallenges && (
            <button
              type="button"
              onClick={onOpenChallenges}
              className="gs-btn-outline min-h-[44px] px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Read Full 6 Challenges Analysis</span>
              <ArrowRight className="w-4 h-4 text-[var(--accent-teal)]" />
            </button>
          )}
        </div>

        {/* Part 1: 3 Visual Architectural Solution Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          {GHARSHALA_VISUAL_SOLUTIONS.map((sol) => (
            <article
              key={sol.id}
              className="gs-card rounded-3xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-4/3 w-full bg-[var(--accent-teal-soft)] overflow-hidden border-b border-[var(--border-subtle)]">
                  {!solutionImgFailed[sol.id] ? (
                    <img
                      src={sol.image}
                      alt={sol.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setSolutionImgFailed((prev) => ({
                          ...prev,
                          [sol.id]: true,
                        }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6 text-center">
                      <span className="font-display font-bold text-sm text-[var(--text-main)]">
                        {sol.title}
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-6">
                  <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1.5">
                    {sol.solvesBadge}
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] mb-2">
                    {sol.title}
                  </h3>
                  <p className="text-xs sm:text-sm font-medium text-[var(--accent-amber)] mb-3.5">
                    {sol.problemSolved}
                  </p>

                  <ul className="space-y-2 text-xs text-[var(--text-muted)] border-t border-[var(--border-subtle)] pt-3.5">
                    {sol.howItWorksPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                        <span className="leading-relaxed text-[var(--text-main)]">{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Part 2: 1-to-1 Sequential Blueprint (Challenge 01 to Challenge 06 -> GharShala Solution) */}
        <div className="gs-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                Challenge by challenge
              </p>
              <h3 className="font-display text-lg sm:text-2xl font-bold text-[var(--text-main)]">
                Every Homeschooling Challenge Matched to Its GharShalaHub Solution
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
              6 challenges, 6 safeguards
            </span>
          </div>

          <div className="gs-tint-cycle grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-6">
            {SEQUENTIAL_CHALLENGE_SOLUTIONS.map((item) => (
              <div
                key={item.number}
                className="gs-subcard rounded-2xl p-5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-2">
                    <span className="font-bold text-[var(--accent-amber)]">
                      Challenge {item.number}
                    </span>
                    <span className="text-[var(--accent-teal)] font-semibold">
                      Solved ✓
                    </span>
                  </div>
                  <h4 className="font-display text-base font-bold text-[var(--text-main)] mb-1.5">
                    {item.challengeTitle}
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed pb-3.5 border-b border-[var(--border-subtle)]">
                    <strong className="text-[var(--text-main)]">The Problem:</strong>{' '}
                    {item.rawProblem}
                  </p>
                </div>

                <div className="pt-3.5 mt-1">
                  <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                    GharShalaHub Solution: {item.gharshalaSolution}
                  </p>
                  <p className="text-xs text-[var(--text-main)] leading-relaxed">
                    {item.mechanismDetail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Kids Academy-Inspired Interactive Learning Pathways & Subject Explorer (Placed after Challenge Mapping & before Curriculum Map) */}
      <section className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] py-14 sm:py-18">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[var(--accent-teal)] tracking-wide mb-2">
                How a typical week is planned
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] mb-2">
                How Every Week Balances Core Subjects &amp; Hands-On Discovery
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
                Explore how GharShalaHub’s planner places core subjects into parent windows, independent practice into helper-covered hours, and collaborative projects into weekends.
              </p>
            </div>

            {/* Interactive Segmented Filter Controls */}
            <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] shrink-0">
              {(
                [
                  { id: 'all', label: 'All Pathways (3)' },
                  { id: 'math', label: 'Maths & Logic' },
                  { id: 'language', label: 'Reading & Story' },
                  { id: 'workshop', label: 'Weekend Workshops' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPathwayFilter(tab.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    pathwayFilter === tab.id
                      ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {visiblePathways.map((pathway) => (
              <article
                key={pathway.id}
                className="gs-card-interactive rounded-3xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-4/3 w-full bg-[var(--bg-canvas)] overflow-hidden border-b border-[var(--border-subtle)]">
                    {!pathwayImgFailed[pathway.id] ? (
                      <img
                        src={pathway.image}
                        alt={pathway.imageAlt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setPathwayImgFailed((prev) => ({
                            ...prev,
                            [pathway.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-6 text-center">
                        <span className="font-display font-bold text-sm text-[var(--text-main)]">
                          {pathway.title}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-6">
                    <p className="text-xs font-semibold text-[var(--accent-teal)] mb-1.5">
                      {pathway.kicker}
                    </p>
                    <h3 className="font-display text-xl font-bold text-[var(--text-main)] mb-2">
                      {pathway.title}
                    </h3>
                    <p className="text-xs font-mono text-[var(--accent-amber)] mb-3">
                      {pathway.scheduleRule}
                    </p>
                    <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-4">
                      {pathway.description}
                    </p>

                    <ul className="space-y-2 text-xs text-[var(--text-main)] border-t border-[var(--border-subtle)] pt-4">
                      {pathway.modules.map((mod, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                          <span>{mod}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-6 pb-6">
                  <button
                    type="button"
                    onClick={onStartCheck}
                    className="gs-btn-outline w-full min-h-[42px] px-4 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Schedule This in 10-Q Quiz</span>
                    <ArrowRight className="w-4 h-4 text-[var(--accent-teal)]" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Separate Section: NIOS OBE & Secondary Class X Curriculum Map (Levels A, B, C & Secondary Class X) */}
      <section
        id="curriculum-map"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 border-b border-[var(--border-subtle)]"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] tracking-wide mb-2">
              Curated from official NIOS OBE study material &amp; Secondary (Class X) courses
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] mb-2">
              Curriculum Map · NIOS OBE (Levels A, B, C) &amp; Secondary (Class X)
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
              A complete progression map across Level A (Classes I–III), Level B (Classes IV–V), Level C (Classes VI–VIII), and Secondary (Class X Board) in English Medium—covering Core Academic subjects, Computer &amp; Data Entry practicals, Indian Knowledge Tradition, and Vocational electives.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCurriculumMap}
            className="gs-btn-primary min-h-[44px] px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Open Interactive Curriculum Map (38 Courses)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Visual 4-Stage Progression Map Cards (Level A, Level B, Level C & Secondary Class X) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              code: 'LEVEL A · CLASS 3 EQUIV. · MIN 4 SUBJ.',
              title: 'Level A · Foundational Primary',
              ageRule: 'Min Age 7+ (31 Mar) · 1 Lang + 2 Acad + 1 Pre-Voc (Max 7)',
              image: '/src/assets/images/obe_level_a_foundation_1794496893055.jpg',
              alt: '7-year-old Indian child learning NIOS OBE Level A subjects with abacus, EVS plant, and computer',
              coreSubjects: [
                'Languages (23 to choose from): English · Hindi · Sanskrit',
                'Academic: EVS · Maths · Computer',
                'Indian Knowledge Tradition: Veda · Vijnana · Yoga',
              ],
              iktVocational:
                'Vocational Skills plus at least one of 16 pre-vocational subjects',
            },
            {
              code: 'LEVEL B · CLASS 5 EQUIV. · MIN 4 SUBJ.',
              title: 'Level B · Upper Primary Discovery',
              ageRule: 'Min Age 9+ (31 Mar) · 1 Lang + 2 Acad + 1 (+1 Opt.) Pre-Voc',
              image: '/src/assets/images/obe_level_b_intermediate_1794496894474.jpg',
              alt: '10-year-old Indian child exploring NIOS OBE Level B fractions, India map, solar system, and laptop',
              coreSubjects: [
                'Languages (23 to choose from): English · Hindi · Sanskrit',
                'Academic: EVS · Maths · Computer',
                'Indian Knowledge Tradition: Veda · Vijnana · Yoga',
              ],
              iktVocational:
                'Vocational Skills plus one of 16 pre-vocational subjects (a second is optional)',
            },
            {
              code: 'LEVEL C · CLASS 8 EQUIV. · MIN 5 SUBJ.',
              title: 'Level C · Middle School Mastery',
              ageRule: 'Min Age 12+ (31 Mar) · 1 Lang + 3 Acad + 1 (+1 Opt.) Pre-Voc',
              image: '/src/assets/images/obe_level_c_middle_school_1794496896220.jpg',
              alt: '13-year-old Indian middle-school student with microscope, globe, geometry compass, and laptop for NIOS OBE Level C',
              coreSubjects: [
                'Languages (23 to choose from): English · Hindi · Sanskrit',
                'Academic: Maths · Science · Social Science · Computer',
                'Indian Knowledge Tradition: Veda · Vijnana · Yoga',
              ],
              iktVocational:
                'Vocational Skills, Tailoring and other pre-vocational subjects (a second is optional)',
            },
            {
              code: 'SECONDARY · CLASS X BOARD · MIN 5 SUBJ.',
              title: 'Secondary (Class X) · Board Stage',
              ageRule: 'Min Age 14+ · 3.5–4.5 hrs/day (20% Parent-Led)',
              image: '/src/assets/images/nios_secondary_class_x_1794651006712.jpg',
              alt: '15-year-old Indian Class 10 student preparing for NIOS Secondary Board with Mathematics, a Science lab kit, and a Data Entry laptop',
              coreSubjects: [
                'Mathematics · Science & Technology',
                'Social Science · English',
                'Data Entry Operations (60% practical)',
                '20% Tutor Marked Assignments (TMAs)',
              ],
              iktVocational:
                'Indian Culture · Sanskrit · Painting · Home Science · Business Studies',
            },
          ].map((lvl) => (
            <article
              key={lvl.code}
              onClick={onOpenCurriculumMap}
              className="gs-card-interactive rounded-3xl overflow-hidden flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="aspect-4/3 w-full bg-[var(--accent-teal-soft)] overflow-hidden border-b border-[var(--border-subtle)]">
                  <img
                    src={lvl.image}
                    alt={lvl.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6">
                  <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                    {lvl.code}
                  </p>
                  <h3 className="font-display text-xl font-bold text-[var(--text-main)] mb-1">
                    {lvl.title}
                  </h3>
                  <p className="text-xs font-mono text-[var(--accent-amber)] mb-3">
                    {lvl.ageRule}
                  </p>

                  <ul className="space-y-1.5 text-xs text-[var(--text-main)] border-t border-[var(--border-subtle)] pt-3">
                    {lvl.coreSubjects.map((sub, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                        <span>{sub}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="mt-3 pt-3 border-t border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)]">
                    <strong className="text-[var(--text-main)] font-sans">Vocational &amp; electives:</strong>{' '}
                    {lvl.iktVocational}
                  </p>
                </div>
              </div>

              <div className="px-6 pb-5">
                <span className="text-xs font-semibold text-[var(--accent-teal)] inline-flex items-center gap-1.5">
                  <span>Inspect Units &amp; Lessons in Curriculum Map</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* How It Works 3-Step Strip */}
      <section
        id="how-it-works"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 border-b border-[var(--border-subtle)]"
      >
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-[var(--accent-teal)] tracking-wide mb-2">
            Step-by-Step Guided Setup
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] mb-3">
            {t.landing.howItWorksTitle}
          </h2>
          <p className="text-[var(--text-muted)] text-base leading-relaxed">
            {t.landing.howItWorksSubtitle}
          </p>
        </div>

        <div className="gs-tint-cycle grid grid-cols-1 md:grid-cols-3 gap-6">
          {t.landing.steps.map((step, idx) => (
            <div
              key={idx}
              className="gs-card-interactive p-6 rounded-2xl flex flex-col justify-between"
            >
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-2">
                  {step.number}
                </p>
                <h3 className="font-display text-lg font-bold text-[var(--text-main)] mb-2.5">
                  {step.title}
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Separate Comprehensive FAQ Section: FAQs on Homeschooling in India */}
      <section id="faqs" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] tracking-wider mb-2">
              Reference Guide · Regulatory, Board &amp; Practical FAQs
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] mb-2.5">
              FAQs on Homeschooling in India
            </h2>
            <p className="text-[var(--text-muted)] text-sm sm:text-base leading-relaxed">
              Comprehensive answers on Indian legality under the RTE Act, zero-registration requirements, 100% college &amp; JEE/NEET/CUET acceptance via NIOS, how to start step-by-step, microschool pods, and monthly costs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenFaqPage}
              className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
              <span>Open Full-Screen FAQ Guide →</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {(
            [
              { id: 'ALL', label: 'All 12 FAQs' },
              { id: 'Legal & Registration', label: 'Legal & Registration' },
              { id: 'Colleges & Boards (NIOS)', label: 'Colleges & NIOS Board' },
              { id: 'Getting Started & Costs', label: 'How to Start & Costs' },
              {
                id: 'Socialisation, Pods & Working Parents',
                label: 'Pods, Socialisation & Work',
              },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedFaqCat(cat.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                selectedFaqCat === cat.id
                  ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                  : 'gs-btn-outline text-[var(--text-main)]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleFaqs.map((faq) => {
            const isOpen = !!openFaqIds[faq.id];
            const isHighlighted = highlightedFaqId === faq.id;
            return (
              <article
                key={faq.id}
                id={`faq-${faq.id}`}
                className={`gs-card-interactive rounded-2xl p-6 flex flex-col justify-between ${
                  isHighlighted
                    ? 'ring-2 ring-[var(--accent-amber)] border-[var(--accent-amber)]'
                    : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                        {faq.number} · {faq.category}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[var(--text-main)] leading-snug">
                        {faq.question}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFaq(faq.id)}
                      aria-expanded={isOpen}
                      aria-label={`Toggle details for ${faq.question}`}
                      className="gs-btn-outline min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-main)] shrink-0 cursor-pointer"
                    >
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <p className="mt-3 text-sm font-medium text-[var(--text-main)] leading-relaxed">
                    {faq.shortAnswer}
                  </p>

                  {isOpen && (
                    <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-3">
                      <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-muted)]">
                        {faq.detailedPoints.map((pt, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="p-3 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/20 text-xs text-[var(--text-main)]">
                        <strong className="text-[var(--accent-teal)]">Takeaway:</strong>{' '}
                        {faq.actionTip}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom CTA Banner */}
        <div className="mt-12 gs-card rounded-3xl p-7 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 bg-[var(--bg-surface)]">
          <div className="max-w-xl">
            <p className="text-xs font-semibold text-[var(--accent-amber)] mb-1.5">
              10-Minute Household Schedule Audit
            </p>
            <h3 className="font-display text-2xl font-bold text-[var(--text-main)] mb-2">
              Evaluate how NIOS homeschooling fits your family’s work week
            </h3>
            <p className="text-[var(--text-muted)] text-sm sm:text-base leading-relaxed">
              Answer 10 structured questions about parent work hours, Mumbai commute buffers, and helper availability to generate your readiness score and weekly timetable.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartCheck}
            className="gs-btn-primary min-h-[52px] px-5 sm:px-7 py-3.5 rounded-2xl font-bold text-base flex items-center justify-center gap-2.5 shrink-0 cursor-pointer text-center sm:whitespace-nowrap"
          >
            <span>{t.landing.primaryCta}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

        {/* Non-school & NIOS Certification Disclaimer */}
        <div className="mt-6 gs-card p-4 rounded-xl flex items-start gap-3 text-xs text-[var(--text-muted)] leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
          <p>{t.landing.disclaimer}</p>
        </div>
      </section>
    </div>
  );
};
