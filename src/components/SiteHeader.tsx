import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, LogIn, Menu, X } from 'lucide-react';
import { GharShalaLogo } from './GharShalaLogo.tsx';

export interface SiteNavItem {
  id: string;
  label: string;
  isActive: boolean;
  onSelect: () => void;
}

export interface SiteHeaderAction {
  label: string;
  onSelect: () => void;
  variant: 'primary' | 'signout';
}

interface SiteHeaderProps {
  brandName: string;
  onBrandClick: () => void;
  /** Main navigation links. */
  navItems: SiteNavItem[];
  /** Portal sign-in links, grouped under a "Sign In" dropdown on desktop (public visitors only). */
  signInItems?: SiteNavItem[];
  /** Single primary action (CTA or Sign Out). */
  action: SiteHeaderAction;
  /**
   * Viewport width from which links are shown inline instead of in the hamburger menu.
   * `xl` for the long public menu, `md` for the short signed-in menus.
   */
  inlineFrom: 'md' | 'xl';
}

const linkClass = (active: boolean) =>
  `hover:text-[var(--accent-teal)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
    active ? 'text-[var(--accent-teal)] font-semibold underline' : ''
  }`;

const actionClass = (variant: SiteHeaderAction['variant']) =>
  variant === 'primary'
    ? 'gs-btn-primary min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl whitespace-nowrap cursor-pointer'
    : 'gs-btn-outline min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl whitespace-nowrap cursor-pointer hover:text-red-700';

/**
 * Responsive top bar: logo + wordmark, navigation and one primary action.
 * Below the `inlineFrom` breakpoint the links collapse into a hamburger menu.
 */
export const SiteHeader: React.FC<SiteHeaderProps> = ({
  brandName,
  onBrandClick,
  navItems,
  signInItems = [],
  action,
  inlineFrom,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const signInRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuId = useId();
  const signInMenuId = useId();

  const isXl = inlineFrom === 'xl';
  const inlineNavClass = isXl ? 'hidden xl:flex' : 'hidden md:flex';
  const hamburgerClass = isXl ? 'xl:hidden' : 'md:hidden';
  const breakpointQuery = isXl ? '(min-width: 1280px)' : '(min-width: 768px)';
  const signInActive = signInItems.some((i) => i.isActive);

  // Close menus on Escape, on outside click (dropdown) and when growing to the inline layout.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setSignInOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (signInRef.current && !signInRef.current.contains(e.target as Node)) {
        setSignInOpen(false);
      }
    };
    const mq = window.matchMedia(breakpointQuery);
    const onBreakpoint = () => {
      if (mq.matches) setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointerDown);
    mq.addEventListener('change', onBreakpoint);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointerDown);
      mq.removeEventListener('change', onBreakpoint);
    };
  }, [breakpointQuery]);

  const select = (fn: () => void) => () => {
    setMobileOpen(false);
    setSignInOpen(false);
    fn();
  };

  return (
    <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-subtle)]">
      <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 xl:gap-5 2xl:gap-8">
        {/* Zone 1: Logo mark + wordmark */}
        <button
          type="button"
          onClick={select(onBrandClick)}
          className="inline-flex items-center gap-2.5 min-w-0 font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--text-main)] cursor-pointer"
        >
          <GharShalaLogo className="w-9 h-9 shrink-0" />
          <span className="truncate">{brandName}</span>
        </button>

        {/* Zone 2: Inline navigation (desktop) */}
        <nav
          aria-label="Main"
          className={`${inlineNavClass} items-center gap-4 xl:gap-3 2xl:gap-5 text-sm font-medium text-[var(--text-muted)]`}
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={select(item.onSelect)}
              aria-current={item.isActive ? 'page' : undefined}
              className={linkClass(item.isActive)}
            >
              {item.label}
            </button>
          ))}

          {signInItems.length > 0 && (
            <div ref={signInRef} className="relative">
              <button
                type="button"
                onClick={() => setSignInOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={signInOpen}
                aria-controls={signInMenuId}
                className={`inline-flex items-center gap-1 ${linkClass(signInActive)}`}
              >
                <span>Sign In</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${signInOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {signInOpen && (
                <div
                  id={signInMenuId}
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-48 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-lg"
                >
                  {signInItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      onClick={select(item.onSelect)}
                      className={`w-full text-left px-4 py-2 text-sm cursor-pointer hover:bg-[var(--accent-teal-soft)] hover:text-[var(--accent-teal)] ${
                        item.isActive
                          ? 'text-[var(--accent-teal)] font-semibold'
                          : 'text-[var(--text-main)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Zone 3: Primary action + hamburger */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={select(action.onSelect)}
            className={`${isXl ? 'hidden sm:inline-flex' : 'hidden md:inline-flex'} items-center ${actionClass(action.variant)}`}
          >
            {action.label}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            aria-controls={mobileMenuId}
            className={`${hamburgerClass} inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-main)] hover:border-[var(--accent-teal)] hover:text-[var(--accent-teal)] cursor-pointer`}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Collapsible menu (below the inline breakpoint) */}
      {mobileOpen && (
        <nav
          id={mobileMenuId}
          aria-label="Main"
          className={`${hamburgerClass} border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] max-h-[calc(100vh-4rem)] overflow-y-auto shadow-lg`}
        >
          <div className="px-4 sm:px-6 py-3 flex flex-col">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={select(item.onSelect)}
                aria-current={item.isActive ? 'page' : undefined}
                className={`w-full text-left min-h-[44px] px-3 rounded-lg text-sm font-medium cursor-pointer ${
                  item.isActive
                    ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-semibold'
                    : 'text-[var(--text-main)] hover:bg-[var(--bg-canvas)]'
                }`}
              >
                {item.label}
              </button>
            ))}

            {signInItems.length > 0 && (
              <>
                <p className="mt-3 mb-1 px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] inline-flex items-center gap-1.5">
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In
                </p>
                {signInItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={select(item.onSelect)}
                    aria-current={item.isActive ? 'page' : undefined}
                    className={`w-full text-left min-h-[44px] px-3 rounded-lg text-sm font-medium cursor-pointer ${
                      item.isActive
                        ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-semibold'
                        : 'text-[var(--text-main)] hover:bg-[var(--bg-canvas)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </>
            )}

            {/* Shown only where the header action itself is hidden */}
            <div className={`mt-3 pt-3 border-t border-[var(--border-subtle)] ${isXl ? 'sm:hidden' : ''}`}>
              <button
                type="button"
                onClick={select(action.onSelect)}
                className={`w-full justify-center inline-flex items-center ${actionClass(action.variant)}`}
              >
                {action.label}
              </button>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
};
