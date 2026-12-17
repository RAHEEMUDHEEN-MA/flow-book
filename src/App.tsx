// The shell: top bar, the screen for the URL hash, bottom tabs. Hash routes keep the phone's Back button working.

import { useEffect, useState, type ReactElement } from 'react';
import { startSync, useAccount } from './app/account';
import { Icon, type IconName } from './app/icons';
import { useUpdateReady, useUpdateWatcher } from './app/update';
import { useKeyboard } from './components/ui/useKeyboard';
import { Toast } from './components/Toast';
import { BookScreen } from './screens/BookScreen';
import { BooksScreen } from './screens/BooksScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MoreScreen } from './screens/MoreScreen';
import { Welcome } from './screens/Welcome';

const readRoute = (): string => window.location.hash.replace(/^#\/?/, '');

const TABS: Array<{ route: string; label: string; icon: IconName }> = [
  { route: '', label: 'Home', icon: 'home' },
  { route: 'books', label: 'Books', icon: 'wallet' },
  { route: 'more', label: 'More', icon: 'more' },
];

function App(): ReactElement {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => startSync(), []);
  const keyboard = useKeyboard();
  useUpdateWatcher();
  const updateReady = useUpdateReady();
  const { account, guestName } = useAccount();

  // Nobody gets in without an account, or a guest name whose account the server will make when it can be reached.
  if (!account && !guestName) return <Welcome />;

  const [section = '', id] = route.split('/');

  let screen: ReactElement;
  if (section === 'books') screen = id ? <BookScreen key={id} id={id} /> : <BooksScreen />;
  else if (section === 'more') screen = <MoreScreen />;
  else screen = <HomeScreen />;

  return (
    <div className={`app ${keyboard ? 'keyboard' : ''} ${section === '' ? 'is-home' : ''}`}>
      {section !== '' && (
        <header className="topbar">
          <img className="logo" src="/pwa-96x96.png" alt="" />
          <div className="title">Flow Book</div>
        </header>
      )}
      {screen}
      <Toast />
      <nav className="tabbar" aria-label="Sections">
        <div className="tabbar-inner">
          {TABS.map((t) => (
            <a key={t.label} className="tab" href={t.route ? `#/${t.route}` : '#'} aria-current={section === t.route ? 'page' : undefined}>
              <span className="tab-icon">
                <Icon name={t.icon} size={22} />
                {t.route === 'more' && updateReady && <span className="tab-dot" role="img" aria-label="Update available" />}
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
