/**
 * Helpers de data e hora
 * Funções puras para manipulação de strings de data e hora
 */

import type { DateString, TimeString } from './types';

/**
 * Retorna a segunda-feira da semana contendo a data informada
 * Se a data já for segunda-feira, retorna ela mesma
 */
export function mondayOf(date: DateString): DateString {
  const dayOfWeek = getDayOfWeek(date);
  const dateObj = parseDate(date);
  const daysToSubtract = dayOfWeek - 1;
  dateObj.setDate(dateObj.getDate() - daysToSubtract);
  return formatDate(dateObj);
}

/**
 * Converte string de hora (HH:mm) para minutos desde meia-noite
 */
export function timeToMinutes(time: TimeString | undefined): number {
  if (!time) return 0;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Converte minutos para string de hora (HH:mm)
 */
export function minutesToTime(minutes: number): TimeString {
  const h = Math.floor(Math.abs(minutes) / 60) % 24;
  const m = Math.floor(Math.abs(minutes) % 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

/**
 * Calcula diferença em horas entre duas horas
 */
export function hoursBetween(start: TimeString, end: TimeString, breakMinutes: number): number {
  const startMins = timeToMinutes(start);
  const endMins = timeToMinutes(end);
  return (endMins - startMins - breakMinutes) / 60;
}

/**
 * Formata data como string YYYY-MM-DD
 */
export function formatDate(date: Date): DateString {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parse string de data YYYY-MM-DD para Date
 */
export function parseDate(dateStr: DateString): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Adiciona dias a uma data
 */
export function addDays(date: DateString, days: number): DateString {
  const dateObj = parseDate(date);
  dateObj.setDate(dateObj.getDate() + days);
  return formatDate(dateObj);
}

/**
 * Retorna o dia da semana (1=segunda, 7=domingo)
 */
export function getDayOfWeek(date: DateString): number {
  const dateObj = parseDate(date);
  const day = dateObj.getDay();
  return day === 0 ? 7 : day;
}

/**
 * Formatador de dia da semana em português
 */
export const DAY_NAMES = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
export function dayName(date: DateString): string {
  return DAY_NAMES[getDayOfWeek(date) - 1];
}

/**
 * Compara duas datas para determinar se uma é anterior a outra
 */
export function isDateBefore(date: DateString, other: DateString): boolean {
  return date < other;
}

/**
 * Compara duas datas para determinar se uma é igual ou posterior a outra
 */
export function isDateOnOrAfter(date: DateString, other: DateString): boolean {
  return date >= other;
}

/**
 * Retorna a data mais antiga entre duas
 */
export function minDate(a: DateString, b: DateString): DateString {
  return a < b ? a : b;
}

/**
 * Retorna a data mais recente entre duas
 */
export function maxDate(a: DateString, b: DateString): DateString {
  return a > b ? a : b;
}