import { createRoot } from 'react-dom/client';
import '../src/styles/tokens.css';
import { Keypad } from './Keypad';
import './base.css';
import './keypad.css';

// iPhone Safari shows the pressed state only when something listens for touches.
document.addEventListener('touchstart', () => undefined, { passive: true });

createRoot(document.getElementById('root')!).render(<Keypad />);
