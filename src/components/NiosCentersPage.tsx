import React, { useEffect, useMemo, useState } from 'react';
import {
  type NiosCentreRecord,
  fetchNiosCentresFromSupabase,
} from '../lib/api/index.ts';
import imgHomeschoolHowTo from '../assets/images/nios_homeschool_how_to_1795170328009.jpg';
import imgObePathway from '../assets/images/nios_obe_registration_exams_1795170306574.jpg';
import imgClass10Docs from '../assets/images/nios_class10_admission_docs_1795170303618.jpg';
import imgSocialization from '../assets/images/nios_daily_rhythm_socialization_1795170303926.jpg';

interface NiosCentersPageProps {
  onStartCheck: () => void;
  onBackToLanding: () => void;
  onOpenCurriculumMap?: () => void;
}

type RegionPresetId =
  | 'all'
  | 'mumbai-mmr'
  | 'pune'
  | 'maharashtra'
  | 'delhi-ncr'
  | 'karnataka'
  | 'gujarat';

const PAGE_SIZE = 24;

/** Plain-language labels for the raw NIOS `project_type` values. */
const PROJECT_TYPE_LABELS: Record<string, string> = {
  general: 'General accreditation',
  pm_vikas: 'PM VIKAS skilling programme',
  oosc: 'Out-of-school children programme',
  iti: 'Industrial Training Institute',
  'correction home': 'Correctional home',
  jail: 'Correctional home',
  nepia: 'Army / NEPIA programme',
  saied: 'Special needs (SAIED)',
  'delhi govt': 'Delhi Govt programme',
  agniveer_army: 'Agniveer (Army)',
  agniveer_navy: 'Agniveer (Navy)',
  agniveer_airforce: 'Agniveer (Air Force)',
  ikt: 'Indian Knowledge Tradition',
  spqem: 'Madrasa education programme',
  lsc: 'Vocational / skilling organisation',
  'not specified': 'General accreditation',
};

function displayProjectType(raw: string | null | undefined): string {
  const value = String(raw || '').trim();
  if (!value) return 'General accreditation';
  const known = PROJECT_TYPE_LABELS[value.toLowerCase()];
  if (known) return known;
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

type GenderFilterId = 'ALL' | 'both' | 'girls' | 'boys';

/** Normalises raw `centre_gender` values ("Boys and Girls (Both)", "Girls only", "Boys only"). */
function genderCategory(raw: string | null | undefined): Exclude<GenderFilterId, 'ALL'> | null {
  const value = String(raw || '').trim().toLowerCase();
  if (!value) return null;
  if (value.includes('both') || value.includes('co-ed') || (value.includes('boys') && value.includes('girls'))) {
    return 'both';
  }
  if (value.includes('girls')) return 'girls';
  if (value.includes('boys')) return 'boys';
  return null;
}

function displayGender(raw: string | null | undefined): string {
  const category = genderCategory(raw);
  if (category === 'both') return 'Co-Ed (Boys & Girls)';
  if (category === 'girls') return 'Girls Only';
  if (category === 'boys') return 'Boys Only';
  return String(raw || '').trim() || 'Not listed';
}

type DoubtFilterId = 'all' | 'getting-started' | 'obe' | 'board-rules' | 'daily-life';

interface HomeschoolDoubtItem {
  id: string;
  category: Exclude<DoubtFilterId, 'all'>;
  categoryLabel: string;
  doubt: string;
  solutionLead: string;
  solutionDetails: string;
  keyPoints: string[];
  image?: string;
  imageAlt?: string;
}

const HOMESCHOOL_DOUBTS: HomeschoolDoubtItem[] = [
  {
    id: 'how-to-homeschool',
    category: 'getting-started',
    categoryLabel: 'Getting Started',
    doubt: 'How do working parents actually homeschool step-by-step with NIOS?',
    solutionLead: 'Follow a calm 3-step home rhythm — no teaching degree is needed.',
    solutionDetails:
      'Match your child’s age to the right NIOS stage, download free NIOS PDF textbooks, and split learning into focused 2.5–4 hour daily blocks across parent-guided sessions, independent practice, and optional local tutors or weekend projects.',
    keyPoints: [
      'Pick 4–5 subjects from the NIOS syllabus matched to your child’s age.',
      'Maintain a simple notebook/folder of completed lessons & hands-on projects.',
      'Use evenings/weekends for parent mentoring and afternoons for self-study or activities.',
    ],
    image: imgHomeschoolHowTo,
    imageAlt:
      'Indian parent and child homeschooling together happily at a sunlit wooden study table with notebooks, globe, and craft supplies',
  },
  {
    id: 'obe-register-exams',
    category: 'obe',
    categoryLabel: 'OBE Levels A, B & C',
    doubt: 'Do homeschooled kids need to register or take exams for Level A, B, and C?',
    solutionLead: 'No — registration and exams for OBE Levels A, B, and C are completely optional.',
    solutionDetails:
      'Levels A (Class 3 eq., age 7+), B (Class 5 eq., age 9+), and C (Class 8 eq., age 12+) are optional milestones. Most homeschoolers study the free NIOS OBE syllabus at home without formal enrollment and register for the first time at age 14 for Class 10.',
    keyPoints: [
      'Register at an OBE Agency only if you want a formal Class 3 / 5 / 8 certificate.',
      'Helpful if you plan to re-enter a regular school mid-way or want gentle exam practice.',
      'Skipping OBE exams never blocks Class 10 admission later.',
    ],
    image: imgObePathway,
    imageAlt:
      'Child walking along a stepping-stone garden path past three optional early learning milestones toward a sunlit graduation archway',
  },
  {
    id: 'skip-obe-class10-tc',
    category: 'board-rules',
    categoryLabel: 'Class 10 & 12 Rules',
    doubt: 'If we skip Level A, B & C exams, how do we register for Class 10 without a school TC?',
    solutionLead: 'NIOS allows direct online Class 10 registration with a simple Self-Certificate.',
    solutionDetails:
      'Once your child reaches 14 years of age, apply directly on sdmis.nios.ac.in (Stream 1) with Birth Certificate or Aadhaar, address proof, passport photo, and a parent/learner Self-Certificate declaring prior home study — no school Transfer Certificate (TC) is required.',
    keyPoints: [
      'No OBE Level C certificate or prior school report card is mandatory for Class 10.',
      'Select 3 nearby Accredited Study Centres from the directory below for TMAs & practicals.',
      'For Class 12 (Senior Secondary), a recognized Class 10 pass certificate is required.',
    ],
    image: imgClass10Docs,
    imageAlt:
      'Tidy study desk with an official ribboned certificate folder, study calendar, textbooks, and compass illustrating simple direct online enrollment',
  },
  {
    id: 'legality-socialization-college',
    category: 'daily-life',
    categoryLabel: 'Daily Life & College',
    doubt: 'Is homeschooling legal? What about socialization, JEE/NEET, and college admissions?',
    solutionLead: '100% legal in India, with full board recognition and richer afternoon socialization.',
    solutionDetails:
      'NIOS is an autonomous board under the Ministry of Education, Govt. of India. Its Class 10 & 12 certificates are accepted on par with CBSE/ICSE by IIT-JEE, NEET, CUET, Indian Junior Colleges, and global universities — while shorter home-study hours open afternoons for real-world friendships.',
    keyPoints: [
      'Join neighborhood sports academies, music/art studios, library circles, and homeschool co-ops.',
      'Eligible for CBSE/ICSE/State/IB Class 11 transfers after clearing NIOS Class 10.',
      'Recognized by AIU, UGC, UPSC, and international university admissions.',
    ],
    image: imgSocialization,
    imageAlt:
      'Indian children painting on easels, playing badminton, and reading together outdoors in a sunlit community park',
  },
  {
    id: 'exam-flexibility-attempts',
    category: 'board-rules',
    categoryLabel: 'Class 10 & 12 Rules',
    doubt: 'Are NIOS Class 10 & 12 exams stressful like single all-or-nothing school board exams?',
    solutionLead: 'No — NIOS gives 9 exam chances over 5 years, and you can split subjects.',
    solutionDetails:
      'Public exams run twice a year (April/May & October/November), plus On-Demand Exams. Learners can appear for 2–3 subjects first and the remaining subjects in the next cycle, while 20% of theory weightage comes from open-book Tutor Marked Assignments (TMAs) completed at home.',
    keyPoints: [
      'Up to 9 exam opportunities over a 5-year registration validity window.',
      'Minimum 5 subjects (including 1–2 languages) needed to pass Class 10 or Class 12.',
    ],
  },
  {
    id: 'cost-and-direct-enrollment',
    category: 'getting-started',
    categoryLabel: 'Getting Started',
    doubt: 'How much does NIOS cost, and do we need a coaching centre or dummy school to register?',
    solutionLead: 'Never pay agents or dummy schools — register directly on the official NIOS portal.',
    solutionDetails:
      'NIOS study material PDFs are free to download, and direct government registration plus exam fees total roughly ₹2,000–₹3,500 for Class 10/12 (OBE processing fees are ₹300–₹800). Families only budget optionally for printed books, local sports/arts, or subject tutors.',
    keyPoints: [
      'Always register directly on sdmis.nios.ac.in using your own email and mobile number.',
      'Avoid third-party agents charging inflated fees or withholding your student login.',
    ],
  },
];

export const NiosCentersPage: React.FC<NiosCentersPageProps> = ({
  onStartCheck,
  onBackToLanding,
  onOpenCurriculumMap,
}) => {
  const [centres, setCentres] = useState<NiosCentreRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusBanner, setStatusBanner] = useState<string>('');

  // Filters
  const [regionPreset, setRegionPreset] = useState<RegionPresetId>('mumbai-mmr');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedState, setSelectedState] = useState<string>('Maharashtra');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('ALL');
  const [selectedKind, setSelectedKind] = useState<
    'ALL' | 'study_centre' | 'obe_agency'
  >('ALL');
  const [selectedAccess, setSelectedAccess] = useState<
    'ALL' | 'open' | 'special_needs' | 'programme' | 'restricted'
  >('open');
  const [filterSecondary, setFilterSecondary] = useState<boolean>(false);
  const [filterSeniorSecondary, setFilterSeniorSecondary] =
    useState<boolean>(false);
  const [filterObe, setFilterObe] = useState<boolean>(false);
  const [filterWithScience, setFilterWithScience] = useState<boolean>(false);
  const [selectedGender, setSelectedGender] = useState<GenderFilterId>('ALL');

  // Pagination & detail modal
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [activeCentre, setActiveCentre] = useState<NiosCentreRecord | null>(
    null
  );
  const [activeDoubtFilter, setActiveDoubtFilter] =
    useState<DoubtFilterId>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const result = await fetchNiosCentresFromSupabase();
        if (!cancelled) {
          setCentres(result.items);
          if (result.statusMessage) {
            setStatusBanner(result.statusMessage);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const applyRegionPreset = (preset: RegionPresetId) => {
    setRegionPreset(preset);
    setCurrentPage(1);
    if (preset === 'all') {
      setSelectedState('ALL');
      setSelectedDistrict('ALL');
    } else if (preset === 'mumbai-mmr') {
      setSelectedState('Maharashtra');
      setSelectedDistrict('MMR_BUNDLE');
    } else if (preset === 'pune') {
      setSelectedState('Maharashtra');
      setSelectedDistrict('Pune');
    } else if (preset === 'maharashtra') {
      setSelectedState('Maharashtra');
      setSelectedDistrict('ALL');
    } else if (preset === 'delhi-ncr') {
      setSelectedState('Delhi');
      setSelectedDistrict('ALL');
    } else if (preset === 'karnataka') {
      setSelectedState('Karnataka');
      setSelectedDistrict('ALL');
    } else if (preset === 'gujarat') {
      setSelectedState('Gujarat');
      setSelectedDistrict('ALL');
    }
  };

  // Distinct States
  const availableStates = useMemo(() => {
    const set = new Set<string>();
    for (const c of centres) {
      if (c.state) set.add(c.state);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [centres]);

  // Distinct Districts for selected State
  const availableDistricts = useMemo(() => {
    const set = new Set<string>();
    for (const c of centres) {
      if (selectedState === 'ALL' || c.state === selectedState) {
        if (c.district) set.add(c.district);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [centres, selectedState]);

  // Summary metrics across entire dataset
  const datasetStats = useMemo(() => {
    let studyCentres = 0;
    let obeAgencies = 0;
    let openAccess = 0;
    let maharashtraCount = 0;
    let mumbaiMmrCount = 0;

    const mmrDistricts = new Set([
      'mumbai',
      'mumbai (suburban)',
      'mumbai suburban',
      'thane',
      'palghar',
      'raigarh',
      'raigad',
    ]);

    for (const c of centres) {
      if (c.centre_kind === 'study_centre') studyCentres++;
      if (c.centre_kind === 'obe_agency') obeAgencies++;
      if (c.access === 'open') openAccess++;
      if (c.state.toLowerCase() === 'maharashtra') {
        maharashtraCount++;
        if (mmrDistricts.has(c.district.toLowerCase())) {
          mumbaiMmrCount++;
        }
      }
    }

    return {
      total: centres.length,
      studyCentres,
      obeAgencies,
      openAccess,
      maharashtraCount,
      mumbaiMmrCount,
    };
  }, [centres]);

  // Filtered centres
  const filteredCentres = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const mmrDistricts = new Set([
      'mumbai',
      'mumbai (suburban)',
      'mumbai suburban',
      'thane',
      'palghar',
      'raigarh',
      'raigad',
    ]);

    return centres.filter((c) => {
      if (selectedState !== 'ALL' && c.state !== selectedState) {
        return false;
      }

      if (selectedDistrict === 'MMR_BUNDLE') {
        if (!mmrDistricts.has(c.district.toLowerCase())) {
          return false;
        }
      } else if (
        selectedDistrict !== 'ALL' &&
        c.district !== selectedDistrict
      ) {
        return false;
      }

      if (selectedKind !== 'ALL' && c.centre_kind !== selectedKind) {
        return false;
      }

      if (selectedAccess !== 'ALL' && c.access !== selectedAccess) {
        return false;
      }

      if (selectedGender !== 'ALL' && genderCategory(c.centre_gender) !== selectedGender) {
        return false;
      }

      if (filterSecondary && !c.offers_secondary) return false;
      if (filterSeniorSecondary && !c.offers_senior_secondary) return false;
      if (
        filterObe &&
        !c.offers_obe_a &&
        !c.offers_obe_b &&
        !c.offers_obe_c
      ) {
        return false;
      }
      if (filterWithScience && !c.with_science) return false;

      if (q) {
        const haystack =
          `${c.name} ${c.centre_code} ${c.pincode} ${c.district} ${c.state} ${c.geo_block} ${c.udise_code} ${c.project_type} ${displayProjectType(c.project_type)} ${c.medium_of_instruction}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    centres,
    selectedState,
    selectedDistrict,
    selectedKind,
    selectedAccess,
    selectedGender,
    filterSecondary,
    filterSeniorSecondary,
    filterObe,
    filterWithScience,
    searchQuery,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredCentres.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCentres = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCentres.slice(start, start + PAGE_SIZE);
  }, [filteredCentres, safePage]);

  const formatAccessBadge = (access: string) => {
    switch (access) {
      case 'open':
        return {
          label: 'Open to All Learners',
          className:
            'bg-emerald-50 text-emerald-800 border-emerald-200',
        };
      case 'special_needs':
        return {
          label: 'Special Needs (SAIED)',
          className:
            'bg-purple-50 text-purple-800 border-purple-200',
        };
      case 'programme':
        return {
          label: 'Govt / out-of-school programme',
          className:
            'bg-amber-50 text-amber-800 border-amber-200',
        };
      case 'restricted':
        return {
          label: 'Restricted (ITI / Army / Correctional homes)',
          className:
            'bg-rose-50 text-rose-800 border-rose-200',
        };
      default:
        return {
          label: 'Eligibility not listed',
          className:
            'bg-slate-100 text-slate-700 border-slate-200',
        };
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
        >
          <span aria-hidden="true">←</span> Back to GharShalaHub Home
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenCurriculumMap && (
            <button
              type="button"
              onClick={onOpenCurriculumMap}
              className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent-teal)] transition-colors cursor-pointer"
            >
              View OBE & Class 10 Curriculum Map
            </button>
          )}
          <button
            type="button"
            onClick={onStartCheck}
            className="gs-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Take 10-Q Homeschool Readiness Check
          </button>
        </div>
      </div>

      {/* Hero Section: What are NIOS Centres & Their Purpose */}
      <section className="gs-card p-6 sm:p-8 lg:p-10 border border-[var(--border-subtle)] relative overflow-hidden">
        <div className="max-w-4xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/20 text-[var(--accent-teal)] text-xs font-bold uppercase tracking-wider">
            <span>Official NIOS Accredited Directory</span>
            <span>·</span>
            <span>
              {datasetStats.total > 0
                ? `${datasetStats.total.toLocaleString()} Centres Across India`
                : 'Loading Directory...'}
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-main)] tracking-tight leading-tight text-balance">
            NIOS Guide &amp; Study Centre Directory
          </h1>

          <p className="text-sm sm:text-base font-semibold text-[var(--text-main)]">
            Homeschooling Registration Guide, Core Purposes &amp; All-India Accredited Study Centre Directory
          </p>

          <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
            When a child registers with the{' '}
            <strong className="text-[var(--text-main)]">
              National Institute of Open Schooling (NIOS)
            </strong>
            , daily learning happens at home—you do not attend daily school.
            However, during online admission (Stream 1), every learner selects an{' '}
            <strong className="text-[var(--text-main)]">
              Accredited Institution (AI) — commonly called an NIOS Study Centre
            </strong>{' '}
            (for Class 10 &amp; 12) or an{' '}
            <strong className="text-[var(--text-main)]">OBE Agency</strong> (for
            Open Basic Education Levels A, B &amp; C, equivalent to Classes 3, 5
            &amp; 8).
          </p>

          {/* Enrollment & Registration Explanation: All Levels vs. Secondary & Senior Secondary */}
          <div className="mt-6 pt-6 border-t border-[var(--border-subtle)] space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[var(--accent-teal)]">
                Enrollment &amp; Registration Clarity
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] text-balance">
                Do Parents Need to Register with NIOS for All Levels, or Only Secondary &amp; Senior Secondary?
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                <strong className="text-[var(--text-main)]">
                  Short answer: No — you do not need to enroll or register for every level.
                </strong>{' '}
                NIOS registration is{' '}
                <strong className="text-[var(--text-main)]">completely optional</strong>{' '}
                for primary and middle grades (OBE Levels A, B &amp; C), and{' '}
                <strong className="text-[var(--text-main)]">
                  required only at Secondary (Class 10) and Senior Secondary (Class 12)
                </strong>{' '}
                when your child needs official Government-recognized board certificates.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[var(--text-main)]">
                    OBE Levels A, B &amp; C (Classes 3, 5 &amp; 8 Eq.)
                  </span>
                  <span className="font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                    Optional Registration
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  For children aged <strong>6–14 years</strong>, you can homeschool freely at home using free NIOS OBE textbooks and worksheets without registering or appearing for exams.
                </p>
                <ul className="text-xs text-[var(--text-muted)] space-y-1 list-disc pl-4">
                  <li>
                    Enroll with an <strong>OBE Agency</strong> only if you want a formal Class 3, 5, or 8 equivalent certificate (e.g., for school transfer mid-way, documentation, or gentle exam practice).
                  </li>
                  <li>
                    Skipping OBE registration does <strong>not</strong> stop your child from registering directly for Class 10 later.
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[var(--text-main)]">
                    Secondary (Class 10) &amp; Senior Secondary (Class 12)
                  </span>
                  <span className="font-semibold text-[var(--accent-teal)] whitespace-nowrap shrink-0">
                    Required for Board Certificate
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Formal online registration on{' '}
                  <span className="font-mono text-[11px] text-[var(--text-main)]">
                    sdmis.nios.ac.in
                  </span>{' '}
                  is required only when you want official board certification recognized for colleges and competitive exams.
                </p>
                <ul className="text-xs text-[var(--text-muted)] space-y-1 list-disc pl-4">
                  <li>
                    <strong>Secondary (Class 10 · Min age 14):</strong> Register directly with Birth Certificate / Aadhaar + a simple <strong>Self-Certificate</strong> of prior study (no school TC or OBE Level C certificate needed).
                  </li>
                  <li>
                    <strong>Senior Secondary (Class 12 · Min age 15):</strong> Register after passing Class 10 from NIOS or any recognized board (requires a 2-year gap after Class 10 for full certification).
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Core Purposes of an NIOS Centre */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-teal)]">
                TMA (20% Marks)
              </span>
              <span className="w-7 h-7 rounded-lg bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-bold text-xs flex items-center justify-center">
                01
              </span>
            </div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-main)]">
              Tutor Marked Assignments (TMA)
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Every Class 10 &amp; 12 subject has a home assignment carrying{' '}
              <strong>20% of the final theory weightage</strong>. While TMAs are
              uploaded online on the NIOS student portal, teachers at your
              allotted Study Centre evaluate and award your TMA marks.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-teal)]">
                PCP Sessions
              </span>
              <span className="w-7 h-7 rounded-lg bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-bold text-xs flex items-center justify-center">
                02
              </span>
            </div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-main)]">
              Personal Contact Programme (PCP)
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Study Centres conduct weekend/scheduled doubt-clearing classes
              and{' '}
              <strong>
                5 compulsory Formative Assessment (FA) practical lab sessions
              </strong>{' '}
              for subjects with practicals (like Science, Painting, Data Entry,
              or Home Science).
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-teal)]">
                Lab Practicals
              </span>
              <span className="w-7 h-7 rounded-lg bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-bold text-xs flex items-center justify-center">
                03
              </span>
            </div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-main)]">
              Practical Examinations &amp; Files
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Before final public exams in April/May or October/November,
              students submit their handwritten Practical Record Book and take
              their hands-on practical examination directly at their allotted
              Study Centre (or a cluster centre nearby).
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-teal)]">
                OBE &amp; Support
              </span>
              <span className="w-7 h-7 rounded-lg bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-bold text-xs flex items-center justify-center">
                04
              </span>
            </div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-main)]">
              OBE Assessments &amp; Local Anchor
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              For younger learners (ages 6–14), accredited{' '}
              <strong>OBE Agencies</strong> conduct Level A (Class 3), Level B
              (Class 5), and Level C (Class 8) evaluations and issue joint
              NIOS-accredited certificates without high-stakes board pressure.
            </p>
          </div>
        </div>

        {/* Purpose 05: How to Homeschool & Visual Doubt-and-Solution Guide */}
        <div className="mt-6 pt-6 border-t border-[var(--border-subtle)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-bold text-xs flex items-center justify-center tabular-nums">
                  05
                </span>
                <span className="text-xs font-bold text-[var(--accent-teal)]">
                  How to Homeschool (Doubt &amp; Solution Guide)
                </span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] text-balance">
                How to Homeschool with NIOS — Visual Doubt &amp; Solution Guide for Parents
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                Clear, picture-guided answers to the most common questions Indian parents ask about starting homeschooling, OBE Level A/B/C exams, direct Class 10 registration, and daily learning.
              </p>
            </div>

            {/* Interactive Topic Filter */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] self-start sm:self-end">
              {(
                [
                  { id: 'all', label: 'All Doubts' },
                  { id: 'getting-started', label: 'How to Start' },
                  { id: 'obe', label: 'Levels A, B & C' },
                  { id: 'board-rules', label: 'Class 10 & 12' },
                  { id: 'daily-life', label: 'Daily Life' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveDoubtFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeDoubtFilter === tab.id
                      ? 'bg-[var(--accent-teal)] text-white'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Visual Doubt & Solution Cards */}
          {(() => {
            const visibleDoubts = HOMESCHOOL_DOUBTS.filter(
              (item) =>
                activeDoubtFilter === 'all' ||
                item.category === activeDoubtFilter
            );
            const illustratedDoubts = visibleDoubts.filter((d) => Boolean(d.image));
            const quickDoubts = visibleDoubts.filter((d) => !d.image);

            return (
              <div className="space-y-5">
                {illustratedDoubts.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {illustratedDoubts.map((item, idx) => (
                      <article
                        key={item.id}
                        className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden flex flex-col"
                      >
                        <div className="aspect-[4/3] w-full bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] overflow-hidden relative">
                          {item.image && !failedImages[item.id] ? (
                            <img
                              src={item.image}
                              alt={item.imageAlt || item.doubt}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [item.id]: true,
                                }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[var(--accent-teal-soft)] to-[var(--bg-canvas)]">
                              <span className="font-display text-2xl font-bold text-[var(--accent-teal)] tabular-nums">
                                0{idx + 1}
                              </span>
                              <p className="text-xs font-semibold text-[var(--text-main)] mt-1">
                                {item.categoryLabel}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="p-5 flex-1 flex flex-col space-y-3">
                          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                            <span className="font-semibold text-[var(--accent-teal)]">
                              {item.categoryLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Doubt &amp; Solution</span>
                          </div>

                          <div className="space-y-1">
                            <p className="text-[11px] font-bold text-amber-800">
                              Doubt
                            </p>
                            <h3 className="font-display text-sm sm:text-base font-bold text-[var(--text-main)] leading-snug">
                              {item.doubt}
                            </h3>
                          </div>

                          <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2 flex-1">
                            <p className="text-[11px] font-bold text-emerald-800">
                              Solution
                            </p>
                            <p className="text-xs font-semibold text-[var(--text-main)] leading-relaxed">
                              {item.solutionLead}
                            </p>
                            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                              {item.solutionDetails}
                            </p>
                            <ul className="text-xs text-[var(--text-muted)] space-y-1 list-disc pl-4 pt-1">
                              {item.keyPoints.map((pt) => (
                                <li key={pt}>{pt}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {quickDoubts.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {quickDoubts.map((item) => (
                      <article
                        key={item.id}
                        className="p-5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5"
                      >
                        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                          <span className="font-semibold text-[var(--accent-teal)]">
                            {item.categoryLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Quick Doubt &amp; Solution</span>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[11px] font-bold text-amber-800">
                            Doubt
                          </p>
                          <h3 className="font-display text-sm font-bold text-[var(--text-main)] leading-snug">
                            {item.doubt}
                          </h3>
                        </div>
                        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                          <p className="text-[11px] font-bold text-emerald-800">
                            Solution
                          </p>
                          <p className="text-xs font-semibold text-[var(--text-main)]">
                            {item.solutionLead}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                            {item.solutionDetails}
                          </p>
                          <ul className="text-xs text-[var(--text-muted)] space-y-1 list-disc pl-4 pt-0.5">
                            {item.keyPoints.map((pt) => (
                              <li key={pt}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </section>

      {/* Two Types of Centres & Parent Checklist */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Study Centre (AI) vs OBE Agency comparison */}
        <div className="lg:col-span-7 gs-card p-6 border border-[var(--border-subtle)] space-y-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-teal)]">
              Understanding the Two Centre Categories
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] mt-1">
              Study Centre (AI) vs. OBE Agency — Which One Do You Need?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-md bg-sky-100 text-sky-900 font-bold text-[11px]">
                  Study Centre (AI)
                </span>
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  {datasetStats.studyCentres.toLocaleString()} Centres
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-[var(--text-main)]">
                Academic Study Centres (Class 10 &amp; 12)
              </h3>
              <ul className="text-xs text-[var(--text-muted)] space-y-1.5 list-disc pl-4">
                <li>
                  Usually established CBSE, ICSE, or State Board schools (like
                  Kendriya Vidyalayas, Ryan International, DAV, etc.) accredited
                  by NIOS.
                </li>
                <li>
                  Offers <strong>Secondary (Class 10)</strong> and/or{' '}
                  <strong>Senior Secondary (Class 12)</strong>.
                </li>
                <li>
                  Check the <strong>With Science</strong> badge if your child
                  wants Science &amp; Technology (212) or Physics/Chemistry/Biology.
                </li>
                <li>
                  You pick 3 preferred Study Centres near your PIN code during
                  online NIOS Stream 1 admission.
                </li>
              </ul>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold text-[11px]">
                  OBE Agency
                </span>
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  {datasetStats.obeAgencies.toLocaleString()} Agencies
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-[var(--text-main)]">
                OBE Agencies (Classes 1 to 8)
              </h3>
              <ul className="text-xs text-[var(--text-muted)] space-y-1.5 list-disc pl-4">
                <li>
                  Accredited educational trusts, schools, and learning centres
                  authorized for <strong>Open Basic Education (OBE)</strong>.
                </li>
                <li>
                  Covers <strong>Level A</strong> (Class 3 eq.),{' '}
                  <strong>Level B</strong> (Class 5 eq.), and{' '}
                  <strong>Level C</strong> (Class 8 eq.).
                </li>
                <li>
                  Note: For ages 6–13, registering with an OBE Agency is{' '}
                  <strong>optional</strong>—families can homeschool freely using
                  the NIOS OBE syllabus and register directly for Class 10 at
                  age 14+.
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Parent Checklist before selecting a centre */}
        <div className="lg:col-span-5 gs-card p-6 border border-[var(--border-subtle)] space-y-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-amber)]">
              Parent Selection Checklist
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] mt-1">
              5 Things to Check Before Picking a Centre
            </h2>
          </div>

          <ol className="space-y-3 text-xs text-[var(--text-muted)]">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div>
                <strong className="text-[var(--text-main)]">
                  Filter by &ldquo;Open to All Learners&rdquo;:
                </strong>{' '}
                NIOS also accredits special-purpose centres for ITIs, Army
                personnel (NEPIA), prison inmates, or children with special
                needs (SAIED). Regular homeschoolers should choose{' '}
                <span className="font-semibold text-emerald-800">
                  General (Open)
                </span>{' '}
                centres.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                <strong className="text-[var(--text-main)]">
                  Verify Science Lab Accreditation:
                </strong>{' '}
                If your child plans to take Science subjects, ensure the centre
                shows{' '}
                <span className="font-semibold text-sky-800">
                  With Science Labs: Yes
                </span>
                .
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div>
                <strong className="text-[var(--text-main)]">
                  Check Gender Eligibility &amp; Seat Capacity:
                </strong>{' '}
                Most centres admit <strong>Boys and Girls (Both)</strong>, while
                a few convent/girls&apos; schools admit only girls or boys.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                4
              </span>
              <div>
                <strong className="text-[var(--text-main)]">
                  Keep the 6-Digit AI Centre Code Handy:
                </strong>{' '}
                During NIOS online registration on{' '}
                <span className="font-mono text-[11px]">sdmis.nios.ac.in</span>,
                entering the 6-digit <strong>Centre Code</strong> (e.g.,{' '}
                <span className="font-mono">110032</span> or{' '}
                <span className="font-mono">110212</span>) speeds up preference
                selection.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                5
              </span>
              <div>
                <strong className="text-[var(--text-main)]">
                  Study Centre ≠ Final Theory Exam Hall:
                </strong>{' '}
                Your Study Centre handles TMAs, PCP classes, and Practical exams.
                Final theory exams are held at designated NIOS Exam Centres in
                your city (usually KV or CBSE schools nearby).
              </div>
            </li>
          </ol>
        </div>
      </section>

      {/* Directory Section: Status + Filters + Cards */}
      <section className="gs-card p-6 sm:p-8 border border-[var(--border-subtle)] space-y-6">
        {/* Directory Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]">
                NIOS Centres Directory
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                Source: official NIOS accreditation list
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
              Showing{' '}
              <strong className="text-[var(--text-main)]">
                {filteredCentres.length.toLocaleString()}
              </strong>{' '}
              matching centres out of{' '}
              <strong className="text-[var(--text-main)]">
                {datasetStats.total.toLocaleString()}
              </strong>{' '}
              NIOS centres across India ({datasetStats.mumbaiMmrCount} in Mumbai
              &amp; MMR · {datasetStats.maharashtraCount} in Maharashtra).
            </p>
          </div>
        </div>

        {statusBanner && (
          <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)] flex items-center justify-between gap-3">
            <span>We couldn&rsquo;t load the centre list. Please try again.</span>
            <button
              type="button"
              onClick={() => setStatusBanner('')}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Quick Region Presets */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Quick Region Presets
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: 'mumbai-mmr',
                  label: 'Mumbai & MMR (Mumbai, Thane, Palghar, Raigad)',
                },
                { id: 'pune', label: 'Pune District' },
                { id: 'maharashtra', label: 'All Maharashtra' },
                { id: 'delhi-ncr', label: 'Delhi' },
                { id: 'karnataka', label: 'Karnataka' },
                { id: 'gujarat', label: 'Gujarat' },
                { id: 'all', label: 'All India (All States & UTs)' },
              ] as { id: RegionPresetId; label: string }[]
            ).map((preset) => {
              const active = regionPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyRegionPreset(preset.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] shadow-xs'
                      : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Multi-Filter Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-1">
          {/* Search Input (2 cols on lg) */}
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Search Name, 6-Digit Centre Code, PIN Code, or Locality
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="e.g. Kendriya Vidyalaya, 110032, 400076, Powai, Pune..."
              className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
            />
          </div>

          {/* State Dropdown */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              State / Region
            </label>
            <select
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                setSelectedDistrict('ALL');
                setRegionPreset('all');
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
            >
              <option value="ALL">All States ({availableStates.length})</option>
              {availableStates.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* District Dropdown */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              District
            </label>
            <select
              value={selectedDistrict}
              onChange={(e) => {
                setSelectedDistrict(e.target.value);
                setRegionPreset('all');
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
            >
              <option value="ALL">
                All Districts ({availableDistricts.length})
              </option>
              {selectedState === 'Maharashtra' && (
                <option value="MMR_BUNDLE">
                  Mumbai &amp; MMR (Mumbai, Thane, Palghar, Raigad)
                </option>
              )}
              {availableDistricts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>

          {/* Centre Kind Dropdown */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Centre Category
            </label>
            <select
              value={selectedKind}
              onChange={(e) => {
                setSelectedKind(
                  e.target.value as 'ALL' | 'study_centre' | 'obe_agency'
                );
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
            >
              <option value="ALL">All Types (Study + OBE)</option>
              <option value="study_centre">
                Study Centre — AI (Class 10 / 12)
              </option>
              <option value="obe_agency">
                OBE Agency (Levels A / B / C)
              </option>
            </select>
          </div>

          {/* Learner Access Dropdown */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Learner Eligibility
            </label>
            <select
              value={selectedAccess}
              onChange={(e) => {
                setSelectedAccess(
                  e.target.value as
                    | 'ALL'
                    | 'open'
                    | 'special_needs'
                    | 'programme'
                    | 'restricted'
                );
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
            >
              <option value="open">Open to Any Learner (General)</option>
              <option value="ALL">All Eligibility Categories</option>
              <option value="special_needs">Special Needs (SAIED)</option>
              <option value="programme">Govt / out-of-school programme</option>
              <option value="restricted">
                Restricted (ITI / Army / Correctional homes)
              </option>
            </select>
          </div>
        </div>

        {/* Academic Level & Science Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mr-1">
              Course &amp; Lab Filters:
            </span>

            <button
              type="button"
              onClick={() => {
                setFilterSecondary((v) => !v);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                filterSecondary
                  ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--text-main)]'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              {filterSecondary ? '✓ ' : ''}Secondary (Class 10)
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterSeniorSecondary((v) => !v);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                filterSeniorSecondary
                  ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--text-main)]'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              {filterSeniorSecondary ? '✓ ' : ''}Sr. Secondary (Class 12)
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterObe((v) => !v);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                filterObe
                  ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--text-main)]'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              {filterObe ? '✓ ' : ''}OBE (Levels A / B / C)
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterWithScience((v) => !v);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                filterWithScience
                  ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--text-main)]'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              {filterWithScience ? '✓ ' : ''}With Science Labs
            </button>

            <select
              value={selectedGender}
              onChange={(e) => {
                setSelectedGender(e.target.value as GenderFilterId);
                setCurrentPage(1);
              }}
              aria-label="Filter by Gender"
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-main)]"
            >
              <option value="ALL">All Genders</option>
              <option value="both">Co-Ed (Boys &amp; Girls)</option>
              <option value="girls">Girls Only</option>
              <option value="boys">Boys Only</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedState('ALL');
              setSelectedDistrict('ALL');
              setSelectedKind('ALL');
              setSelectedAccess('ALL');
              setSelectedGender('ALL');
              setFilterSecondary(false);
              setFilterSeniorSecondary(false);
              setFilterObe(false);
              setFilterWithScience(false);
              setRegionPreset('all');
              setCurrentPage(1);
            }}
            className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="py-16 text-center space-y-3">
            <div className="inline-block w-8 h-8 rounded-full border-2 border-[var(--accent-teal)] border-t-transparent animate-spin" />
            <p className="text-sm font-semibold text-[var(--text-main)]">
              Loading NIOS centres…
            </p>
          </div>
        ) : filteredCentres.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-3">
            <p className="font-display text-base font-bold text-[var(--text-main)]">
              No NIOS centres match your current filters
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
              Try switching Learner Eligibility to &ldquo;All Eligibility
              Categories&rdquo; or broadening your District / State selection.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedAccess('ALL');
                setFilterSecondary(false);
                setFilterSeniorSecondary(false);
                setFilterObe(false);
                setFilterWithScience(false);
                setCurrentPage(1);
              }}
              className="px-4 py-2 rounded-xl bg-[var(--accent-teal)] text-white text-xs font-semibold cursor-pointer"
            >
              Show All Centres in Selected Region
            </button>
          </div>
        ) : (
          <>
            {/* Centres Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {paginatedCentres.map((centre) => {
                const accessBadge = formatAccessBadge(centre.access);
                const isStudyCentre = centre.centre_kind === 'study_centre';
                return (
                  <article
                    key={centre.centre_code}
                    className="p-5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--accent-teal)] transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      {/* Top badges row */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono text-xs font-bold text-[var(--text-main)]">
                            Code: {centre.centre_code}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                              isStudyCentre
                                ? 'bg-sky-100 text-sky-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {isStudyCentre ? 'Study Centre (AI)' : 'OBE Agency'}
                          </span>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${accessBadge.className}`}
                        >
                          {accessBadge.label}
                        </span>
                      </div>

                      {/* Centre Name */}
                      <div>
                        <h3 className="font-display text-sm sm:text-base font-bold text-[var(--text-main)] leading-snug">
                          {centre.name}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] mt-1">
                          {[
                            centre.geo_block,
                            centre.district,
                            centre.state,
                            centre.pincode ? `PIN ${centre.pincode}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>

                      {/* Academic Levels Offered Pills */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {centre.offers_secondary && (
                          <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-900 border border-teal-200 text-[11px] font-semibold">
                            Class 10 (Secondary)
                          </span>
                        )}
                        {centre.offers_senior_secondary && (
                          <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-900 border border-indigo-200 text-[11px] font-semibold">
                            Class 12 (Sr. Secondary)
                          </span>
                        )}
                        {centre.offers_obe_a && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-semibold">
                            OBE Level A (Class 3)
                          </span>
                        )}
                        {centre.offers_obe_b && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-semibold">
                            OBE Level B (Class 5)
                          </span>
                        )}
                        {centre.offers_obe_c && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-semibold">
                            OBE Level C (Class 8)
                          </span>
                        )}
                        {centre.with_science && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200 text-[11px] font-semibold">
                            ✓ Science Lab Accredited
                          </span>
                        )}
                      </div>

                      {/* Metadata rows */}
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                        <div>
                          <span className="font-semibold text-[var(--text-main)]">
                            Medium:
                          </span>{' '}
                          {centre.medium_of_instruction || 'Not specified'}
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--text-main)]">
                            Gender:
                          </span>{' '}
                          {displayGender(centre.centre_gender)}
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--text-main)]">
                            Seats:
                          </span>{' '}
                          {centre.seat_capacity
                            ? `${centre.seat_capacity} learners`
                            : 'Standard'}
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--text-main)]">
                            Regional Centre:
                          </span>{' '}
                          {centre.regional_centre || centre.state}
                        </div>
                      </div>
                    </div>

                    {/* Footer Action */}
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-muted)] truncate">
                        {displayProjectType(centre.project_type)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveCentre(centre)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-teal)] text-xs font-semibold text-[var(--accent-teal)] shrink-0 cursor-pointer"
                      >
                        View Full Details
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[var(--border-subtle)]">
              <p className="text-xs text-[var(--text-muted)]">
                Showing centres{' '}
                <strong className="text-[var(--text-main)]">
                  {((safePage - 1) * PAGE_SIZE + 1).toLocaleString()}–
                  {Math.min(
                    safePage * PAGE_SIZE,
                    filteredCentres.length
                  ).toLocaleString()}
                </strong>{' '}
                of{' '}
                <strong className="text-[var(--text-main)]">
                  {filteredCentres.length.toLocaleString()}
                </strong>
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage(1)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  First
                </button>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  className="px-3.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Next →
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Last
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Centre Full Details Modal */}
      {activeCentre && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveCentre(null)}
        >
          <div
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="px-2.5 py-0.5 rounded-md bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] text-xs font-bold">
                    {activeCentre.centre_kind === 'study_centre'
                      ? 'NIOS Study Centre (AI)'
                      : 'NIOS OBE Agency'}
                  </span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)]">
                  {activeCentre.name}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  {[
                    activeCentre.geo_block,
                    activeCentre.district,
                    activeCentre.state,
                    activeCentre.pincode ? `PIN ${activeCentre.pincode}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveCentre(null)}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                Close ✕
              </button>
            </div>

            {/* Project Meaning Callout */}
            <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-teal)]">
                Accreditation &amp; Learner Access · {displayProjectType(activeCentre.project_type)}
              </p>
              <p className="text-xs sm:text-sm text-[var(--text-main)] font-medium">
                {activeCentre.project_type_meaning ||
                  'Regular NIOS study centre open to any learner.'}
              </p>
            </div>

            {/* Full Attribute Table */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  State &amp; District
                </p>
                <p className="font-semibold text-[var(--text-main)] mt-0.5">
                  {activeCentre.district}, {activeCentre.state}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  NIOS Regional Centre
                </p>
                <p className="font-semibold text-[var(--text-main)] mt-0.5">
                  {activeCentre.regional_centre || 'Not specified'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  Block / Locality &amp; PIN Code
                </p>
                <p className="font-semibold text-[var(--text-main)] mt-0.5">
                  {activeCentre.geo_block || '—'}{' '}
                  {activeCentre.pincode ? `(PIN: ${activeCentre.pincode})` : ''}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  UDISE School Code
                </p>
                <p className="font-mono font-semibold text-[var(--text-main)] mt-0.5">
                  {activeCentre.udise_code || 'Not Applicable / Unlisted'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  Courses &amp; Levels Offered
                </p>
                <p className="font-semibold text-[var(--text-main)] mt-0.5">
                  {[
                    activeCentre.offers_secondary
                      ? 'Secondary (Class 10)'
                      : null,
                    activeCentre.offers_senior_secondary
                      ? 'Senior Secondary (Class 12)'
                      : null,
                    activeCentre.offers_obe_a ? 'OBE Level A (Class 3)' : null,
                    activeCentre.offers_obe_b ? 'OBE Level B (Class 5)' : null,
                    activeCentre.offers_obe_c ? 'OBE Level C (Class 8)' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Contact Centre'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  Science Practical Labs
                </p>
                <p className="font-semibold text-[var(--text-main)] mt-0.5">
                  {activeCentre.with_science
                    ? 'Yes — Accredited for Science Subjects'
                    : 'Non-Science / General Subjects'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  Medium of Instruction
                </p>
                <p className="font-semibold text-[var(--text-main)] mt-0.5">
                  {activeCentre.medium_of_instruction || 'Not specified'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  Gender &amp; Seat Capacity
                </p>
                <p className="font-semibold text-[var(--text-main)] mt-0.5">
                  {displayGender(activeCentre.centre_gender)}{' '}
                  ·{' '}
                  {activeCentre.seat_capacity
                    ? `${activeCentre.seat_capacity} seats`
                    : 'Standard capacity'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] sm:col-span-2">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  Accreditation Year &amp; Renewal Status
                </p>
                <p className="font-semibold text-[var(--text-main)] mt-0.5">
                  {activeCentre.accreditation_year
                    ? `Accredited in ${activeCentre.accreditation_year}`
                    : 'Official NIOS Accredited Institution'}{' '}
                  {activeCentre.renewal_status
                    ? `· Status: ${activeCentre.renewal_status}`
                    : ''}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-[var(--text-muted)]">
                Use Centre Code{' '}
                <strong className="font-mono text-[var(--text-main)]">
                  {activeCentre.centre_code}
                </strong>{' '}
                when selecting preferences on the NIOS SDMIS admission portal.
              </p>
              <button
                type="button"
                onClick={() => setActiveCentre(null)}
                className="gs-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
