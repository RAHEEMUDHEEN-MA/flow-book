import { useState, type FormEvent, type ReactElement } from 'react';
import { fromDateInput, isSensibleDate, toDateInput } from '../lib/day';
import { paiseToInput } from '../lib/money';
import { parseQuickAdd } from '../lib/quickAdd/parse';
import { store, type Book, type Entry } from '../lib/store/store';
import { parseTags } from '../lib/wordMemory';
import { Button } from './ui/Button';
import { Chip } from './ui/Chip';
import { Field } from './ui/Field';
import { Segmented } from './ui/Segmented';
import { Sheet } from './ui/Sheet';
import { Status } from './ui/Status';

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
      <form onSubmit={(e) => void save(e)}>
        <div className="ui-gap-bottom">
          <Segmented
            label="Type"
            value={type}
            onChange={setType}
            options={[
              { value: 'expense', label: 'Expense' },
              { value: 'income', label: 'Income' },
            ]}
          />
        </div>
        <Field label="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" error={error.startsWith('Enter') ? error : undefined} />
        <Field label="What" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
        <Field label="When" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} required error={error === 'Check the date' ? error : undefined} />
        <Field label="Tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="food, travel" autoCapitalize="none" maxLength={200} />
        {knownTags.length > 0 && (
          <div className="ui-tags">
            {knownTags.map((t) => (
              <Chip
                key={t}
                word={t}
                aria-pressed={chosen.includes(t)}
                onClick={() => setTags((chosen.includes(t) ? chosen.filter((x) => x !== t) : [...chosen, t]).join(', '))}
              />
            ))}
          </div>
        )}
        {books.length > 1 && (
          <div className="ui-field">
            <label htmlFor="entry-book">Book</label>
            <select id="entry-book" value={bookId} onChange={(e) => setBookId(e.target.value)}>
              {books.map((b) => (
                <option key={b.clientId} value={b.clientId}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="ui-field">
          <label htmlFor="entry-note">Note</label>
          <textarea id="entry-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} />
        </div>
        {error === 'Could not save on this phone' && <Status tone="error">{error}</Status>}
        <div className="ui-sheet-foot">
          <Button kind="danger" type="button" onClick={onDelete}>
            Delete
          </Button>
          <Button kind="primary" type="submit" className="ui-grow">
            Save
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
