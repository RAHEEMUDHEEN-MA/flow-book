import { useEffect, useMemo, useState, type FormEvent, type ReactElement } from 'react';
import { showToast } from '../app/toast';
import { useData } from '../app/useStore';
import { EntryList } from '../components/EntryList';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Field } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { Segmented } from '../components/ui/Segmented';
import { Sheet } from '../components/ui/Sheet';
import { totals } from '../lib/entryText';
import { formatPaise } from '../lib/money';
import { KEEP_DAYS, store } from '../lib/store/store';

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
        <PageHeader title="Books" back={{ href: '#/books', label: 'Books' }} />
        <EmptyState title="This book is gone" />
      </main>
    );
  }
  const t = totals(inBook);
  // Three side by side while the figures are short; once one is long, one per line, so no figure is ever broken in two.
  const stacked = [t.income, t.expense, t.net].some((v) => formatPaise(v).length > 8);

  const rename = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) void store.renameBook(id, name.trim());
    setManaging(false);
  };

  return (
    <main className="page">
      <PageHeader
        title={book.name}
        back={{ href: '#/books', label: 'Books' }}
        action={{
          label: 'Manage',
          onClick: () => {
            setName(book.name);
            setConfirming(false);
            setManaging(true);
          },
        }}
      />
      <div className="ui-summary" data-stack={stacked || undefined}>
        <div>
          <span className="ui-stat-label">In</span>
          <span className="ui-stat-value ui-income">{formatPaise(t.income)}</span>
        </div>
        <div>
          <span className="ui-stat-label">Out</span>
          <span className="ui-stat-value">{formatPaise(t.expense)}</span>
        </div>
        <div>
          <span className="ui-stat-label">Balance</span>
          <span className="ui-stat-value">{formatPaise(t.net)}</span>
        </div>
      </div>
      <div className="ui-filters">
        <input className="ui-input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search words or tags" aria-label="Search" />
        <Segmented
          label="Show"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'all', label: 'All' },
            { value: 'expense', label: 'Expenses' },
            { value: 'income', label: 'Income' },
          ]}
        />
      </div>
      {shown.length === 0 && <EmptyState title="Nothing here" />}
      <EntryList entries={shown} allEntries={data.entries} books={data.books} />

      {managing && (
        <Sheet title="Manage book" onClose={() => setManaging(false)}>
          <form onSubmit={rename}>
            <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            <div className="ui-stack">
              <Button kind="primary" block type="submit">
                Save name
              </Button>
              {id !== current && (
                <>
                  <Button
                    block
                    onClick={() => {
                      void store.setDefaultBook(id);
                      setManaging(false);
                    }}
                  >
                    Use for quick add
                  </Button>
                </>
              )}
              <Button
                kind="danger"
                block
                onClick={() => {
                  if (!confirming) return setConfirming(true);
                  const bookName = name.trim() || 'book';
                  void store.deleteBook(id);
                  showToast(`Deleted “${bookName}”`, () => void store.restoreBook(id));
                  setManaging(false);
                  window.location.hash = '/books';
                }}
              >
                {confirming ? `Tap again to delete ${inBook.length} entries` : 'Delete book'}
              </Button>
              {confirming && <p className="ui-sheet-note">Kept for {KEEP_DAYS} days in More → Recently deleted.</p>}
            </div>
          </form>
        </Sheet>
      )}
    </main>
  );
}
