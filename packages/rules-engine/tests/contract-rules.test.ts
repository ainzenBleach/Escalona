/**
 * Testes de Regras de Contrato
 * 5x2, 6x1, 12x36, Personalizado
 */

import { describe, it, expect } from 'bun:test';
import { validateWeek, countWorkDays, validateCustomContractConfig } from '../src/index';
import type { WeekInput, ScheduleEntry, Employee } from '../src/types';
import { buildWeek6x1, buildWeek5x2, buildWeek12x36, buildWeek43h } from './helpers';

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

// ==================== TESTES: 5X2 ====================

describe('Regra 5x2', () => {
  it('aceita funcionário com 5 dias de trabalho', () => {
    const emp = createEmployee({ contractType: '5x2', name: 'João' });
    const entries = buildWeek5x2('2026-12-07', emp.id, emp.name);

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    // Verificar ausência de erros de aderência 5x2 e carga semanal
    expect(result.errors.find(e => e.code === 'contract_5x2')).toBeUndefined();
    expect(result.errors.find(e => e.code === 'weekly_hours_limit')).toBeUndefined();
  });

  it('rejeita funcionário com 6 dias de trabalho', () => {
    const emp = createEmployee({ contractType: '5x2', name: 'Maria' });
    const entries: ScheduleEntry[] = [];

    // 6 dias de trabalho (fora do padrão 5x2)
    const dates6d = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
    for (const date of dates6d) {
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

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.isValid).toBe(false);
    const error = result.errors.find(e => e.code === 'contract_5x2');
    expect(error).toBeDefined();
  });
});

// ==================== TESTES: 6X1 ====================

describe('Regra 6x1', () => {
  it('aceita funcionário com 6 dias de trabalho antes de 16/12/2026', () => {
    const emp = createEmployee({ contractType: '6x1', name: 'Pedro' });
    const entries = buildWeek6x1('2026-12-07', emp.id, emp.name);

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    // Verificar ausência de erros de aderência 6x1
    expect(result.errors.find(e => e.code === 'contract_6x1_expired')).toBeUndefined();
    expect(result.errors.find(e => e.code === 'contract_6x1')).toBeUndefined();
  });

  it('REJEITA 6x1 a partir de 16/12/2026 (gera ERRO)', () => {
    const emp = createEmployee({ contractType: '6x1', name: 'Ana' });
    const entries: ScheduleEntry[] = [];

    // Semana de 14 a 20 de dezembro de 2026 (6 dias de trabalho)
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
    const error = result.errors.find(e => e.code === 'contract_6x1_expired');
    expect(error).toBeDefined();
    expect(error?.severity).toBe('erro');
    expect(error?.message).toContain('obsoleto a partir de 16/12/2026');
  });
});

// ==================== TESTES: 12X36 ====================

describe('Regra 12x36', () => {
  it('gera aviso pendente de regulamentação', () => {
    const emp = createEmployee({ contractType: '12x36', name: 'Carlos' });
    const entries: ScheduleEntry[] = [
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-07',
        kind: 'trabalho',
        start: '06:00',
        end: '18:00',
        breakMinutes: 60
      }),
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-08',
        kind: 'folga'
      }),
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-09',
        kind: 'folga'
      }),
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-10',
        kind: 'folga'
      }),
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-11',
        kind: 'folga'
      }),
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-12',
        kind: 'folga'
      }),
      createEntry({
        employeeId: emp.id,
        employeeNameSnapshot: emp.name,
        date: '2026-12-13',
        kind: 'folga'
      })
    ];

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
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
        breakMinutes: 60 // 11h trabalhadas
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

// ==================== TESTES: PERSONALIZADO ====================

describe('Regra Personalizado', () => {
  it('aceita horas e dias conforme configurado', () => {
    const emp = createEmployee({
      contractType: 'custom',
      name: 'Fernanda',
      dailyHours: 8,
      daysOffPerWeek: 2  // 5 dias de trabalho esperados
    });
    const entries = buildWeek5x2('2026-12-07', emp.id, emp.name);

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    // Verificar ausência de erro de contrato custom
    expect(result.errors.find(e => e.code === 'contract_custom')).toBeUndefined();
  });

  it('rejeita número de dias diferente do configurado', () => {
    const emp = createEmployee({
      contractType: 'custom',
      name: 'Gustavo',
      dailyHours: 8,
      daysOffPerWeek: 2
    });
    const entries: ScheduleEntry[] = [];

    // Apenas 4 dias de trabalho (custom espera 5 dias = 7-2)
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-07', kind: 'trabalho' }));
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-08', kind: 'trabalho' }));
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-09', kind: 'trabalho' }));
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-10', kind: 'trabalho' }));

    const input: WeekInput = {
      weekStart: '2026-12-07',
      employees: [emp],
      entries
    };

    const result = validateWeek(input);
    expect(result.errors.find(e => e.code === 'contract_custom')).toBeDefined();
  });
});

// ==================== TESTES: COUNT WORK DAYS ====================

describe('Contagem de dias de trabalho', () => {
  it('conta corretamente dias de trabalho', () => {
    const emp = createEmployee();
    const entries: ScheduleEntry[] = [];

    // 3 dias de trabalho
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-07', kind: 'trabalho' }));
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-08', kind: 'trabalho' }));
    entries.push(createEntry({ employeeId: emp.id, employeeNameSnapshot: emp.name, date: '2026-12-09', kind: 'trabalho' }));

    const count = countWorkDays(entries, emp.id, '2026-12-07');
    expect(count).toBe(3);
  });
});

// ==================== TESTES: validateCustomContractConfig ====================

describe('validateCustomContractConfig', () => {
  it('folga insuficiente antes de 16/12/2026 (mínimo 1 dia)', () => {
    // 2026-12-07 está antes de 16/12/2026, então mínimo é 1 folga
    const result = validateCustomContractConfig(0, '2026-12-07');
    expect(result.valid).toBe(false);
    expect(result.minRequired).toBe(1);
    expect(result.message).toContain('Folga mínima insuficiente');
  });

  it('folga insuficiente após 16/12/2026 (mínimo 2 dias)', () => {
    // 2026-12-14 está após 16/12/2026, então mínimo é 2 folgas
    const result = validateCustomContractConfig(1, '2026-12-14');
    expect(result.valid).toBe(false);
    expect(result.minRequired).toBe(2);
    expect(result.message).toContain('Folga mínima insuficiente');
  });

  it('configuração válida antes de 16/12/2026 (1 folga)', () => {
    // 2026-12-07 está antes de 16/12/2026, 1 folga é suficiente
    const result = validateCustomContractConfig(1, '2026-12-07');
    expect(result.valid).toBe(true);
    expect(result.minRequired).toBe(1);
  });

  it('configuração válida após 16/12/2026 (2 folgas)', () => {
    // 2026-12-14 está após 16/12/2026, 2 folgas são suficientes
    const result = validateCustomContractConfig(2, '2026-12-14');
    expect(result.valid).toBe(true);
    expect(result.minRequired).toBe(2);
  });
});