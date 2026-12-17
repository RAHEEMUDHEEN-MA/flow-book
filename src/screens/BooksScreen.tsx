import { useEffect, useState, type FormEvent, type ReactElement } from "react";
import { useData } from "../app/useStore";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { Sheet } from "../components/ui/Sheet";
import { SwipeItem } from "../components/ui/SwipeItem";
import { Group, Item } from "../components/ui/Group";
import { PageHeader } from "../components/ui/PageHeader";
import { totals } from "../lib/entryText";
import { formatPaise } from "../lib/money";
import { store } from "../lib/store/store";

export function BooksScreen(): ReactElement {
  const { data } = useData();
  const [name, setName] = useState("");
  const [current, setCurrent] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [deleting, setDeleting] = useState<{
    id: string;
    name: string;
    count: number;
    quick: boolean;
  } | null>(null);

  useEffect(() => {
    if (data) void store.defaultBookId().then(setCurrent);
  }, [data]);

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    void store.addBook(name.trim());
    setName("");
  };

  return (
    <main className="page">
      <PageHeader title="Books" />
      <form className="ui-add" onSubmit={add}>
        <input
          className="ui-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New book, such as Trip"
          aria-label="New book name"
          maxLength={60}
        />
        <Button kind="primary" type="submit" disabled={!name.trim()}>
          Add
        </Button>
      </form>
      <Group>
        {data?.books.map((b) => {
          const t = totals(data.entries.filter((e) => e.bookId === b.clientId));
          const count = data.entries.filter(
            (e) => e.bookId === b.clientId,
          ).length;
          return (
            <SwipeItem
              key={b.clientId}
              editLabel="Rename"
              onEdit={() => setRenaming({ id: b.clientId, name: b.name })}
              // The book that quick add uses cannot be deleted; asking says why, so the option is never just missing.
              onDelete={() =>
                setDeleting({
                  id: b.clientId,
                  name: b.name,
                  count,
                  quick: b.clientId === current,
                })
              }
            >
              <Item
                strong
                href={`#/books/${b.clientId}`}
                label={b.name}
                detail={
                  b.clientId === current
                    ? "Quick add goes here"
                    : `Spent ${formatPaise(t.expense)}`
                }
                value={
                  <span className={t.net > 0 ? "ui-income" : ""}>
                    {formatPaise(t.net)}
                  </span>
                }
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
              if (renaming.name.trim())
                void store.renameBook(renaming.id, renaming.name.trim());
              setRenaming(null);
            }}
          >
            <Field
              label="Name"
              value={renaming.name}
              onChange={(e) =>
                setRenaming({ ...renaming, name: e.target.value })
              }
              maxLength={60}
            />
            <div className="ui-stack">
              <Button kind="primary" block type="submit">
                Save name
              </Button>
            </div>
          </form>
        </Sheet>
      )}
      {deleting && (
        <Sheet
          title={
            deleting.quick
              ? `Can’t delete ${deleting.name} yet`
              : "Delete book?"
          }
          onClose={() => setDeleting(null)}
        >
          <p className="ui-sheet-note">
            {deleting.quick
              ? `Quick add saves into “${deleting.name}”, so it has to stay. Open another book, choose Manage, then “Use for quick add”. After that you can delete this one.`
              : `${deleting.count === 0 ? `“${deleting.name}” has no entries.` : `“${deleting.name}” and its ${deleting.count} ${deleting.count === 1 ? "entry" : "entries"} will be deleted.`} This cannot be undone.`}
          </p>
          <div className="ui-stack">
            {!deleting.quick && (
              <Button
                kind="danger"
                block
                onClick={() => {
                  void store.deleteBook(deleting.id);
                  setDeleting(null);
                }}
              >
                Delete book
              </Button>
            )}
            <Button block onClick={() => setDeleting(null)}>
              {deleting.quick ? "Got it" : "Keep it"}
            </Button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
