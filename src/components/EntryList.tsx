// The entries of one book, grouped by day like Home's. Tapping one opens it for editing; swiping it left deletes, and both offer Undo.

import { useMemo, useState, type ReactElement } from 'react';
import { label, signed } from '../lib/entryText';
import { store, type Book, type Entry } from '../lib/store/store';
import { EntryGroups } from './EntryGroups';
import { EntrySheet } from './EntrySheet';
import { showToast } from '../app/toast';

export function EntryList({ entries, books, allEntries }: { entries: Entry[]; books: Book[]; allEntries: Entry[] }): ReactElement {
  const [open, setOpen] = useState<Entry | null>(null);
  const knownTags = useMemo(() => [...new Set(allEntries.flatMap((e) => e.tags))].slice(0, 12), [allEntries]);
  const bookName = books.length > 1 ? new Map(books.map((b) => [b.clientId, b.name])) : null;
  const remove = (entry: Entry) => {
    void store.deleteEntry(entry.clientId);
    showToast(`Deleted ${signed(entry)} ${label(entry)}`, () => void store.restoreEntry(entry.clientId));
    setOpen(null);
  };

  return (
    <>
      {entries.length > 0 && (
        <div className="ui-group-body">
          <EntryGroups entries={entries} bookName={bookName} onOpen={setOpen} onDelete={remove} />
        </div>
      )}
      {open && (
        <EntrySheet
          entry={open}
          books={books}
          knownTags={knownTags}
          onClose={() => setOpen(null)}
          onDelete={() => remove(open)}
        />
      )}
    </>
  );
}
