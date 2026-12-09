import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  displayLessonTitle,
  displayLessonTopic,
  displaySubjectCode,
  displaySubjectName,
  formatDisplayDate,
  stripSubjectCodes,
} from './displayText.ts';

describe('displaySubjectName / stripSubjectCodes', () => {
  it('removes code-only groups', () => {
    assert.equal(displaySubjectName('Mathematics (A103)'), 'Mathematics');
    assert.equal(displaySubjectName('Secondary Mathematics (211)'), 'Secondary Mathematics');
    assert.equal(displaySubjectName('Economics & Business Studies (214 / 215)'), 'Economics & Business Studies');
    assert.equal(displaySubjectName('Veda, Vijnana & Sanskrit (A145/A146 · A116)'), 'Veda, Vijnana & Sanskrit');
    assert.equal(displaySubjectName('Yoga & Vocational Skills (A147 / A149)'), 'Yoga & Vocational Skills');
  });
  it('keeps words from mixed groups', () => {
    assert.equal(displaySubjectName('Environmental Studies (EVS · B102)'), 'Environmental Studies (EVS)');
  });
  it('leaves names without codes untouched', () => {
    assert.equal(displaySubjectName('Bharatiya Darshan, Painting & Home Science'), 'Bharatiya Darshan, Painting & Home Science');
    assert.equal(stripSubjectCodes('Level B (Ages 8–10)'), 'Level B (Ages 8–10)');
    assert.equal(stripSubjectCodes('Study 2–3h/day (core)'), 'Study 2–3h/day (core)');
  });
  it('cleans engine topic strings without touching numbers in words', () => {
    assert.equal(stripSubjectCodes('Numbers 1–100 & Abacus Place Value (A103)'), 'Numbers 1–100 & Abacus Place Value');
    assert.equal(stripSubjectCodes('Level A Mathematics (A103)'), 'Level A Mathematics');
  });
});

describe('displayLessonTitle / displayLessonTopic', () => {
  it('strips the repeated subject + code prefix but keeps the lesson number', () => {
    assert.equal(
      displayLessonTitle('Maths A103 · Lesson 1: Pre-Number Concepts, Grouping & Counting 1–20'),
      'Lesson 1: Pre-Number Concepts, Grouping & Counting 1–20'
    );
    assert.equal(displayLessonTitle('Hindi (B101) · Lesson 2/4: Reading Practice'), 'Lesson 2/4: Reading Practice');
  });
  it('strips project prefixes', () => {
    assert.equal(
      displayLessonTopic('Maths (A103 · Lesson 1): Clay Bead Abacus & Tens-Ones Matchstick Bundles'),
      'Clay Bead Abacus & Tens-Ones Matchstick Bundles'
    );
  });
  it('returns only the topic when asked', () => {
    assert.equal(displayLessonTopic('Maths A103 · Lesson 12: Money & Time'), 'Money & Time');
    assert.equal(displayLessonTopic('Lesson 4–5: Plants & Animals Around Us'), 'Plants & Animals Around Us');
  });
  it('handles mastery revision titles', () => {
    assert.equal(
      displayLessonTitle('[Mastery Revision] Maths A103 · Lesson 3: Place Value — Past-Paper & TMA Drill'),
      'Revision · Lesson 3: Place Value — Past-Paper & TMA Drill'
    );
  });
  it('leaves plain titles alone', () => {
    assert.equal(displayLessonTitle('Weekend Pottery Workshop'), 'Weekend Pottery Workshop');
  });
});

describe('displaySubjectCode / formatDisplayDate', () => {
  it('hides internal pseudo codes', () => {
    assert.equal(displaySubjectCode('A103'), 'A103');
    assert.equal(displaySubjectCode('NIOS 211'), '211');
    assert.equal(displaySubjectCode('CUSTOM-1'), '');
    assert.equal(displaySubjectCode('ACTIVITY'), '');
  });
  it('formats dates for India', () => {
    assert.equal(formatDisplayDate('2026-11-21'), '21 Nov 2026');
    assert.equal(formatDisplayDate('not-a-date'), 'not-a-date');
    assert.equal(formatDisplayDate(''), '');
  });
});
