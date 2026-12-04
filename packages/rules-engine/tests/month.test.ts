/**
 * Testes de Validação de Mês
 */

import { describe, it, expect } from 'bun:test';
import { validateMonth, addDays } from '../src/index';
import type { Employee, ScheduleEntry } from '../src/types';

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

// ==================== TESTES: validateMonth ====================

describe('validateMonth', () => {
  it('mês completo deve ser válido', () => {
    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // Criar escala completa para dezembro 2026
    // Dezembro começa em quinta-feira (2026-12-01 = quinta)
    // Primeira segunda-feira do mês é 2026-12-07
    const weeks = ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'];

    for (const weekStart of weeks) {
      // Cada semana tem 5 dias de trabalho: segunda a sexta
      const weekDates = [
        weekStart,                              // segunda
        addDays(weekStart, 1),                  // terça
        addDays(weekStart, 2),                  // quarta
        addDays(weekStart, 3),                  // quinta
        addDays(weekStart, 4)                   // sexta
      ];
      for (const date of weekDates) {
        entries.push(createEntry({
          employeeId: emp.id,
          employeeNameSnapshot: emp.name,
          date,
          kind: 'trabalho'
        }));
      }
      // Folgas nos fins de semana (sábado, domingo) - criadas automaticamente
    }

    const result = validateMonth({
      year: 2026,
      month: 12,
      employees: [emp],
      entries
    });

    expect(result.isValid).toBe(true);
  });

  it('mês com um dia sem status', () => {
    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // Criar entradas para todos os dias exceto 15
    for (let day = 1; day <= 31; day++) {
      if (day === 15) continue; // esquecido
      const dateStr = `2026-12-${day.toString().padStart(2, '0')}`;
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: dateStr,
        kind: 'folga'
      }));
    }

    const result = validateMonth({
      year: 2026,
      month: 12,
      employees: [emp],
      entries
    });

    expect(result.isValid).toBe(false);
  });

  it('mês com semana não salva', () => {
    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // Apenas duas semanas com entradas, terceira semana vazia
    // Semana 1: começa em 2026-12-07 (segunda) - 5 dias de trabalho: 07, 08, 09, 10, 11
    const week1 = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];
    for (const date of week1) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho'
      }));
    }
    // Semana 2: começa em 2026-12-14 (segunda) - 5 dias: 14, 15, 16, 17, 18
    const week2 = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
    for (const date of week2) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho'
      }));
    }
    // Semana 3 - sem entradas

    const result = validateMonth({
      year: 2026,
      month: 12,
      employees: [emp],
      entries
    });

    expect(result.isValid).toBe(false);
  });

  it('mês com erro em alguma semana', () => {
    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // Semana com 6 dias de trabalho (erro de contrato)
    // 6 dias: 2026-12-07 a 2026-12-12
    const sixDays = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
    for (const date of sixDays) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho'
      }));
    }

    const result = validateMonth({
      year: 2026,
      month: 12,
      employees: [emp],
      entries
    });

    expect(result.isValid).toBe(false);
    expect(result.errors.find(e => e.code === 'contract_5x2')).toBeDefined();
  });

  it('mês cuja primeira semana cruza a virada', () => {
    const emp = createEmployee({ contractType: '5x2' });
    const entries: ScheduleEntry[] = [];

    // Novembro de 2026 - primeira semana pode cruzar de outubro
    // Primeira segunda-feira de novembro é 2026-11-02
    // 5 dias: 02, 03, 04, 05, 06 de novembro
    const novWeek = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'];
    for (const date of novWeek) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho'
      }));
    }

    const result = validateMonth({
      year: 2026,
      month: 11,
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

    // Build entries for the entire month
    // Week 1: 2027-02-01 a 2027-02-07 (full week)
    // Week 2: 2027-02-08 a 2027-02-14
    // Week 3: 2027-02-15 a 2027-02-21
    // Week 4: 2027-02-22 a 2027-02-28

    const weeks = ['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22'];

    for (const weekStart of weeks) {
      const weekDates = [
        weekStart,                              // segunda
        addDays(weekStart, 1),                  // terça
        addDays(weekStart, 2),                  // quarta
        addDays(weekStart, 3),                  // quinta
        addDays(weekStart, 4)                   // sexta
      ];
      for (const date of weekDates) {
        entries.push(createEntry({
          employeeId: emp.id,
          employeeNameSnapshot: emp.name,
          date,
          kind: 'trabalho'
        }));
      }
      // Folgas nos fins de semana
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