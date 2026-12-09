import React from 'react';
// `?no-inline` keeps the logo as a separate image file (Vite would otherwise inline small assets).
import gharShalaLogoUrl from '../assets/images/gharshala-logo.svg?no-inline';

interface GharShalaLogoProps {
  className?: string;
  /** Accessible label; omit (decorative) when the logo sits next to the visible brand name. */
  title?: string;
}

/**
 * GharShala logo mark — "learning that grows at home":
 *  - House outline (Ghar): the home is the classroom.
 *  - Open book inside the house (Shala): school / NIOS learning.
 *  - Sprout rising from the book: the child growing at their own pace.
 *
 * Image assets: `src/assets/images/gharshala-logo.svg` (used here) and
 * `src/assets/images/gharshala-logo.png` (512×512, for external use).
 */
export const GharShalaLogo: React.FC<GharShalaLogoProps> = ({ className = 'w-8 h-8', title }) => (
  <img
    src={gharShalaLogoUrl}
    alt={title ?? ''}
    aria-hidden={title ? undefined : true}
    className={className}
    width={48}
    height={48}
    draggable={false}
  />
);
