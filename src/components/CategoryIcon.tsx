// Line icons for the categories, 24×24 with a 2px stroke, drawn inline like the app's other icons.

import type { ReactElement } from 'react';
import type { Category } from '../lib/category';

const PATHS: Record<Category, ReactElement> = {
  Food: (
    <>
      <path d="M7 3v7a2 2 0 0 0 2 2v9" />
      <path d="M5 3v5M9 3v5" />
      <path d="M17 21V3c-2.2 1.4-3 4-3 7v2h3" />
    </>
  ),
  Travel: (
    <>
      <rect x="4" y="4.5" width="16" height="12" rx="2.5" />
      <path d="M4 11h16M8 16.5V19M16 16.5V19M8 14h.01M16 14h.01" />
    </>
  ),
  Groceries: (
    <>
      <path d="M5 8.5h14l-1.2 10.3a2 2 0 0 1-2 1.7H8.2a2 2 0 0 1-2-1.7L5 8.5z" />
      <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
    </>
  ),
  Home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
    </>
  ),
  Bills: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" />
      <path d="M9.5 8h5M9.5 12h5" />
    </>
  ),
  Income: (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="2.5" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6.5 12h.01M17.5 12h.01" />
    </>
  ),
  Other: <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth="3" />,
};

export function CategoryIcon({ category, size = 22 }: { category: Category; size?: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[category]}
    </svg>
  );
}
