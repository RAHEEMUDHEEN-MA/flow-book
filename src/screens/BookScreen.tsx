import { useEffect, useMemo, useState, type FormEvent, type ReactElement } from 'react';
import { useData } from '../app/useStore';
import { EntryList } from '../components/EntryList';
import { Sheet } from '../components/ui/Sheet';
import { totals } from '../lib/entryText';
import { formatPaise } from '../lib/money';
import { store } from '../lib/store/store';

type Kind = 'all' | 'expense' | 'income';

export function BookScreen({ id }: { id: string }): ReactElement {
  const { data } = useData();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const [managing, setManaging] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [name, setName] = useState('');
  const [current, setCurrent] = useState('');

  useEffect(() => {
    if (data) void store.defaultBookId().then(setCurrent);
  }, [data]);

  const book = data?.books.find((b) => b.clientId === id);
  const inBook = useMemo(() => data?.entries.filter((e) => e.bookId === id) ?? [], [data, id]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inBook.filter(
      (e) => (kind === 'all' || e.type === kind) && (!q || `${e.description} ${e.note ?? ''} ${e.tags.join(' ')}`.toLowerCase().includes(q)),
    );
  }, [inBook, query, kind]);

  if (!data) return <main className="page" />;
  if (!book) {
    return (
      <main className="page">
        <p className="muted">This book is gone.</p>
        <a className="btn ghost block" href="#/books">
          Back to books
        </a>
      </main>
    );
  }
  const t = totals(inBook);

  const rename = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) void store.renameBook(id, name.trim());
    setManaging(false);
  };

  return (
    <main className="page">
      <div className="head-row">
        <a className="btn ghost" href="#/books">
          Back
        </a>
        <h1 className="page-title grow">{book.name}</h1>
        <button
          className="btn ghost"
          onClick={() => {
            setName(book.name);
            setConfirming(false);
            setManaging(true);
          }}
        >
          Manage
        </button>
      </div>
      <div className="card stats">
        <div>
          <div className="tiny muted">In</div>
          <div className="strong num income">{formatPaise(t.income)}</div>
        </div>
        <div>
          <div className="tiny muted">Out</div>
          <div className="strong num">{formatPaise(t.expense)}</div>
        </div>
        <div>
          <div className="tiny muted">Balance</div>
          <div className="strong num">{formatPaise(t.net)}</div>
        </div>
      </div>
      <input className="field" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search words or tags" aria-label="Search" />
      <div className="segmented">
        {(['all', 'expense', 'income'] as const).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {k === 'all' ? 'All' : k === 'expense' ? 'Expenses' : 'Income'}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="muted small">Nothing here.</p>}
      <EntryList entries={shown} allEntries={data.entries} books={data.books} />

      {managing && (
        <Sheet title="Manage book" onClose={() => setManaging(false)}>
          <form className="form" onSubmit={rename}>
            <label>
              Name
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            </label>
            <button className="btn primary block" type="submit">
              Save name
            </button>
            {id !== current && (
              <>
                <button
                  type="button"
                  className="btn ghost block"
                  onClick={() => {
                    void store.setDefaultBook(id);
                    setManaging(false);
                  }}
                >
                  Use for quick add
                </button>
                <button
                  type="button"
                  className="btn danger block"
                  onClick={() => {
                    if (!confirming) return setConfirming(true);
                    void store.deleteBook(id);
                    setManaging(false);
                    window.location.hash = '/books';
                  }}
                >
                  {confirming ? `Tap again to delete ${inBook.length} entries` : 'Delete book'}
                </button>
              </>
            )}
          </form>
        </Sheet>
      )}
    </main>
  );
}
