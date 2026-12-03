/**
 * Configuração do motor de regras
 * Carrega parâmetros do arquivo rules.config.json
 */

import type { RuleConfig } from './types';

import rulesConfig from '../rules.config.json';

export const CONFIG: RuleConfig = rulesConfig as RuleConfig;

// Constante principal de limite de funcionários
export const MAX_EMPLOYEES = CONFIG.constants.MAX_EMPLOYEES;

// Limite diário de horas
export const DAILY_HOURS_LIMIT_WARNING = CONFIG.limits.dailyHours.warning;
export const DAILY_HOURS_LIMIT_ERROR = CONFIG.limits.dailyHours.error;

// Limites de intervalo
export const BREAK_MIN_SHORT = CONFIG.limits.breakDuration.minimum.short;
export const BREAK_MIN_LONG = CONFIG.limits.breakDuration.minimum.long;
export const THRESHOLD_SHORT_BREAK = CONFIG.limits.breakDuration.threshold.max4to6;
export const THRESHOLD_LONG_BREAK = CONFIG.limits.breakDuration.threshold.max6plus;

// Interjornada
export const INTER_SHIFT_BREAK_MIN = CONFIG.limits.interShiftBreak.minimum;

// Dias consecutivos
export const MAX_CONSECUTIVE_DAYS = CONFIG.limits.consecutiveWorkDays.maximum;

// Vigências de carga semanal
export const WEEKLY_HOURS_VIGENCIES = CONFIG.weeklyHoursLimit.vigencias;
export const DEFAULT_WEEKLY_LIMIT = CONFIG.weeklyHoursLimit.defaultLimit;

// Vigências de descanso semanal
export const WEEKLY_REST_VIGENCIES = CONFIG.weeklyRest.vigencias;
export const DEFAULT_WEEKLY_REST_MIN = CONFIG.weeklyRest.defaultMinimum;