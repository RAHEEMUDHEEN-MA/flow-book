import { useMemo, type ReactElement } from 'react';
import { useData } from '../app/useStore';
import { useDeleted } from '../app/useDeleted';
import { EmptyState } from '../components/ui/EmptyState';
import { Group, Item } from '../components/ui/Group';
import { PageHeader } from '../components/ui/PageHeader';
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
  const empty = deleted && deleted.books.length === 0 && deleted.entries.length === 0;

  return (
    <main className="page">
      <PageHeader title="Recently deleted" back={{ href: '#/more', label: 'More' }} />
      <p className="ui-deleted-intro">Deleted books and entries are kept for {KEEP_DAYS} days. Tap one to bring it back; after that it is removed for good.</p>
      {empty && <EmptyState title="Nothing deleted" hint="Books and entries you delete show up here." />}
      {deleted && deleted.books.length > 0 && (
        <Group title="Books">
          {deleted.books.map((b) => (
            <Item
              key={b.clientId}
              strong
              label={b.name}
              detail={`${b.entries} ${b.entries === 1 ? 'entry' : 'entries'} · ${left(b.deletedAt ?? 0)}`}
              value="Restore"
              tone="accent"
              onClick={() => void store.restoreBook(b.clientId)}
            />
          ))}
        </Group>
      )}
      {deleted && deleted.entries.length > 0 && (
        <Group title="Entries">
          {deleted.entries.map((e) => (
            <Item
              key={e.clientId}
              strong
              label={`${label(e)} · ${signed(e)}`}
              detail={`${bookNames.get(e.bookId) ?? 'Book'} · ${left(e.deletedAt ?? 0)}`}
              value="Restore"
              tone="accent"
              onClick={() => void store.restoreEntry(e.clientId)}
            />
          ))}
        </Group>
      )}
    </main>
  );
}
