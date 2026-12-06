-- Migration 0001: Create initial tables
-- Applies: employees, schedule_entries, weeks, months

-- Employees table (soft delete supported)
CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(TRIM(name)) > 0),
  contract_type TEXT NOT NULL CHECK(contract_type IN ('5x2', '6x1', '12x36', 'personalizado')),
  daily_hours REAL CHECK(
    (contract_type = 'personalizado' AND daily_hours IS NOT NULL AND daily_hours > 0 AND daily_hours <= 24 AND days_off_per_week IS NOT NULL AND days_off_per_week BETWEEN 0 AND 6)
    OR (contract_type <> 'personalizado' AND daily_hours IS NULL AND days_off_per_week IS NULL)
  ),
  days_off_per_week INTEGER CHECK(
    (contract_type IN ('5x2', '6x1', '12x36') AND days_off_per_week IS NULL)
    OR (contract_type = 'personalizado' AND days_off_per_week IS NOT NULL AND days_off_per_week BETWEEN 0 AND 6)
  ),
  color TEXT NOT NULL CHECK(color GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT -- null = active, has timestamp = deleted (soft delete)
);

-- Schedule entries table
CREATE TABLE IF NOT EXISTS schedule_entries (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id),
  employee_name_snapshot TEXT NOT NULL, -- denormalized for history
  date TEXT NOT NULL CHECK(strftime('%Y-%m-%d', date) IS date AND date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'), -- YYYY-MM-DD format (validates against 2026-02-30)
  kind TEXT NOT NULL CHECK(kind IN ('trabalho', 'folga')),
  start TEXT CHECK(kind = 'folga' OR (start IS NOT NULL AND start GLOB '[0-2][0-9]:[0-5][0-9]' AND strftime('%H:%M', start) IS start)),
  "end" TEXT CHECK(kind = 'folga' OR ("end" IS NOT NULL AND "end" GLOB '[0-2][0-9]:[0-5][0-9]' AND strftime('%H:%M', "end") IS "end")),
  break_minutes INTEGER NOT NULL CHECK(break_minutes BETWEEN 0 AND 480),
  UNIQUE(employee_id, date), -- one entry per employee per day
  -- kind = 'trabalho' requires start and "end" not null with end > start
  -- kind = 'folga' requires start and "end" nulos
  CHECK(
    (kind = 'trabalho' AND start IS NOT NULL AND "end" IS NOT NULL AND "end" > start)
    OR (kind = 'folga' AND start IS NULL AND "end" IS NULL)
  )
);

-- Weeks table
CREATE TABLE IF NOT EXISTS weeks (
  week_start TEXT PRIMARY KEY CHECK(strftime('%Y-%m-%d', week_start) IS week_start AND strftime('%w', week_start) = '1'), -- Monday
  saved_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Months table
CREATE TABLE IF NOT EXISTS months (
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK(month >= 1 AND month <= 12),
  status TEXT NOT NULL DEFAULT 'aberto' CHECK(status IN ('aberto', 'fechado')),
  closed_at TEXT,
  employees_snapshot TEXT, -- JSON array of full employee records
  PRIMARY KEY (year, month),
  CHECK(
    (status = 'aberto' AND closed_at IS NULL)
    OR (status = 'fechado' AND closed_at IS NOT NULL AND employees_snapshot IS NOT NULL AND json_valid(employees_snapshot))
  )
);

CREATE INDEX IF NOT EXISTS idx_schedule_entries_date ON schedule_entries(date);
CREATE INDEX IF NOT EXISTS idx_employees_deleted_at ON employees(deleted_at);
CREATE INDEX IF NOT EXISTS idx_months_year_month ON months(year, month);