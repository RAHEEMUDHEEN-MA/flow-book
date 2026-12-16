import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { useData } from '../app/useStore';
import { totals } from '../lib/entryText';
import { formatPaise } from '../lib/money';
import { store } from '../lib/store/store';

export function BooksScreen(): ReactElement {
  const { data } = useData();
  const [name, setName] = useState('');
  const [current, setCurrent] = useState('');

  useEffect(() => {
    if (data) void store.defaultBookId().then(setCurrent);
  }, [data]);

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    void store.addBook(name.trim());
    setName('');
  };

  return (
    <main className="page">
      <h1 className="page-title">Books</h1>
      <form className="quick" onSubmit={add}>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="New book, such as Trip" aria-label="New book name" maxLength={60} />
        <button className="btn primary" type="submit">
          Add
        </button>
      </form>
      <div className="card list">
        {data?.books.map((b) => {
          const t = totals(data.entries.filter((e) => e.bookId === b.clientId));
          return (
            <a key={b.clientId} className="list-item" href={`#/books/${b.clientId}`}>
              <span className="grow">
                <span className="name">{b.name}</span>
                <span className="tiny faint">{b.clientId === current ? 'Quick add goes here' : `Spent ${formatPaise(t.expense)}`}</span>
              </span>
              <span className={`strong num ${t.net > 0 ? 'income' : ''}`}>{formatPaise(t.net)}</span>
            </a>
          );
        })}
      </div>
    </main>
  );
}
