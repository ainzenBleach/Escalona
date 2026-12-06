/**
 * Database access layer - Escalona Server
 *
 * Functions for SQLite operations without business logic.
 */

import { openDB, applyMigrations, createEmployee, getEmployee, getEmployees, updateEmployee, deleteEmployee, getSoftDeletedEmployees, replaceWeekEntries, getScheduleEntriesInRange, markWeekSaved, getMonthStatus, setMonthStatus } from './operations';

export {
  openDB,
  applyMigrations,
  createEmployee,
  getEmployee,
  getEmployees,
  updateEmployee,
  deleteEmployee,
  getSoftDeletedEmployees,
  replaceWeekEntries,
  getScheduleEntriesInRange,
  markWeekSaved,
  getMonthStatus,
  setMonthStatus
};

// Re-export types from rules-engine
export type { Employee, ScheduleEntry };