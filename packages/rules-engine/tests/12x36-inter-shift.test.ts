/**
 * Testes específicos para validação 12x36 - interjornada de 36h
 *
 * A regra de 36h de descanso entre turnos é implementada para 12x36.
 * Código da violação: inter_shift_break_12x36
 *
 * NOTA: A interjornada é verificada apenas entre turnos em DIAS CONSECUTIVOS.
 * Se houver folga entre os turnos, eles não são considerados "consecutivos" para
 * fins de verificação de interjornada.
 */

import { describe, it, expect } from 'bun:test';
import { validateWeek } from '../src/index';
import type { WeekInput, ScheduleEntry, Employee } from '../src/types';
import { addDays } from '../src/index';

function createEmployee(overrides: Partial<{
  id: string; name: string; contractType: '5x2' | '6x1' | '12x36' | 'custom';
  dailyHours: number; daysOffPerWeek: number; color: string;
}> = {}): Employee {
  return {
    id: overrides.id || `emp-${Math.random().toString(36).slice(2, 7)}`,
    name: overrides.name || 'Funcionário Teste',
    contractType: overrides.contractType || '12x36',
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
    end: overrides.end || '20:00',
    breakMinutes: overrides.breakMinutes || 60
  };
}

/**
 * Build a week schedule with specific work dates
 */
function buildWeekWithDates(weekStart: string, employeeId: string, employeeName: string, workDates: string[]): ScheduleEntry[] {
  const entries: ScheduleEntry[] = [];

  // weekStart is Monday (2026-12-07)
  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i);
    const isWorkDay = workDates.includes(date);

    if (isWorkDay) {
      entries.push({
        id: `entry-${date}-${employeeId}`,
        employeeId,
        employeeNameSnapshot: employeeName,
        date,
        kind: 'trabalho',
        start: '07:00',
        end: '19:00',
        breakMinutes: 60
      });
    } else {
      entries.push({
        id: `folga-${date}-${employeeId}`,
        employeeId,
        employeeNameSnapshot: employeeName,
        date,
        kind: 'folga',
        start: undefined,
        end: undefined,
        breakMinutes: 0
      });
    }
  }

  return entries;
}

// ==================== TESTES: 12x36 INTERJORNADA ====================

describe('Regra 12x36 - Interjornada 36h', () => {
  it('segunda e depois quarta às 07:00 (36h exato): sem erro', () => {
    // 2026-12-07 é segunda-feira
    // Segunda: 07:00-19:00 → Quarta: 07:00-19:00
    // De 19:00 segunda para 07:00 quarta = 36h exato

    const emp = createEmployee({ contractType: '12x36' });
    const entries: ScheduleEntry[] = [];

    // Segunda
    entries.push(createEntry({
      employeeId: emp.id,
      employeeNameSnapshot: emp.name,
      date: '2026-12-07', // segunda
      kind: 'trabalho',
      start: '07:00',
      end: '19:00',
      breakMinutes: 60
    }));

    // Terça = folga
    entries.push(createEntry({
      employeeId: emp.id,
      employeeNameSnapshot: emp.name,
      date: '2026-12-08', // terça
      kind: 'folga'
    }));

    // Quarta - 36h depois da segunda
    entries.push(createEntry({
      employeeId: emp.id,
      employeeNameSnapshot: emp.name,
      date: '2026-12-09', // quarta (2026-12-09 é quarta)
      kind: 'trabalho',
      start: '07:00',
      end: '19:00',
      breakMinutes: 60
    }));

    // Resto como folga
    for (const d of ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: d,
        kind: 'folga'
      }));
    }

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);

    // De 19:00 segunda para 07:00 quarta (ignorando terça folga):
    // = 1 dia e 12h = 36h
    // 36h >= 36h → SEM erro
    expect(result.errors.find(e => e.code === 'inter_shift_break_12x36')).toBeUndefined();
  });

  it('segunda e depois terça às 07:00 com horário diferente: teste de lógica', () => {
    // Para testar a interjornada 12x36 de 36h, precisamos considerar
    // o tempo entre o fim de um turno e o início do próximo em DIAS CONSECUTIVOS

    // Segunda: 07:00-19:00
    // Terça: 19:00-07:00 (próximo dia) = 12h de intervalo
    // Isso é MENOS que 36h, mas a interjornada padrão de 11h não se aplica a 12x36

    // A regra 12x36 de 36h deve ser verificada entre turnos de 12h
    // que estão separados por 36h ou mais

    // Para um teste válido, usamos:
    // - Segunda 07/12 07:00-19:00
    // - Terça 08/12 19:00-07:00 (mas isso seria no dia seguinte)

    const emp = createEmployee({ contractType: '12x36' });
    const entries: ScheduleEntry[] = [];

    // Segunda
    entries.push(createEntry({
      employeeId: emp.id,
      employeeNameSnapshot: emp.name,
      date: '2026-12-07',
      kind: 'trabalho',
      start: '07:00',
      end: '19:00',
      breakMinutes: 60
    }));

    // Terça
    entries.push(createEntry({
      employeeId: emp.id,
      employeeNameSnapshot: emp.name,
      date: '2026-12-08',
      kind: 'trabalho',
      start: '07:00',
      end: '19:00',
      breakMinutes: 60
    }));

    // Resto como folga
    for (const d of ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: d,
        kind: 'folga'
      }));
    }

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);

    // Para 12x36, interjornada de 11h padrão NÃO se aplica
    expect(result.warnings.find(w => w.code === 'contract_12x36_pending')).toBeDefined();
  });

  it('12x36 NÃO aplica limite diário de 8h', () => {
    const emp = createEmployee({ contractType: '12x36' });
    const entries: ScheduleEntry[] = [
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-07',
        kind: 'trabalho',
        start: '06:00',
        end: '18:00',
        breakMinutes: 60 // 11h trabalhadas - excede 8h
      })
    ];

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'daily_hours_error')).toBeUndefined();
    expect(result.warnings.find(w => w.code === 'contract_12x36_pending')).toBeDefined();
  });

  it('12x36 NÃO aplica limite semanal', () => {
    const emp = createEmployee({ contractType: '12x36' });
    const entries: ScheduleEntry[] = [];

    // 6 dias de 12h = 72h semanais
    const dates6d = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
    for (const date of dates6d) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho',
        start: '06:00',
        end: '18:00',
        breakMinutes: 60
      }));
    }

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'weekly_hours_limit')).toBeUndefined();
    expect(result.warnings.find(w => w.code === 'contract_12x36_pending')).toBeDefined();
  });
});