import { describe, expect, it } from 'vitest';
import { checkRegistration, type Registration } from './update';

/** A service worker that can be moved through its states by the test. */
const worker = (state: ServiceWorkerState) => {
  const target = new EventTarget();
  const w = Object.assign(target, { state }) as unknown as ServiceWorker & { state: ServiceWorkerState };
  const move = (next: ServiceWorkerState) => {
    w.state = next;
    target.dispatchEvent(new Event('statechange'));
  };
  return { w, move };
};

const reg = (over: Partial<Registration> = {}): Registration => ({ update: () => Promise.resolve(), installing: null, waiting: null, ...over });

describe('checkRegistration', () => {
  it('says it could not check when the server cannot be reached', async () => {
    expect(await checkRegistration(reg({ update: () => Promise.reject(new Error('offline')) }), () => false)).toEqual({ ok: false });
  });
  it('says there is nothing newer when no new worker turns up', async () => {
    expect(await checkRegistration(reg(), () => false)).toEqual({ ok: true, available: false });
  });
  it('waits for a new worker to take over, then says an update is ready', async () => {
    const { w, move } = worker('installing');
    let ready = false;
    const result = checkRegistration(reg({ installing: w }), () => ready, 1000);
    setTimeout(() => {
      move('installed');
      ready = true; // the page hears of the takeover
      move('activated');
    }, 20);
    expect(await result).toEqual({ ok: true, available: true });
  });
  it('gives up on a worker that never finishes', async () => {
    const { w } = worker('installing');
    expect(await checkRegistration(reg({ installing: w }), () => false, 30)).toEqual({ ok: true, available: false });
  });
  it('gives up on a worker that fails to install', async () => {
    const { w, move } = worker('installing');
    const result = checkRegistration(reg({ installing: w }), () => false, 1000);
    setTimeout(() => move('redundant'), 10);
    expect(await result).toEqual({ ok: true, available: false });
  });
  it('knows an update that was already ready', async () => {
    expect(await checkRegistration(reg(), () => true)).toEqual({ ok: true, available: true });
  });
});
