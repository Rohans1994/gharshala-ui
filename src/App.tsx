/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import {
  TRANSLATIONS,
  SupportedLocale,
} from './i18n/translations.ts';
import {
  FamilyProfile,
  ParentalConsentRecord,
  ChildProfile,
  StoredAssessment,
  TutorAccountSession,
  ActivityProviderSession,
  AdminSession,
  loadInitialFamilySession,
  fetchOrEnsureChildAssessment,
  saveQuizAndGenerateReport,
  signOutParent,
  signOutTutorAccount,
  signOutActivityProviderAccount,
  signOutAdminSession,
  onAuthExpired,
} from './lib/api/index.ts';
import { QuizInput } from './engine/timetableEngine.ts';
import { LandingPage } from './components/LandingPage.tsx';
import { ComingSoonPage } from './components/ComingSoonPage.tsx';
import { isComingSoonActive, launchConfig } from './lib/launch.ts';
import { WhyHomeschoolingPage } from './components/WhyHomeschoolingPage.tsx';
import { HomeschoolingChallengesPage } from './components/HomeschoolingChallengesPage.tsx';
import { CurriculumMapPage } from './components/CurriculumMapPage.tsx';
import { StandaloneLessonTestWindow } from './components/StandaloneLessonTestWindow.tsx';
import { RetestMode } from './engine/lessonTestEngine.ts';
import { FaqPage } from './components/FaqPage.tsx';
import { WhichBoardPage } from './components/WhichBoardPage.tsx';
import { NiosCentersPage } from './components/NiosCentersPage.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { ParentalConsentScreen } from './components/ParentalConsentScreen.tsx';
import { ChildProfileSetup } from './components/ChildProfileSetup.tsx';
import { OnboardingQuiz } from './components/OnboardingQuiz.tsx';
import { ResultPage } from './components/ResultPage.tsx';
import { FamilyDashboard } from './components/FamilyDashboard.tsx';
import { TutorAuthScreen } from './components/TutorAuthScreen.tsx';
import { TutorAccountScreen } from './components/TutorAccountScreen.tsx';
import { TutorDashboard } from './components/TutorDashboard.tsx';
import { ActivityProviderAuthScreen } from './components/ActivityProviderAuthScreen.tsx';
import { ActivityProviderAccountScreen } from './components/ActivityProviderAccountScreen.tsx';
import { ActivityProviderDashboard } from './components/ActivityProviderDashboard.tsx';
import { AdminAuthScreen } from './components/AdminAuthScreen.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { GharShalaLogo } from './components/GharShalaLogo.tsx';
import { useAppRouter, type AppScreen } from './lib/router.ts';
import { useThemedReveal } from './lib/useThemedReveal.ts';
import './landing-clay.css';

/** Public pages that use the aqua theme (the landing page applies it itself). */
const AQUA_PUBLIC_SCREENS: ReadonlySet<AppScreen> = new Set<AppScreen>([
  'why-homeschooling',
  'which-board',
  'homeschooling-challenges',
  'curriculum-map',
  'nios-centers',
  'faqs',
  'quiz',
  'results',
]);
import {
  SiteHeader,
  type SiteHeaderAction,
  type SiteNavItem,
} from './components/SiteHeader.tsx';

export type { AppScreen } from './lib/router.ts';

export type ColorPaletteId = 'kids-academy' | 'nalanda' | 'deccan' | 'malabar';

/** Default palette applied to <html data-palette>; the palette switcher has been removed from the UI. */
const DEFAULT_PALETTE: ColorPaletteId = 'kids-academy';

/**
 * UI skin for the whole app (public pages, parent, tutor, activity provider and admin).
 * 'clay' = claymorphism (src/styles/clay.css); 'flat' = the original look.
 */
const UI_STYLE: 'flat' | 'clay' = 'clay';

export default function App() {
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [isParentLoggedIn, setIsParentLoggedIn] = useState<boolean>(false);
  const [tutorSession, setTutorSession] = useState<TutorAccountSession | null>(
    null
  );
  const [activityProviderSession, setActivityProviderSession] =
    useState<ActivityProviderSession | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [family, setFamily] = useState<FamilyProfile | null>(null);
  const [consent, setConsent] = useState<ParentalConsentRecord | null>(null);
  const [childrenList, setChildrenList] = useState<ChildProfile[]>([]);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);
  const [assessments, setAssessments] = useState<Record<string, StoredAssessment>>({});
  const [highlightedFaqId, setHighlightedFaqId] = useState<string | null>(null);
  const [recalibrateModalMode, setRecalibrateModalMode] = useState<
    'quiz' | 'results' | null
  >(null);
  const [booting, setBooting] = useState(true);

  const isTutorLoggedIn = Boolean(tutorSession);
  const isActivityProviderLoggedIn = Boolean(activityProviderSession);
  const isAdminLoggedIn = Boolean(adminSession);
  const t = TRANSLATIONS[locale];

  const activeChild: ChildProfile | null =
    childrenList.find((c) => c.id === activeChildId && c.name && c.name.trim() !== '') ||
    childrenList.find((c) => c.name && c.name.trim() !== '') ||
    childrenList.find((c) => c.id === activeChildId) ||
    childrenList[0] ||
    null;

  // URL-backed navigation: every screen (and family dashboard tab) has a real path.
  const { screen, setScreen, dashboardTab, setDashboardTab } = useAppRouter(
    {
      isParentLoggedIn,
      isTutorLoggedIn,
      isActivityProviderLoggedIn,
      isAdminLoggedIn,
      hasResults: Boolean(activeChild && assessments[activeChild.id]),
    },
    { enabled: !booting }
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-palette', DEFAULT_PALETTE);
    document.documentElement.setAttribute('data-ui', UI_STYLE);
  }, []);

  useEffect(() => {
    if (!recalibrateModalMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRecalibrateModalMode(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [recalibrateModalMode]);

  useEffect(() => {
    let mounted = true;
    loadInitialFamilySession().then((session) => {
      if (!mounted) return;
      setIsParentLoggedIn(session.isLoggedIn);
      setFamily(session.family);
      setConsent(session.consent);
      setChildrenList(session.children);
      setAssessments(session.assessments);
      if (session.children.length > 0) {
        const firstNamed =
          session.children.find((c) => c.name && c.name.trim() !== '') ||
          session.children[0];
        setActiveChildId(firstNamed.id);
      }
      if (session.isLoggedIn) {
        const hasNamedChild = session.children.some(
          (c) => c.name && c.name.trim() !== ''
        );
        // Onboarding steps take priority; otherwise keep the deep-linked URL
        // (the router maps pages a signed-in parent can't see to the dashboard).
        if (!session.consent) {
          setScreen('consent', { replace: true });
        } else if (!hasNamedChild) {
          setScreen('children', { replace: true });
        }
      }
      setBooting(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // When the backend rejects the parent's token (expired / blocked), drop back to the logged-out view.
  useEffect(() => {
    return onAuthExpired((role) => {
      if (role !== 'parent') return;
      setRecalibrateModalMode(null);
      setIsParentLoggedIn(false);
      loadInitialFamilySession().then((session) => {
        setFamily(session.family);
        setConsent(session.consent);
        setChildrenList(session.children);
        setAssessments(session.assessments);
        setActiveChildId(session.children[0]?.id ?? null);
        setScreen(
          (current) =>
            current === 'dashboard' || current === 'consent' || current === 'children' ? 'auth' : current,
          { replace: true }
        );
      });
    });
  }, []);

  // Whenever a logged-in parent selects a child (or logs in), ensure that child's timetable is fetched/ready
  useEffect(() => {
    if (!isParentLoggedIn || !family || !activeChild) return;
    if (!activeChild.name || !activeChild.name.trim()) return;
    const currentAssm = assessments[activeChild.id];
    const hasValidTimetable =
      currentAssm &&
      Array.isArray(currentAssm.evaluation?.weeklyTimetable) &&
      currentAssm.evaluation.weeklyTimetable.length >= 10;

    if (!hasValidTimetable) {
      let cancelled = false;
      fetchOrEnsureChildAssessment(family, activeChild).then((loaded) => {
        if (!cancelled && loaded) {
          setAssessments((prev) => ({
            ...prev,
            [activeChild.id]: loaded,
          }));
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [isParentLoggedIn, family, activeChild?.id, activeChild?.name]);

  const handleStartFlow = () => {
    setScreen('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthenticated = async (authenticatedFamily: FamilyProfile) => {
    setTutorSession(null);
    setActivityProviderSession(null);
    setFamily(authenticatedFamily);
    setIsParentLoggedIn(true);
    const syncedSession = await loadInitialFamilySession();
    if (syncedSession.family) {
      setFamily(syncedSession.family);
    }
    setAssessments(syncedSession.assessments);
    setConsent(syncedSession.consent);
    setChildrenList(syncedSession.children);
    const firstNamed =
      syncedSession.children.find((c) => c.name && c.name.trim() !== '') ||
      syncedSession.children[0];
    setActiveChildId(firstNamed?.id ?? null);
    if (!syncedSession.consent) {
      setScreen('consent');
    } else if (!syncedSession.children.some((c) => c.name && c.name.trim() !== '')) {
      setScreen('children');
    } else {
      setScreen('dashboard');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConsentRecorded = async (recordedConsent: ParentalConsentRecord) => {
    setConsent(recordedConsent);
    // Recording consent may have synced the pre-sign-up quiz draft as a kid; reload from the backend.
    const syncedSession = await loadInitialFamilySession();
    const namedKids = syncedSession.isLoggedIn
      ? syncedSession.children.filter((c) => c.name && c.name.trim() !== '')
      : childrenList.filter((c) => c.name && c.name.trim() !== '');
    if (syncedSession.isLoggedIn) {
      if (syncedSession.family) setFamily(syncedSession.family);
      setChildrenList(syncedSession.children);
      setAssessments(syncedSession.assessments);
      if (namedKids.length > 0) setActiveChildId(namedKids[0].id);
    }
    if (namedKids.length === 0) {
      setScreen('children');
    } else {
      setScreen('dashboard');
    }
  };

  const handleChildAdded = (newChild: ChildProfile) => {
    const updated = [
      ...childrenList.filter((c) => c.name && c.name.trim() !== ''),
      newChild,
    ];
    setChildrenList(updated);
    setActiveChildId(newChild.id);
    if (family) {
      fetchOrEnsureChildAssessment(family, newChild).then((loaded) => {
        if (loaded) {
          setAssessments((prev) => ({
            ...prev,
            [newChild.id]: loaded,
          }));
        }
      });
    }
  };

  const handleSelectChildForQuiz = (child: ChildProfile) => {
    if (!consent) {
      setScreen('consent');
      return;
    }
    setActiveChildId(child.id);
    if (isParentLoggedIn) {
      setScreen('dashboard');
      setRecalibrateModalMode('quiz');
    } else {
      setScreen('quiz');
    }
  };

  const handleQuizComplete = async (quizInput: QuizInput) => {
    if (!family || !activeChild) return;
    const resolvedChildName =
      quizInput.childName?.trim() ||
      (activeChild.name && activeChild.name !== 'Aarav Deshmukh'
        ? activeChild.name.trim()
        : '') ||
      'Your Kid';
    const updatedChild: ChildProfile = {
      ...activeChild,
      name: resolvedChildName,
      dateOfBirth: quizInput.childDateOfBirth || activeChild.dateOfBirth,
      currentClassLevel: quizInput.childClassLevel || activeChild.currentClassLevel,
    };
    const res = await saveQuizAndGenerateReport(family, updatedChild, quizInput);
    if (res.error && !res.assessment) {
      window.alert(res.error);
      return;
    }
    if (res.assessment) {
      const finalChildId = res.assessment.childId || updatedChild.id;
      const finalChild: ChildProfile = {
        ...updatedChild,
        id: finalChildId,
      };
      setChildrenList((prev) => {
        const exists = prev.some((c) => c.id === activeChild.id || c.id === finalChildId);
        const nextList = exists
          ? prev.map((c) =>
              c.id === activeChild.id || c.id === finalChildId ? finalChild : c
            )
          : [...prev, finalChild];
        return nextList.filter((c) => c.name && c.name.trim() !== '');
      });
      setActiveChildId(finalChildId);
      setAssessments((prev) => ({
        ...prev,
        [activeChild.id]: res.assessment!,
        [updatedChild.id]: res.assessment!,
        [finalChildId]: res.assessment!,
      }));
      if (isParentLoggedIn) {
        setScreen('dashboard');
        setRecalibrateModalMode('results');
      } else {
        setScreen('results');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handleJumpToFaq = (faqId: string) => {
    if (isParentLoggedIn) {
      setRecalibrateModalMode(null);
      setScreen('dashboard');
      return;
    }
    setHighlightedFaqId(faqId);
    setScreen('faqs');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    setRecalibrateModalMode(null);
    await signOutParent();
    setIsParentLoggedIn(false);
    const freshSession = await loadInitialFamilySession();
    setFamily(freshSession.family);
    setConsent(freshSession.consent);
    setChildrenList(freshSession.children);
    setAssessments(freshSession.assessments);
    if (freshSession.children.length > 0) {
      setActiveChildId(freshSession.children[0].id);
    }
    setScreen('auth');
  };

  const handleTutorAuthenticated = (
    session: TutorAccountSession,
    isNewSignup: boolean
  ) => {
    setIsParentLoggedIn(false);
    setActivityProviderSession(null);
    setRecalibrateModalMode(null);
    setTutorSession(session);
    setScreen(
      isNewSignup || !session.profileCompleted
        ? 'tutor-account'
        : 'tutor-dashboard'
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTutorSignOut = async () => {
    await signOutTutorAccount(tutorSession);
    setTutorSession(null);
    setScreen('tutor-auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleActivityProviderAuthenticated = (
    session: ActivityProviderSession,
    isNewSignup: boolean
  ) => {
    setIsParentLoggedIn(false);
    setTutorSession(null);
    setRecalibrateModalMode(null);
    setActivityProviderSession(session);
    setScreen(
      isNewSignup || !session.profileCompleted
        ? 'activity-account'
        : 'activity-dashboard'
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleActivityProviderSignOut = async () => {
    await signOutActivityProviderAccount(activityProviderSession);
    setActivityProviderSession(null);
    setScreen('activity-auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdminAuthenticated = (session: AdminSession) => {
    setIsParentLoggedIn(false);
    setTutorSession(null);
    setActivityProviderSession(null);
    setRecalibrateModalMode(null);
    setAdminSession(session);
    setScreen('admin-dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdminSignOut = async () => {
    await signOutAdminSession(adminSession);
    setAdminSession(null);
    setScreen('admin-auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Aqua theme on public pages (not sign-in, account or dashboard screens).
  // Kept above the early returns below so the hook runs on every render.
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const isAquaPublicScreen =
    !(isAdminLoggedIn || isActivityProviderLoggedIn || isTutorLoggedIn || isParentLoggedIn) &&
    AQUA_PUBLIC_SCREENS.has(screen);
  useThemedReveal(viewportRef, isAquaPublicScreen && !booting, booting ? 'booting' : screen, {
    tint: screen !== 'quiz',
  });

  if (booting) {
    return (
      <div className="gs-clay min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-6">
        <p className="text-sm font-medium text-[var(--text-main)]">
          Loading GharShalaHub workspace...
        </p>
      </div>
    );
  }

  // If opened as a standalone test examination window (?testWindow=1&testId=...)
  const urlSearch =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : null;
  const isStandaloneTestWindow = urlSearch?.get('testWindow') === '1';
  const standaloneTestId = urlSearch?.get('testId') || '';

  if (isStandaloneTestWindow && standaloneTestId) {
    const paramKidId =
      urlSearch?.get('kidId') || activeChild?.id || 'child-primary-01';
    const paramKidName =
      urlSearch?.get('kidName') || activeChild?.name || 'Your Child';
    const paramParentId = urlSearch?.get('parentId') || family?.userId || undefined;
    const rawMode = urlSearch?.get('mode');
    const paramRetestMode: RetestMode =
      rawMode === 'same_set' || rawMode === 'new_set' ? rawMode : 'initial';
    const paramDuration = Number(urlSearch?.get('duration') || '0') || undefined;

    return (
      <div className="gs-clay min-h-screen">
        <StandaloneLessonTestWindow
          testId={standaloneTestId}
          kidId={paramKidId}
          kidName={paramKidName}
          parentId={paramParentId}
          retestMode={paramRetestMode}
          overrideDurationMinutes={paramDuration}
        />
      </div>
    );
  }

  // Until launch, signed-out visitors to the home page see the Coming soon page (waitlist).
  const signedInAnyRole =
    isParentLoggedIn || isTutorLoggedIn || isActivityProviderLoggedIn || isAdminLoggedIn;
  if (
    screen === 'landing' &&
    !signedInAnyRole &&
    isComingSoonActive(new Date(), launchConfig.launchAt, launchConfig.mode)
  ) {
    return <ComingSoonPage onSignIn={() => setScreen('auth')} />;
  }

  // ---- Header navigation (per signed-in role) --------------------------------
  const navTo = (target: AppScreen, before?: () => void): SiteNavItem['onSelect'] => () => {
    before?.();
    setScreen(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const navItem = (id: AppScreen, label: string, before?: () => void): SiteNavItem => ({
    id,
    label,
    isActive: screen === id,
    onSelect: navTo(id, before),
  });
  const closeRecalibrate = () => setRecalibrateModalMode(null);

  const isAnyPortalLoggedIn =
    isAdminLoggedIn || isActivityProviderLoggedIn || isTutorLoggedIn || isParentLoggedIn;

  const headerNavItems: SiteNavItem[] = isAdminLoggedIn
    ? [{ ...navItem('admin-dashboard', 'Admin Console'), isActive: true }]
    : isActivityProviderLoggedIn
      ? [
          navItem('activity-dashboard', 'Provider Dashboard'),
          navItem('activity-account', 'Provider Account'),
        ]
      : isTutorLoggedIn
        ? [navItem('tutor-dashboard', 'Tutor Dashboard'), navItem('tutor-account', 'Tutor Account')]
        : isParentLoggedIn
          ? [
              navItem('dashboard', t.nav.dashboard, closeRecalibrate),
              navItem('auth', 'Parent Account', closeRecalibrate),
            ]
          : [
              navItem('why-homeschooling', 'Why Homeschooling'),
              navItem('which-board', 'Which Board'),
              navItem('homeschooling-challenges', 'Homeschooling Challenges'),
              navItem('curriculum-map', 'Curriculum Map'),
              navItem('nios-centers', 'NIOS'),
              navItem('faqs', 'FAQs'),
              navItem('quiz', '10-Q Quiz'),
            ];

  const headerSignInItems: SiteNavItem[] = isAnyPortalLoggedIn
    ? []
    : [
        navItem('auth', 'Parent Login'),
        navItem('tutor-auth', 'Tutor Portal'),
        navItem('activity-auth', 'Activity Portal'),
      ];

  const headerAction: SiteHeaderAction = isAdminLoggedIn
    ? { label: t.nav.signOut, onSelect: handleAdminSignOut, variant: 'signout' }
    : isActivityProviderLoggedIn
      ? { label: t.nav.signOut, onSelect: handleActivityProviderSignOut, variant: 'signout' }
      : isTutorLoggedIn
        ? { label: t.nav.signOut, onSelect: handleTutorSignOut, variant: 'signout' }
        : isParentLoggedIn
          ? { label: t.nav.signOut, onSelect: handleSignOut, variant: 'signout' }
          : { label: t.nav.ctaCheck, onSelect: () => setScreen('quiz'), variant: 'primary' };

  return (
    <div className="gs-clay min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-main)]">
      {/* Responsive top bar: logo + wordmark, navigation (hamburger on small screens), primary action */}
      <SiteHeader
        brandName={t.brandName}
        onBrandClick={() =>
          setScreen(
            isAdminLoggedIn
              ? 'admin-dashboard'
              : isActivityProviderLoggedIn
                ? 'activity-dashboard'
                : isTutorLoggedIn
                  ? 'tutor-dashboard'
                  : isParentLoggedIn
                    ? 'dashboard'
                    : 'landing'
          )
        }
        navItems={headerNavItems}
        signInItems={headerSignInItems}
        action={headerAction}
        inlineFrom={isAnyPortalLoggedIn ? 'md' : 'xl'}
      />

      {/* Active Screen Viewport */}
      <div ref={viewportRef} className={`flex-1 ${isAquaPublicScreen ? 'gs-landing-page' : ''}`}>
        {isAdminLoggedIn && adminSession && (
          <AdminDashboard session={adminSession} onSignOut={handleAdminSignOut} />
        )}

        {!isParentLoggedIn &&
          !isTutorLoggedIn &&
          !isActivityProviderLoggedIn &&
          !isAdminLoggedIn &&
          screen === 'admin-auth' && (
            <AdminAuthScreen
              onSuccess={handleAdminAuthenticated}
              onBack={() => {
                setScreen('landing');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

        {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'landing' && (
          <LandingPage
            t={t}
            onStartCheck={handleStartFlow}
            onOpenWhyHomeschooling={() => {
              setScreen('why-homeschooling');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenChallenges={() => {
              setScreen('homeschooling-challenges');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenCurriculumMap={() => {
              setScreen('curriculum-map');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenFaqPage={() => {
              setScreen('faqs');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            highlightedFaqId={highlightedFaqId}
          />
        )}

        {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'why-homeschooling' && (
          <WhyHomeschoolingPage
            onStartCheck={handleStartFlow}
            onOpenChallenges={() => {
              setScreen('homeschooling-challenges');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToLanding={() => {
              setScreen('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'which-board' && (
          <WhichBoardPage
            onStartCheck={handleStartFlow}
            onOpenWhyHomeschooling={() => {
              setScreen('why-homeschooling');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenCurriculumMap={() => {
              setScreen('curriculum-map');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToLanding={() => {
              setScreen('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'homeschooling-challenges' && (
          <HomeschoolingChallengesPage
            onOpenWhyHomeschooling={() => {
              setScreen('why-homeschooling');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToLanding={() => {
              setScreen('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'curriculum-map' && (
          <CurriculumMapPage
            onStartCheck={handleStartFlow}
            onBackToLanding={() => {
              setScreen('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'nios-centers' && (
          <NiosCentersPage
            onStartCheck={handleStartFlow}
            onBackToLanding={() => {
              setScreen('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenCurriculumMap={() => {
              setScreen('curriculum-map');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'faqs' && (
          <FaqPage
            onStartCheck={handleStartFlow}
            onBackToLanding={() => {
              setScreen('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            initialOpenFaqId={highlightedFaqId}
          />
        )}

        {!isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'auth' && (
          <AuthScreen
            t={t}
            isLoggedIn={isParentLoggedIn}
            family={family}
            childrenList={childrenList}
            onAuthenticated={handleAuthenticated}
            onProfileUpdated={(updated) => setFamily(updated)}
            onOpenDashboard={() => {
              setScreen('dashboard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAddKid={() => {
              setScreen('children');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onStartQuiz={() => {
              if (isParentLoggedIn) {
                setScreen('dashboard');
                setRecalibrateModalMode('quiz');
              } else {
                setScreen('quiz');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            onSignOut={handleSignOut}
            onSwitchToTutorAuth={() => {
              setScreen('tutor-auth');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToLanding={() =>
              setScreen(isParentLoggedIn ? 'dashboard' : 'landing')
            }
          />
        )}

        {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'tutor-auth' && (
          <TutorAuthScreen
            onAuthenticated={handleTutorAuthenticated}
            onSwitchToParentAuth={() => {
              setScreen('auth');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToLanding={() => {
              setScreen('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {isTutorLoggedIn && tutorSession && screen === 'tutor-account' && (
          <TutorAccountScreen
            session={tutorSession}
            onSessionUpdated={(next) => setTutorSession(next)}
            onOpenDashboard={() => {
              setScreen('tutor-dashboard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {isTutorLoggedIn && tutorSession && screen !== 'tutor-account' && (
          <TutorDashboard
            session={tutorSession}
            onOpenTutorAccount={() => {
              setScreen('tutor-account');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'activity-auth' && (
          <ActivityProviderAuthScreen
            onAuthenticated={handleActivityProviderAuthenticated}
            onSwitchToParentAuth={() => {
              setScreen('auth');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSwitchToTutorAuth={() => {
              setScreen('tutor-auth');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToLanding={() => {
              setScreen('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {isActivityProviderLoggedIn &&
          activityProviderSession &&
          screen === 'activity-account' && (
            <ActivityProviderAccountScreen
              session={activityProviderSession}
              onSessionUpdated={(next) => setActivityProviderSession(next)}
              onOpenDashboard={() => {
                setScreen('activity-dashboard');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

        {isActivityProviderLoggedIn &&
          activityProviderSession &&
          screen !== 'activity-account' && (
            <ActivityProviderDashboard
              session={activityProviderSession}
              onOpenProviderAccount={() => {
                setScreen('activity-account');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

        {!isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'consent' && family && (
          <ParentalConsentScreen
            t={t}
            family={family}
            existingConsent={consent}
            onConsentRecorded={handleConsentRecorded}
          />
        )}

        {!isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'children' && family && consent && (
          <ChildProfileSetup
            t={t}
            family={family}
            consent={consent}
            childrenList={childrenList}
            selectedChildId={activeChildId}
            onChildAdded={handleChildAdded}
            onSelectChildForQuiz={handleSelectChildForQuiz}
          />
        )}

        {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && screen === 'quiz' && family && activeChild && (
          <OnboardingQuiz
            t={t}
            child={activeChild}
            initialInput={assessments[activeChild.id]?.quizInput}
            onComplete={handleQuizComplete}
            onBackToChildren={() => setScreen('landing')}
          />
        )}

        {!isParentLoggedIn &&
          !isTutorLoggedIn &&
          !isActivityProviderLoggedIn &&
          !isAdminLoggedIn &&
          screen === 'results' &&
          family &&
          activeChild &&
          assessments[activeChild.id] && (
            <ResultPage
              t={t}
              child={activeChild}
              evaluation={assessments[activeChild.id].evaluation}
              quizInput={assessments[activeChild.id].quizInput}
              isLoggedIn={false}
              onGoToDashboard={() => {
                setScreen('auth');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onRetakeQuiz={() => setScreen('quiz')}
              onJumpToFaq={handleJumpToFaq}
            />
          )}

        {isParentLoggedIn &&
          !isTutorLoggedIn &&
          !isActivityProviderLoggedIn &&
          !isAdminLoggedIn &&
          family &&
          activeChild &&
          screen !== 'auth' &&
          screen !== 'consent' &&
          screen !== 'children' && (
            <FamilyDashboard
              t={t}
              activeTab={dashboardTab}
              onActiveTabChange={setDashboardTab}
              family={family}
              childrenList={childrenList}
              activeChild={activeChild}
              assessments={assessments}
              onSelectChild={(c) => setActiveChildId(c.id)}
              onAddAnotherChild={() => setScreen('children')}
              onOpenAccount={() => {
                setScreen('auth');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onRunQuizForChild={(c) => {
                setActiveChildId(c.id);
                setRecalibrateModalMode('quiz');
              }}
              onViewResultReport={() => {
                if (assessments[activeChild.id]) {
                  setRecalibrateModalMode('results');
                } else {
                  setRecalibrateModalMode('quiz');
                }
              }}
            />
          )}
      </div>

      {/* Logged-In Recalibrate Schedule Modal Overlay (Displays 10-Q Quiz & Updated Timetable Preview without exposing public nav/pages) */}
      {isParentLoggedIn &&
        !isTutorLoggedIn &&
        !isActivityProviderLoggedIn &&
        recalibrateModalMode &&
        family &&
        activeChild && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              recalibrateModalMode === 'quiz'
                ? `Recalibrate Schedule 10-Q Quiz for ${activeChild.name}`
                : `Updated Schedule & Timetable Preview for ${activeChild.name}`
            }
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
          >
            <div className="min-h-full flex flex-col bg-[var(--bg-canvas)] max-w-6xl mx-auto my-0 sm:my-6 sm:rounded-2xl border border-[var(--border-subtle)] shadow-2xl overflow-hidden">
              {/* Sticky Modal Top Bar */}
              <div className="sticky top-0 z-20 flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-subtle)]">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--accent-teal)]">
                    {recalibrateModalMode === 'quiz'
                      ? 'Recalibrate Schedule · 10-Q Quiz'
                      : 'Schedule Recalibrated · Updated Timetable Preview'}
                  </p>
                  <p className="font-display text-sm sm:text-base font-bold text-[var(--text-main)] truncate">
                    {activeChild.name || 'Your Child'} · {activeChild.currentClassLevel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRecalibrateModalMode(null)}
                  className="gs-btn-outline min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Back to Family Dashboard</span>
                </button>
              </div>

              {/* Modal Body: 10-Q Quiz OR Updated Results + Timetable Preview */}
              <div className="flex-1">
                {recalibrateModalMode === 'quiz' && (
                  <OnboardingQuiz
                    t={t}
                    child={activeChild}
                    initialInput={assessments[activeChild.id]?.quizInput}
                    onComplete={handleQuizComplete}
                    onBackToChildren={() => setRecalibrateModalMode(null)}
                  />
                )}

                {recalibrateModalMode === 'results' &&
                  assessments[activeChild.id] && (
                    <ResultPage
                      t={t}
                      child={activeChild}
                      evaluation={assessments[activeChild.id].evaluation}
                      quizInput={assessments[activeChild.id].quizInput}
                      isLoggedIn={true}
                      onGoToDashboard={() => {
                        setRecalibrateModalMode(null);
                        setScreen('dashboard');
                      }}
                      onRetakeQuiz={() => setRecalibrateModalMode('quiz')}
                      onJumpToFaq={handleJumpToFaq}
                    />
                  )}
              </div>
            </div>
          </div>
        )}

      {/* Scholarly Footer with Language Switcher */}
      <footer
        className={`bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] pt-8 px-4 sm:px-6 lg:px-8 ${
          // On the family dashboard, phones/tablets have a fixed bottom tab bar (h-16): keep the footer clear of it
          screen === 'dashboard' && isParentLoggedIn ? 'pb-24 lg:pb-8' : 'pb-8'
        }`}
      >
        <div className="max-w-6xl mx-auto flex flex-col gap-5 text-xs text-[var(--text-muted)]">
          {/* Brand Disclaimers & Language / Session Controls */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <GharShalaLogo className="w-9 h-9 shrink-0" />
              <div>
                <p className="font-semibold text-[var(--text-main)]">
                  GharShalaHub · Mumbai Working-Parent Homeschooling Companion
                </p>
                <p className="mt-1">
                  NIOS Board Only · GharShalaHub is not a school; NIOS (Govt. of India) conducts exams and issues official certificates.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!isParentLoggedIn && !isTutorLoggedIn && !isActivityProviderLoggedIn && !isAdminLoggedIn && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setScreen('nios-centers');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                  >
                    NIOS Guide &amp; Centres Directory
                  </button>
                  <span aria-hidden="true" className="text-[var(--border-subtle)]">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setScreen('which-board');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                  >
                    Which Board Guide
                  </button>
                  <span aria-hidden="true" className="text-[var(--border-subtle)]">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setScreen('auth')}
                    className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                  >
                    Parent Login / Sign Up
                  </button>
                  <span aria-hidden="true" className="text-[var(--border-subtle)]">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setScreen('tutor-auth');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                  >
                    Tutor Login / Sign Up
                  </button>
                  <span aria-hidden="true" className="text-[var(--border-subtle)]">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setScreen('activity-auth');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                  >
                    Activity Provider Login / Sign Up
                  </button>
                </>
              )}
              {isAdminLoggedIn && (
                <button
                  type="button"
                  onClick={handleAdminSignOut}
                  className="text-xs font-medium text-[var(--text-muted)] hover:text-red-700 underline cursor-pointer"
                >
                  {t.nav.signOut}
                </button>
              )}
              {isActivityProviderLoggedIn && (
                <button
                  type="button"
                  onClick={handleActivityProviderSignOut}
                  className="text-xs font-medium text-[var(--text-muted)] hover:text-red-700 underline cursor-pointer"
                >
                  {t.nav.signOut}
                </button>
              )}
              {isTutorLoggedIn && (
                <button
                  type="button"
                  onClick={handleTutorSignOut}
                  className="text-xs font-medium text-[var(--text-muted)] hover:text-red-700 underline cursor-pointer"
                >
                  {t.nav.signOut}
                </button>
              )}
              {isParentLoggedIn && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-xs font-medium text-[var(--text-muted)] hover:text-red-700 underline cursor-pointer"
                >
                  {t.nav.signOut}
                </button>
              )}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                {(
                  [
                    { code: 'en', label: 'English' },
                    { code: 'hi', label: 'हिन्दी' },
                    { code: 'mr', label: 'मराठी' },
                  ] as const
                ).map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setLocale(lang.code)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      locale === lang.code
                        ? 'bg-[var(--accent-teal)] text-white'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
