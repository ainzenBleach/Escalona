/**
 * Motor de Regras - Escalona
 *
 * Módulo puro de validação de escalas semanais e mensais.
 * Sem I/O, sem DOM, sem dependências externas.
 *
 * Funções principais:
 * - validateWeek(input): valida uma semana
 * - validateMonth(input): valida um mês
 */

// Re-exportar tipos
export type {
  Employee,
  ScheduleEntry,
  Violation,
  ValidationResult,
  WeekInput,
  MonthInput,
  RuleConfig,
  DaySnapshot,
  ProcessedWeek,
  DateString,
  TimeString,
  ContractType,
  DayKind,
  Severity
} from './types';

// Exportar configuração
export { CONFIG, MAX_EMPLOYEES } from './config';

// Exportar helpers de tempo (reexports)
export {
  timeToMinutes,
  minutesToTime,
  hoursBetween,
  formatDate,
  addDays,
  getDayOfWeek,
  dayName,
  parseDate,
  isDateBefore,
  isDateOnOrAfter,
  minDate,
  maxDate,
  mondayOf
} from './time';

// Exportar regras de contrato
export {
  validateContractModel,
  countWorkDays,
  validateCustomContractConfig
} from './contract-rules';

// Exportar regras legais
export {
  validateDailyHours,
  validateBreakDuration,
  validateInterShiftBreak,
  validateInterShiftBreak12x36,
  validateWeeklyHoursLimit,
  validateWeeklyRest,
  validateConsecutiveWorkDays,
  validateEntryTimes,
  getWeeklyHoursLimit,
  getWeeklyRestMin,
  getWeeklyHoursLegalBasis,
  isMonday,
  formatDateBR
} from './legal-rules';

// Importar tipos necessários
import type { Employee, ScheduleEntry, Violation, ValidationResult, WeekInput, MonthInput, DaySnapshot, ProcessedWeek } from './types';

// Importar regras
import { validateContractModel } from './contract-rules';
import {
  validateDailyHours,
  validateBreakDuration,
  validateInterShiftBreak,
  validateInterShiftBreak12x36,
  validateWeeklyHoursLimit,
  validateWeeklyRest,
  validateConsecutiveWorkDays,
  validateEntryTimes,
  getWeeklyHoursLimit,
  getWeeklyRestMin,
  getWeeklyHoursLegalBasis,
  isMonday,
  formatDateBR
} from './legal-rules';
import { hoursBetween, addDays, isDateOnOrAfter, formatDate as formatDateFromTime, parseDate } from './time';

/**
 * Formata data como string YYYY-MM-DD
 */
function formatDateFn(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parse string de data YYYY-MM-DD para Date
 */
function parseDateFn(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Adiciona dias a uma data
 */
function addDaysFn(date: string, days: number): string {
  const dateObj = parseDateFn(date);
  dateObj.setDate(dateObj.getDate() + days);
  return formatDateFn(dateObj);
}

// ==================== PROCESSAMENTO DE SEMANA ====================

/**
 * Processa uma semana e retorna snapshots dos dias
 */
function processWeek(
  weekStart: string,
  entries: ScheduleEntry[],
  employees: Employee[]
): ProcessedWeek {
  const days: DaySnapshot[] = [];

  // Indexar entries por funcionário
  const entryMap = new Map<string, ScheduleEntry>();
  for (const entry of entries) {
    if (!entry.deletedAt) {
      entryMap.set(`${entry.date}-${entry.employeeId}`, entry);
    }
  }

  // Processar os 7 dias da semana
  for (let i = 0; i < 7; i++) {
    const date = addDaysFn(weekStart, i);

    for (const employee of employees) {
      if (employee.deletedAt) continue;

      const entry = entryMap.get(`${date}-${employee.id}`) || null;
      const isWorkDay = entry?.kind === 'trabalho';
      const hoursWorked = isWorkDay && entry?.start && entry?.end
        ? hoursBetween(entry.start, entry.end, entry.breakMinutes || 0)
        : 0;

      days.push({
        date,
        employeeId: employee.id,
        isWorkDay,
        hoursWorked,
        startTime: entry?.start,
        endTime: entry?.end,
        breakMinutes: entry?.breakMinutes || 0
      });
    }
  }

  // Calcular total por funcionário
  const totalHours: Record<string, number> = {};
  for (const employee of employees) {
    if (employee.deletedAt) continue;
    totalHours[employee.id] = days
      .filter(d => d.employeeId === employee.id)
      .reduce((sum, d) => sum + d.hoursWorked, 0);
  }

  return { weekStart, days, totalHours };
}

const SUNDAY = 0;

/**
 * Valida uma semana contra todas as regras
 */
export function validateWeek(input: WeekInput): ValidationResult {
  const { weekStart, employees, entries } = input;
  const errors: Violation[] = [];
  const warnings: Violation[] = [];

  // Validação: weekStart deve ser segunda-feira
  if (!isMonday(weekStart)) {
    errors.push({
      severity: 'erro',
      code: 'invalid_week_start',
      employeeId: '',
      employeeName: '',
      date: weekStart,
      message: `Data de início da semana (${formatDateBR(weekStart)}) não é segunda-feira.`,
      legalBasis: 'Validação de entrada',
      validFrom: '1900-01-01'
    });
    return { isValid: false, errors, warnings };
  }

  const processed = processWeek(weekStart, entries, employees);

  // Para cada funcionário
  for (const employee of employees) {
    if (employee.deletedAt) continue;

    const empDays = processed.days.filter(d => d.employeeId === employee.id);
    const empName = employee.name;

    // ==================== ADERÊNCIA AO MODELO ====================
    validateContractModel(employee, weekStart, entries, errors, warnings);

    // ==================== REGRAS DA LEI ====================
    // Jornada diária (exclui 12x36)
    if (employee.contractType !== '12x36') {
      for (const day of empDays) {
        if (day.isWorkDay) {
          validateDailyHours(employee, day.date, day.hoursWorked, errors, warnings);
        }
      }
    }

    // Intervalo intrajornada (exclui 12x36)
    if (employee.contractType !== '12x36') {
      for (const day of empDays) {
        if (day.isWorkDay && day.startTime && day.endTime) {
          const workHours = hoursBetween(day.startTime, day.endTime, day.breakMinutes);
          if (workHours > 0) {
            validateBreakDuration(employee, day.date, workHours, day.breakMinutes, errors);
          }
        }
      }
    }

    // Interjornada - verificar entre fim de um dia e início do próximo
    const sortedDays = empDays.sort((a, b) => a.date.localeCompare(b.date));

    // Para 12x36, verificar entre TODOS os pares de dias de trabalho
    // (não apenas dias consecutivos, já que há folgas entre turnos de 12h)
    if (employee.contractType === '12x36') {
      for (let i = 0; i < sortedDays.length - 1; i++) {
        const currentDay = sortedDays[i];
        if (!currentDay.isWorkDay || !currentDay.endTime) continue;

        // Encontrar o próximo dia de trabalho
        for (let j = i + 1; j < sortedDays.length; j++) {
          const nextDay = sortedDays[j];
          if (nextDay.isWorkDay && nextDay.startTime) {
            validateInterShiftBreak12x36(
              employee,
              currentDay.date,
              currentDay.endTime,
              currentDay.breakMinutes,
              nextDay.date,
              nextDay.startTime,
              errors
            );
            break; // Só comparar com o próximo dia de trabalho
          }
        }
      }
    } else {
      // Para outros contratos, verificar apenas entre dias consecutivos
      for (let i = 0; i < sortedDays.length - 1; i++) {
        const currentDay = sortedDays[i];
        const nextDay = sortedDays[i + 1];

        if (currentDay.isWorkDay && nextDay.isWorkDay &&
            currentDay.endTime && nextDay.startTime) {
          validateInterShiftBreak(
            employee,
            currentDay.date,
            currentDay.endTime,
            currentDay.breakMinutes,
            nextDay.date,
            nextDay.startTime,
            errors
          );
        }
      }
    }
  }

  // ==================== REGRAS COMUNS ====================

  // Dias consecutivos
  for (const employee of employees) {
    if (employee.deletedAt) continue;

    const empDays = processed.days.filter(d => d.employeeId === employee.id);
    let consecutive = 0;
    let maxConsecutive = 0;

    for (const day of empDays) {
      if (day.isWorkDay) {
        consecutive++;
        maxConsecutive = Math.max(maxConsecutive, consecutive);
      } else {
        consecutive = 0;
      }
    }

    validateConsecutiveWorkDays(employee, weekStart, maxConsecutive, errors);
  }

  // Carga semanal e descanso (por data de início da semana)
  for (const employee of employees) {
    if (employee.deletedAt) continue;

    const totalHours = processed.totalHours[employee.id] || 0;
    const empDays = processed.days.filter(d => d.employeeId === employee.id);
    const restDays = empDays.filter(d => !d.isWorkDay).length;

    // Jornada semanal - isenção 12x36
    if (employee.contractType !== '12x36') {
      validateWeeklyHoursLimit(employee, weekStart, totalHours, errors);
    }
    validateWeeklyRest(employee, weekStart, restDays, errors);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

const SUNDAY_DAY = 0;

/**
 * Gera as semanas que cobrem uma mês
 */
function getWeeksForMonth(year: number, month: number): string[] {
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);

  // Encontrar primeira segunda
  const firstMonday = new Date(firstDay);
  const firstDayWeek = firstMonday.getDay();
  firstMonday.setDate(firstDay.getDate() + ((1 - firstDayWeek + 7) % 7));

  const weeks: string[] = [];
  let current = new Date(firstMonday);

  while (current <= lastDay || current.getDay() <= SUNDAY_DAY) {
    weeks.push(formatDateFn(current));
    current.setDate(current.getDate() + 7);
  }

  return weeks;
}

// ==================== VALIDAÇÃO DE MÊS ====================

/**
 * Valida um mês inteiro
 */
export function validateMonth(input: MonthInput): ValidationResult {
  const { year, month, employees, entries } = input;

  const allErrors: Violation[] = [];
  const allWarnings: Violation[] = [];

  const weeks = getWeeksForMonth(year, month);

  for (const weekStart of weeks) {
    const weekInput: WeekInput = {
      weekStart,
      employees,
      entries
    };

    const result = validateWeek(weekInput);
    allErrors.push(...result.errors);
    allWarnings.push(...result.warnings);
  }

  return {
    isValid: allErrors.length === 0,
    errors: allErrors,
    warnings: allWarnings
  };
}

// ==================== EXPORTAÇÕES ADICIONAIS ====================

export { CONFIG as default };
export type { RuleConfig as RulesConfig };