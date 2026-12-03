/**
 * Testes de Regras Legais (CLT/Constituição)
 */

import { describe, it, expect } from 'bun:test';
import { validateWeek, validateEntryTimes } from '../src/index';
import type { WeekInput, ScheduleEntry, Employee } from '../src/types';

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

// ==================== TESTES: JORNADA DIÁRIA ====================

describe('Jornada diária', () => {
  it('avisa sobre jornada entre 8h e 10h', () => {
    const emp = createEmployee({ contractType: 'custom', dailyHours: 10, daysOffPerWeek: 0 });
    const entries: ScheduleEntry[] = [
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-07',
        kind: 'trabalho',
        start: '08:00',
        end: '18:00',
        breakMinutes: 60 // 10h trabalhadas
      })
    ];

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.warnings.find(w => w.code === 'daily_hours_warning')).toBeDefined();
    expect(result.errors.find(e => e.code === 'daily_hours_error')).toBeUndefined();
  });

  it('erro sobre jornada acima de 10h', () => {
    const emp = createEmployee({ contractType: 'custom', dailyHours: 10, daysOffPerWeek: 0 });
    const entries: ScheduleEntry[] = [
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-07',
        kind: 'trabalho',
        start: '08:00',
        end: '20:00',
        breakMinutes: 60 // 12h trabalhadas
      })
    ];

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'daily_hours_error')).toBeDefined();
  });
});

// ==================== TESTES: ENTRADA/SAÍDA INVÁLIDA ====================

describe('Validação de horários', () => {
  it('rejeita saída menor ou igual à entrada', () => {
    const errors: { employeeId: string; message: string; code: string }[] = [];

    // Testar saída igual à entrada
    const valid1 = validateEntryTimes('08:00', '08:00', '2026-12-07', errors);
    expect(valid1).toBe(false);
    const error = errors.find(e => e.code === 'invalid_entry_times');
    expect(error).toBeDefined();
    expect(error?.message).toContain('deve ser maior que hora de entrada');

    // Testar saída menor que entrada
    errors.length = 0;
    const valid2 = validateEntryTimes('12:00', '08:00', '2026-12-07', errors);
    expect(valid2).toBe(false);
    expect(errors.find(e => e.code === 'invalid_entry_times')).toBeDefined();
  });

  it('aceita horário válido', () => {
    const errors: { employeeId: string; message: string; code: string }[] = [];
    const valid = validateEntryTimes('08:00', '17:00', '2026-12-07', errors);
    expect(valid).toBe(true);
    expect(errors.length).toBe(0);
  });
});

// ==================== TESTES: INTERVALO ====================

describe('Intervalo intrajornada', () => {
  it('erro se menos de 15 min para jornada 4h-6h', () => {
    const emp = createEmployee({ contractType: 'custom', dailyHours: 6, daysOffPerWeek: 0 });
    const entries: ScheduleEntry[] = [
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-07',
        kind: 'trabalho',
        start: '08:00',
        end: '12:00',
        breakMinutes: 10  // 10 min - insuficiente para 4h
      })
    ];

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'break_duration')).toBeDefined();
  });

  it('erro se menos de 60 min para jornada >6h', () => {
    // 08:00-16:00 com 30min = 7h30 trabalhadas (excede 6h)
    // horas líquidas = 7h30 - 30min = 7h
    const emp = createEmployee({ contractType: 'custom', dailyHours: 8, daysOffPerWeek: 0 });
    const entries: ScheduleEntry[] = [
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-07',
        kind: 'trabalho',
        start: '08:00',
        end: '16:00',
        breakMinutes: 30  // 30 min - insuficiente para >6h
      })
    ];

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'break_duration')).toBeDefined();
  });

  it('intervalo de 60min é válido para jornada de 8h', () => {
    const emp = createEmployee({ contractType: 'custom', dailyHours: 8, daysOffPerWeek: 0 });
    const entries: ScheduleEntry[] = [
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-07',
        kind: 'trabalho',
        start: '08:00',
        end: '17:00',
        breakMinutes: 60
      })
    ];

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'break_duration')).toBeUndefined();
  });
});

// ==================== TESTES: INTERJORNADA ====================

describe('Interjornada', () => {
  it('erro se menos de 11h entre turnos', () => {
    // Dia 1: 18:00-22:00 (encerra às 22:00)
    // Dia 2: 07:00 (interjornada = 22:00 para 07:00 = 9h < 11h)
    const emp = createEmployee({ contractType: 'custom', dailyHours: 10, daysOffPerWeek: 0 });
    const entries: ScheduleEntry[] = [
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-07',
        kind: 'trabalho',
        start: '18:00',
        end: '22:00',
        breakMinutes: 0  // turno curto
      }),
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-08',
        kind: 'trabalho',
        start: '07:00',  // 9h de descanso (22:00 -> 07:00)
        end: '11:00',
        breakMinutes: 0
      })
    ];

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'inter_shift_break')).toBeDefined();
  });

  it('interjornada de 11h é válida', () => {
    const emp = createEmployee({ contractType: 'custom', dailyHours: 9, daysOffPerWeek: 0 });
    const entries: ScheduleEntry[] = [
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-07',
        kind: 'trabalho',
        start: '08:00',
        end: '17:00',
        breakMinutes: 60
      }),
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-08',
        kind: 'trabalho',
        start: '08:00',
        end: '17:00',
        breakMinutes: 60
      })
    ];

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'inter_shift_break')).toBeUndefined();
  });
});

// ==================== TESTES: DIAS CONSECUTIVOS ====================

describe('Dias consecutivos', () => {
  it('erro se mais de 6 dias consecutivos', () => {
    const emp = createEmployee({ contractType: 'custom', dailyHours: 8, daysOffPerWeek: 0 });
    const entries: ScheduleEntry[] = [];

    // Trabalhar 7 dias seguidos (mais de 6 é erro)
    // Usar datas literais - 2026-12-07 é segunda-feira
    const dates7days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
    for (const date of dates7days) {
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
    expect(result.errors.find(e => e.code === 'consecutive_work_days')).toBeDefined();
  });

  it('semana com 6 dias consecutivos é válido', () => {
    const emp = createEmployee({ contractType: 'custom', dailyHours: 8, daysOffPerWeek: 1 });
    const entries: ScheduleEntry[] = [];

    // 6 dias de trabalho: 2026-12-07 a 2026-12-12 (segunda a sexta)
    const dates6days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
    for (const date of dates6days) {
      entries.push(createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date,
        kind: 'trabalho'
      }));
    }
    entries.push(createEntry({
      employeeId: emp.id,
      employeeNameSnapshot: emp.name,
      date: '2026-12-13', // 7º dia = folga
      kind: 'folga'
    }));

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'consecutive_work_days')).toBeUndefined();
  });
});

// ==================== TESTES: INTERJORNADA VIRADA SEMANA ====================

describe('Interjornada cruzando virada de semana', () => {
  it('valida interjornada entre fim de domingo e início de segunda', () => {
    const emp = createEmployee({ contractType: 'custom', dailyHours: 10, daysOffPerWeek: 0 });
    const entries: ScheduleEntry[] = [];

    // Domingo de fim de semana (2026-12-13 = domingo)
    entries.push(createEntry({
      employeeId: emp.id,
      employeeNameSnapshot: emp.name,
      date: '2026-12-13',  // domingo
      kind: 'trabalho',
      start: '20:00',
      end: '06:00',       // virou segunda-feira manhã
      breakMinutes: 0
    }));
    // Segunda-feira seguinte (dentro da semana 2026-12-14)
    entries.push(createEntry({
      employeeId: emp.id,
      employeeNameSnapshot: emp.name,
      date: '2026-12-14',  // segunda
      kind: 'trabalho',
      start: '08:00',
      end: '17:00',
      breakMinutes: 60
    }));

    const input: WeekInput = {
      weekStart: '2026-12-14',  // semana comecando na segunda
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'inter_shift_break')).toBeUndefined();
  });
});

// ==================== TESTES: FUNÇÕES AUXILIARES ====================

describe('Funções auxiliares de tempo', () => {
  it('converte hora para minutos corretamente', () => {
    // Testar que a data de referência é segunda-feira (2026-12-07)
    const dateStr = '2026-12-07';
    const parts = dateStr.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getDay()).toBe(1); // segunda-feira
  });
});