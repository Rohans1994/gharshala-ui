import { useEffect, type RefObject } from 'react';
import { DAY_TINTS } from '../components/LandingHeroClay.tsx';

/**
 * Aqua public-page theme helper (same behaviour as the landing page):
 * - each section's heading fades up and its cards pop in one after another on scroll
 * - cards get the timetable day colours, rotating, unless the section is a long list
 * Styles live in landing-clay.css (.gs-section, .gs-stagger, .gs-tint).
 */
export function useThemedReveal(
  rootRef: RefObject<HTMLElement | null>,
  active: boolean,
  pageKey: string,
  options: { tint?: boolean } = {}
) {
  const tint = options.tint ?? true;

  useEffect(() => {
    const root = rootRef.current;
    if (!active || !root || typeof IntersectionObserver === 'undefined') return;

    // Top-level <section>s of the page; pages without sections are treated as one block.
    let blocks = Array.from(root.querySelectorAll<HTMLElement>('section')).filter(
      (sec) => !sec.parentElement?.closest('section')
    );
    if (blocks.length === 0 && root.firstElementChild instanceof HTMLElement) {
      blocks = [root.firstElementChild];
    }

    blocks.forEach((block) => {
      block.classList.add('gs-section');
      // Top-level cards inside this block (a section that is itself a card doesn't count).
      const cards = Array.from(
        block.querySelectorAll<HTMLElement>('.gs-card, .gs-card-interactive, article')
      ).filter((card) => {
        const outer = card.parentElement?.closest<HTMLElement>('.gs-card, .gs-card-interactive, article');
        return !outer || outer === block || !block.contains(outer);
      });
      const tintThisBlock = tint && cards.length <= 12; // long lists (FAQs, centres) stay calm
      cards.forEach((card, i) => {
        card.classList.add('gs-stagger');
        card.style.setProperty('--d', `${Math.min(i, 8) * 90}ms`);
        if (tintThisBlock && !card.hasAttribute('data-no-tint')) {
          const [tintColour, ink] = DAY_TINTS[i % DAY_TINTS.length];
          card.classList.add('gs-tint');
          card.style.setProperty('--tint', tintColour);
          card.style.setProperty('--tint-ink', ink);
        }
      });
    });

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05 }
    );
    blocks.forEach((block) => io.observe(block));
    return () => io.disconnect();
  }, [rootRef, active, pageKey, tint]);
}
