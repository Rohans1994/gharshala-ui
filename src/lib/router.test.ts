import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildPath, buildTitle, parsePath, resolveScreen, type RouteContext } from './router.ts';

const signedOut: RouteContext = {
  isParentLoggedIn: false,
  isTutorLoggedIn: false,
  isActivityProviderLoggedIn: false,
  isAdminLoggedIn: false,
  hasResults: false,
};

describe('parsePath', () => {
  it('maps public pages', () => {
    assert.equal(parsePath('/').screen, 'landing');
    assert.equal(parsePath('/faqs').screen, 'faqs');
    assert.equal(parsePath('/nios-centres').screen, 'nios-centers');
    assert.equal(parsePath('/readiness-check').screen, 'quiz');
    assert.equal(parsePath('/tutor/login').screen, 'tutor-auth');
  });

  it('tolerates trailing slashes and case', () => {
    assert.equal(parsePath('/FAQs/').screen, 'faqs');
    assert.equal(parsePath('//which-board//').screen, 'which-board');
  });

  it('maps dashboard tabs', () => {
    assert.deepEqual(parsePath('/dashboard'), { screen: 'dashboard', dashboardTab: 'timetable', known: true });
    assert.equal(parsePath('/dashboard/activities').dashboardTab, 'activities');
    assert.equal(parsePath('/dashboard/unknown-tab').known, false);
  });

  it('maps both parent account paths to the same screen', () => {
    assert.equal(parsePath('/parent/login').screen, 'auth');
    assert.equal(parsePath('/parent/account').screen, 'auth');
  });

  it('falls back to landing for unknown paths', () => {
    assert.deepEqual(parsePath('/does-not-exist'), { screen: 'landing', dashboardTab: 'timetable', known: false });
  });
});

describe('buildPath / buildTitle', () => {
  it('round-trips every screen', () => {
    for (const path of ['/', '/faqs', '/curriculum-map', '/readiness-check/results', '/admin/dashboard', '/dashboard/tutors']) {
      assert.equal(buildPath(parsePath(path), { isParentLoggedIn: false }), path);
    }
  });

  it('uses /parent/account when the parent is signed in', () => {
    assert.equal(buildPath({ screen: 'auth', dashboardTab: 'timetable' }, { isParentLoggedIn: true }), '/parent/account');
    assert.equal(buildPath({ screen: 'auth', dashboardTab: 'timetable' }, { isParentLoggedIn: false }), '/parent/login');
  });

  it('builds readable titles', () => {
    assert.equal(buildTitle({ screen: 'faqs', dashboardTab: 'timetable' }, { isParentLoggedIn: false }), 'FAQs · GharShalaHub');
    assert.equal(
      buildTitle({ screen: 'dashboard', dashboardTab: 'activities' }, { isParentLoggedIn: true }),
      'Activities · Family Dashboard · GharShalaHub'
    );
  });
});

describe('resolveScreen (login guards)', () => {
  it('sends signed-out visitors of protected pages to the right login', () => {
    assert.equal(resolveScreen('dashboard', signedOut), 'auth');
    assert.equal(resolveScreen('children', signedOut), 'auth');
    assert.equal(resolveScreen('tutor-dashboard', signedOut), 'tutor-auth');
    assert.equal(resolveScreen('activity-account', signedOut), 'activity-auth');
    assert.equal(resolveScreen('admin-dashboard', signedOut), 'admin-auth');
  });

  it('keeps public pages for signed-out visitors', () => {
    assert.equal(resolveScreen('faqs', signedOut), 'faqs');
    assert.equal(resolveScreen('results', signedOut), 'quiz'); // no result yet
    assert.equal(resolveScreen('results', { ...signedOut, hasResults: true }), 'results');
  });

  it('maps pages a signed-in role cannot see to its home', () => {
    const parent = { ...signedOut, isParentLoggedIn: true };
    assert.equal(resolveScreen('faqs', parent), 'dashboard');
    assert.equal(resolveScreen('auth', parent), 'auth');
    const tutor = { ...signedOut, isTutorLoggedIn: true };
    assert.equal(resolveScreen('landing', tutor), 'tutor-dashboard');
    assert.equal(resolveScreen('tutor-account', tutor), 'tutor-account');
    assert.equal(resolveScreen('faqs', { ...signedOut, isAdminLoggedIn: true }), 'admin-dashboard');
  });
});
