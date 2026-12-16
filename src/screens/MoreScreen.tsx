import type { ReactElement } from 'react';
import { useThemePref, type ThemePref } from '../app/themePref';
import { InstallCard } from '../components/InstallCard';

const THEMES: Array<{ value: ThemePref; label: string }> = [
  { value: 'system', label: 'Phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function MoreScreen(): ReactElement {
  const [theme, setTheme] = useThemePref();
  return (
    <main className="page">
      <h1 className="page-title">More</h1>
      <div className="card">
        <div className="card-title">Theme</div>
        <div className="segmented">
          {THEMES.map((t) => (
            <button key={t.value} aria-pressed={theme === t.value} onClick={() => setTheme(t.value)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <InstallCard always />
      <p className="small muted">Your entries are saved on this phone only. Sign-in to back them up is not built yet.</p>
    </main>
  );
}
