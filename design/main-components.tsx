import { createRoot } from 'react-dom/client';
import '../src/styles/tokens.css';
import '../src/components/ui/ui.css';
import './components.css';
import { Components } from './Components';

const theme = new URLSearchParams(window.location.search).get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;
document.addEventListener('touchstart', () => undefined, { passive: true });

createRoot(document.getElementById('root')!).render(<Components />);
