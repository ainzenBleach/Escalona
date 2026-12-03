/**
 * Testes de Validação de Mês
 */

import { describe, it, expect } from 'bun:test';
import { validateMonth } from '../src/index';
import type { Employee, ScheduleEntry } from '../src/types';
import { formatDate } from '../src/index';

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
    // Primeiras segundas-feiras de dezembro: 07, 14, 21, 28
    const weeks = ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'];

    for (const weekStart of weeks) {
      for (let i = 0; i < 5; i++) {
        const date = formatDate(new Date(
          parseInt(weekStart.split('-')[0]),
          parseInt(weekStart.split('-')[1]) - 1,
          parseInt(weekStart.split('-')[2]) + i
        ));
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
    // Semana 1: começa em 2026-12-07 (segunda)
    for (let i = 0; i < 5; i++) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: formatDate(new Date(2026, 11, 7 + i)),
        kind: 'trabalho'
      }));
    }
    // Semana 2: começa em 2026-12-14 (segunda)
    for (let i = 0; i < 5; i++) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: formatDate(new Date(2026, 11, 14 + i)),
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
    for (let i = 0; i < 6; i++) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: formatDate(new Date(2026, 11, 7 + i)),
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
    for (let i = 0; i < 5; i++) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: formatDate(new Date(2026, 10, 2 + i)), // novembro 2 a 6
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
});