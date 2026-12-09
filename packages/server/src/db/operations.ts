/**
 * Database operations - Escalona Server
 *
 * Low-level SQLite operations for CRUD and queries.
 */

import { Database } from 'bun:sqlite';
import type { Employee, ScheduleEntry } from '@escalona/rules-engine';
import { addDays } from '@escalona/rules-engine';
import { readFileSync, readdirSync, mkdirSync, existsSync } from 'fs';
import { join, resolve } from 'path';

// Default database path
const DEFAULT_DB_PATH = process.env.DATABASE_PATH || 'dados/escalona.db';

/**
 * Open SQLite database with foreign keys enabled
 * @param dbPath - Path to database file, defaults to 'dados/escalona.db', can be ':memory:' for tests
 */
export function openDB(dbPath: string = DEFAULT_DB_PATH): Database {
  // Create parent directory if it doesn't exist (only for file databases, not :memory:)
  if (dbPath !== ':memory:') {
    const dir = resolve(dbPath, '..');
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
  }
  const db = new Database(dbPath);
  db.run('PRAGMA foreign_keys = ON');
  return db;
}

/**
 * Create schema_migrations table if not exists
 */
function ensureSchemaMigrations(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
}

/**
 * Apply migrations if not already applied
 * Each migration runs inside ONE transaction.
 * Runner creates schema_migrations before reading applied versions.
 * Idempotent: re-running does nothing.
 */
export function applyMigrations(db: Database): void {
  // Runner creates schema_migrations first
  ensureSchemaMigrations(db);

  // Migration directory path
  const migrationsDir = resolve(__dirname, '..', '..', 'migrations');

  // Read all migration files and sort them by name
  const migrationFiles = readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const filename of migrationFiles) {
    const version = filename.replace('.sql', '');
    const migration = {
      id: version,
      path: join(migrationsDir, filename)
    };

    // Check if already applied
    const existing = db.query('SELECT 1 FROM schema_migrations WHERE version = ?').get(migration.id);
    if (!existing) {
      // Read and execute migration inside ONE transaction
      const sql = readFileSync(migration.path, 'utf-8');
      db.run(sql);
      db.run('INSERT INTO schema_migrations (version) VALUES (?)', migration.id);
    }
  }
}

/**
 * Create a new employee
 */
export function createEmployee(db: Database, employee: Employee): void {
  db.run(`
    INSERT INTO employees (id, name, contract_type, daily_hours, days_off_per_week, color, created_at, deleted_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'), NULL)
  `, [
    employee.id,
    employee.name,
    employee.contractType,
    employee.dailyHours ?? null,
    employee.daysOffPerWeek ?? null,
    employee.color
  ]);
}

/**
 * Get employee by ID (only active employees)
 */
export function getEmployee(db: Database, id: string): Employee | undefined {
  const row = db.query(`
    SELECT id, name, contract_type as contractType, daily_hours as dailyHours,
           days_off_per_week as daysOffPerWeek, color
    FROM employees
    WHERE id = ? AND deleted_at IS NULL
  `).get(id);

  if (!row) return undefined;

  return {
    id: row.id,
    name: row.name,
    contractType: row.contractType,
    dailyHours: row.dailyHours,
    daysOffPerWeek: row.daysOffPerWeek,
    color: row.color,
    deletedAt: undefined
  };
}

/**
 * Get all active employees
 */
export function getEmployees(db: Database): Employee[] {
  const rows = db.query(`
    SELECT id, name, contract_type as contractType, daily_hours as dailyHours,
           days_off_per_week as daysOffPerWeek, color, created_at
    FROM employees
    WHERE deleted_at IS NULL
    ORDER BY created_at, id
  `).all();

  return rows.map(row => ({
    id: row.id,
    name: row.name,
    contractType: row.contractType,
    dailyHours: row.dailyHours,
    daysOffPerWeek: row.daysOffPerWeek,
    color: row.color,
    deletedAt: undefined
  }));
}

/**
 * Update employee
 */
export function updateEmployee(db: Database, id: string, updates: Partial<Employee>): void {
  const fields: string[] = [];
  const values: unknown[] = [];

  if (updates.name !== undefined) {
    fields.push('name = ?');
    values.push(updates.name);
  }
  if (updates.contractType !== undefined) {
    fields.push('contract_type = ?');
    values.push(updates.contractType);
  }
  if (updates.dailyHours !== undefined) {
    fields.push('daily_hours = ?');
    values.push(updates.dailyHours);
  }
  if (updates.daysOffPerWeek !== undefined) {
    fields.push('days_off_per_week = ?');
    values.push(updates.daysOffPerWeek);
  }
  if (updates.color !== undefined) {
    fields.push('color = ?');
    values.push(updates.color);
  }

  // If no fields to update, do nothing
  if (fields.length === 0) {
    return;
  }

  // When switching contract type to non-custom, clear dailyHours and daysOffPerWeek
  if (updates.contractType && updates.contractType !== 'personalizado') {
    if (!fields.includes('daily_hours = ?')) {
      fields.push('daily_hours = ?');
      values.push(null);
    }
    if (!fields.includes('days_off_per_week = ?')) {
      fields.push('days_off_per_week = ?');
      values.push(null);
    }
  }

  values.push(id);

  db.run(`
    UPDATE employees SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL
  `, values);
}

/**
 * Soft delete employee
 */
export function deleteEmployee(db: Database, id: string): void {
  db.run(
    'UPDATE employees SET deleted_at = datetime(\'now\') WHERE id = ?',
    id
  );
}

/**
 * Get soft-deleted employees (for recovery/audit)
 */
export function getSoftDeletedEmployees(db: Database): Employee[] {
  const rows = db.query(`
    SELECT id, name, contract_type as contractType, daily_hours as dailyHours,
           days_off_per_week as daysOffPerWeek, color, deleted_at
    FROM employees
    WHERE deleted_at IS NOT NULL
  `).all();

  return rows.map(row => ({
    id: row.id,
    name: row.name,
    contractType: row.contractType,
    dailyHours: row.dailyHours,
    daysOffPerWeek: row.daysOffPerWeek,
    color: row.color,
    deletedAt: row.deleted_at
  }));
}

/**
 * Replace week entries atomically
 * Deletes ALL entries for dates weekStart to weekStart+6 for ACTIVE employees only,
 * inserts new entries, marks week as saved.
 * Rejects (throws) entries with date outside the week.
 */
export function replaceWeekEntries(db: Database, weekStart: string, entries: ScheduleEntry[]): void {
  // Calculate end of week using rules-engine's addDays helper
  const endOfWeek = addDays(weekStart, 6);

  // Validate entries are within the week
  for (const entry of entries) {
    if (entry.date < weekStart || entry.date > endOfWeek) {
      throw new Error(`Entrada com data ${entry.date} está fora da semana ${weekStart} a ${endOfWeek}`);
    }
  }

  const transaction = db.transaction((entries: ScheduleEntry[], weekStart: string, endOfWeek: string) => {
    // Delete ALL schedule entries for dates in this week for ACTIVE employees only
    const dates: string[] = [];
    for (let i = 0; i <= 6; i++) {
      dates.push(addDays(weekStart, i));
    }

    const placeholders = dates.map(() => '?').join(', ');

    db.run(`
      DELETE FROM schedule_entries
      WHERE date IN (${placeholders})
      AND employee_id IN (SELECT id FROM employees WHERE deleted_at IS NULL)
    `, dates);

    // Insert new entries
    for (const entry of entries) {
      db.run(`
        INSERT INTO schedule_entries
        (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        entry.id,
        entry.employeeId,
        entry.employeeNameSnapshot,
        entry.date,
        entry.kind,
        entry.start ?? null,
        entry.end ?? null,
        entry.breakMinutes
      ]);
    }

    // Mark week as saved
    db.run(`
      INSERT OR REPLACE INTO weeks (week_start, saved_at)
      VALUES (?, datetime('now'))
    `, weekStart);
  });

  transaction(entries, weekStart, endOfWeek);
}

/**
 * Get schedule entries by date range
 * @param includeDeleted - if true, include entries from soft-deleted employees (for history)
 */
export function getScheduleEntriesInRange(
  db: Database,
  startDate: string,
  endDate: string,
  includeDeleted: boolean = false
): ScheduleEntry[] {
  let query: string;
  if (includeDeleted) {
    query = `
      SELECT id, employee_id as employeeId, employee_name_snapshot as employeeNameSnapshot,
             date, kind, start, end, break_minutes as breakMinutes
      FROM schedule_entries
      WHERE date >= ? AND date <= ?
      ORDER BY date, employee_id
    `;
  } else {
    query = `
      SELECT se.id, se.employee_id as employeeId, se.employee_name_snapshot as employeeNameSnapshot,
             se.date, se.kind, se.start, se.end, se.break_minutes as breakMinutes
      FROM schedule_entries se
      INNER JOIN employees e ON se.employee_id = e.id
      WHERE se.date >= ? AND se.date <= ?
        AND e.deleted_at IS NULL
      ORDER BY se.date, se.employee_id
    `;
  }

  const rows = db.query(query).all(startDate, endDate);

  return rows.map(row => ({
    id: row.id,
    employeeId: row.employeeId,
    employeeNameSnapshot: row.employeeNameSnapshot,
    date: row.date,
    kind: row.kind,
    start: row.start,
    end: row.end,
    breakMinutes: row.breakMinutes
  }));
}

/**
 * Mark a week as saved
 */
export function markWeekSaved(db: Database, weekStart: string): void {
  db.run(`
    INSERT OR REPLACE INTO weeks (week_start, saved_at)
    VALUES (?, datetime('now'))
  `, weekStart);
}

/**
 * Get month status
 */
export function getMonthStatus(db: Database, year: number, month: number): {
  status: string;
  closedAt: string | null;
  employeesSnapshot: Employee[] | null;
} | undefined {
  const row = db.query(`
    SELECT status, closed_at as closedAt, employees_snapshot as employeesSnapshot
    FROM months
    WHERE year = ? AND month = ?
  `).get(year, month);

  if (!row) return undefined;

  return {
    status: row.status,
    closedAt: row.closedAt,
    employeesSnapshot: row.employeesSnapshot ? JSON.parse(row.employeesSnapshot) : null
  };
}

/**
 * Set month status (open or close)
 */
export function setMonthStatus(
  db: Database,
  year: number,
  month: number,
  status: 'aberto' | 'fechado',
  employeesSnapshot?: Employee[]
): void {
  const closedAt = status === 'fechado' ? new Date().toISOString() : null;
  const snapshot = employeesSnapshot ? JSON.stringify(employeesSnapshot) : null;

  db.run(`
    INSERT INTO months (year, month, status, closed_at, employees_snapshot)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(year, month) DO UPDATE SET
      status = excluded.status,
      closed_at = excluded.closed_at,
      employees_snapshot = excluded.employees_snapshot
  `, [year, month, status, closedAt, snapshot]);
}