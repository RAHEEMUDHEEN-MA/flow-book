import { useMemo, useState, type ReactElement } from 'react';
import { useData } from '../app/useStore';
import { useDeleted } from '../app/useDeleted';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { Group, Item } from '../components/ui/Group';
import { PageHeader } from '../components/ui/PageHeader';
import { Sheet } from '../components/ui/Sheet';
import { SwipeItem } from '../components/ui/SwipeItem';
import { label, signed } from '../lib/entryText';
import { KEEP_DAYS, daysLeft, store } from '../lib/store/store';

const left = (deletedAt: number): string => {
  const d = daysLeft(deletedAt, Date.now());
  return d === 1 ? 'Last day' : `${d} days left`;
};

export function RecentlyDeletedScreen(): ReactElement {
  const deleted = useDeleted();
  const { data } = useData();
  const bookNames = useMemo(() => new Map(data?.books.map((b) => [b.clientId, b.name])), [data]);
  const [erasing, setErasing] = useState<{ kind: 'book' | 'entry'; id: string; name: string } | null>(null);
  const empty = deleted && deleted.books.length === 0 && deleted.entries.length === 0;

  return (
    <main className="page">
      <PageHeader title="Recently deleted" back={{ href: '#/more', label: 'More' }} />
      <p className="ui-deleted-intro">Deleted books and entries are kept for {KEEP_DAYS} days. Swipe right to bring one back, or left to delete it for good. After that it is removed anyway.</p>
      {empty && <EmptyState title="Nothing deleted" hint="Books and entries you delete show up here." />}
      {deleted && deleted.books.length > 0 && (
        <Group title="Books">
          {deleted.books.map((b) => (
            <SwipeItem
              key={b.clientId}
              editLabel="Restore"
              editIcon="undo"
              onEdit={() => void store.restoreBook(b.clientId)}
              onDelete={() => setErasing({ kind: 'book', id: b.clientId, name: b.name })}
            >
              <Item strong label={b.name} detail={`${b.entries} ${b.entries === 1 ? 'entry' : 'entries'} · ${left(b.deletedAt ?? 0)}`} />
            </SwipeItem>
          ))}
        </Group>
      )}
      {deleted && deleted.entries.length > 0 && (
        <Group title="Entries">
          {deleted.entries.map((e) => (
            <SwipeItem
              key={e.clientId}
              editLabel="Restore"
              editIcon="undo"
              onEdit={() => void store.restoreEntry(e.clientId)}
              onDelete={() => setErasing({ kind: 'entry', id: e.clientId, name: label(e) })}
            >
              <Item strong label={`${label(e)} · ${signed(e)}`} detail={`${bookNames.get(e.bookId) ?? 'Book'} · ${left(e.deletedAt ?? 0)}`} />
            </SwipeItem>
          ))}
        </Group>
      )}
      {erasing && (
        <Sheet title="Delete for good?" onClose={() => setErasing(null)}>
          <p className="ui-sheet-note">
            “{erasing.name}” {erasing.kind === 'book' ? 'and its entries will be' : 'will be'} removed now, and can’t be brought back.
          </p>
          <div className="ui-stack">
            <Button
              kind="danger"
              block
              onClick={() => {
                void store.deleteForever(erasing.kind, erasing.id);
                setErasing(null);
              }}
            >
              Delete for good
            </Button>
            <Button block onClick={() => setErasing(null)}>
              Keep it
            </Button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
