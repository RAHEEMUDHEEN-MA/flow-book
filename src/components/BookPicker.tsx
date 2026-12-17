// Which book the next entries go into. Opened from the book name on Home; one tap picks and closes.

import type { ReactElement } from 'react';
import { store, type Book } from '../lib/store/store';
import { Chip } from './ui/Chip';
import { Sheet } from './ui/Sheet';

export function BookPicker({ books, current, onClose }: { books: Book[]; current: string; onClose: () => void }): ReactElement {
  return (
    <Sheet title="Add entries to" onClose={onClose}>
      <div className="ui-book-list">
        {books.map((b) => (
          <Chip
            key={b.clientId}
            word={b.name}
            aria-pressed={b.clientId === current}
            onClick={() => {
              void store.setDefaultBook(b.clientId);
              onClose();
            }}
          />
        ))}
      </div>
      <a className="ui-btn ui-btn-link ui-gap-top" href="#/books" onClick={onClose}>
        Manage books
      </a>
    </Sheet>
  );
}
