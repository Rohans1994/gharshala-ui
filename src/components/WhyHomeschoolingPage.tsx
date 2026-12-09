import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  Scale,
  Info,
  CheckCircle2,
  BarChart3,
  ShieldCheck,
  GraduationCap,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import {
  type ResearchFact,
  loadResearchFacts,
  SEEDED_RESEARCH_FACTS,
} from '../lib/api/index.ts';
import { formatDisplayDate } from '../lib/displayText.ts';

const REGION_LABELS: Record<string, string> = {
  'india-rural': 'Rural India',
  'india-urban': 'Urban India',
  india: 'India',
  us: 'United States',
  usa: 'United States',
  global: 'Global',
};

/** Plain region label for display ("India-rural" -> "Rural India"). */
function displayRegion(region: string | null | undefined): string {
  const raw = String(region || '').trim();
  if (!raw) return '';
  const known = REGION_LABELS[raw.toLowerCase()];
  if (known) return known;
  const [country, area] = raw.split('-');
  if (area) {
    const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    return `${cap(area)} ${country}`;
  }
  return raw;
}

interface WhyHomeschoolingPageProps {
  onStartCheck: () => void;
  onBackToLanding: () => void;
  onOpenChallenges?: () => void;
}

interface KeyReasonItem {
  index: string;
  domain: string;
  title: string;
  description: string;
  conventionalFriction: string;
  homeschoolShift: string;
  image: string;
  imageAlt: string;
}

const KEY_REASONS_FAMILIES_CHOOSE: KeyReasonItem[] = [
  {
    index: '01',
    domain: 'Pedagogy & Comprehension',
    title: 'Dissatisfaction with the Formal System',
    description:
      'Many parents feel conventional schools rely too heavily on rote learning, memorization, and high-stakes testing rather than true understanding.',
    conventionalFriction: 'Rote memorization & exam-centric drills',
    homeschoolShift: 'Concept mastery & deep inquiry',
    image: '/src/assets/images/reason_concept_mastery_1794837552200.jpg',
    imageAlt:
      'Indian parent and child building geometric shapes with wooden blocks and hands-on science kits at a warm study table, illustrating concept mastery over rote memorization',
  },
  {
    index: '02',
    domain: 'Daily Rhythm & Mental Space',
    title: 'Reduction of Stress and Burnout',
    description:
      'Homeschooling helps eliminate school-related anxiety, heavy workloads, rigid timetables, and long commuting hours.',
    conventionalFriction: 'Rigid bells, heavy bags & daily transit fatigue',
    homeschoolShift: 'Calm, focused 2–4 hr daily blocks',
    image: '/src/assets/images/reason_calm_rhythm_1794837539881.jpg',
    imageAlt:
      'Relaxed child reading calmly in morning sunlight beside a tidy study table without heavy school backpacks or rushed commuting',
  },
  {
    index: '03',
    domain: 'Individualized Pedagogy',
    title: 'Personalized Learning',
    description:
      "It allows parents to tailor the pace, curriculum, and teaching style to a child's unique strengths, learning disabilities (such as dyslexia), or specific talents.",
    conventionalFriction: 'One-size-fits-all classroom speed',
    homeschoolShift: 'Adaptive pace for strengths & neurodiversity',
    image: '/src/assets/images/reason_personalized_pace_1794837574072.jpg',
    imageAlt:
      'Mother adapting a visual phonics and tactile math lesson one-on-one with her child at their own personalized learning pace',
  },
  {
    index: '04',
    domain: 'Excellence Beyond Textbooks',
    title: 'Focus on Hobbies and Special Pursuits',
    description:
      'Families often homeschool so children can dedicate more time to professional sports, arts, music, or travel without missing classes.',
    conventionalFriction: 'Attendance penalties & rigid school hours',
    homeschoolShift: 'Dedicated hours for sports, arts, music & travel',
    image: '/src/assets/images/reason_hobbies_pursuits_1794837534335.jpg',
    imageAlt:
      'Child happily painting at an easel next to a guitar and sports equipment in a bright home studio, balancing core academics with special pursuits',
  },
  {
    index: '05',
    domain: 'Real-World Agency',
    title: 'Flexibility and Independence',
    description:
      'Parents want children to learn critical life skills and explore real-world environments rather than being trapped in a repetitive classroom drill.',
    conventionalFriction: 'Passive classroom repetition',
    homeschoolShift: 'Self-directed projects & real-world exploration',
    image: '/src/assets/images/reason_realworld_skills_1794837535404.jpg',
    imageAlt:
      'Child practicing practical real-world life skills on an interactive garden and kitchen measurement project with a parent guiding nearby',
  },
  {
    index: '06',
    domain: 'Safety & Emotional Environment',
    title: 'Health and Well-being',
    description:
      'Concerns regarding physical health, mental fatigue, bullying, or peer pressure in crowded classrooms prompt parents to keep children at home.',
    conventionalFriction: 'Crowded classrooms, peer pressure & bullying',
    homeschoolShift: 'Safe, restorative home environment',
    image: '/src/assets/images/reason_emotional_wellbeing_1794837579198.jpg',
    imageAlt:
      'Healthy, confident child smiling while studying with nutritious snacks and indoor plants in a peaceful, emotionally supportive home setting',
  },
];

const LEGAL_PATHWAY_STAGES = [
  {
    step: 'Stage 01 · Ages 6 to 14',
    title: 'Foundational Years & The RTE Act',
    subtitle: 'Legal Freedom to Learn at Home',
    detail:
      'While schooling in India is heavily traditional, homeschooling is completely legal. The Right to Education (RTE) Act mandates free and compulsory education for children aged 6 to 14, but it does not legally penalize parents or force attendance in a conventional physical school.',
  },
  {
    step: 'Stage 02 · Secondary & Senior Secondary',
    title: 'Open & Distance Learning Boards (NIOS & IGCSE)',
    subtitle: 'Recognized Board Certification',
    detail:
      'For formal recognition, homeschooled students transition to open or distance learning boards—most notably the National Institute of Open Schooling (NIOS) under the Ministry of Education, or international boards like Cambridge IGCSE—allowing them to sit for recognized Class X and XII board exams.',
  },
  {
    step: 'Stage 03 · Higher Education & Careers',
    title: 'College Admissions, JEE, NEET & Beyond',
    subtitle: 'Full Parity for Competitive Entrance Tests',
    detail:
      'Because NIOS and Cambridge IGCSE certificates carry formal equivalence with CBSE/ICSE, homeschooled students qualify seamlessly for undergraduate university admissions as well as national entrance examinations including JEE and NEET.',
  },
];

export const WhyHomeschoolingPage: React.FC<WhyHomeschoolingPageProps> = ({
  onBackToLanding,
  onOpenChallenges,
}) => {
  const [facts, setFacts] = useState<ResearchFact[]>(SEEDED_RESEARCH_FACTS);
  const [reasonImgFailed, setReasonImgFailed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let mounted = true;
    loadResearchFacts().then((rows) => {
      if (!mounted) return;
      setFacts(rows);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const indiaSchoolingFacts = facts.filter((f) => f.section === 'india_schooling');
  const balancingFact =
    facts.find((f) => f.section === 'balancing_note') ||
    SEEDED_RESEARCH_FACTS.find((f) => f.section === 'balancing_note')!;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-main)] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Page Header & Core Balanced Thesis */}
        <div className="gs-card rounded-2xl p-6 sm:p-9">
          <div className="pb-6 border-b border-[var(--border-subtle)]">
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] tracking-wide mb-2">
              Parent Decision Guide · Motivations, Indian Legal Framework & Research Data
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-main)]">
              Why families consider homeschooling
            </h1>
            <p className="text-base text-[var(--text-muted)] mt-2.5 leading-relaxed">
              A transparent look at the core reasons parents choose home education, its legal standing and board pathways in India, and national schooling data. Evidence shows that homeschooling{' '}
              <strong className="text-[var(--text-main)] font-semibold">
                can match or beat school when parents stay engaged
              </strong>
              .
            </p>
          </div>

          {/* Mandatory "How to read this data" & Balancing Fact Callout Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6">
            {/* How to read this data note */}
            <div className="lg:col-span-7 gs-subcard p-5 rounded-xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-teal)] mb-2">
                <Info className="w-4 h-4 shrink-0" />
                <span>How to read this data</span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed">
                US studies are observational and much of the data comes from{' '}
                <a
                  href="https://www.nheri.org/research-facts-on-homeschooling/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--accent-teal)] underline underline-offset-2 hover:text-[var(--accent-teal-hover)]"
                >
                  NHERI
                </a>
                , an advocacy-linked institute;{' '}
                <a
                  href="https://asercentre.org/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--accent-teal)] underline underline-offset-2 hover:text-[var(--accent-teal-hover)]"
                >
                  ASER
                </a>{' '}
                covers rural India. Because self-selected homeschooling families often invest high parental time, these figures show that home education{' '}
                <strong className="font-semibold">
                  can match or beat school when parents stay engaged
                </strong>
                —not that one path automatically suits every household.
              </p>
            </div>

            {/* Balancing Fact Card (73% NCERT school satisfaction) */}
            <div className="lg:col-span-5 p-5 rounded-xl bg-[#FFFBEB] border border-[#D97706]/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--accent-amber)] mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <Scale className="w-4 h-4 shrink-0" />
                    <span>Balancing Perspective · Indian Schools</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {displayRegion(balancingFact.region)}
                  </span>
                </div>
                <div className="flex items-baseline gap-2.5 my-1">
                  <a
                    href={balancingFact.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono tabular-nums text-3xl font-bold text-[var(--text-main)] hover:text-[var(--accent-teal)] underline decoration-[var(--accent-amber)]/60 underline-offset-4 inline-flex items-center gap-1.5"
                  >
                    <span>{balancingFact.stat}</span>
                    <ExternalLink className="w-4 h-4 text-[var(--accent-amber)]" />
                  </a>
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    satisfied with school life
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed mt-1">
                  In the national survey ({balancingFact.source_name}),{' '}
                  <a
                    href={balancingFact.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline underline-offset-2 hover:text-[var(--accent-teal)]"
                  >
                    {balancingFact.stat}
                  </a>{' '}
                  of students reported being satisfied with their school life. Homeschooling is a deliberate alternative that{' '}
                  <strong>can match or beat school when parents stay engaged</strong>.
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#D97706]/20 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <a
                  href={balancingFact.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--text-main)] hover:text-[var(--accent-teal)] inline-flex items-center gap-1"
                >
                  <span>Source: {balancingFact.source_name}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <span className="font-mono tabular-nums">
                  Reviewed: {formatDisplayDate(balancingFact.reviewed_at)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 01: Key Reasons Families Choose Homeschooling */}
        <section
          aria-labelledby="key-reasons-heading"
          className="gs-card rounded-2xl p-6 sm:p-9"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                01 · Core Family Motivations
              </p>
              <h2
                id="key-reasons-heading"
                className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]"
              >
                Key Reasons Families Choose Homeschooling
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-3xl">
                Across India, parents step away from conventional classrooms when standardized pacing, commute fatigue, or high-stakes rote testing conflict with their child’s learning needs and well-being.
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
              6 primary drivers
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-6">
            {KEY_REASONS_FAMILIES_CHOOSE.map((reason) => (
              <article
                key={reason.index}
                className="gs-subcard rounded-xl overflow-hidden flex flex-col justify-between border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              >
                <div>
                  <div className="aspect-4/3 w-full bg-[var(--accent-teal-soft)] overflow-hidden border-b border-[var(--border-subtle)]">
                    {!reasonImgFailed[reason.index] ? (
                      <img
                        src={reason.image}
                        alt={reason.imageAlt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setReasonImgFailed((prev) => ({
                            ...prev,
                            [reason.index]: true,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[var(--accent-teal-soft)] to-[var(--bg-canvas)]">
                        <BookOpen className="w-8 h-8 text-[var(--accent-teal)] mb-2" />
                        <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
                          {reason.index} · {reason.domain}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="p-5 pb-0">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-2">
                      <span className="font-mono font-semibold text-[var(--accent-teal)]">
                        {reason.index} · {reason.domain}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[var(--text-main)] mb-2">
                      {reason.title}
                    </h3>
                    <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                      {reason.description}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-4">
                  <div className="pt-3.5 border-t border-[var(--border-subtle)] space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2 text-[var(--text-muted)]">
                      <span className="font-mono uppercase text-[10px] tracking-wider shrink-0 mt-0.5">
                        School Friction
                      </span>
                      <span className="text-right">{reason.conventionalFriction}</span>
                    </div>
                    <div className="flex items-start justify-between gap-2 text-[var(--text-main)] font-semibold">
                      <span className="font-mono uppercase text-[10px] tracking-wider text-[var(--accent-teal)] shrink-0 mt-0.5">
                        Home Shift
                      </span>
                      <span className="text-right">{reason.homeschoolShift}</span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 02: Legal and Educational Framework in India */}
        <section
          aria-labelledby="legal-framework-heading"
          className="gs-card rounded-2xl p-6 sm:p-9"
        >
          <div className="pb-6 border-b border-[var(--border-subtle)]">
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
              02 · Statutory Standing & Board Equivalence
            </p>
            <h2
              id="legal-framework-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]"
            >
              Legal and Educational Framework in India
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-3xl">
              How Indian law views home education during the compulsory schooling years (ages 6–14) and how students earn recognized board certificates for college and competitive entrance exams.
            </p>
          </div>

          {/* Two Primary Pillars: Legal Status + Board Recognition */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-6">
            {/* Pillar 1: Legal Status under RTE */}
            <div className="gs-subcard rounded-xl p-6 border border-[var(--border-subtle)] flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)] mb-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Pillar A · Legal Standing in India (Ages 6–14)</span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] mb-2.5">
                  Completely Legal Under the Right to Education (RTE) Framework
                </h3>
                <p className="text-sm text-[var(--text-main)] leading-relaxed">
                  While schooling is heavily traditional,{' '}
                  <strong className="font-semibold">
                    homeschooling is completely legal in India
                  </strong>
                  . The Right to Education Act mandates free and compulsory education for children aged 6 to 14, but it{' '}
                  <strong className="font-semibold">
                    does not legally penalize or force attendance
                  </strong>{' '}
                  in a conventional physical school.
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>Statutory Scope: Ages 6 to 14 years</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[var(--text-main)]">
                  Zero penalty for home-based education
                </span>
              </div>
            </div>

            {/* Pillar 2: Formal Recognition & Higher Education */}
            <div className="gs-subcard rounded-xl p-6 border border-[var(--border-subtle)] flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)] mb-2">
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span>Pillar B · Board Certification & Higher Education</span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] mb-2.5">
                  Recognized Board Exams (NIOS & IGCSE) for College, JEE & NEET
                </h3>
                <p className="text-sm text-[var(--text-main)] leading-relaxed">
                  For formal recognition and higher education, many homeschooled students transition to open or distance learning boards later on—most notably the{' '}
                  <strong className="font-semibold">
                    National Institute of Open Schooling (NIOS)
                  </strong>
                  , as well as international boards like{' '}
                  <strong className="font-semibold">Cambridge IGCSE</strong>, which allow them to sit for recognized board exams and qualify for college or entrance tests like{' '}
                  <strong className="font-semibold">JEE and NEET</strong>.
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>Boards: NIOS (Govt. of India) · Cambridge IGCSE</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[var(--text-main)]">
                  Eligible for JEE, NEET & Universities
                </span>
              </div>
            </div>
          </div>

          {/* End-to-End 3-Stage Progression Strip */}
          <div className="mt-6 pt-6 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-mono font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-4">
              How Indian Homeschoolers Progress from Primary Years to University
            </p>
            <div className="gs-tint-cycle grid grid-cols-1 md:grid-cols-3 gap-4">
              {LEGAL_PATHWAY_STAGES.map((stage, idx) => (
                <div
                  key={stage.step}
                  className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono text-[var(--accent-teal)] font-semibold mb-1.5">
                      <span>{stage.step}</span>
                      {idx < LEGAL_PATHWAY_STAGES.length - 1 && (
                        <ArrowRight className="hidden md:inline w-3.5 h-3.5 text-[var(--text-muted)]" />
                      )}
                    </div>
                    <h4 className="font-display text-base font-bold text-[var(--text-main)]">
                      {stage.title}
                    </h4>
                    <p className="text-xs font-semibold text-[var(--text-muted)] mt-0.5 mb-2">
                      {stage.subtitle}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {stage.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 03: TABLE (i): Problems with schooling in India & The Homeschool Answer */}
        <section aria-labelledby="india-table-heading" className="gs-card rounded-2xl p-6 sm:p-9">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                03 · Indian Education System Context
              </p>
              <h2
                id="india-table-heading"
                className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]"
              >
                Problems with schooling in India — Indian data & the homeschool answer
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
                Every statistic links directly to its published national survey or ministry report. Note that ASER covers rural India.
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] flex items-center gap-1.5 shrink-0">
              <BarChart3 className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
              <span>{indiaSchoolingFacts.length} sourced statistics</span>
            </div>
          </div>

          <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    <th className="py-3.5 px-4 w-56">Indian Data (Stat)</th>
                    <th className="py-3.5 px-4">What the Data Measures (Claim)</th>
                    <th className="py-3.5 px-4">The Homeschool Answer</th>
                    <th className="py-3.5 px-4 w-48">Source & Region</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm bg-[var(--bg-surface)]">
                  {indiaSchoolingFacts.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[var(--bg-canvas)]/70 transition-colors"
                    >
                      <td className="py-3.5 px-4 align-top">
                        <a
                          href={row.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono tabular-nums font-bold text-base text-[var(--accent-teal)] hover:text-[var(--accent-teal-hover)] underline decoration-[var(--accent-teal)]/40 underline-offset-4 inline-flex items-center gap-1.5"
                          title={`View source: ${row.source_name}`}
                        >
                          <span>{row.stat}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      </td>
                      <td className="py-3.5 px-4 align-top font-medium text-[var(--text-main)]">
                        {row.claim}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <span className="font-semibold text-[var(--text-main)] flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                          <span>{row.homeschool_answer}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs">
                        <a
                          href={row.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[var(--text-main)] hover:text-[var(--accent-teal)] underline underline-offset-2 inline-flex items-center gap-1"
                        >
                          <span>{row.source_name}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                          Region: {displayRegion(row.region)} · Reviewed {formatDisplayDate(row.reviewed_at)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Bottom Action Card */}
        <div className="gs-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h3 className="font-display text-xl font-bold text-[var(--text-main)] mb-1.5">
              See if your household has the engaged hours needed
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Because homeschooling can match or beat school when parents stay engaged, our 10-question check calculates your exact weekly parent + helper teaching hours before you make a decision.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {onOpenChallenges && (
              <button
                type="button"
                onClick={onOpenChallenges}
                className="gs-btn-outline min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
              >
                Explore: Homeschooling Challenges →
              </button>
            )}
            <button
              type="button"
              onClick={onBackToLanding}
              className="gs-btn-outline min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
            >
              ← Back to Overview
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

