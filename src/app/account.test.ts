// "Continue" as a guest never waits for the server: with none to reach, the person is in at once and the account
// is made when one answers.

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('localStorage', memory());
  vi.stubGlobal('window', { confirm: () => true });
});

describe('continuing as a guest', () => {
  it('lets the person in with no server, and keeps the name for later', async () => {
    // A static host answers /api with the app's own page: not JSON.
    vi.stubGlobal('fetch', async () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }));
    const { continueAsGuest, syncNow } = await import('./account');
    continueAsGuest('  swift-otter-42 ');
    await syncNow();
    expect(localStorage.getItem('flowbook.guestName')).toBe('swift-otter-42');
    expect(localStorage.getItem('flowbook.account')).toBeNull();
  });

  it('makes the account once a server answers', async () => {
    const reply = { user: { id: 7, email: '', name: 'swift-otter-42', guest: true }, defaultBookId: 'book-1' };
    const sync = { seq: 1, books: [], entries: [], wordRules: [] };
    vi.stubGlobal('fetch', async (url: string) => Response.json(url.endsWith('/auth/guest') ? reply : sync));
    const { continueAsGuest, syncNow } = await import('./account');
    continueAsGuest('swift-otter-42');
    await syncNow();
    expect(JSON.parse(localStorage.getItem('flowbook.account') as string)).toMatchObject({ id: 7, guest: true });
    expect(localStorage.getItem('flowbook.guestName')).toBeNull();
  });
});
