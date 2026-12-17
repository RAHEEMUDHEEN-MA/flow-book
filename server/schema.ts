// What a request may contain. Limits are generous: a rejected batch would stop that phone syncing.

import { MAX_AMOUNT_PAISE } from '../src/lib/quickAdd/parse';

const id = { type: 'string', minLength: 1, maxLength: 64 } as const;
const time = { type: 'integer', minimum: 0, maximum: 8_640_000_000_000_000 } as const;
const deletedAt = { type: ['integer', 'null'] } as const;
const tags = { type: 'array', maxItems: 500, items: { type: 'string', maxLength: 500 } } as const;

const record = (required: string[], properties: object) => ({ type: 'object', additionalProperties: false, required, properties });
const list = (items: object) => ({ type: 'array', maxItems: 500, items });

export const syncBody = record(['since', 'changes'], {
  since: { type: 'integer', minimum: 0 },
  changes: record(['books', 'entries', 'wordRules'], {
    books: list(
      record(['clientId', 'name', 'updatedAt', 'deletedAt'], { clientId: id, name: { type: 'string', maxLength: 200 }, updatedAt: time, deletedAt }),
    ),
    entries: list(
      record(['clientId', 'bookId', 'type', 'amountPaise', 'occurredAt', 'description', 'tags', 'source', 'updatedAt', 'deletedAt'], {
        clientId: id,
        bookId: id,
        type: { enum: ['income', 'expense'] },
        amountPaise: { type: 'integer', minimum: 1, maximum: MAX_AMOUNT_PAISE },
        occurredAt: time,
        description: { type: 'string', maxLength: 2000 },
        note: { type: 'string', maxLength: 5000, default: '' },
        tags,
        source: { enum: ['quick', 'chip'] },
        updatedAt: time,
        deletedAt,
      }),
    ),
    wordRules: list(
      record(['word', 'tags', 'uses', 'updatedAt'], { word: { type: 'string', minLength: 1, maxLength: 2000 }, tags, uses: { type: 'integer', minimum: 0 }, updatedAt: time }),
    ),
  }),
});

export const loginBody = record(['credential', 'defaultBookId'], { credential: { type: 'string', minLength: 1, maxLength: 4096 }, defaultBookId: id });

const bookId = id;
const name = { type: 'string', minLength: 1, maxLength: 80 } as const;

export const guestBody = record(['name', 'defaultBookId'], { name, defaultBookId: bookId });
export const recoverBody = record(['code', 'defaultBookId'], { code: { type: 'string', minLength: 1, maxLength: 64 }, defaultBookId: bookId });
export const linkBody = record(['credential'], { credential: { type: 'string', minLength: 1, maxLength: 4096 } });
