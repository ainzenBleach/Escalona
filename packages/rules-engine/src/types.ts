/**
 * Tipos principais do motor de regras
 * Todos os tipos são puro TypeScript, sem dependências de runtime
 */

// Tipos básicos de data/hora
export type DateString = string; // YYYY-MM-DD
export type TimeString = string; // HH:mm

// Modelo de contrato
export type ContractType = '5x2' | '6x1' | '12x36' | 'custom';

// Status de um dia na escala
export type DayKind = 'trabalho' | 'folga';

// Severidade de violação
export type Severity = 'aviso' | 'erro';

// Interface de funcionário
export interface Employee {
  id: string;
  name: string;
  contractType: ContractType;
  dailyHours?: number;      // para personalizado
  daysOffPerWeek?: number;  // para personalizado
  color?: string;           // cor do post-it
  deletedAt?: DateString;   // soft delete
}

// Interface de entrada na escala
export interface ScheduleEntry {
  id: string;
  employeeId: string;
  employeeNameSnapshot: string;
  date: DateString;
  kind: DayKind;
  start?: TimeString;       // para trabalho
  end?: TimeString;         // para trabalho
  breakMinutes?: number;    // intervalo
}

// Interface de violação
export interface Violation {
  severity: Severity;
  code: string;
  employeeId: string;
  employeeName: string;
  date: DateString;
  message: string;
  legalBasis: string;
  validFrom: DateString;
}

// Interface de validação
export interface ValidationResult {
  isValid: boolean;
  errors: Violation[];
  warnings: Violation[];
}

// Interface de entrada para validação de semana
export interface WeekInput {
  weekStart: DateString;  // segunda-feira
  employees: Employee[];
  entries: ScheduleEntry[];
}

// Interface de entrada para validação de mês
export interface MonthInput {
  year: number;
  month: number;  // 1-12
  employees: Employee[];
  entries: ScheduleEntry[];
}

// Interface de regra de configuração
export interface RuleConfig {
  limits: {
    dailyHours: {
      warning: number;
      error: number;
      unit: 'hours';
    };
    breakDuration: {
      threshold: {
        max4to6: number;
        max6plus: number;
      };
      minimum: {
        short: number;
        long: number;
        unit: 'minutes';
      };
    };
    interShiftBreak: {
      minimum: number;
      unit: 'hours';
    };
    consecutiveWorkDays: {
      maximum: number;
      unit: 'days';
    };
  };
  weeklyHoursLimit: {
    vigencias: Array<{
      from: string;
      to: string;
      limit: number;
      legalBasis: string;
    }>;
    defaultLimit: number;
  };
  weeklyRest: {
    vigencias: Array<{
      from: string;
      to: string;
      minimumDays: number;
      legalBasis: string;
    }>;
    defaultMinimum: number;
  };
  contractModels: {
    [key: string]: {
      workDays: number | string;
      restDays?: number;
      restHours?: number;
      dailyHours?: number | string;
      description: string;
      validUntil?: string;
      errorAfter?: string;
      pendingRegulation?: boolean;
      warningText?: string;
    };
  };
  constants: {
    MAX_EMPLOYEES: number;
  };
  metadata?: {
    warnings?: Array<{
      code: string;
      message: string;
    }>;
    lastReviewDate?: string;
    nextReviewDate?: string;
  };
}

// Interface de data snapshot (para validação)
export interface DaySnapshot {
  date: DateString;
  employeeId: string;
  isWorkDay: boolean;
  hoursWorked: number;
  startTime?: TimeString;
  endTime?: TimeString;
  breakMinutes: number;
}

// Interface de semana processada
export interface ProcessedWeek {
  weekStart: DateString;
  days: DaySnapshot[];
  totalHours: Record<string, number>;
}