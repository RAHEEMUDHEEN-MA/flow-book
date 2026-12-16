import { describe, expect, it } from 'vitest';
import { MAX_AMOUNT_PAISE, parseQuickAdd } from './parse';

const expense = (amountPaise: number, description: string) => ({ ok: true, type: 'expense', amountPaise, description });
const income = (amountPaise: number, description: string) => ({ ok: true, type: 'income', amountPaise, description });
const error = (code: string) => ({ ok: false, error: code });

describe('parseQuickAdd: cases from the plan', () => {
  it.each([
    ['120 chai', expense(12000, 'chai')],
    ['chai 120', expense(12000, 'chai')],
    ['+5000 salary', income(500000, 'salary')],
    ['1,200 rent', expense(120000, 'rent')],
    ['99.50 milk', expense(9950, 'milk')],
    ['chai', error('no-amount')],
    ['120 chai 2 cups', expense(12000, 'chai 2 cups')],
  ])('%s', (input, expected) => {
    expect(parseQuickAdd(input)).toEqual(expected);
  });
});

describe('parseQuickAdd: where the amount is', () => {
  it.each([
    ['a number at the end, with other numbers before it', 'chai 2 cups 120', expense(12000, 'chai 2 cups')],
    ['the start wins over the end', '120 chai 2', expense(12000, 'chai 2')],
    ['a number only in the middle is not an amount', 'chai 2 cups', error('no-amount')],
    ['the amount alone, with no words', '120', expense(12000, '')],
    ['a number glued to a word is not an amount', '120chai', error('no-amount')],
    ['"2kg" is not 2 thousand', '2kg rice', error('no-amount')],
    ['"2kg" stays in the words', 'rice 2kg 120', expense(12000, 'rice 2kg')],
    ['words starting with "rs" are not a currency', '120 rsvp party', expense(12000, 'rsvp party')],
  ])('%s: %s', (_why, input, expected) => {
    expect(parseQuickAdd(input)).toEqual(expected);
  });
});

describe('parseQuickAdd: income and expense signs', () => {
  it.each([
    ['+5000 salary', income(500000, 'salary')],
    ['+ 5000 salary', income(500000, 'salary')],
    ['salary +5000', income(500000, 'salary')],
    ['-120 chai', expense(12000, 'chai')],
    ['- 120 chai', expense(12000, 'chai')],
    ['−120 chai', expense(12000, 'chai')], // the Unicode minus sign
    ['chai -120', expense(12000, 'chai')],
    ['+₹5000 salary', income(500000, 'salary')],
  ])('%s', (input, expected) => {
    expect(parseQuickAdd(input)).toEqual(expected);
  });
});

describe('parseQuickAdd: rupee sign and "rs"', () => {
  it.each([
    ['₹120 chai', expense(12000, 'chai')],
    ['₹ 120 chai', expense(12000, 'chai')],
    ['rs 120 chai', expense(12000, 'chai')],
    ['Rs. 120 chai', expense(12000, 'chai')],
    ['RS120 chai', expense(12000, 'chai')],
    ['inr 500 book', expense(50000, 'book')],
    ['120rs chai', expense(12000, 'chai')],
    ['120 rs chai', expense(12000, 'chai')],
    ['120/- chai', expense(12000, 'chai')],
    ['rs 120/- chai', expense(12000, 'chai')],
    ['chai ₹120', expense(12000, 'chai')],
    ['chai rs 120', expense(12000, 'chai')],
    ['chai 120rs', expense(12000, 'chai')],
    ['₨120 chai', expense(12000, 'chai')], // the old rupee sign, read as "Rs"
  ])('%s', (input, expected) => {
    expect(parseQuickAdd(input)).toEqual(expected);
  });
});

describe('parseQuickAdd: commas', () => {
  it.each([
    ['1,20,000 car', expense(12000000, 'car')],
    ['12,34,567 flat', expense(123456700, 'flat')],
    ['1,000 gift', expense(100000, 'gift')],
    ['1,200,000 car', expense(120000000, 'car')],
    ['1,20,000.50 car', expense(12000050, 'car')],
  ])('%s', (input, expected) => {
    expect(parseQuickAdd(input)).toEqual(expected);
  });

  it.each([
    ['commas in the wrong place', '1,2000 rent'],
    ['two digits after the last comma', '12,00 rent'],
  ])('%s are not an amount: %s', (_why, input) => {
    expect(parseQuickAdd(input)).toEqual(error('no-amount'));
  });
});

describe('parseQuickAdd: k for thousand', () => {
  it.each([
    ['2k rent', expense(200000, 'rent')],
    ['2K rent', expense(200000, 'rent')],
    ['1.5k shoes', expense(150000, 'shoes')],
    ['1.15k shoes', expense(115000, 'shoes')],
    ['₹2k rent', expense(200000, 'rent')],
    ['+50k bonus', income(5000000, 'bonus')],
    ['rent 2k', expense(200000, 'rent')],
    ['1.255k shoes', error('too-many-decimals')],
  ])('%s', (input, expected) => {
    expect(parseQuickAdd(input)).toEqual(expected);
  });
});

describe('parseQuickAdd: exact paise', () => {
  it.each([
    ['19.99 snacks', 1999],
    ['0.29 stamp', 29],
    ['0.1 toffee', 10],
    ['4.35 pen', 435],
    ['0120 chai', 12000],
  ])('%s', (input, paise) => {
    expect(parseQuickAdd(input)).toMatchObject({ ok: true, amountPaise: paise });
  });

  it('accepts the largest amount and refuses one paisa more', () => {
    expect(parseQuickAdd('1,00,00,00,000 x')).toMatchObject({ ok: true, amountPaise: MAX_AMOUNT_PAISE });
    expect(parseQuickAdd('1,00,00,00,000.01 x')).toEqual(error('too-large'));
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['0 chai', 'zero-amount'],
    ['0.00 chai', 'zero-amount'],
    ['99.505 milk', 'too-many-decimals'],
    ['1.500 milk', 'too-many-decimals'],
    ['10000000000000 x', 'too-large'],
    ['99999999999999999999999 x', 'too-large'],
  ])('%j is %s', (input, code) => {
    expect(parseQuickAdd(input)).toEqual(error(code));
  });
});

describe('parseQuickAdd: the description', () => {
  it.each([
    ['extra spaces are removed', '  120   masala    chai  ', 'masala chai'],
    ['a separator after the amount is removed', '120 - chai', 'chai'],
    ['a colon before the amount is removed', 'chai: 120', 'chai'],
    ['a comma before the amount is removed', 'chai, 120', 'chai'],
    ['hyphens inside words stay', '120 tea-time snacks', 'tea-time snacks'],
    ['capital letters stay', '450 Petrol HP', 'Petrol HP'],
    ['tabs and new lines become spaces', '120\tchai\nwith  snacks', 'chai with snacks'],
  ])('%s', (_why, input, description) => {
    expect(parseQuickAdd(input)).toMatchObject({ ok: true, description });
  });

  it('reads full-width digits', () => {
    expect(parseQuickAdd('１２０ chai')).toEqual(expense(12000, 'chai'));
  });
});
