// Mock state for the two direction studies. Nothing here touches the app's storage.
// The parser and rupee formatting are the app's own, so typing behaves as it really will.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { formatPaise } from '../src/lib/money';
import { parseQuickAdd } from '../src/lib/quickAdd/parse';

export { formatPaise };

export interface Item {
  id: number;
  what: string;
  paise: number;
  income: boolean;
  category: string;
  time: string;
}

/** The proposed starter list, so a new user sees recognition work before tagging anything. */
const STARTER: Record<string, string> = {
  chai: 'Food', tea: 'Food', coffee: 'Food', lunch: 'Food', dinner: 'Food', breakfast: 'Food', snacks: 'Food', biryani: 'Food',
  bus: 'Travel', auto: 'Travel', uber: 'Travel', petrol: 'Travel', train: 'Travel', metro: 'Travel',
  milk: 'Groceries', rice: 'Groceries', vegetables: 'Groceries', grocery: 'Groceries',
  rent: 'Home', recharge: 'Bills', electricity: 'Bills', wifi: 'Bills', salary: 'Salary',
};

export const categoryOf = (what: string) => what.toLowerCase().split(/\s+/).map((w) => STARTER[w]).find(Boolean) ?? '';

const MOCK: Item[] = [
  { id: 1, what: 'bus', paise: 4000, income: false, category: 'Travel', time: '9:10 am' },
  { id: 2, what: 'chai', paise: 1200, income: false, category: 'Food', time: '11:02 am' },
  { id: 3, what: 'lunch', paise: 14000, income: false, category: 'Food', time: '1:24 pm' },
];

export const CHIPS = [
  { what: 'chai', paise: 1200 },
  { what: 'bus', paise: 4000 },
  { what: 'lunch', paise: 14000 },
  { what: 'auto', paise: 6000 },
];

const params = new URLSearchParams(window.location.search);
const theme = params.get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const useMock = () => {
  const [items, setItems] = useState<Item[]>(params.has('empty') ? [] : MOCK);
  const [text, setText] = useState('');
  const [fresh, setFresh] = useState<number | null>(null);
  const [error, setError] = useState('');
  const next = useRef(10);
  const input = useRef<HTMLInputElement>(null);
  const restore = useRef('');
  const removed = useRef<Item | null>(null);

  const reading = useMemo(() => {
    const r = parseQuickAdd(text);
    return r.ok ? { paise: r.amountPaise, what: r.description, income: r.type === 'income', category: categoryOf(r.description) } : null;
  }, [text]);

  /** `typed` comes back into the input on Undo, so a typo takes one character to fix. */
  const add = (entry: Pick<Item, 'what' | 'paise' | 'income' | 'category'>, typed = '') => {
    restore.current = typed;
    const id = ++next.current;
    const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(Date.now());
    setItems((list) => [...list, { ...entry, id, time }]);
    setFresh(id);
    setError('');
    navigator.vibrate?.(12); // an extra only; the row, total and tick are the real confirmation
  };

  return {
    items,
    text,
    reading,
    fresh,
    error,
    input,
    spent: items.filter((i) => !i.income).reduce((sum, i) => sum + i.paise, 0),
    logged: fresh !== null,
    type: (value: string) => {
      setText(value);
      setError('');
    },
    submit: (event: FormEvent) => {
      event.preventDefault();
      if (!reading) {
        setError('Add an amount, like 120 chai');
        return;
      }
      add(reading, text);
      setText('');
      input.current?.focus();
    },
    chip: (c: (typeof CHIPS)[number]) => add({ ...c, income: false, category: categoryOf(c.what) }),
    add,
    remove: (id: number) => {
      removed.current = items.find((i) => i.id === id) ?? null;
      setItems((list) => list.filter((i) => i.id !== id));
      if (id === fresh) setFresh(null);
    },
    restoreRemoved: () => {
      const back = removed.current;
      if (back) setItems((list) => [...list, back].sort((a, b) => a.id - b.id));
      removed.current = null;
    },
    undo: () => {
      setText(restore.current);
      setItems((list) => list.filter((i) => i.id !== fresh));
      setFresh(null);
    },
  };
};

/** The total counts to its new value in 220 ms. The first value is shown at once, never rolled up from zero. */
export const useRoll = (value: number): number => {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (from.current === value || reduced()) {
      from.current = value;
      setShown(value);
      return undefined;
    }
    const start = from.current;
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - began) / 220);
      // Whole rupees while moving, so paise don't flicker.
      const v = t === 1 ? value : Math.round((start + (value - start) * (1 - (1 - t) ** 3)) / 100) * 100;
      from.current = v;
      setShown(v);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
};

/**
 * Keeps the dock above the keyboard. Android resizes the page (see the viewport meta); iPhone does not, so the
 * covered height is measured and given to CSS as --keyboard.
 */
export const useKeyboard = (): boolean => {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    let tallest = 0;
    let width = 0;
    const update = () => {
      // The tallest the page has been at this width; much shorter than that means a keyboard is up.
      if (window.innerWidth !== width) [width, tallest] = [window.innerWidth, 0];
      const height = view.height * view.scale;
      tallest = Math.max(tallest, height);
      setOpen(tallest - height > 150);
      const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop);
      document.documentElement.style.setProperty('--keyboard', `${Math.round(covered)}px`);
    };
    view.addEventListener('resize', update);
    view.addEventListener('scroll', update);
    update();
    return () => {
      view.removeEventListener('resize', update);
      view.removeEventListener('scroll', update);
    };
  }, []);
  return open;
};
