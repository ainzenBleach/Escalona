/**
 * Testes para parseDate - verifica uso correto de Date
 */

import { describe, it, expect } from 'bun:test';
import { parseDate, addDays } from '../src/index';

describe('parseDate', () => {
  it('parseDate("2026-12-07") deve retornar Date para segunda-feira', () => {
    const date = parseDate('2026-12-07');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11); // dezembro = índice 11
    expect(date.getDate()).toBe(7);
    expect(date.getDay()).toBe(1); // segunda-feira
  });

  it('parseDate("2026-12-31") deve retornar Date para quinta-feira', () => {
    const date = parseDate('2026-12-31');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(31);
    // 2026-12-31 é quinta-feira (getDay() = 4)
    expect(date.getDay()).toBe(4);
  });

  it('parseDate("2027-01-01") deve retornar Date para sexta-feira', () => {
    const date = parseDate('2027-01-01');
    expect(date.getFullYear()).toBe(2027);
    expect(date.getMonth()).toBe(0); // janeiro = índice 0
    expect(date.getDate()).toBe(1);
    expect(date.getDay()).toBe(5); // sexta-feira
  });
});

describe('parseDate + addDays (virada de ano)', () => {
  it('31/12/2026 + 1 dia = 01/01/2027', () => {
    const date = parseDate('2026-12-31');
    const nextDay = addDays('2026-12-31', 1);
    expect(nextDay).toBe('2027-01-01');
  });

  it('30/11/2026 + 1 dia = 01/12/2026', () => {
    const date = parseDate('2026-11-30');
    const nextDay = addDays('2026-11-30', 1);
    expect(nextDay).toBe('2026-12-01');
  });

  it('28/02/2027 + 1 dia = 01/03/2027', () => {
    const nextDay = addDays('2027-02-28', 1);
    expect(nextDay).toBe('2027-03-01');
  });
});