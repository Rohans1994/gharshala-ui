/**
 * Official NIOS Open Basic Education (OBE) Programme (6–14 Years) Prospectus 2026–27
 * Canonical Subject Groups, Codes (Table 2), Compulsory Scheme (Table 1 & 8),
 * Study Hours (Table 7), Entry Ages (Table 4), and Grading Pattern (Table 9).
 */

export type ObeProspectusLevelKey = 'A' | 'B' | 'C';
export type ObeSubjectGroupKey = 'GROUP_1' | 'GROUP_2' | 'GROUP_3';

export interface ObeProspectusSubject {
  sNo: number;
  name: string;
  group: ObeSubjectGroupKey;
  codeA: string | null;
  codeB: string | null;
  codeC: string | null;
  slmNote?: string;
}

export interface ObeLevelSchemeRule {
  levelKey: ObeProspectusLevelKey;
  levelLabel: string;
  equivalentClass: string;
  minAgeYears: number;
  maxAgeChildrenYears: number;
  minTotalSubjects: number;
  maxTotalSubjects: number;
  minGroup1Languages: number;
  maxGroup1Languages: number;
  minGroup2Academic: number;
  minGroup3PreVocational: number;
  maxGroup3PreVocational: number;
  allowsAdditionalPreVocational: boolean;
  totalStudyHours: number;
  pcpHours: number;
  selfStudyHours: number;
  examDurationLabel: string;
  processingFeeInr: number;
}

export const OBE_LEVEL_SCHEME_RULES: Record<
  ObeProspectusLevelKey,
  ObeLevelSchemeRule
> = {
  A: {
    levelKey: 'A',
    levelLabel: 'Level A',
    equivalentClass: 'Equivalent to Class 3',
    minAgeYears: 7,
    maxAgeChildrenYears: 14,
    minTotalSubjects: 4,
    maxTotalSubjects: 7,
    minGroup1Languages: 1,
    maxGroup1Languages: 3,
    minGroup2Academic: 2,
    minGroup3PreVocational: 1,
    maxGroup3PreVocational: 1,
    allowsAdditionalPreVocational: false,
    totalStudyHours: 450,
    pcpHours: 250,
    selfStudyHours: 200,
    examDurationLabel: '2.5 hours · 100 marks (Annual Feb Exam)',
    processingFeeInr: 300,
  },
  B: {
    levelKey: 'B',
    levelLabel: 'Level B',
    equivalentClass: 'Equivalent to Class 5',
    minAgeYears: 9,
    maxAgeChildrenYears: 14,
    minTotalSubjects: 4,
    maxTotalSubjects: 7,
    minGroup1Languages: 1,
    maxGroup1Languages: 3,
    minGroup2Academic: 2,
    minGroup3PreVocational: 1,
    maxGroup3PreVocational: 2,
    allowsAdditionalPreVocational: true,
    totalStudyHours: 450,
    pcpHours: 250,
    selfStudyHours: 200,
    examDurationLabel: '2.5 hours · 100 marks (Annual Feb Exam)',
    processingFeeInr: 500,
  },
  C: {
    levelKey: 'C',
    levelLabel: 'Level C',
    equivalentClass: 'Equivalent to Class 8',
    minAgeYears: 12,
    maxAgeChildrenYears: 14,
    minTotalSubjects: 5,
    maxTotalSubjects: 7,
    minGroup1Languages: 1,
    maxGroup1Languages: 3,
    minGroup2Academic: 3,
    minGroup3PreVocational: 1,
    maxGroup3PreVocational: 2,
    allowsAdditionalPreVocational: true,
    totalStudyHours: 550,
    pcpHours: 300,
    selfStudyHours: 250,
    examDurationLabel: '3 hours · 100 marks (Annual Feb Exam)',
    processingFeeInr: 800,
  },
};

export const OBE_GRADING_NORMS = [
  { range: '75–100%', grade: 'A', label: 'Excellent' },
  { range: '60–74%', grade: 'B', label: 'Very Good' },
  { range: '45–59%', grade: 'C', label: 'Good' },
  { range: '33–44%', grade: 'D', label: 'Satisfactory (Minimum Pass Grade)' },
  { range: 'Below 33%', grade: 'E', label: 'Subject Yet to be Cleared (SYC)' },
];

/** Group 1: Languages (23 Official Languages across Levels A, B, and C) */
export const OBE_GROUP1_LANGUAGES: ObeProspectusSubject[] = [
  { sNo: 1, name: 'Hindi', group: 'GROUP_1', codeA: 'A101', codeB: 'B101', codeC: 'C101', slmNote: 'Exemplar SLM available in Hindi' },
  { sNo: 2, name: 'English', group: 'GROUP_1', codeA: null, codeB: null, codeC: 'C109', slmNote: 'Level C only · Exemplar SLM available in English' },
  { sNo: 3, name: 'Bengali', group: 'GROUP_1', codeA: 'A110', codeB: 'B110', codeC: 'C110' },
  { sNo: 4, name: 'Marathi', group: 'GROUP_1', codeA: 'A111', codeB: 'B111', codeC: 'C111' },
  { sNo: 5, name: 'Telugu', group: 'GROUP_1', codeA: 'A112', codeB: 'B112', codeC: 'C112' },
  { sNo: 6, name: 'Urdu', group: 'GROUP_1', codeA: 'A113', codeB: 'B113', codeC: 'C113' },
  { sNo: 7, name: 'Gujarati', group: 'GROUP_1', codeA: 'A114', codeB: 'B114', codeC: 'C114' },
  { sNo: 8, name: 'Kannada', group: 'GROUP_1', codeA: 'A115', codeB: 'B115', codeC: 'C115' },
  { sNo: 9, name: 'Sanskrit', group: 'GROUP_1', codeA: 'A116', codeB: 'B116', codeC: 'C116', slmNote: 'Exemplar SLM available in Sanskrit' },
  { sNo: 10, name: 'Punjabi', group: 'GROUP_1', codeA: 'A117', codeB: 'B117', codeC: 'C117' },
  { sNo: 11, name: 'Tamil', group: 'GROUP_1', codeA: 'A118', codeB: 'B118', codeC: 'C118' },
  { sNo: 12, name: 'Oriya', group: 'GROUP_1', codeA: 'A119', codeB: 'B119', codeC: 'C119' },
  { sNo: 13, name: 'Malayalam', group: 'GROUP_1', codeA: 'A120', codeB: 'B120', codeC: 'C120' },
  { sNo: 14, name: 'Assamese', group: 'GROUP_1', codeA: 'A121', codeB: 'B121', codeC: 'C121' },
  { sNo: 15, name: 'Kashmiri', group: 'GROUP_1', codeA: 'A122', codeB: 'B122', codeC: 'C122' },
  { sNo: 16, name: 'Konkani', group: 'GROUP_1', codeA: 'A123', codeB: 'B123', codeC: 'C123' },
  { sNo: 17, name: 'Dogari', group: 'GROUP_1', codeA: 'A124', codeB: 'B124', codeC: 'C124' },
  { sNo: 18, name: 'Nepali', group: 'GROUP_1', codeA: 'A125', codeB: 'B125', codeC: 'C125' },
  { sNo: 19, name: 'Bodo', group: 'GROUP_1', codeA: 'A126', codeB: 'B126', codeC: 'C126' },
  { sNo: 20, name: 'Manipuri', group: 'GROUP_1', codeA: 'A127', codeB: 'B127', codeC: 'C127' },
  { sNo: 21, name: 'Maithili', group: 'GROUP_1', codeA: 'A128', codeB: 'B128', codeC: 'C128' },
  { sNo: 22, name: 'Santhali', group: 'GROUP_1', codeA: 'A129', codeB: 'B129', codeC: 'C129' },
  { sNo: 23, name: 'Sindhi', group: 'GROUP_1', codeA: 'A130', codeB: 'B130', codeC: 'C130', slmNote: 'Exemplar SLM available in Sindhi' },
];

/** Group 2: Academic Subjects (6 at Levels A & B; 7 at Level C) */
export const OBE_GROUP2_ACADEMIC: ObeProspectusSubject[] = [
  { sNo: 24, name: 'Environmental Studies', group: 'GROUP_2', codeA: 'A102', codeB: 'B102', codeC: null, slmNote: 'Hindi & English medium SLM (Levels A & B only)' },
  { sNo: 25, name: 'Mathematics', group: 'GROUP_2', codeA: 'A103', codeB: 'B103', codeC: 'C103', slmNote: 'Hindi & English medium SLM' },
  { sNo: 26, name: 'Social Science', group: 'GROUP_2', codeA: null, codeB: null, codeC: 'C102', slmNote: 'Hindi & English medium SLM (Level C only)' },
  { sNo: 27, name: 'Science', group: 'GROUP_2', codeA: null, codeB: null, codeC: 'C105', slmNote: 'Hindi & English medium SLM (Level C only)' },
  { sNo: 28, name: 'Basic Computer Skills', group: 'GROUP_2', codeA: 'A104', codeB: 'B104', codeC: 'C104', slmNote: 'Hindi & English medium SLM' },
  { sNo: 29, name: 'Veda', group: 'GROUP_2', codeA: 'A145', codeB: 'B145', codeC: 'C145', slmNote: 'Hindi, Sanskrit & English medium SLM' },
  { sNo: 30, name: 'Vijnana – Bharatiya Jnana Parampara', group: 'GROUP_2', codeA: 'A146', codeB: 'B146', codeC: 'C146', slmNote: 'Hindi, Sanskrit & English medium SLM' },
  { sNo: 31, name: 'Yoga', group: 'GROUP_2', codeA: 'A147', codeB: 'B147', codeC: 'C147', slmNote: 'Hindi, Sanskrit & English medium SLM' },
];

/** Group 3: Pre-Vocational Subjects (16 Official Subjects across Levels A, B, and C) */
export const OBE_GROUP3_PREVOCATIONAL: ObeProspectusSubject[] = [
  { sNo: 32, name: 'Cutting, Tailoring and Dress Making', group: 'GROUP_3', codeA: 'A106', codeB: 'B106', codeC: 'C106', slmNote: 'Exemplar SLM available (Hindi medium)' },
  { sNo: 33, name: 'Beauty Culture', group: 'GROUP_3', codeA: 'A107', codeB: 'B107', codeC: 'C107' },
  { sNo: 34, name: 'Food Processing', group: 'GROUP_3', codeA: 'A108', codeB: 'B108', codeC: 'C108' },
  { sNo: 35, name: 'Toy Making', group: 'GROUP_3', codeA: 'A131', codeB: 'B131', codeC: 'C131' },
  { sNo: 36, name: 'Painting', group: 'GROUP_3', codeA: 'A132', codeB: 'B132', codeC: 'C132' },
  { sNo: 37, name: 'Bee Keeping', group: 'GROUP_3', codeA: 'A133', codeB: 'B133', codeC: 'C133' },
  { sNo: 38, name: 'Art and Craft', group: 'GROUP_3', codeA: 'A134', codeB: 'B134', codeC: 'C134' },
  { sNo: 39, name: 'Furniture Making', group: 'GROUP_3', codeA: 'A135', codeB: 'B135', codeC: 'C135' },
  { sNo: 40, name: 'Bamboo Craft', group: 'GROUP_3', codeA: 'A136', codeB: 'B136', codeC: 'C136' },
  { sNo: 41, name: 'Vermicomposting', group: 'GROUP_3', codeA: 'A137', codeB: 'B137', codeC: 'C137', slmNote: 'Exemplar SLM available at Level C' },
  { sNo: 42, name: 'Agriculture', group: 'GROUP_3', codeA: 'A138', codeB: 'B138', codeC: 'C138' },
  { sNo: 43, name: 'Bakery', group: 'GROUP_3', codeA: 'A139', codeB: 'B139', codeC: 'C139' },
  { sNo: 44, name: 'Health and our Food', group: 'GROUP_3', codeA: 'A141', codeB: 'B141', codeC: 'C141' },
  { sNo: 45, name: 'Flower Farming', group: 'GROUP_3', codeA: 'A142', codeB: 'B142', codeC: 'C142' },
  { sNo: 46, name: 'Child Care Assistance', group: 'GROUP_3', codeA: 'A143', codeB: 'B143', codeC: 'C143' },
  { sNo: 47, name: 'Vocational Skills', group: 'GROUP_3', codeA: 'A149', codeB: 'B149', codeC: 'C149', slmNote: 'Hindi, Sanskrit & English medium SLM' },
];

export const ALL_OBE_PROSPECTUS_SUBJECTS: ObeProspectusSubject[] = [
  ...OBE_GROUP1_LANGUAGES,
  ...OBE_GROUP2_ACADEMIC,
  ...OBE_GROUP3_PREVOCATIONAL,
];

export function getSubjectCodeForLevel(
  subject: ObeProspectusSubject,
  level: ObeProspectusLevelKey
): string | null {
  if (level === 'A') return subject.codeA;
  if (level === 'B') return subject.codeB;
  return subject.codeC;
}

export interface ObeSelectionValidationResult {
  isValid: boolean;
  totalCount: number;
  group1Count: number;
  group2Count: number;
  group3Count: number;
  issues: string[];
}

export function validateObeSubjectCombination(
  level: ObeProspectusLevelKey,
  selectedCodes: string[]
): ObeSelectionValidationResult {
  const rule = OBE_LEVEL_SCHEME_RULES[level];
  const uniqueCodes = Array.from(new Set(selectedCodes));

  let group1Count = 0;
  let group2Count = 0;
  let group3Count = 0;

  for (const code of uniqueCodes) {
    const match = ALL_OBE_PROSPECTUS_SUBJECTS.find(
      (s) => getSubjectCodeForLevel(s, level) === code
    );
    if (!match) continue;
    if (match.group === 'GROUP_1') group1Count++;
    else if (match.group === 'GROUP_2') group2Count++;
    else if (match.group === 'GROUP_3') group3Count++;
  }

  const totalCount = group1Count + group2Count + group3Count;
  const issues: string[] = [];

  if (group1Count < rule.minGroup1Languages) {
    issues.push(
      `Select at least ${rule.minGroup1Languages} Language from Group 1.`
    );
  }
  if (group1Count > rule.maxGroup1Languages) {
    issues.push(
      `Maximum ${rule.maxGroup1Languages} Languages allowed from Group 1 (currently ${group1Count}).`
    );
  }
  if (group2Count < rule.minGroup2Academic) {
    issues.push(
      `Select at least ${rule.minGroup2Academic} Academic Subjects from Group 2 (currently ${group2Count}).`
    );
  }
  if (group3Count < rule.minGroup3PreVocational) {
    issues.push(
      `Select at least ${rule.minGroup3PreVocational} Pre-Vocational Subject from Group 3.`
    );
  }
  if (group3Count > rule.maxGroup3PreVocational) {
    issues.push(
      rule.allowsAdditionalPreVocational
        ? `At ${rule.levelLabel}, learners may take 1 compulsory + up to 1 additional Pre-Vocational subject (max ${rule.maxGroup3PreVocational}).`
        : `At Level A, learners take ${rule.maxGroup3PreVocational} Pre-Vocational subject (an additional Pre-Vocational option is permitted at Levels B & C).`
    );
  }
  if (totalCount < rule.minTotalSubjects) {
    issues.push(
      `${rule.levelLabel} requires a minimum of ${rule.minTotalSubjects} subjects in total (currently ${totalCount}).`
    );
  }
  if (totalCount > rule.maxTotalSubjects) {
    issues.push(
      `NIOS allows up to a maximum of ${rule.maxTotalSubjects} subjects in total (currently ${totalCount}).`
    );
  }

  return {
    isValid: issues.length === 0,
    totalCount,
    group1Count,
    group2Count,
    group3Count,
    issues,
  };
}
