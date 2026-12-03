/**
 * Helpers para testes do rules-engine
 */

import type { ScheduleEntry, Employee } from '../src/types';
import { hoursBetween, addDays, parseDate } from '../src/time';
import { isMonday } from '../src/index';

/**
 * Calcula horas líquidas de um turno (saída - entrada - intervalo)
 */
export function calcNetHours(start: string, end: string, breakMinutes: number): number {
  return hoursBetween(start, end, breakMinutes);
}

/**
 * Constrói entradas de escala para teste
 * @param weekStart - Data de início da semana (segunda-feira)
 * @param dias - Array de configurações por dia: { trabalha: boolean, entrada?: string, saida?: string, intervalo?: number }
 * @param employeeIds - IDs dos funcionários
 * @param employeeNames - Nomes dos funcionários (opcional, usa padrão)
 * @returns Array de ScheduleEntry
 */
export function buildWeek(
  weekStart: string,
  dias: Array<{
    trabalha: boolean;
    entrada?: string;
    saida?: string;
    intervalo?: number;
    employeeIdx?: number;
  }>,
  employeeIds: string[],
  employeeNames?: string[]
): ScheduleEntry[] {
  // Validação: weekStart deve ser segunda-feira
  if (!isMonday(weekStart)) {
    throw new Error(`buildWeek: weekStart (${weekStart}) não é segunda-feira`);
  }

  const entries: ScheduleEntry[] = [];

  if (dias.length !== 7) {
    throw new Error('buildWeek: dias deve ter exatamente 7 elementos');
  }

  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i);
    const d = dias[i];

    for (let empIdx = 0; empIdx < employeeIds.length; empIdx++) {
      const isThisEmployee = d.employeeIdx === undefined || d.employeeIdx === empIdx;

      if (isThisEmployee && d.trabalha && d.entrada && d.saida) {
        const intervalo = d.intervalo ?? 60;
        entries.push({
          id: `entry-${date}-${employeeIds[empIdx]}`,
          employeeId: employeeIds[empIdx],
          employeeNameSnapshot: employeeNames?.[empIdx] ?? 'Funcionário Teste',
          date,
          kind: 'trabalho',
          start: d.entrada,
          end: d.saida,
          breakMinutes: intervalo
        });
      } else if (!d.trabalha) {
        // Folga explícita
        entries.push({
          id: `folga-${date}-${employeeIds[empIdx]}`,
          employeeId: employeeIds[empIdx],
          employeeNameSnapshot: employeeNames?.[empIdx] ?? 'Funcionário Teste',
          date,
          kind: 'folga',
          start: undefined,
          end: undefined,
          breakMinutes: 0
        });
      }
    }
  }

  return entries;
}

/**
 * Cria um funcionário de teste
 */
export function createTestEmployee(overrides: Partial<{
  id: string; name: string; contractType: '5x2' | '6x1' | '12x36' | 'custom';
  dailyHours: number; daysOffPerWeek: number; color: string;
}> = {}): Employee {
  return {
    id: overrides.id ?? `emp-${Math.random().toString(36).slice(2, 7)}`,
    name: overrides.name ?? 'Funcionário Teste',
    contractType: overrides.contractType ?? '5x2',
    dailyHours: overrides.dailyHours,
    daysOffPerWeek: overrides.daysOffPerWeek,
    color: overrides.color ?? '#ff0000',
    deletedAt: undefined
  };
}

/**
 * Constrói semana de 43h para testes de transição:
 * Segunda a quarta: 08:00-18:00 com 60min intervalo (9h líquidas)
 * Quinta e Sexta: 08:00-17:00 com 60min intervalo (8h líquidas)
 * Sábado e Domingo: folga explícita
 * Total: 27h + 16h = 43h líquidas
 */
export function buildWeek43h(weekStart: string, employeeId: string, employeeName: string): ScheduleEntry[] {
  return buildWeek(weekStart, [
    { trabalha: true, entrada: '08:00', saida: '18:00', intervalo: 60 }, // 9h líquidas - segunda
    { trabalha: true, entrada: '08:00', saida: '18:00', intervalo: 60 }, // 9h líquidas - terça
    { trabalha: true, entrada: '08:00', saida: '18:00', intervalo: 60 }, // 9h líquidas - quarta
    { trabalha: false }, // folga - quinta
    { trabalha: false }, // folga - sexta
    { trabalha: true, entrada: '08:00', saida: '17:00', intervalo: 60 }, // 8h líquidas - sábado
    { trabalha: true, entrada: '08:00', saida: '17:00', intervalo: 60 }, // 8h líquidas - domingo
  ], [employeeId], [employeeName]);
}

/**
 * Constrói semana 6x1 válida: 6 dias de 7h20 líquidas (44h), 1 folga
 * 44h / 6 dias = ~7h20 por dia
 * 7h20 + 45min intervalo = 8h05 turno
 */
export function buildWeek6x1(weekStart: string, employeeId: string, employeeName: string): ScheduleEntry[] {
  return buildWeek(weekStart, [
    { trabalha: true, entrada: '08:00', saida: '16:45', intervalo: 45 }, // ~7h15 líquidas
    { trabalha: true, entrada: '08:00', saida: '16:45', intervalo: 45 },
    { trabalha: true, entrada: '08:00', saida: '16:45', intervalo: 45 },
    { trabalha: true, entrada: '08:00', saida: '16:45', intervalo: 45 },
    { trabalha: true, entrada: '08:00', saida: '16:45', intervalo: 45 },
    { trabalha: true, entrada: '08:00', saida: '16:45', intervalo: 45 }, // 6 dias = ~43h30 (próximo a 44h)
    { trabalha: false }, // folga
  ], [employeeId], [employeeName]);
}

/**
 * Constrói semana 12x36: turnos de 12h em dias alternados (4 por semana = 40h)
 */
export function buildWeek12x36(weekStart: string, employeeId: string, employeeName: string): ScheduleEntry[] {
  return buildWeek(weekStart, [
    { trabalha: true, entrada: '08:00', saida: '20:00', intervalo: 60 }, // 12h líquidas
    { trabalha: false }, // folga 36h
    { trabalha: true, entrada: '08:00', saida: '20:00', intervalo: 60 }, // 12h líquidas
    { trabalha: false }, // folga 36h
    { trabalha: true, entrada: '08:00', saida: '20:00', intervalo: 60 }, // 12h líquidas
    { trabalha: true, entrada: '08:00', saida: '20:00', intervalo: 60 }, // 12h líquidas
    { trabalha: false }, // folga 36h
  ], [employeeId], [employeeName]);
}

/**
 * Constrói semana 5x2 perfeita: 5 dias de 8h líquidas, 60 min de intervalo, 2 folgas
 */
export function buildWeek5x2(weekStart: string, employeeId: string, employeeName: string): ScheduleEntry[] {
  return buildWeek(weekStart, [
    { trabalha: true, entrada: '08:00', saida: '17:00', intervalo: 60 }, // 8h líquidas
    { trabalha: true, entrada: '08:00', saida: '17:00', intervalo: 60 }, // 8h líquidas
    { trabalha: true, entrada: '08:00', saida: '17:00', intervalo: 60 }, // 8h líquidas
    { trabalha: false }, // folga
    { trabalha: true, entrada: '08:00', saida: '17:00', intervalo: 60 }, // 8h líquidas
    { trabalha: true, entrada: '08:00', saida: '17:00', intervalo: 60 }, // 8h líquidas
    { trabalha: false }, // folga
  ], [employeeId], [employeeName]);
}