/**
 * Lightweight URL router for GharShala (History API, no dependency).
 *
 * The URL is the source of truth for which screen is shown:
 *   - every screen has a real path (deep-linkable, shareable, reload-safe),
 *   - navigating pushes a history entry so browser Back / Forward work,
 *   - redirects (login guards, onboarding steps) replace the entry instead of adding one,
 *   - the family dashboard's tabs are part of the path (`/dashboard/activities`).
 *
 * `useAppRouter()` exposes a `setScreen` that is call-compatible with the previous
 * `useState<AppScreen>` setter, so existing navigation code keeps working unchanged.
 *
 * Hosting note: the production web server must serve `index.html` for unknown paths
 * (SPA fallback). Vite's dev server and `vite preview` already do this.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export type AppScreen =
  | 'landing'
  | 'why-homeschooling'
  | 'which-board'
  | 'homeschooling-challenges'
  | 'curriculum-map'
  | 'nios-centers'
  | 'faqs'
  | 'auth'
  | 'tutor-auth'
  | 'tutor-dashboard'
  | 'tutor-account'
  | 'activity-auth'
  | 'activity-dashboard'
  | 'activity-account'
  | 'admin-auth'
  | 'admin-dashboard'
  | 'consent'
  | 'children'
  | 'quiz'
  | 'results'
  | 'dashboard';

/** Family dashboard tabs (kept in sync with `DashboardTab` in FamilyDashboard.tsx). */
export const DASHBOARD_TABS = [
  'timetable',
  'tests',
  'courses',
  'community',
  'exchange',
  'workshops',
  'activities',
  'tutors',
  'progress',
] as const;
export type DashboardTabSlug = (typeof DASHBOARD_TABS)[number];
export const DEFAULT_DASHBOARD_TAB: DashboardTabSlug = 'timetable';

interface ScreenRoute {
  path: string;
  title: string;
}

const SCREEN_ROUTES: Record<AppScreen, ScreenRoute> = {
  landing: { path: '/', title: 'NIOS Homeschooling for Working Parents' },
  'why-homeschooling': { path: '/why-homeschooling', title: 'Why Homeschooling' },
  'which-board': { path: '/which-board', title: 'Which Board' },
  'homeschooling-challenges': { path: '/homeschooling-challenges', title: 'Homeschooling Challenges' },
  'curriculum-map': { path: '/curriculum-map', title: 'NIOS Curriculum Map' },
  'nios-centers': { path: '/nios-centres', title: 'NIOS Study Centres' },
  faqs: { path: '/faqs', title: 'FAQs' },
  quiz: { path: '/readiness-check', title: '10-Question Readiness Check' },
  results: { path: '/readiness-check/results', title: 'Readiness Report' },
  auth: { path: '/parent/login', title: 'Parent Login' },
  consent: { path: '/parent/consent', title: 'Parental Consent' },
  children: { path: '/parent/children', title: 'Child Profiles' },
  dashboard: { path: '/dashboard', title: 'Family Dashboard' },
  'tutor-auth': { path: '/tutor/login', title: 'Tutor Login' },
  'tutor-dashboard': { path: '/tutor/dashboard', title: 'Tutor Dashboard' },
  'tutor-account': { path: '/tutor/account', title: 'Tutor Account' },
  'activity-auth': { path: '/activity-provider/login', title: 'Activity Provider Login' },
  'activity-dashboard': { path: '/activity-provider/dashboard', title: 'Provider Dashboard' },
  'activity-account': { path: '/activity-provider/account', title: 'Provider Account' },
  'admin-auth': { path: '/admin/login', title: 'Admin Login' },
  'admin-dashboard': { path: '/admin/dashboard', title: 'Admin Console' },
};

/** Signed-in parents see their account page at `/parent/account` (same screen as login). */
const PARENT_ACCOUNT_PATH = '/parent/account';

const DASHBOARD_TAB_TITLES: Record<DashboardTabSlug, string> = {
  timetable: 'Weekly Timetable',
  tests: 'Lesson Tests',
  courses: 'Courses',
  community: 'Community',
  exchange: 'Exchange',
  workshops: 'Workshops',
  activities: 'Activities',
  tutors: 'Tutors',
  progress: 'Progress',
};

export interface RouteState {
  screen: AppScreen;
  dashboardTab: DashboardTabSlug;
}

export interface RouteContext {
  isParentLoggedIn: boolean;
  isTutorLoggedIn: boolean;
  isActivityProviderLoggedIn: boolean;
  isAdminLoggedIn: boolean;
  /** The active child has a readiness result (the results page has something to show). */
  hasResults: boolean;
}

const normalizePath = (pathname: string) => {
  const clean = pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  return clean === '' ? '/' : clean.toLowerCase();
};

const isDashboardTab = (value: string): value is DashboardTabSlug =>
  (DASHBOARD_TABS as readonly string[]).includes(value);

/** Maps a URL path to a route; unknown paths fall back to the landing page. */
export function parsePath(pathname: string): RouteState & { known: boolean } {
  const path = normalizePath(pathname);
  if (path === PARENT_ACCOUNT_PATH) {
    return { screen: 'auth', dashboardTab: DEFAULT_DASHBOARD_TAB, known: true };
  }
  if (path === '/dashboard' || path.startsWith('/dashboard/')) {
    const tab = path.split('/')[2] ?? '';
    if (!tab) return { screen: 'dashboard', dashboardTab: DEFAULT_DASHBOARD_TAB, known: true };
    if (isDashboardTab(tab)) return { screen: 'dashboard', dashboardTab: tab, known: true };
    return { screen: 'dashboard', dashboardTab: DEFAULT_DASHBOARD_TAB, known: false };
  }
  for (const [screen, route] of Object.entries(SCREEN_ROUTES) as [AppScreen, ScreenRoute][]) {
    if (route.path === path) return { screen, dashboardTab: DEFAULT_DASHBOARD_TAB, known: true };
  }
  return { screen: 'landing', dashboardTab: DEFAULT_DASHBOARD_TAB, known: false };
}

export function buildPath(route: RouteState, ctx: Pick<RouteContext, 'isParentLoggedIn'>): string {
  if (route.screen === 'auth' && ctx.isParentLoggedIn) return PARENT_ACCOUNT_PATH;
  if (route.screen === 'dashboard') {
    return route.dashboardTab === DEFAULT_DASHBOARD_TAB ? '/dashboard' : `/dashboard/${route.dashboardTab}`;
  }
  return SCREEN_ROUTES[route.screen].path;
}

export function buildTitle(route: RouteState, ctx: Pick<RouteContext, 'isParentLoggedIn'>): string {
  let page = SCREEN_ROUTES[route.screen].title;
  if (route.screen === 'auth' && ctx.isParentLoggedIn) page = 'Parent Account';
  if (route.screen === 'dashboard') page = `${DASHBOARD_TAB_TITLES[route.dashboardTab]} · Family Dashboard`;
  return route.screen === 'landing' ? `GharShalaHub — ${page}` : `${page} · GharShalaHub`;
}

const PARENT_SCREENS: ReadonlySet<AppScreen> = new Set(['auth', 'consent', 'children', 'dashboard']);
const PUBLIC_SCREENS: ReadonlySet<AppScreen> = new Set([
  'landing',
  'why-homeschooling',
  'which-board',
  'homeschooling-challenges',
  'curriculum-map',
  'nios-centers',
  'faqs',
  'quiz',
  'results',
  'auth',
  'tutor-auth',
  'activity-auth',
  'admin-auth',
]);

/**
 * Returns the screen that is actually rendered for `requested` given who is signed in
 * (mirrors the rendering rules in App.tsx). When it differs, the URL is corrected.
 */
export function resolveScreen(requested: AppScreen, ctx: RouteContext): AppScreen {
  if (ctx.isAdminLoggedIn) return 'admin-dashboard';
  if (ctx.isTutorLoggedIn) return requested === 'tutor-account' ? 'tutor-account' : 'tutor-dashboard';
  if (ctx.isActivityProviderLoggedIn) {
    return requested === 'activity-account' ? 'activity-account' : 'activity-dashboard';
  }
  if (ctx.isParentLoggedIn) return PARENT_SCREENS.has(requested) ? requested : 'dashboard';

  // Signed out: protected screens go to the matching login page.
  if (PUBLIC_SCREENS.has(requested)) {
    return requested === 'results' && !ctx.hasResults ? 'quiz' : requested;
  }
  if (requested === 'tutor-dashboard' || requested === 'tutor-account') return 'tutor-auth';
  if (requested === 'activity-dashboard' || requested === 'activity-account') return 'activity-auth';
  if (requested === 'admin-dashboard') return 'admin-auth';
  return 'auth'; // dashboard, consent, children
}

type ScreenUpdate = AppScreen | ((current: AppScreen) => AppScreen);
export interface NavigateOptions {
  /** Replace the current history entry instead of pushing a new one (redirects). */
  replace?: boolean;
}

const isStandaloneTestWindow = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('testWindow') === '1';

/**
 * URL-backed navigation state. `ctx` drives the parent account path (`/parent/login` vs
 * `/parent/account`) and the guard that keeps the URL in sync with what is rendered.
 */
export function useAppRouter(ctx: RouteContext, options: { enabled: boolean }) {
  const [route, setRoute] = useState<RouteState>(() => parsePath(window.location.pathname));
  const routeRef = useRef(route);
  routeRef.current = route;
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  const commit = useCallback((next: RouteState, navOptions: NavigateOptions = {}) => {
    const prev = routeRef.current;
    routeRef.current = next;
    setRoute(next);
    if (isStandaloneTestWindow()) return;
    const path = buildPath(next, ctxRef.current);
    const samePath = normalizePath(window.location.pathname) === path;
    if (navOptions.replace || samePath) {
      window.history.replaceState(null, '', path + (samePath ? window.location.search + window.location.hash : ''));
    } else if (prev.screen !== next.screen || prev.dashboardTab !== next.dashboardTab) {
      window.history.pushState(null, '', path);
    }
  }, []);

  /** Drop-in replacement for the previous `setScreen` state setter. */
  const setScreen = useCallback(
    (update: ScreenUpdate, navOptions?: NavigateOptions) => {
      const current = routeRef.current;
      const screen = typeof update === 'function' ? update(current.screen) : update;
      commit(
        {
          screen,
          // Opening the dashboard from elsewhere starts on the default tab.
          dashboardTab: screen === 'dashboard' && current.screen === 'dashboard' ? current.dashboardTab : DEFAULT_DASHBOARD_TAB,
        },
        navOptions
      );
    },
    [commit]
  );

  const setDashboardTab = useCallback(
    (tab: DashboardTabSlug) => commit({ screen: 'dashboard', dashboardTab: tab }),
    [commit]
  );

  // Browser Back / Forward.
  useEffect(() => {
    const onPopState = () => {
      const next = parsePath(window.location.pathname);
      routeRef.current = next;
      setRoute(next);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep the URL (and tab title) consistent with what is actually rendered.
  useEffect(() => {
    if (!options.enabled || isStandaloneTestWindow()) return;
    const resolved = resolveScreen(route.screen, ctx);
    if (resolved !== route.screen) {
      commit({ screen: resolved, dashboardTab: DEFAULT_DASHBOARD_TAB }, { replace: true });
      return;
    }
    const canonical = buildPath(route, ctx);
    if (normalizePath(window.location.pathname) !== canonical) {
      window.history.replaceState(null, '', canonical + window.location.search + window.location.hash);
    }
    document.title = buildTitle(route, ctx);
  }, [
    options.enabled,
    route,
    commit,
    ctx.isParentLoggedIn,
    ctx.isTutorLoggedIn,
    ctx.isActivityProviderLoggedIn,
    ctx.isAdminLoggedIn,
    ctx.hasResults,
  ]);

  return { screen: route.screen, dashboardTab: route.dashboardTab, setScreen, setDashboardTab };
}
