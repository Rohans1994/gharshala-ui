/**
 * Display-only text helpers for user-facing copy.
 *
 * Catalog/engine/DB strings embed NIOS subject codes and lesson numbers (e.g.
 * "Maths A103 · Lesson 1: Counting 1–20", "Mathematics (A103)"). Those strings are also used
 * as stored values, so they are NOT changed at the source; instead components render them
 * through these helpers and show the subject code once, as a separate chip.
 */

/** A NIOS subject code token: A103, B145, C116, 211, NIOS 212 … */
const CODE_TOKEN = String.raw`(?:NIOS\s?)?(?:[ABC]\d{3}|\d{3})`;
const CODE_ONLY_GROUP = new RegExp(
  String.raw`^\s*${CODE_TOKEN}(?:\s*[/·,&–-]\s*${CODE_TOKEN})*\s*$`,
  'i'
);
const CODE_TOKEN_GLOBAL = new RegExp(String.raw`\b${CODE_TOKEN}\b`, 'gi');

/**
 * Removes subject codes from parenthetical groups:
 *   "Mathematics (A103)"                         -> "Mathematics"
 *   "Environmental Studies (EVS · A102)"         -> "Environmental Studies (EVS)"
 *   "Veda, Vijnana & Sanskrit (A145/A146 · A116)" -> "Veda, Vijnana & Sanskrit"
 *   "Numbers 1–100 & Place Value (A103)"         -> "Numbers 1–100 & Place Value"
 * Groups with other words ("(Ages 8–10)", "(2–3h/day)") are left untouched.
 */
export function stripSubjectCodes(text: string | null | undefined): string {
  if (!text) return '';
  const out = text.replace(/\s*\(([^()]*)\)/g, (match, inner: string) => {
    if (CODE_ONLY_GROUP.test(inner)) return '';
    if (!new RegExp(String.raw`\b${CODE_TOKEN}\b`, 'i').test(inner)) return match;
    // Mixed group such as "EVS · A102": drop the codes, keep the words.
    const words = inner
      .replace(CODE_TOKEN_GLOBAL, '')
      .replace(/(?:\s*[·/,&–-]\s*)+$/g, '')
      .replace(/^(?:\s*[·/,&–-]\s*)+/g, '')
      .replace(/\s*[·]\s*[·]\s*/g, ' · ')
      .trim();
    // If what remains is only a "Lesson N" reference or empty, drop the group.
    if (!words || /^Lesson\s+\d+(?:[–-]\d+)?$/i.test(words)) return '';
    return ` (${words})`;
  });
  return out.replace(/\s{2,}/g, ' ').trim();
}

/** Leading "Maths A103 · " / "Hindi (B101) · " subject-and-code prefix. */
const SUBJECT_CODE_PREFIX = new RegExp(
  String.raw`^[^·:()]*?(?:\(\s*${CODE_TOKEN}(?:\s*[/·]\s*${CODE_TOKEN})*\s*\)|\b${CODE_TOKEN}(?:\s*/\s*${CODE_TOKEN})*)\s*·\s*`,
  'i'
);
/** Project prefix "Maths (A103 · Lesson 1): " */
const PROJECT_PREFIX = new RegExp(String.raw`^[^:()]*\(\s*${CODE_TOKEN}[^)]*\)\s*:\s*`, 'i');
const LESSON_LABEL_PREFIX = /^\s*Lesson\s+\d+(?:\s*[–-]\s*\d+)?(?:\s*(?:\/|of)\s*\d+)?\s*:\s*/i;
const MASTERY_PREFIX = /^\s*\[Mastery Revision\]\s*/i;

/**
 * Lesson title without the repeated subject name/code, keeping the lesson number:
 *   "Maths A103 · Lesson 1: Counting 1–20"  -> "Lesson 1: Counting 1–20"
 *   "[Mastery Revision] Maths A103 · Lesson 3: Place Value — Past-Paper & TMA Drill"
 *       -> "Revision · Lesson 3: Place Value — Past-Paper & TMA Drill"
 */
export function displayLessonTitle(title: string | null | undefined): string {
  if (!title) return '';
  const isMastery = MASTERY_PREFIX.test(title);
  let out = title.replace(MASTERY_PREFIX, '');
  out = out.replace(PROJECT_PREFIX, '').replace(SUBJECT_CODE_PREFIX, '');
  out = stripSubjectCodes(out);
  return isMastery ? `Revision · ${out}` : out;
}

/**
 * Lesson topic only (for places that already show "Lesson 01" separately):
 *   "Maths A103 · Lesson 1: Counting 1–20" -> "Counting 1–20"
 *   "Maths (A103 · Lesson 1): Clay Bead Abacus" -> "Clay Bead Abacus"
 */
export function displayLessonTopic(title: string | null | undefined): string {
  const cleaned = displayLessonTitle(title);
  const isRevision = cleaned.startsWith('Revision · ');
  const body = (isRevision ? cleaned.slice('Revision · '.length) : cleaned).replace(LESSON_LABEL_PREFIX, '');
  return isRevision ? `Revision · ${body}` : body;
}

/** Subject name without codes: "Mathematics (B103)" -> "Mathematics". */
export const displaySubjectName = (name: string | null | undefined): string => stripSubjectCodes(name);

/**
 * Short code for the single code chip ("A103", "211", "A145/A146"); empty for internal
 * pseudo-codes that mean nothing to parents (CUSTOM-1, ACTIVITY, BUFFER, ...).
 */
export function displaySubjectCode(code: string | null | undefined): string {
  const clean = String(code || '').trim();
  if (!clean || /^(custom|activity|buffer|break|meal)/i.test(clean)) return '';
  return clean.replace(/^NIOS\s+/i, '');
}

/** "2026-11-21" / ISO timestamp -> "21 Nov 2026" (en-IN). Returns the input if unparseable. */
export function formatDisplayDate(value: string | null | undefined, withTime = false): string {
  if (!value) return '';
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = isDateOnly ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime && !isDateOnly ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}
