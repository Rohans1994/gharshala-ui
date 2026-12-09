/**
 * Static UI constants shared by the tutor portal & lesson views.
 * (Pure configuration — no data access.)
 */
import type { CatalogStageCode } from '../../data/niosSubjectProjectsCatalog.ts';

export const TUTOR_MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB (enforced again by the backend)

export const TUTOR_ALLOWED_DOCUMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export const TUTOR_QUALIFICATION_OPTIONS = [
  'B.A. (Bachelor of Arts)',
  'B.Sc. (Bachelor of Science)',
  'B.Com. (Bachelor of Commerce)',
  'B.Tech / B.E. (Engineering)',
  'B.Ed. (Bachelor of Education)',
  'B.A., B.Ed.',
  'B.Sc., B.Ed.',
  'M.A. (Master of Arts)',
  'M.Sc. (Master of Science)',
  'M.Com. (Master of Commerce)',
  'M.Tech / M.E.',
  'M.A., B.Ed.',
  'M.Sc., B.Ed.',
  'M.Ed. (Master of Education)',
  'MBA / PGDM',
  'MCA / M.Sc. Computer Science',
  'Ph.D. / Doctorate',
  'D.El.Ed. / Diploma in Education',
  'Montessori / ECCEd Certified',
  '12th Pass / Pursuing Graduation',
  'Other',
] as const;

export const TUTOR_ID_DOCUMENT_OPTIONS = [
  'Aadhaar Card',
  'Driving License',
  'Passport',
  'PAN Card',
  'Voter ID Card',
] as const;

export const STAGE_SUBJECT_CATALOG_META: Record<CatalogStageCode, { code: string; name: string }[]> = {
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
