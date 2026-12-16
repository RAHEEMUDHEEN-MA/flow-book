import { useState, type FormEvent, type ReactElement } from 'react';
import { fromDateInput, isSensibleDate, toDateInput } from '../lib/day';
import { paiseToInput } from '../lib/money';
import { parseQuickAdd } from '../lib/quickAdd/parse';
import { store, type Book, type Entry } from '../lib/store/store';
import { parseTags } from '../lib/wordMemory';
import { Sheet } from './Sheet';

/** Everything about one entry, all optional to touch. */
export function EntrySheet({
  entry,
  books,
  knownTags,
  onClose,
  onDelete,
}: {
  entry: Entry;
  books: Book[];
  knownTags: string[];
  onClose: () => void;
  onDelete: () => void;
}): ReactElement {
  const [type, setType] = useState(entry.type);
  const [amount, setAmount] = useState(paiseToInput(entry.amountPaise));
  const [description, setDescription] = useState(entry.description);
  const [date, setDate] = useState(toDateInput(entry.occurredAt));
  const [tags, setTags] = useState(entry.tags.join(', '));
  const [note, setNote] = useState(entry.note ?? '');
  const [bookId, setBookId] = useState(entry.bookId);
  const [error, setError] = useState('');

  const chosen = parseTags(tags);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    // The amount box takes what quick add takes (1,200 or 2k), but only an amount.
    const parsed = parseQuickAdd(amount);
    if (!parsed.ok || parsed.description) {
      setError('Enter an amount, like 120 or 99.50');
      return;
    }
    const moved = date !== toDateInput(entry.occurredAt) ? fromDateInput(date) : entry.occurredAt;
    if (!isSensibleDate(moved, Date.now())) {
      setError('Check the date');
      return;
    }
    try {
      await store.updateEntry(entry.clientId, {
        type,
        amountPaise: parsed.amountPaise,
        description: description.trim(),
        occurredAt: moved,
        tags: chosen,
        note: note.trim(),
        bookId,
      });
      onClose();
    } catch (e) {
      console.error('Could not save the entry', e);
      setError('Could not save on this phone');
    }
  };

  return (
    <Sheet title="Edit entry" onClose={onClose}>
      <form className="form" onSubmit={(e) => void save(e)}>
        <div className="segmented">
          {(['expense', 'income'] as const).map((t) => (
            <button type="button" key={t} aria-pressed={type === t} onClick={() => setType(t)}>
              {t === 'expense' ? 'Expense' : 'Income'}
            </button>
          ))}
        </div>
        <label>
          Amount
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
        </label>
        <label>
          What
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
        </label>
        <label>
          When
          <input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label>
          Tags
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="food, travel" autoCapitalize="none" maxLength={200} />
        </label>
        {knownTags.length > 0 && (
          <div className="chips">
            {knownTags.map((t) => (
              <button
                type="button"
                key={t}
                className="chip"
                aria-pressed={chosen.includes(t)}
                onClick={() => setTags((chosen.includes(t) ? chosen.filter((x) => x !== t) : [...chosen, t]).join(', '))}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        {books.length > 1 && (
          <label>
            Book
            <select value={bookId} onChange={(e) => setBookId(e.target.value)}>
              {books.map((b) => (
                <option key={b.clientId} value={b.clientId}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Note
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} />
        </label>
        {error && <p className="quick-note bad">{error}</p>}
        <button className="btn primary block" type="submit">
          Save
        </button>
        <button className="btn danger block" type="button" onClick={onDelete}>
          Delete
        </button>
      </form>
    </Sheet>
  );
}
