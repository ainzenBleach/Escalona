/**
 * Testes de Transição de Vigências
 * Limites semanais 44h -> 42h (16/12/2026) -> 40h (16/12/2027)
 */

import { describe, it, expect } from 'bun:test';
import { validateWeek, getWeeklyHoursLimit, getWeeklyRestMin, hoursBetween } from '../src/index';
import type { WeekInput, ScheduleEntry, Employee } from '../src/types';
import { buildWeek43h } from './helpers';

// ==================== HELPERS ====================

function createEmployee(overrides: Partial<{
  id: string; name: string; contractType: '5x2' | '6x1' | '12x36' | 'custom';
  dailyHours: number; daysOffPerWeek: number; color: string;
}> = {}): Employee {
  return {
    id: overrides.id || `emp-${Math.random().toString(36).slice(2, 7)}`,
    name: overrides.name || 'Funcionário Teste',
    contractType: overrides.contractType || '5x2',
    dailyHours: overrides.dailyHours,
    daysOffPerWeek: overrides.daysOffPerWeek,
    color: overrides.color || '#ff0000',
    deletedAt: undefined
  };
}

function createEntry(overrides: Partial<{
  id: string; employeeId: string; employeeNameSnapshot: string;
  date: string; kind: 'trabalho' | 'folga'; start: string; end: string; breakMinutes: number;
}> = {}): ScheduleEntry {
  return {
    id: overrides.id || `entry-${Math.random().toString(36).slice(2, 7)}`,
    employeeId: overrides.employeeId || '',
    employeeNameSnapshot: overrides.employeeNameSnapshot || '',
    date: overrides.date || '2026-12-07',
    kind: overrides.kind || 'trabalho',
    start: overrides.start || '08:00',
    end: overrides.end || '17:00',
    breakMinutes: overrides.breakMinutes || 60
  };
}

// ==================== TESTES: TRANSIÇÃO 44H -> 42H -> 40H ====================

describe('Transição de vigências de limites', () => {
  it('semana 07/12 a 13/12/2026: limite 44h', () => {
    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // 5 dias de trabalho (7 a 11 de dezembro) + 2 de folga
    const workDates = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];
    for (const date of workDates) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho',
        start: '08:00',
        end: '12:00', // 5h x 5 = 25h na semana
        breakMinutes: 60
      }));
    }
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-12', kind: 'folga' }));
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-13', kind: 'folga' }));

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);

    expect(getWeeklyHoursLimit('2026-12-07')).toBe(44);
    expect(getWeeklyRestMin('2026-12-07')).toBe(1);
    expect(result.errors.find(e => e.code === 'weekly_hours_limit')).toBeUndefined();
    expect(result.errors.find(e => e.code === 'weekly_rest')).toBeUndefined();
  });

  it('semana 14/12/2026: limite 42h (cruza 16/12)', () => {
    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // 14 a 18 de dezembro de 2026 (5 dias de trabalho)
    const weekDates = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
    for (const date of weekDates) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho'
      }));
    }
    // Folgas nos finais de semana
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-19', kind: 'folga' }));
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-20', kind: 'folga' }));

    const input: WeekInput = {
      weekStart: '2026-12-14',
      employees: [emp],
      entries
    };

    expect(getWeeklyHoursLimit('2026-12-14')).toBe(42);
    expect(getWeeklyRestMin('2026-12-14')).toBe(2);
  });

  it('semana 13/12/2027: limite 40h', () => {
    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // 13 a 17 de dezembro de 2027 (5 dias de trabalho)
    const weekDates = ['2027-12-13', '2027-12-14', '2027-12-15', '2027-12-16', '2027-12-17'];
    for (const date of weekDates) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho'
      }));
    }

    const input: WeekInput = {
      weekStart: '2027-12-13',
      employees: [emp],
      entries
    };

    expect(getWeeklyHoursLimit('2027-12-13')).toBe(40);
  });
});

// ==================== TESTES: CARGA SEMANAL ISOLADA ====================

describe('Testes de carga semanal isolados', () => {
  it('43h na semana 07/12/2026: SEM erro de carga semanal (limite 44h)', () => {
    const emp = createEmployee();
    const entries = buildWeek43h('2026-12-07', emp.id, emp.name);

    // Verificar que a soma é exatamente 43h
    const totalHours = entries
      .filter(e => e.kind === 'trabalho')
      .reduce((sum, e) => sum + hoursBetween(e.start!, e.end!, e.breakMinutes || 0), 0);
    expect(totalHours).toBe(43);

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);

    expect(result.errors.find(e => e.code === 'weekly_hours_limit')).toBeUndefined();
  });

  it('43h na semana 14/12/2026: COM erro de carga semanal (limite 42h)', () => {
    const emp = createEmployee();
    const entries = buildWeek43h('2026-12-14', emp.id, emp.name);

    // Verificar que a soma é exatamente 43h
    const totalHours = entries
      .filter(e => e.kind === 'trabalho')
      .reduce((sum, e) => sum + hoursBetween(e.start!, e.end!, e.breakMinutes || 0), 0);
    expect(totalHours).toBe(43);

    const input: WeekInput = {
      weekStart: '2026-12-14',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);

    const error = result.errors.find(e => e.code === 'weekly_hours_limit');
    expect(error).toBeDefined();
    expect(error?.message).toContain('42h');
  });
});

// ==================== TESTES: DESCANSO SEMANAL ISOLADO ====================

describe('Testes de descanso semanal isolados', () => {
  it('semana 14/12/2026 com 1 folga: COM erro de descanso (mínimo 2)', () => {
    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // 6 dias de trabalho + 1 folga
    for (let i = 0; i < 6; i++) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: `2026-12-1${4 + i}`, // 14 a 19 de dezembro
        kind: 'trabalho'
      }));
    }

    const input: WeekInput = {
      weekStart: '2026-12-14',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);

    expect(result.errors.find(e => e.code === 'weekly_rest')).toBeDefined();
  });

  it('semana 07/12/2026 com 1 folga: SEM erro de descanso (mínimo 1)', () => {
    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // 5 dias de trabalho (7 a 11 de dezembro) + 2 de folga
    const workDates = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];
    for (const date of workDates) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho',
        start: '08:00',
        end: '17:00',
        breakMinutes: 60
      }));
    }
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-12', kind: 'folga' }));
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-13', kind: 'folga' }));

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);

    expect(result.errors.find(e => e.code === 'weekly_rest')).toBeUndefined();
  });
});

// ==================== TESTES: 6X1 TRANSIÇÃO ====================

describe('6x1 antes e depois de 16/12', () => {
  it('6x1 na semana 07/12/2026: sem erro de aderência', () => {
    const emp = createEmployee({ contractType: '6x1' });
    const entries: ScheduleEntry[] = [];

    // 6 dias de trabalho: 7 a 12 de dezembro
    const weekDates = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
    for (const date of weekDates) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho'
      }));
    }

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);

    expect(result.errors.find(e => e.code === 'contract_6x1_expired')).toBeUndefined();
  });

  it('6x1 na semana 14/12/2026: erro de aderência', () => {
    const emp = createEmployee({ contractType: '6x1' });
    const entries: ScheduleEntry[] = [];

    // Semana que cruza 16/12: 14 a 19 de dezembro
    const weekDates = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'];
    for (const date of weekDates) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho'
      }));
    }

    const input: WeekInput = {
      weekStart: '2026-12-14',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);

    expect(result.errors.find(e => e.code === 'contract_6x1_expired')).toBeDefined();
    expect(result.errors.find(e => e.code === 'contract_6x1_expired')?.severity).toBe('erro');
  });
});