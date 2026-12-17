import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { showToast } from '../app/toast';
import { useData } from '../app/useStore';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { Group, Item } from '../components/ui/Group';
import { PageHeader } from '../components/ui/PageHeader';
import { Sheet } from '../components/ui/Sheet';
import { SwipeItem } from '../components/ui/SwipeItem';
import { totals } from '../lib/entryText';
import { formatPaise } from '../lib/money';
import { KEEP_DAYS, store } from '../lib/store/store';

interface Deleting {
  id: string;
  name: string;
  count: number;
  /** The book quick add saves into: deleting it moves quick add to another book. */
  quick: boolean;
}

export function BooksScreen(): ReactElement {
  const { data } = useData();
  const [name, setName] = useState('');
  const [current, setCurrent] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);

  useEffect(() => {
    if (data) void store.defaultBookId().then(setCurrent);
  }, [data]);

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    void store.addBook(name.trim());
    setName('');
  };

  const next = deleting?.quick ? data?.books.find((b) => b.clientId !== deleting.id) : undefined;

  return (
    <main className="page">
      <PageHeader title="Books" />
      <form className="ui-add" onSubmit={add}>
        <input className="ui-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New book, such as Trip" aria-label="New book name" maxLength={60} />
        <Button kind="primary" type="submit" disabled={!name.trim()}>
          Add
        </Button>
      </form>
      <Group>
        {data?.books.map((b) => {
          const mine = data.entries.filter((e) => e.bookId === b.clientId);
          const t = totals(mine);
          return (
            <SwipeItem
              key={b.clientId}
              editLabel="Rename"
              onEdit={() => setRenaming({ id: b.clientId, name: b.name })}
              onDelete={() => setDeleting({ id: b.clientId, name: b.name, count: mine.length, quick: b.clientId === current })}
            >
              <Item
                strong
                href={`#/books/${b.clientId}`}
                label={b.name}
                detail={b.clientId === current ? 'Quick add goes here' : `Spent ${formatPaise(t.expense)}`}
                value={<span className={t.net > 0 ? 'ui-income' : ''}>{formatPaise(t.net)}</span>}
                chevron
              />
            </SwipeItem>
          );
        })}
      </Group>
      {renaming && (
        <Sheet title="Rename book" onClose={() => setRenaming(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renaming.name.trim()) void store.renameBook(renaming.id, renaming.name.trim());
              setRenaming(null);
            }}
          >
            <Field label="Name" value={renaming.name} onChange={(e) => setRenaming({ ...renaming, name: e.target.value })} maxLength={60} />
            <div className="ui-stack">
              <Button kind="primary" block type="submit">
                Save name
              </Button>
            </div>
          </form>
        </Sheet>
      )}
      {deleting && (
        <Sheet title="Delete book?" onClose={() => setDeleting(null)}>
          <p className="ui-sheet-note">
            {deleting.count === 0 ? `“${deleting.name}” has no entries.` : `“${deleting.name}” and its ${deleting.count} ${deleting.count === 1 ? 'entry' : 'entries'} move to Recently deleted.`} You can bring{' '}
            {deleting.count === 0 ? 'it' : 'them'} back from More for {KEEP_DAYS} days.
            {deleting.quick && (next ? ` Quick add will save into “${next.name}” instead.` : ' Quick add will save into a new book called Personal.')}
          </p>
          <div className="ui-stack">
            <Button
              kind="danger"
              block
              onClick={() => {
                const { id, name: bookName } = deleting;
                void store.deleteBook(id);
                showToast(`Deleted “${bookName}”`, () => void store.restoreBook(id));
                setDeleting(null);
              }}
            >
              Delete book
            </Button>
            <Button block onClick={() => setDeleting(null)}>
              Keep it
            </Button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
