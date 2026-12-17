import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { useData } from '../app/useStore';
import { Button } from '../components/ui/Button';
import { Group, Item } from '../components/ui/Group';
import { PageHeader } from '../components/ui/PageHeader';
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
      <PageHeader title="Books" />
      <form className="ui-add" onSubmit={add}>
        <input className="ui-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New book, such as Trip" aria-label="New book name" maxLength={60} />
        <Button kind="primary" type="submit" disabled={!name.trim()}>
          Add
        </Button>
      </form>
      <Group>
        {data?.books.map((b) => {
          const t = totals(data.entries.filter((e) => e.bookId === b.clientId));
          return (
            <Item
              key={b.clientId}
              strong
              href={`#/books/${b.clientId}`}
              label={b.name}
              detail={b.clientId === current ? 'Quick add goes here' : `Spent ${formatPaise(t.expense)}`}
              value={<span className={t.net > 0 ? 'ui-income' : ''}>{formatPaise(t.net)}</span>}
              chevron
            />
          );
        })}
      </Group>
    </main>
  );
}
