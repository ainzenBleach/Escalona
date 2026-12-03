/**
 * Regras de Aderência ao Modelo de Contrato
 * Validam se o funcionário está seguindo seu modelo de contrato
 */

import type { Employee, Violation, WeekInput, ProcessedWeek, DaySnapshot, ScheduleEntry } from './types';
import { CONFIG, MAX_EMPLOYEES } from './config';
import { addDays, isDateBefore, isDateOnOrAfter } from './time';
import { formatDateBR } from './legal-rules';

// Carregar configurações de 6x1
const SIX_X_ONE_CONFIG = CONFIG.contractModels['6x1'] || { validUntil: '2026-12-15' };

/**
 * Calcula o total de dias trabalhados numa semana
 */
export function countWorkDays(entries: ScheduleEntry[], employeeId: string, weekStart: string): number {
  const weekEnd = addDays(weekStart, 6);
  let count = 0;

  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i);
    const entry = entries.find(e =>
      e.employeeId === employeeId &&
      e.date === date &&
      e.kind === 'trabalho' &&
      !e.deletedAt
    );
    if (entry) count++;
  }

  return count;
}

/**
 * Valida contrato 5x2
 * Deve ter exatamente 5 dias de trabalho por semana
 */
export function validateContract5x2(
  employee: Employee,
  weekStart: string,
  entries: ScheduleEntry[],
  errors: Violation[],
  warnings: Violation[]
): void {
  const workDays = countWorkDays(entries, employee.id, weekStart);

  if (workDays !== 5) {
    errors.push({
      severity: 'erro',
      code: 'contract_5x2',
      employeeId: employee.id,
      employeeName: employee.name,
      date: weekStart,
      message: `Modelo 5x2 exige exatamente 5 dias de trabalho. Atualmente: ${workDays} dias.`,
      legalBasis: 'CLT - Regimento Trabalhista',
      validFrom: '1900-01-01'
    });
  }
}

/**
 * Valida contrato 6x1
 * Válido até validUntil, gera erro a partir do dia seguinte
 */
export function validateContract6x1(
  employee: Employee,
  weekStart: string,
  entries: ScheduleEntry[],
  errors: Violation[],
  warnings: Violation[]
): void {
  const weekEnd = addDays(weekStart, 6);
  const validUntil = SIX_X_ONE_CONFIG.validUntil || '2026-12-15';
  const errorAfter = addDays(validUntil, 1); // dia seguinte

  // Se qualquer dia da semana é >= errorAfter, gera erro
  if (isDateOnOrAfter(weekStart, errorAfter) || isDateOnOrAfter(weekEnd, errorAfter)) {
    errors.push({
      severity: 'erro',
      code: 'contract_6x1_expired',
      employeeId: employee.id,
      employeeName: employee.name,
      date: weekStart,
      message: `Modelo 6x1 está obsoleto a partir de ${formatDateBR(errorAfter)} (descanso semanal duplo).`,
      legalBasis: 'Emenda Constitucional nº 141/2026',
      validFrom: errorAfter
    });
    return;
  }

  // Até validUntil, verifica se tem 6 dias
  const workDays = countWorkDays(entries, employee.id, weekStart);

  if (workDays !== 6) {
    errors.push({
      severity: 'erro',
      code: 'contract_6x1',
      employeeId: employee.id,
      employeeName: employee.name,
      date: weekStart,
      message: `Modelo 6x1 exige exatamente 6 dias de trabalho. Atualmente: ${workDays} dias.`,
      legalBasis: 'CLT - Regimento Trabalhista',
      validFrom: '1900-01-01'
    });
  }
}

/**
 * Valida contrato 12x36
 * Gera aviso de pendência regulatória
 */
export function validateContract12x36(
  employee: Employee,
  weekStart: string,
  entries: ScheduleEntry[],
  errors: Violation[],
  warnings: Violation[]
): void {
  warnings.push({
    severity: 'aviso',
    code: 'contract_12x36_pending',
    employeeId: employee.id,
    employeeName: employee.name,
    date: weekStart,
    message: 'Regra 12x36 pendente de regulamentação oficial. Verificar no Banco de Dados da Previdência e Ministério do Trabalho.',
    legalBasis: 'a confirmar no texto oficial',
    validFrom: '2026-12-02'
  });

  // TODO: Validar padrão alternado: 6 dias de 12h, 1 dia de descanso de 36h
}

/**
 * Valida contrato personalizado
 * Seguem horas e dias configurados
 */
export function validateContractCustom(
  employee: Employee,
  weekStart: string,
  entries: ScheduleEntry[],
  errors: Violation[],
  warnings: Violation[]
): void {
  if (typeof employee.dailyHours === 'number' && typeof employee.daysOffPerWeek === 'number') {
    const workDays = countWorkDays(entries, employee.id, weekStart);
    const expectedWorkDays = 7 - employee.daysOffPerWeek;

    if (workDays !== expectedWorkDays) {
      errors.push({
        severity: 'erro',
        code: 'contract_custom',
        employeeId: employee.id,
        employeeName: employee.name,
        date: weekStart,
        message: `Modelo personalizado exige ${expectedWorkDays} dias de trabalho. Atualmente: ${workDays} dias.`,
        legalBasis: 'Definição do funcionário',
        validFrom: '1900-01-01'
      });
    }
  }
}

/**
 * Valida aderência ao modelo de contrato
 */
export function validateContractModel(
  employee: Employee,
  weekStart: string,
  entries: ScheduleEntry[],
  errors: Violation[],
  warnings: Violation[]
): void {
  if (employee.deletedAt) return;

  switch (employee.contractType) {
    case '5x2':
      validateContract5x2(employee, weekStart, entries, errors, warnings);
      break;
    case '6x1':
      validateContract6x1(employee, weekStart, entries, errors, warnings);
      break;
    case '12x36':
      validateContract12x36(employee, weekStart, entries, errors, warnings);
      break;
    case 'custom':
      validateContractCustom(employee, weekStart, entries, errors, warnings);
      break;
  }
}

/**
 * Configuração padrão para folgas mínimas por contrato personalizado
 * Lê as vigências de carga semanal do config para determinar a folga mínima
 */
const WEEKLY_REST_VIGENCIES = CONFIG.weeklyRest.vigencias || [];

/**
 * Valida a configuração de folgas mínimas para contrato personalizado
 * - 1 dia mínimo de folga até 15/12/2026
 * - 2 dias mínimo de folga a partir de 16/12/2026
 * @param daysOffPerWeek - Número de folgas configurado
 * @param weekStart - Data de início da semana para verificar vigência
 * @returns { valid: boolean, minRequired: number, message?: string }
 */
export function validateCustomContractConfig(
  daysOffPerWeek: number,
  weekStart: string
): { valid: boolean; minRequired: number; message?: string } {
  // Determinar folga mínima com base na vigência
  const weekEnd = addDays(weekStart, 6);
  let minRequired = 1;

  for (const vigencia of WEEKLY_REST_VIGENCIES) {
    if (!isDateBefore(weekEnd, vigencia.from) && !isDateOnOrAfter(weekEnd, vigencia.to)) {
      minRequired = typeof vigencia.minimumDays === 'number' ? vigencia.minimumDays : 1;
      break;
    }
  }

  const valid = daysOffPerWeek >= minRequired;

  return {
    valid,
    minRequired,
    message: valid ? undefined : `Folga mínima insuficiente. Exigido: ${minRequired}, Informado: ${daysOffPerWeek}.`
  };
}