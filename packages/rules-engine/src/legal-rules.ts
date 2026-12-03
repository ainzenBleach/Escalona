/**
 * Regras de Aderência à Lei (CLT/Constituição)
 * Validam limites legais de trabalho
 */

import type { Employee, Violation, ScheduleEntry } from './types';
import { CONFIG, DAILY_HOURS_LIMIT_WARNING, DAILY_HOURS_LIMIT_ERROR } from './config';
import { timeToMinutes, addDays, isDateOnOrAfter, isDateBefore, parseDate } from './time';

// Cores de vigência para limites semanais (do config)
const WEEKLY_HOURS_VIGENCIES = CONFIG.weeklyHoursLimit.vigencies || [];
const WEEKLY_REST_VIGENCIES = CONFIG.weeklyRest.vigencies || [];

/**
 * Formata data como dd/mm/aaaa
 */
export function formatDateBR(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Verifica se uma data string é segunda-feira
 */
export function isMonday(dateStr: string): boolean {
  const date = parseDate(dateStr);
  return date.getDay() === 1;
}

/**
 * Get weekly hours limit based on week end date (last day of the week)
 * A vigência é escolhida se from <= weekEnd <= to
 */
export function getWeeklyHoursLimit(weekStart: string): number {
  const weekEnd = addDays(weekStart, 6);

  // Verificar as vigências usando o último dia da semana
  for (const vigencia of WEEKLY_HOURS_VIGENCIES) {
    if (!isDateBefore(weekEnd, vigencia.from) && !isDateOnOrAfter(weekEnd, vigencia.to)) {
      return typeof vigencia.limit === 'number' ? vigencia.limit : 44;
    }
  }

  // Fallback para o default
  const defaultLimit = CONFIG.weeklyHoursLimit.defaultLimit || 44;
  return defaultLimit;
}

/**
 * Get legal basis for weekly hours limit
 */
export function getWeeklyHoursLegalBasis(limit: number): string {
  for (const vigencia of WEEKLY_HOURS_VIGENCIES) {
    if ((typeof vigencia.limit === 'number' ? vigencia.limit : 44) === limit) {
      return vigencia.legalBasis;
    }
  }
  return 'Emenda Constitucional nº 141/2026';
}

// ==================== FUNÇÕES DE VALIDAÇÃO ====================

/**
 * Valida jornada diária
 * Aviso: 8h-10h, Erro: acima de 10h
 * Base Legal: CLT arts. 58 e 59
 */
export function validateDailyHours(
  employee: Employee,
  date: string,
  hoursWorked: number,
  errors: Violation[],
  warnings: Violation[]
): void {
  if (hoursWorked > DAILY_HOURS_LIMIT_ERROR) {
    errors.push({
      severity: 'erro',
      code: 'daily_hours_error',
      employeeId: employee.id,
      employeeName: employee.name,
      date,
      message: `Jornada diária excede ${DAILY_HOURS_LIMIT_ERROR}h. Trabalhado: ${hoursWorked.toFixed(1)}h.`,
      legalBasis: 'CLT arts. 58 e 59',
      validFrom: '1900-01-01'
    });
  } else if (hoursWorked > DAILY_HOURS_LIMIT_WARNING) {
    warnings.push({
      severity: 'aviso',
      code: 'daily_hours_warning',
      employeeId: employee.id,
      employeeName: employee.name,
      date,
      message: `Jornada de ${hoursWorked.toFixed(1)}h é superior a 8h (hora extra).`,
      legalBasis: 'CLT arts. 58 e 59',
      validFrom: '1900-01-01'
    });
  }
}

/**
 * Valida intervalo intrajornada
 * >4h e <=6h: mínimo 15 minutos
 * >6h: mínimo 60 minutos
 * Base Legal: CLT art. 71
 */
export function validateBreakDuration(
  employee: Employee,
  date: string,
  workHours: number,
  breakMinutes: number,
  errors: Violation[]
): void {
  let requiredBreak = 0;

  if (workHours > 0 && workHours <= CONFIG.limits.breakDuration.threshold.max4to6) {
    requiredBreak = CONFIG.limits.breakDuration.minimum.short;
  } else if (workHours > CONFIG.limits.breakDuration.threshold.max6plus) {
    requiredBreak = CONFIG.limits.breakDuration.minimum.long;
  }

  if (requiredBreak > 0 && breakMinutes < requiredBreak) {
    errors.push({
      severity: 'erro',
      code: 'break_duration',
      employeeId: employee.id,
      employeeName: employee.name,
      date,
      message: `Jornada de ${workHours.toFixed(1)}h exige intervalo mínimo de ${requiredBreak}min. Atual: ${breakMinutes}min.`,
      legalBasis: 'CLT art. 71',
      validFrom: '1900-01-01'
    });
  }
}

/**
 * Valida interjornada
 * Mínimo de 11h entre fim de um turno e início do próximo
 * Base Legal: CLT art. 66
 */
export function validateInterShiftBreak(
  employee: Employee,
  currentDate: string,
  currentEndTime: string | undefined,
  currentBreak: number,
  nextDate: string,
  nextStartTime: string | undefined,
  errors: Violation[]
): void {
  if (!currentEndTime || !nextStartTime) return;

  // Calcular minutos totais
  const currentEndMins = timeToMinutes(currentEndTime) + currentBreak;
  const nextStartMins = timeToMinutes(nextStartTime) + 24 * 60; // próximo dia

  const hoursBetween = (nextStartMins - currentEndMins) / 60;

  if (hoursBetween < CONFIG.limits.interShiftBreak.minimum) {
    errors.push({
      severity: 'erro',
      code: 'inter_shift_break',
      employeeId: employee.id,
      employeeName: employee.name,
      date: currentDate,
      message: `Interjornada de ${hoursBetween.toFixed(1)}h é inferior ao mínimo de ${CONFIG.limits.interShiftBreak.minimum}h.`,
      legalBasis: 'CLT art. 66',
      validFrom: '1900-01-01'
    });
  }
}

/**
 * Valida carga semanal máxima
 */
export function validateWeeklyHoursLimit(
  employee: Employee,
  weekStart: string,
  totalHours: number,
  errors: Violation[]
): void {
  const limit = getWeeklyHoursLimit(weekStart);
  const legalBasis = getWeeklyHoursLegalBasis(limit);

  if (totalHours > limit) {
    errors.push({
      severity: 'erro',
      code: 'weekly_hours_limit',
      employeeId: employee.id,
      employeeName: employee.name,
      date: weekStart,
      message: `Carga semanal de ${totalHours}h excede o limite de ${limit}h (vigente em ${formatDateBR(weekStart)}).`,
      legalBasis,
      validFrom: '1900-01-01'
    });
  }
}

/**
 * Get weekly rest minimum based on week end date (last day of the week)
 * A vigência é escolhida se from <= weekEnd <= to
 */
export function getWeeklyRestMin(weekStart: string): number {
  const weekEnd = addDays(weekStart, 6);

  for (const vigencia of WEEKLY_REST_VIGENCIES) {
    if (!isDateBefore(weekEnd, vigencia.from) && !isDateOnOrAfter(weekEnd, vigencia.to)) {
      return typeof vigencia.minimumDays === 'number' ? vigencia.minimumDays : 1;
    }
  }

  return 1;
}

/**
 * Valida descanso semanal mínimo
 * Base Legal: CLT art. 67 e CF art. 7º, XV
 */
export function validateWeeklyRest(
  employee: Employee,
  weekStart: string,
  restDays: number,
  errors: Violation[]
): void {
  const minRest = getWeeklyRestMin(weekStart);

  if (restDays < minRest) {
    errors.push({
      severity: 'erro',
      code: 'weekly_rest',
      employeeId: employee.id,
      employeeName: employee.name,
      date: weekStart,
      message: `Descanso semanal insuficiente. Mínimo exigido: ${minRest} dia(s). Atual: ${restDays} dia(s).`,
      legalBasis: 'CLT art. 67 e CF art. 7º, XV',
      validFrom: '1900-01-01'
    });
  }
}

/**
 * Valida máximo de dias consecutivos trabalhados
 */
export function validateConsecutiveWorkDays(
  employee: Employee,
  weekStart: string,
  consecutiveCount: number,
  errors: Violation[]
): void {
  if (consecutiveCount > CONFIG.limits.consecutiveWorkDays.maximum) {
    errors.push({
      severity: 'erro',
      code: 'consecutive_work_days',
      employeeId: employee.id,
      employeeName: employee.name,
      date: weekStart,
      message: `Máximo de ${CONFIG.limits.consecutiveWorkDays.maximum} dias trabalhados consecutivos. Atual: ${consecutiveCount}.`,
      legalBasis: 'CLT - Regimento Trabalhista',
      validFrom: '1900-01-01'
    });
  }
}

/**
 * Valida entrada e saída
 * Retorna true se for válido, false se houver problema
 * Mensagem de erro é adicionada ao array de erros
 */
export function validateEntryTimes(
  start: string | undefined,
  end: string | undefined,
  date: string,
  errors: Violation[]
): boolean {
  if (!start || !end) return true;

  const startMins = timeToMinutes(start);
  const endMins = timeToMinutes(end);

  if (endMins <= startMins) {
    errors.push({
      severity: 'erro',
      code: 'invalid_entry_times',
      employeeId: '',
      employeeName: '',
      date,
      message: `Hora de saída (${end}) deve ser maior que hora de entrada (${start}).`,
      legalBasis: 'Validação de entrada',
      validFrom: '1900-01-01'
    });
    return false;
  }

  return true;
}