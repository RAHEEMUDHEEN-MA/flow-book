// The shell: top bar, the screen for the URL hash, bottom tabs. Hash routes keep the phone's Back button working.
// The older Firebase pages are not routed any more; Firebase is removed later (PLAN.md).

import { useEffect, useState, type ReactElement } from 'react';
import { Icon, type IconName } from './app/icons';
import { HomeScreen } from './screens/HomeScreen';
import { MoreScreen } from './screens/MoreScreen';

type Route = '' | 'more';

const readRoute = (): Route => (window.location.hash.replace(/^#\/?/, '') === 'more' ? 'more' : '');

const TABS: Array<{ route: Route; label: string; icon: IconName }> = [
  { route: '', label: 'Home', icon: 'home' },
  { route: 'more', label: 'More', icon: 'more' },
];

function App(): ReactElement {
  const [route, setRoute] = useState<Route>(readRoute);

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <div className="app">
      <header className="topbar">
        <img className="logo" src="/pwa-96x96.png" alt="" />
        <div className="title">Flow Book</div>
      </header>
      {route === 'more' ? <MoreScreen /> : <HomeScreen />}
      <nav className="tabbar" aria-label="Sections">
        <div className="tabbar-inner">
          {TABS.map((t) => (
            <a key={t.label} className="tab" href={t.route ? `#/${t.route}` : '#'} aria-current={route === t.route ? 'page' : undefined}>
              <span className="tab-icon">
                <Icon name={t.icon} size={22} />
              </span>
              {t.label}
            </a>
          ))}
        </div>
      </nav>
    </div>
  );
}

export default App;
