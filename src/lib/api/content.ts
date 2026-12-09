/**
 * Public content API: research facts, NIOS subject weekend projects and NIOS centres.
 *
 * Backend endpoints (all public, read-only):
 *   GET /content/research-facts
 *   GET /content/nios-subject-projects?stageCode=
 *   GET /content/nios-centres
 *   (PIN code lookup lives in ../pincodeApi.ts -> GET /content/pincodes/:pincode)
 *
 * Bundled static content (`SEEDED_RESEARCH_FACTS`, `NIOS_SUBJECT_PROJECTS_CATALOG`) is only used
 * as a presentation fallback when the backend is unreachable or returns nothing.
 */
import {
  NIOS_SUBJECT_PROJECTS_CATALOG,
  type CatalogStageCode,
  type NiosSubjectProjectItem,
} from '../../data/niosSubjectProjectsCatalog.ts';
import { api, getErrorMessage } from './client.ts';
import type { NiosCentreRecord, ResearchFact } from './types.ts';

export const SEEDED_RESEARCH_FACTS: ResearchFact[] = [
  {
    id: 'fact-aser-reading-1',
    display_order: 1,
    stat: '44.8%',
    claim: 'Rural Class 5 children who can read a Class 2 text',
    homeschool_answer: 'Mastery-based pace',
    source_name: 'ASER 2024',
    source_url: 'https://asercentre.org/',
    region: 'India-rural',
    section: 'india_schooling',
    reviewed_at: '2026-11-01',
  },
  {
    id: 'fact-aser-division-2',
    display_order: 2,
    stat: '30.7%',
    claim: 'Rural Class 5 children who can do division',
    homeschool_answer: 'Mastery-based pace',
    source_name: 'ASER 2024',
    source_url: 'https://asercentre.org/',
    region: 'India-rural',
    section: 'india_schooling',
    reviewed_at: '2026-11-01',
  },
  {
    id: 'fact-nso-coaching-3',
    display_order: 3,
    stat: '27% (30.7% urban, 38.1% at secondary)',
    claim: 'Students taking private coaching',
    homeschool_answer: 'Spend on one-on-one learning',
    source_name: 'NSO CMS Education 2025',
    source_url: 'https://www.mospi.gov.in/',
    region: 'India',
    section: 'india_schooling',
    reviewed_at: '2026-11-01',
  },
  {
    id: 'fact-nso-cost-4',
    display_order: 4,
    stat: '~10x',
    claim: 'Private vs government school cost per student',
    homeschool_answer: 'Spend on one-on-one learning',
    source_name: 'NSO CMS Education 2025',
    source_url: 'https://www.mospi.gov.in/',
    region: 'India',
    section: 'india_schooling',
    reviewed_at: '2026-11-01',
  },
  {
    id: 'fact-ncert-anxiety-5',
    display_order: 5,
    stat: '81%',
    claim: 'Class 6-12 students anxious about studies, exams, results',
    homeschool_answer: 'Own pace, no ranking',
    source_name: 'NCERT Manodarpan 2022',
    source_url: 'https://manodarpan.education.gov.in/',
    region: 'India',
    section: 'india_schooling',
    reviewed_at: '2026-11-01',
  },
  {
    id: 'fact-udise-vacant-6',
    display_order: 6,
    stat: '9.83 lakh',
    claim: 'Vacant teacher posts (1 in 7)',
    homeschool_answer: 'One adult per one or two children',
    source_name: 'UDISE+ 2024-25',
    source_url: 'https://udiseplus.gov.in/',
    region: 'India',
    section: 'india_schooling',
    reviewed_at: '2026-11-01',
  },
  {
    id: 'fact-peabody-norms-7',
    display_order: 7,
    stat: '25-29 points',
    claim: 'Homeschoolers above national norms in 5 subjects',
    homeschool_answer: '-',
    source_name: 'Peabody Journal of Education 2026',
    source_url: 'https://www.tandfonline.com/journals/hpje20',
    region: 'US',
    section: 'us_research',
    reviewed_at: '2026-11-01',
  },
  {
    id: 'fact-nheri-social-8',
    display_order: 8,
    stat: '64%',
    claim: 'Peer-reviewed studies on social development favouring homeschoolers',
    homeschool_answer: '-',
    source_name: 'NHERI',
    source_url: 'https://www.nheri.org/research-facts-on-homeschooling/',
    region: 'US',
    section: 'us_research',
    reviewed_at: '2026-11-01',
  },
  {
    id: 'fact-nces-share-9',
    display_order: 9,
    stat: '3.4%',
    claim: 'US children homeschooled in 2023 (2.8% in 2019)',
    homeschool_answer: '-',
    source_name: 'NCES',
    source_url: 'https://nces.ed.gov/fastfacts/display.asp?id=91',
    region: 'US',
    section: 'us_research',
    reviewed_at: '2026-11-01',
  },
  {
    id: 'fact-ncert-satisfaction-10',
    display_order: 10,
    stat: '73%',
    claim: 'Students in the NCERT survey who reported being satisfied with their school life',
    homeschool_answer: 'Homeschooling can match or beat school when parents stay engaged',
    source_name: 'NCERT Manodarpan 2022',
    source_url: 'https://manodarpan.education.gov.in/',
    region: 'India',
    section: 'balancing_note',
    reviewed_at: '2026-11-01',
  },
];

/**
 * Loads research facts from the backend (`public.facts`), falling back to the bundled
 * `SEEDED_RESEARCH_FACTS` when the backend is unreachable or the table is empty.
 */
export async function loadResearchFacts(): Promise<ResearchFact[]> {
  try {
    const facts = await api.get<ResearchFact[]>('/content/research-facts');
    if (Array.isArray(facts) && facts.length > 0) return facts;
  } catch {
    // Presentation fallback below.
  }
  return SEEDED_RESEARCH_FACTS;
}

interface SubjectProjectsResponse {
  items: NiosSubjectProjectItem[];
  source: 'database' | 'catalog';
}

/**
 * Fetches chapter-sequenced NIOS subject weekend projects (optionally for one stage).
 * The backend serves `public.nios_subject_projects` (or its bundled catalog if the table is
 * empty); if the backend is unreachable the UI's bundled catalog is used.
 */
export async function fetchNiosSubjectProjectsFromSupabase(
  stageCode?: CatalogStageCode
): Promise<NiosSubjectProjectItem[]> {
  try {
    const result = await api.get<SubjectProjectsResponse>('/content/nios-subject-projects', {
      query: { stageCode },
    });
    if (Array.isArray(result?.items) && result.items.length > 0) return result.items;
  } catch {
    // Presentation fallback below.
  }
  return stageCode
    ? NIOS_SUBJECT_PROJECTS_CATALOG.filter((item) => item.stageCode === stageCode)
    : NIOS_SUBJECT_PROJECTS_CATALOG;
}

interface NiosCentresResponse {
  items: NiosCentreRecord[];
  source: 'database' | 'seed_csv';
  totalInDatabase: number;
}

/**
 * Loads every NIOS study centre / OBE agency. The backend serves `public.nios_centres`, or the
 * bundled seed CSV (parsed server-side) when the table is empty.
 *
 * `fromSupabase` is true when rows came from the database; `totalInSupabase` is the DB row count.
 */
export async function fetchNiosCentresFromSupabase(): Promise<{
  items: NiosCentreRecord[];
  fromSupabase: boolean;
  totalInSupabase: number;
  statusMessage?: string;
}> {
  try {
    const result = await api.get<NiosCentresResponse>('/content/nios-centres', { timeoutMs: 60_000 });
    return {
      items: Array.isArray(result?.items) ? result.items : [],
      fromSupabase: result?.source === 'database',
      totalInSupabase: Number(result?.totalInDatabase) || 0,
    };
  } catch (err) {
    return {
      items: [],
      fromSupabase: false,
      totalInSupabase: 0,
      statusMessage: getErrorMessage(err, 'Failed to load NIOS centres. Please try again.'),
    };
  }
}
