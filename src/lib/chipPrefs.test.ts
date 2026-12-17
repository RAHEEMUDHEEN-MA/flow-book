import { describe, expect, it } from 'vitest';
import { clearAmount, EMPTY_PREFS, hide, pin, readPrefs, setAmount, unhide, unpin } from './chipPrefs';

describe('chipPrefs', () => {
  it('pins in order and ignores case', () => {
    expect(pin(pin(EMPTY_PREFS, 'Chai'), 'bus').pinned).toEqual(['chai', 'bus']);
    expect(pin(pin(EMPTY_PREFS, 'chai'), 'CHAI').pinned).toEqual(['chai']);
    expect(unpin(pin(EMPTY_PREFS, 'chai'), 'Chai').pinned).toEqual([]);
  });
  it('removing unpins and forgets the amount; logging it again brings it back', () => {
    const p = hide(setAmount(pin(EMPTY_PREFS, 'chai'), 'chai', 1500), 'Chai');
    expect(p).toEqual({ hidden: ['chai'], pinned: [], amounts: {} });
    expect(unhide(p, 'chai').hidden).toEqual([]);
    expect(unhide(EMPTY_PREFS, 'chai')).toBe(EMPTY_PREFS);
  });
  it('sets and clears a usual amount', () => {
    const p = setAmount(EMPTY_PREFS, 'Chai', 1500);
    expect(p.amounts).toEqual({ chai: 1500 });
    expect(clearAmount(p, 'chai').amounts).toEqual({});
  });
  it('reads damaged storage as empty', () => {
    for (const raw of [null, '', '{', 'null', '5', '"x"', '[]']) expect(readPrefs(raw)).toEqual(EMPTY_PREFS);
    expect(readPrefs('{"hidden":["a",1],"pinned":"no","amounts":{"a":0,"b":1.5,"c":200}}')).toEqual({ hidden: ['a'], pinned: [], amounts: { c: 200 } });
  });
});
