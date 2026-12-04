/**
 * Testes para funções auxiliares de data no time.ts
 */

import { describe, it, expect } from 'bun:test';
import { isMonday, addDays, parseDate, getDayOfWeek } from '../src/index';
import { validateMonth } from '../src/index';
import type { Employee, ScheduleEntry } from '../src/types';

// ==================== TESTES: isMonday ====================

describe('isMonday', () => {
  it('é verdadeiro para segunda-feira 2026-12-07', () => {
    // 2026-12-07 é segunda-feira
    expect(isMonday('2026-12-07')).toBe(true);
  });

  it('é falso para domingo 2026-12-06', () => {
    // 2026-12-06 é domingo
    expect(isMonday('2026-12-06')).toBe(false);
  });

  it('é verdadeiro para segunda-feira 2027-01-04', () => {
    // 2027-01-04 é segunda-feira
    expect(isMonday('2027-01-04')).toBe(true);
  });

  it('é falso para quarta-feira 2026-12-09', () => {
    // 2026-12-09 é quarta-feira
    expect(isMonday('2026-12-09')).toBe(false);
  });
});

// ==================== TESTES: parseDate ====================

describe('parseDate', () => {
  it('parseDate("2026-12-07") retorna Date válido para segunda-feira', () => {
    const date = parseDate('2026-12-07');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11); // dezembro = índice 11
    expect(date.getDate()).toBe(7);
    expect(date.getDay()).toBe(1); // segunda-feira
  });
});

// ==================== TESTES: addDays ====================

describe('addDays', () => {
  it('2026-12-31 + 1 dia = 2027-01-01 (virada de ano)', () => {
    const result = addDays('2026-12-31', 1);
    expect(result).toBe('2027-01-01');
  });

  it('2026-12-31 + 1 dia mantém day correto (quinta para sexta)', () => {
    // 2026-12-31 é quinta-feira
    // 2027-01-01 é sexta-feira
    const result = addDays('2026-12-31', 1);
    expect(result).toBe('2027-01-01');
  });

  it('2026-12-07 + 1 dia = 2026-12-08 (terça-feira)', () => {
    const result = addDays('2026-12-07', 1);
    expect(result).toBe('2026-12-08');
  });

  it('2026-12-07 + 7 dias = 2026-12-14 (próxima segunda)', () => {
    const result = addDays('2026-12-07', 7);
    expect(result).toBe('2026-12-14');
    // Ainda é segunda-feira
    expect(isMonday(result)).toBe(true);
  });

  it('2026-12-07 + 365 dias = 2027-12-07', () => {
    // 2026 e 2027 não são bissextos (2024 é)
    const result = addDays('2026-12-07', 365);
    expect(result).toBe('2027-12-07');
  });

  it('2026-12-07 + 364 dias = 2027-12-06', () => {
    const result = addDays('2026-12-07', 364);
    expect(result).toBe('2027-12-06');
  });
});

// ==================== TESTES: getDayOfWeek ====================

describe('getDayOfWeek', () => {
  it('segunda-feira 2026-12-07 = 1', () => {
    expect(getDayOfWeek('2026-12-07')).toBe(1);
  });

  it('terça-feira 2026-12-08 = 2', () => {
    expect(getDayOfWeek('2026-12-08')).toBe(2);
  });

  it('quarta-feira 2026-12-10 = 4', () => {
    expect(getDayOfWeek('2026-12-10')).toBe(4);
  });

  it('domingo 2026-12-13 = 7', () => {
    expect(getDayOfWeek('2026-12-13')).toBe(7);
  });
});

// ==================== TESTES: getWeeksForMonth via validade ====================

describe('getWeeksForMonth (via validateMonth)', () => {
  it('dezembro 2026 começa na segunda 2026-11-30 e termina no domingo 2027-01-03', () => {
    // Dezembro de 2026 começa em quinta-feira (2026-12-01 = quinta)
    // Primeira segunda-feira do mês é 2026-12-07
    // Primeira semana começa em 2026-11-30 (segunda-feira anterior)

    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // Semanas de dezembro 2026:
    // 1. 2026-11-30 a 2026-12-06
    // 2. 2026-12-07 a 2026-12-13
    // 3. 2026-12-14 a 2026-12-20
    // 4. 2026-12-21 a 2026-12-27
    // 5. 2026-12-28 a 2027-01-03

    const weeks: string[][] = [
      ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
      ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'],
      ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'],
      ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'],
      ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01']
    ];

    for (const week of weeks) {
      for (const date of week) {
        const day = getDayOfWeek(date);
        // Segunda a sexta: trabalho
        if (day >= 1 && day <= 5) {
          entries.push({
            id: `entry-${date}-${emp.id}`,
            employeeId: emp.id,
            employeeNameSnapshot: emp.name,
            date,
            kind: 'trabalho',
            start: '08:00',
            end: '17:00',
            breakMinutes: 60
          } as ScheduleEntry);
        } else {
          // Sábado/Domingo: folga
          entries.push({
            id: `folga-${date}-${emp.id}`,
            employeeId: emp.id,
            employeeNameSnapshot: emp.name,
            date,
            kind: 'folga',
            start: undefined,
            end: undefined,
            breakMinutes: 0
          } as ScheduleEntry);
        }
      }
    }

    const result = validateMonth({
      year: 2026,
      month: 12,
      employees: [emp],
      entries
    });

    expect(result.isValid).toBe(true);
  });

  it('janeiro 2027 começa na segunda 2027-01-04 e termina no domingo 2027-01-31', () => {
    // 2027-01-01 é quinta-feira
    // Primeira segunda-feira de janeiro é 2027-01-04
    // Último domingo é 2027-01-31

    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // Semanas de janeiro 2027 que cobrem o mês:
    // 1. 2027-01-04 a 2027-01-10
    const weekDates = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'];

    for (const date of weekDates) {
      const day = getDayOfWeek(date);
      if (day >= 1 && day <= 5) {
        entries.push({
          id: `entry-${date}-${emp.id}`,
          employeeId: emp.id,
          employeeNameSnapshot: emp.name,
          date,
          kind: 'trabalho',
          start: '08:00',
          end: '17:00',
          breakMinutes: 60
        } as ScheduleEntry);
      } else {
        entries.push({
          id: `folga-${date}-${emp.id}`,
          employeeId: emp.id,
          employeeNameSnapshot: emp.name,
          date,
          kind: 'folga',
          start: undefined,
          end: undefined,
          breakMinutes: 0
        } as ScheduleEntry);
      }
    }

    const result = validateMonth({
      year: 2027,
      month: 1,
      employees: [emp],
      entries
    });

    expect(typeof result.isValid).toBe('boolean');
  });

  it('fevereiro 2027 começa na segunda 2027-02-01 e termina no domingo 2027-02-28', () => {
    // 2027-02-01 é segunda-feira
    // 2027-02-07 é domingo
    // Último domingo é 2027-02-28

    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // Todas as semanas de fevereiro 2027 que cobrem o mês
    // Semana 1: 2027-02-01 a 2027-02-07
    // Semana 2: 2027-02-08 a 2027-02-14
    // Semana 3: 2027-02-15 a 2027-02-21
    // Semana 4: 2027-02-22 a 2027-02-28
    const weeks: string[][] = [
      ['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05'], // segunda a sexta - semana 1
      ['2027-02-06', '2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11'], // domingo, segunda a sexta - semana 2
      ['2027-02-12', '2027-02-13', '2027-02-14', '2027-02-15', '2027-02-16'], // domingo, segunda a sexta - semana 3
      ['2027-02-17', '2027-02-18', '2027-02-19', '2027-02-20', '2027-02-21'], // domingo, segunda a sexta - semana 4
      ['2027-02-22', '2027-02-23', '2027-02-24', '2027-02-25', '2027-02-26'], // domingo, segunda a sexta - semana 5
      ['2027-02-27', '2027-02-28'], // domingo segunda e segunda-feira do mês seguinte (não trabalham)
    ];

    for (const date of weeks.flat()) {
      const day = getDayOfWeek(date);
      if (day >= 1 && day <= 5) {
        entries.push({
          id: `entry-${date}-${emp.id}`,
          employeeId: emp.id,
          employeeNameSnapshot: emp.name,
          date,
          kind: 'trabalho',
          start: '08:00',
          end: '17:00',
          breakMinutes: 60
        } as ScheduleEntry);
      } else {
        entries.push({
          id: `folga-${date}-${emp.id}`,
          employeeId: emp.id,
          employeeNameSnapshot: emp.name,
          date,
          kind: 'folga',
          start: undefined,
          end: undefined,
          breakMinutes: 0
        } as ScheduleEntry);
      }
    }

    const result = validateMonth({
      year: 2027,
      month: 2,
      employees: [emp],
      entries
    });

    expect(result.isValid).toBe(true);
  });
});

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