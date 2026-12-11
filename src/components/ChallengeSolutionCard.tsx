import React, { useEffect, useRef, useState } from 'react';
import { Clock, FlaskConical, Heart, ShieldCheck, Users, Wallet, type LucideIcon } from 'lucide-react';
import { DAY_TINTS } from './LandingHeroClay.tsx';

/**
 * Two-part challenge card for the landing page ("Challenge by challenge"):
 * top = the challenge, bottom = a coloured panel where the GharShalaHub solution
 * appears word by word once the card scrolls into view. Styles: landing-clay.css.
 */

export interface ChallengeSolution {
  number: string;
  challengeTitle: string;
  rawProblem: string;
  gharshalaSolution: string;
  mechanismDetail: string;
}

const ICONS: LucideIcon[] = [Clock, Heart, Wallet, FlaskConical, Users, ShieldCheck];

function useInViewOnce<T extends HTMLElement>(threshold = 0.35) {
  const ref = useRef<T | null>(null);
  const [isIn, setIsIn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || isIn) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsIn(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsIn(true);
          io.disconnect();
        }
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isIn, threshold]);
  return { ref, isIn };
}

export const ChallengeSolutionCard: React.FC<{ item: ChallengeSolution; index: number }> = ({ item, index }) => {
  const { ref, isIn } = useInViewOnce<HTMLElement>();
  const [tint, ink] = DAY_TINTS[index % DAY_TINTS.length];
  const Icon = ICONS[index % ICONS.length];
  const words = item.mechanismDetail.split(' ');

  return (
    <article ref={ref} className="gs-card gs-challenge-card overflow-hidden flex flex-col">
      {/* Part 1: the challenge */}
      <div className="p-6">
        <div className="flex items-center justify-between gap-3">
          <span
            className="inline-flex w-9 h-9 shrink-0 items-center justify-center rounded-xl"
            style={{ background: `color-mix(in srgb, ${tint} 70%, #ffffff)`, color: ink }}
            aria-hidden="true"
          >
            <Icon className="w-[18px] h-[18px]" />
          </span>
          <span className="gs-soft-chip rounded-full px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
            Challenge {item.number}
          </span>
        </div>
        <h4 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] leading-snug mt-5">
          {item.challengeTitle}
        </h4>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed mt-2">{item.rawProblem}</p>
      </div>

      {/* Part 2: the GharShalaHub solution, revealed word by word */}
      <div
        className={`gs-solution-panel m-2 mt-auto rounded-[22px] p-5 ${isIn ? 'is-in' : ''}`}
        style={{ background: `color-mix(in srgb, ${tint} 40%, #f5f9ff)` }}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider" style={{ color: ink }}>
            <span className="inline-block w-2 h-2 rounded-full gs-pulse-dot" style={{ background: ink }} aria-hidden="true" />
            GharShalaHub solution
          </span>
          <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-bold" style={{ color: ink }}>
            Solved ✓
          </span>
        </div>
        <p className="gs-solution-title font-display text-[15px] sm:text-base font-bold leading-snug mt-3" style={{ color: ink }}>
          {item.gharshalaSolution}
        </p>
        <p className="gs-words text-sm text-[var(--text-main)] leading-relaxed mt-2">
          <span className="sr-only">{item.mechanismDetail}</span>
          <span aria-hidden="true">
            {words.map((w, i) => (
              <span key={i} className="gs-word" style={{ ['--w' as string]: i } as React.CSSProperties}>
                {w}{i < words.length - 1 ? ' ' : ''}
              </span>
            ))}
          </span>
        </p>
      </div>
    </article>
  );
};
