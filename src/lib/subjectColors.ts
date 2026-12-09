/**
 * One colour per subject, used wherever a subject is colour-coded (timetable list view first).
 * Each tint is a pastel background with a deep text colour; every pair passes WCAG AA
 * (deep text >= 6:1, body text #0F172A >= 14:1 on the tint).
 */
export interface SubjectTint {
  /** Pastel background */
  bg: string;
  /** Deep text / icon colour on that background */
  deep: string;
  /** Mid-tone fill for subject blobs and labels; white text on it passes 4.5:1 */
  solid: string;
}

const TINTS = {
  sky: { bg: '#DCEEFC', deep: '#075985', solid: '#1F6FB2' },
  mint: { bg: '#D7F5E3', deep: '#166534', solid: '#17804D' },
  lilac: { bg: '#E9E3FB', deep: '#5B21B6', solid: '#7650D8' },
  peach: { bg: '#FDE4D3', deep: '#9A3412', solid: '#C2541F' },
  teal: { bg: '#CCFBF1', deep: '#115E59', solid: '#11827A' },
  indigo: { bg: '#E0E7FF', deep: '#3730A3', solid: '#4F55D6' },
  marigold: { bg: '#FEF3C7', deep: '#92400E', solid: '#A86508' },
  pink: { bg: '#FCE7F3', deep: '#9D174D', solid: '#C2407E' },
  cyan: { bg: '#CFFAFE', deep: '#155E75', solid: '#0E7C93' },
  stone: { bg: '#F1EDE7', deep: '#57534E', solid: '#7A6F63' },
  fuchsia: { bg: '#FAE8FF', deep: '#86198F', solid: '#A43DBA' },
  lime: { bg: '#ECFCCB', deep: '#3F6212', solid: '#4F8216' },
  slate: { bg: '#EEF2F6', deep: '#334155', solid: '#5B6B80' },
} satisfies Record<string, SubjectTint>;

/** Fixed colours for the main subject groups (ids from the timetable's subject filter). */
const BY_PREFIX: [string, SubjectTint][] = [
  ['SUBJ_MATH', TINTS.sky],
  ['SUBJ_SCI', TINTS.mint],
  ['SUBJ_ENG', TINTS.lilac],
  ['SUBJ_SOC', TINTS.peach],
  ['SUBJ_EVS', TINTS.teal],
  ['SUBJ_COMP', TINTS.indigo],
  ['SUBJ_IKT', TINTS.marigold],
  ['SUBJ_YOGA', TINTS.pink],
  ['SUBJ_ECON', TINTS.cyan],
  ['SUBJ_DARSHAN', TINTS.stone],
  ['SUBJ_ACTIVITY', TINTS.lime],
  ['SUBJ_BUFFER', TINTS.slate],
];

/** Colours for languages, pre-vocational and any other subject, picked stably from the id. */
const FALLBACK: SubjectTint[] = [TINTS.fuchsia, TINTS.cyan, TINTS.marigold, TINTS.teal, TINTS.pink, TINTS.indigo];

export function subjectTint(subjectId: string): SubjectTint {
  const hit = BY_PREFIX.find(([prefix]) => subjectId.startsWith(prefix));
  if (hit) return hit[1];
  let h = 0;
  for (let i = 0; i < subjectId.length; i++) h = (h * 31 + subjectId.charCodeAt(i)) >>> 0;
  return FALLBACK[h % FALLBACK.length];
}
