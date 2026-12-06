/**
 * Database tests for Escalona Server
 */

import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import { openDB, applyMigrations, createEmployee, getEmployee, getEmployees, updateEmployee, deleteEmployee, getSoftDeletedEmployees, replaceWeekEntries, getScheduleEntriesInRange, markWeekSaved, getMonthStatus, setMonthStatus } from '../src/db';
import type { Employee, ScheduleEntry } from '@escalona/rules-engine';
import { validateWeek } from '@escalona/rules-engine';

function generateId(): string {
  return `id-${crypto.randomUUID()}`;
}

function createTestEmployee(db: ReturnType<typeof openDB>, id?: string): string {
  const eid = id || generateId();
  db.run(`
    INSERT INTO employees (id, name, contract_type, daily_hours, days_off_per_week, color, created_at, deleted_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'), NULL)
  `, [eid, 'Funcionário Teste', '5x2', null, null, '#ff0000']);
  return eid;
}

describe('Database Layer', () => {
  let db: ReturnType<typeof openDB>;

  beforeEach(() => {
    db = openDB(':memory:');
    applyMigrations(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('Migrations', () => {
    it('aplica migrações na ordem', () => {
      const result = db.query('SELECT version FROM schema_migrations ORDER BY id').all();
      expect(result.length).toBe(1);
      expect(result[0].version).toBe('0001_create_tables');
    });

    it('é idempotente (segunda execução não muda nada)', () => {
      const countBefore = db.query('SELECT COUNT(*) as count FROM schema_migrations').get().count;
      applyMigrations(db);
      const countAfter = db.query('SELECT COUNT(*) as count FROM schema_migrations').get().count;
      expect(countAfter).toBe(countBefore);
    });

    it('schema_migrations lista as versões', () => {
      const versions = db.query('SELECT version FROM schema_migrations').all();
      expect(versions).toContainEqual({ version: '0001_create_tables' });
    });

    it('PRAGMA foreign_keys está habilitado', () => {
      const result = db.query('PRAGMA foreign_keys').get();
      expect(result.foreign_keys).toBe(1);
    });
  });

  describe('Constraints - contract_type', () => {
    it('aceita os 4 modelos válidos', () => {
      const empIds: string[] = [];
      for (const ct of ['5x2', '6x1', '12x36', 'personalizado']) {
        const id = generateId();
        empIds.push(id);
        db.run(`
          INSERT INTO employees (id, name, contract_type, daily_hours, days_off_per_week, color)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [id, `Funcionário ${ct}`, ct, ct === 'personalizado' ? 10 : null, ct === 'personalizado' ? 2 : null, '#ff0000']);
      }
      expect(empIds.length).toBe(4);
    });

    it('rejeita contract_type inválido', () => {
      expect(() => {
        db.run(`
          INSERT INTO employees (id, name, contract_type, color)
          VALUES (?, ?, ?, ?)
        `, ['emp-invalid', 'Teste', 'invalid_type', '#ff0000']);
      }).toThrow();
    });

    it('rejeita nome vazio', () => {
      expect(() => {
        db.run(`
          INSERT INTO employees (id, name, contract_type, color)
          VALUES (?, ?, ?, ?)
        `, ['emp-empty-name', '', '5x2', '#ff0000']);
      }).toThrow();
    });

    it('rejeita color fora do formato #RRGGBB', () => {
      expect(() => {
        db.run(`
          INSERT INTO employees (id, name, contract_type, color)
          VALUES (?, ?, ?, ?)
        `, ['emp-bad-color', 'Teste', '5x2', 'not-a-color']);
      }).toThrow();
    });

    it('personalizado exige daily_hours > 0 e <= 24 e days_off_per_week entre 0 e 6', () => {
      expect(() => {
        db.run(`
          INSERT INTO employees (id, name, contract_type, daily_hours, days_off_per_week, color)
          VALUES (?, ?, ?, ?, ?, ?)
        `, ['emp-custom-bad', 'Teste', 'personalizado', 25, 2, '#ff0000']);
      }).toThrow();
    });

    it('5x2 exige daily_hours e days_off_per_week nulos', () => {
      expect(() => {
        db.run(`
          INSERT INTO employees (id, name, contract_type, daily_hours, days_off_per_week, color)
          VALUES (?, ?, ?, ?, ?, ?)
        `, ['emp-5x2-bad', 'Teste', '5x2', 8, 2, '#ff0000']);
      }).toThrow();
    });
  });

  describe('Constraints - schedule_entries', () => {
    let empActiveId: string;

    beforeEach(() => {
      empActiveId = createTestEmployee(db);
    });

    it('rejeita kind inválido', () => {
      expect(() => {
        db.run(`
          INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, ['entry-bad-kind', empActiveId, 'Teste', '2026-12-07', 'invalid_kind', null, null, 0]);
      }).toThrow();
    });

    it('trabalho exige start e end não nulos com end > start', () => {
      expect(() => {
        db.run(`
          INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, ['entry-work-no-start', empActiveId, 'Teste', '2026-12-07', 'trabalho', null, '17:00', 60]);
      }).toThrow();
    });

    it('folga exige start e end nulos', () => {
      expect(() => {
        db.run(`
          INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, ['entry-off-with-time', empActiveId, 'Teste', '2026-12-08', 'folga', '08:00', '17:00', 0]);
      }).toThrow();
    });

    it('rejeita saída <= entrada', () => {
      expect(() => {
        db.run(`
          INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, ['entry-bad-times', empActiveId, 'Teste', '2026-12-07', 'trabalho', '17:00', '08:00', 60]);
      }).toThrow();
    });

    it('rejeita data inválida 2026-02-30', () => {
      expect(() => {
        db.run(`
          INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, ['entry-invalid-date', empActiveId, 'Teste', '2026-02-30', 'folga', null, null, 0]);
      }).toThrow();
    });

    it('rejeita hora inválida 25:99', () => {
      expect(() => {
        db.run(`
          INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, ['entry-invalid-time', empActiveId, 'Teste', '2026-12-07', 'trabalho', '25:99', '17:00', 60]);
      }).toThrow();
    });

    it('rejeita break_minutes fora do intervalo 0-480', () => {
      expect(() => {
        db.run(`
          INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, ['entry-bad-break', empActiveId, 'Teste', '2026-12-07', 'trabalho', '08:00', '17:00', 500]);
      }).toThrow();
    });

    it('rejeita employee_id inexistente (foreign key)', () => {
      expect(() => {
        db.run(`
          INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, ['entry-fk-fail', 'emp-999999', 'Teste', '2026-12-07', 'folga', null, null, 0]);
      }).toThrow();
    });

    it('entrada duplicada (mesmo funcionário e dia) é rejeitada', () => {
      const id1 = generateId();
      const id2 = generateId();

      db.run(`
        INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [id1, empActiveId, 'Teste', '2026-12-07', 'trabalho', '08:00', '17:00', 60]);

      expect(() => {
        db.run(`
          INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [id2, empActiveId, 'Teste', '2026-12-07', 'folga', null, null, 0]);
      }).toThrow();
    });

    it('aceita entrada de trabalho válida', () => {
      const id = generateId();
      db.run(`
        INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [id, empActiveId, 'Teste', '2026-12-07', 'trabalho', '08:00', '17:00', 60]);

      const count = db.query('SELECT COUNT(*) as count FROM schedule_entries WHERE id = ?').get(id).count;
      expect(count).toBe(1);
    });

    it('aceita entrada de folga válida', () => {
      const id = generateId();
      db.run(`
        INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [id, empActiveId, 'Teste', '2026-12-08', 'folga', null, null, 0]);

      const count = db.query('SELECT COUNT(*) as count FROM schedule_entries WHERE id = ?').get(id).count;
      expect(count).toBe(1);
    });
  });

  describe('Constraints - weeks', () => {
    it('rejeita week_start que não é segunda-feira', () => {
      expect(() => {
        db.run(`
          INSERT INTO weeks (week_start, saved_at)
          VALUES (?, datetime('now'))
        `, ['2026-12-08']); // Tuesday
      }).toThrow();
    });

    it('aceita week_start segunda-feira', () => {
      db.run(`
        INSERT INTO weeks (week_start, saved_at)
        VALUES (?, datetime('now'))
      `, ['2026-12-07']); // Monday

      const count = db.query('SELECT COUNT(*) as count FROM weeks WHERE week_start = ?').get('2026-12-07').count;
      expect(count).toBe(1);
    });
  });

  describe('Constraints - months', () => {
    it('rejeita mês fechado sem closed_at', () => {
      expect(() => {
        db.run(`
          INSERT INTO months (year, month, status, closed_at, employees_snapshot)
          VALUES (?, ?, ?, NULL, NULL)
        `, [2027, 2, 'fechado']);
      }).toThrow();
    });

    it('rejeita mês fechado sem employees_snapshot', () => {
      expect(() => {
        db.run(`
          INSERT INTO months (year, month, status, closed_at, employees_snapshot)
          VALUES (?, ?, ?, datetime('now'), NULL)
        `, [2027, 2, 'fechado']);
      }).toThrow();
    });

    it('aceita mês aberto com closed_at nulo', () => {
      db.run(`
        INSERT INTO months (year, month, status, closed_at, employees_snapshot)
        VALUES (?, ?, ?, NULL, NULL)
      `, [2027, 2, 'aberto']);

      const count = db.query('SELECT COUNT(*) as count FROM months WHERE year = ? AND month = ?').get(2027, 2).count;
      expect(count).toBe(1);
    });

    it('aceita mês fechado com closed_at e snapshot', () => {
      db.run(`
        INSERT INTO months (year, month, status, closed_at, employees_snapshot)
        VALUES (?, ?, ?, datetime('now'), ?)
      `, [2027, 1, 'fechado', JSON.stringify([{ id: 'e1', name: 'Teste', contract_type: '5x2' }])]);

      const count = db.query('SELECT COUNT(*) as count FROM months WHERE year = ? AND month = ?').get(2027, 1).count;
      expect(count).toBe(1);
    });
  });

  describe('Employees (CRUD com soft delete)', () => {
    let empId: string;

    beforeEach(() => {
      empId = generateId();
    });

    it('criar funcionário', () => {
      const emp: Employee = {
        id: empId,
        name: 'João Silva',
        contractType: '5x2',
        dailyHours: null,
        daysOffPerWeek: null,
        color: '#ff0000',
        deletedAt: undefined
      };
      createEmployee(db, emp);
      const result = getEmployee(db, empId);
      expect(result).toBeDefined();
      expect(result?.name).toBe('João Silva');
    });

    it('listar apenas os ativos', () => {
      createEmployee(db, {
        id: generateId(),
        name: 'Teste',
        contractType: '5x2',
        dailyHours: null,
        daysOffPerWeek: null,
        color: '#ff0000',
        deletedAt: undefined
      });
      const activeEmployees = getEmployees(db);
      expect(activeEmployees.length).toBeGreaterThan(0);
    });

    it('editar funcionário', () => {
      const emp: Employee = {
        id: empId,
        name: 'João Silva',
        contractType: '5x2',
        dailyHours: null,
        daysOffPerWeek: null,
        color: '#ff0000',
        deletedAt: undefined
      };
      createEmployee(db, emp);
      updateEmployee(db, empId, { name: 'João Santos' });
      const result = getEmployee(db, empId);
      expect(result?.name).toBe('João Santos');
    });

    it('soft delete', () => {
      const emp: Employee = {
        id: empId,
        name: 'João Silva',
        contractType: '5x2',
        dailyHours: null,
        daysOffPerWeek: null,
        color: '#ff0000',
        deletedAt: undefined
      };
      createEmployee(db, emp);
      deleteEmployee(db, empId);
      const result = getEmployee(db, empId);
      expect(result).toBeUndefined();

      const softDeleted = getSoftDeletedEmployees(db);
      expect(softDeleted.length).toBeGreaterThan(0);
      const deleted = softDeleted.find(e => e.id === empId);
      expect(deleted?.deletedAt).toBeDefined();
    });
  });

  describe('Schedule entries - replaceWeekEntries', () => {
    let empId: string;
    let empIdDeleted: string;

    beforeEach(() => {
      empId = generateId();
      empIdDeleted = generateId();

      // Create active employee
      createEmployee(db, {
        id: empId,
        name: 'Funcionário Ativo',
        contractType: '5x2',
        dailyHours: null,
        daysOffPerWeek: null,
        color: '#ff0000',
        deletedAt: undefined
      });

      // Create deleted employee
      createEmployee(db, {
        id: empIdDeleted,
        name: 'Funcionário Deletado',
        contractType: '5x2',
        dailyHours: null,
        daysOffPerWeek: null,
        color: '#ff0000',
        deletedAt: undefined
      });
      deleteEmployee(db, empIdDeleted);
    });

    it('apaga entradas das datas da semana para funcionários ativos', () => {
      // Insert entry for Tuesday of next week
      db.run(`
        INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [generateId(), empId, 'Teste', '2026-12-08', 'trabalho', '08:00', '17:00', 60]);

      // Replace week starting Monday - should delete Tuesday entry since it's not in new set
      replaceWeekEntries(db, '2026-12-07', [{
        id: generateId(),
        employeeId: empId,
        employeeNameSnapshot: 'Novo',
        date: '2026-12-09',
        kind: 'trabalho',
        start: '08:00',
        end: '17:00',
        breakMinutes: 60
      }]);

      const entries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-13');
      const tuesdayEntry = entries.find(e => e.date === '2026-12-08');
      expect(tuesdayEntry).toBeUndefined();
    });

    it('insere novas entradas para funcionários ativos', () => {
      replaceWeekEntries(db, '2026-12-07', [{
        id: generateId(),
        employeeId: empId,
        employeeNameSnapshot: 'Teste',
        date: '2026-12-07',
        kind: 'trabalho',
        start: '08:00',
        end: '17:00',
        breakMinutes: 60
      }]);

      const entries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-13');
      expect(entries.length).toBe(1);
      expect(entries[0].employeeNameSnapshot).toBe('Teste');
    });

    it('marca a semana como salva', () => {
      replaceWeekEntries(db, '2026-12-07', []);
      const row = db.query('SELECT * FROM weeks WHERE week_start = ?').get('2026-12-07');
      expect(row).toBeDefined();
      expect(row.saved_at).toBeDefined();
    });

    it('rejeita entrada com data fora da semana', () => {
      expect(() => {
        replaceWeekEntries(db, '2026-12-07', [{
          id: generateId(),
          employeeId: empId,
          employeeNameSnapshot: 'Teste',
          date: '2026-12-15', // Outside week (Tuesday of next week)
          kind: 'folga',
          start: undefined,
          end: undefined,
          breakMinutes: 0
        }]);
      }).toThrow();
    });

    it('entradas de funcionários com soft delete permanecem intactas', () => {
      // Insert entry for deleted employee
      db.run(`
        INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [generateId(), empIdDeleted, 'Deletado', '2026-12-07', 'trabalho', '08:00', '17:00', 60]);

      // Replace week - should NOT delete entries from deleted employees
      replaceWeekEntries(db, '2026-12-07', []);

      const entries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-13', true);
      const deletedEntry = entries.find(e => e.employeeId === empIdDeleted);
      expect(deletedEntry).toBeDefined();
      expect(deletedEntry?.employeeNameSnapshot).toBe('Deletado');
    });

    it('falha no meio da substituição desfaz tudo (transação)', () => {
      // Insert an entry first
      db.run(`
        INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [generateId(), empId, 'Antes', '2026-12-07', 'trabalho', '08:00', '17:00', 60]);

      // Try to replace with invalid data - kind = 'trabalho' sem horário (CHECK violation)
      // This should fail and rollback the DELETE
      // Note: ScheduleEntry.start/end can be undefined, which becomes NULL and violates CHECK
      expect(() => {
        replaceWeekEntries(db, '2026-12-07', [{
          id: generateId(),
          employeeId: empId,
          employeeNameSnapshot: 'Fail',
          date: '2026-12-07', // Valid date within the week
          kind: 'trabalho',
          start: undefined, // Missing start time - violates CHECK: start IS NOT NULL for trabalho
          end: '17:00',
          breakMinutes: 60
        }]);
      }).toThrow();

      // Verify original entry still exists (rollback worked)
      const entries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-07');
      expect(entries.length).toBe(1);
      expect(entries[0].employeeNameSnapshot).toBe('Antes');
    });
  });

  describe('Schedule entries - leitura por intervalo', () => {
    let empId: string;

    beforeEach(() => {
      empId = generateId();
      createEmployee(db, {
        id: empId,
        name: 'Funcionário',
        contractType: '5x2',
        dailyHours: null,
        daysOffPerWeek: null,
        color: '#ff0000',
        deletedAt: undefined
      });

      db.run(`
        INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [generateId(), empId, 'Teste', '2026-12-07', 'trabalho', '08:00', '17:00', 60]);

      db.run(`
        INSERT INTO schedule_entries (id, employee_id, employee_name_snapshot, date, kind, start, end, break_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [generateId(), empId, 'Teste', '2026-12-08', 'folga', null, null, 0]);
    });

    it('devolve só entradas do intervalo', () => {
      const entries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-08');
      expect(entries.length).toBe(2);
    });

    it('não devolve entradas de funcionários deletados por padrão', () => {
      deleteEmployee(db, empId);
      const entries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-08');
      expect(entries.length).toBe(0);
    });

    it('devolve entradas de funcionários deletados quando includeDeleted=true', () => {
      deleteEmployee(db, empId);
      const entries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-08', true);
      expect(entries.length).toBe(2);
    });
  });

  describe('IDA e VOLTA com validateWeek (todos os 4 modelos)', () => {
    let emp5x2: string;
    let emp6x1: string;
    let emp12x36: string;
    let empCustom: string;

    beforeEach(() => {
      emp5x2 = generateId();
      emp6x1 = generateId();
      emp12x36 = generateId();
      empCustom = generateId();

      // Create all 4 contract types as active employees
      createEmployee(db, {
        id: emp5x2, name: 'Emp 5x2', contractType: '5x2', dailyHours: null, daysOffPerWeek: null, color: '#ff0000', deletedAt: undefined
      });
      createEmployee(db, {
        id: emp6x1, name: 'Emp 6x1', contractType: '6x1', dailyHours: null, daysOffPerWeek: null, color: '#00ff00', deletedAt: undefined
      });
      createEmployee(db, {
        id: emp12x36, name: 'Emp 12x36', contractType: '12x36', dailyHours: null, daysOffPerWeek: null, color: '#0000ff', deletedAt: undefined
      });
      createEmployee(db, {
        id: empCustom, name: 'Emp Custom', contractType: 'personalizado', dailyHours: 8, daysOffPerWeek: 2, color: '#ffff00', deletedAt: undefined
      });
    });

    it('5x2: banco -> tipos do motor -> validateWeek', () => {
      // Insert entries for 5x2: Mon-Fri work, Sat-Sun rest
      const entries: ScheduleEntry[] = [
        { id: generateId(), employeeId: emp5x2, employeeNameSnapshot: 'E', date: '2026-12-07', kind: 'trabalho', start: '08:00', end: '17:00', breakMinutes: 60 },
        { id: generateId(), employeeId: emp5x2, employeeNameSnapshot: 'E', date: '2026-12-08', kind: 'trabalho', start: '08:00', end: '17:00', breakMinutes: 60 },
        { id: generateId(), employeeId: emp5x2, employeeNameSnapshot: 'E', date: '2026-12-09', kind: 'trabalho', start: '08:00', end: '17:00', breakMinutes: 60 },
        { id: generateId(), employeeId: emp5x2, employeeNameSnapshot: 'E', date: '2026-12-10', kind: 'trabalho', start: '08:00', end: '17:00', breakMinutes: 60 },
        { id: generateId(), employeeId: emp5x2, employeeNameSnapshot: 'E', date: '2026-12-11', kind: 'trabalho', start: '08:00', end: '17:00', breakMinutes: 60 },
        { id: generateId(), employeeId: emp5x2, employeeNameSnapshot: 'E', date: '2026-12-12', kind: 'folga', start: undefined, end: undefined, breakMinutes: 0 },
        { id: generateId(), employeeId: emp5x2, employeeNameSnapshot: 'E', date: '2026-12-13', kind: 'folga', start: undefined, end: undefined, breakMinutes: 0 },
      ];
      replaceWeekEntries(db, '2026-12-07', entries);

      // Read back and validate
      const readEntries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-13', true).filter(e => e.employeeId === emp5x2);
      const emp = getEmployee(db, emp5x2)!;
      const result = validateWeek({
        weekStart: '2026-12-07',
        employees: [emp],
        entries: readEntries
      });
      expect(result.isValid).toBe(true);
    });

    it('6x1: banco -> tipos do motor -> validateWeek', () => {
      // 6x1 é 6 dias de 7h20 líquidas com intervalo de 60 min e 1 folga em 2026-12-07
      // Jornada: 08:00-16:20 (8h20) - 1h intervalo = 7h20 líquidas
      // 6 dias × 7h20 = 44h semanais (dentro do limite de 44h para 2026-12-07 a 2026-12-15)
      const entries: ScheduleEntry[] = [
        { id: generateId(), employeeId: emp6x1, employeeNameSnapshot: 'E', date: '2026-12-07', kind: 'trabalho', start: '08:00', end: '16:20', breakMinutes: 60 },
        { id: generateId(), employeeId: emp6x1, employeeNameSnapshot: 'E', date: '2026-12-08', kind: 'trabalho', start: '08:00', end: '16:20', breakMinutes: 60 },
        { id: generateId(), employeeId: emp6x1, employeeNameSnapshot: 'E', date: '2026-12-09', kind: 'trabalho', start: '08:00', end: '16:20', breakMinutes: 60 },
        { id: generateId(), employeeId: emp6x1, employeeNameSnapshot: 'E', date: '2026-12-10', kind: 'trabalho', start: '08:00', end: '16:20', breakMinutes: 60 },
        { id: generateId(), employeeId: emp6x1, employeeNameSnapshot: 'E', date: '2026-12-11', kind: 'trabalho', start: '08:00', end: '16:20', breakMinutes: 60 },
        { id: generateId(), employeeId: emp6x1, employeeNameSnapshot: 'E', date: '2026-12-12', kind: 'trabalho', start: '08:00', end: '16:20', breakMinutes: 60 },
        { id: generateId(), employeeId: emp6x1, employeeNameSnapshot: 'E', date: '2026-12-13', kind: 'folga', start: undefined, end: undefined, breakMinutes: 0 },
      ];
      replaceWeekEntries(db, '2026-12-07', entries);

      const readEntries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-13', true).filter(e => e.employeeId === emp6x1);
      const emp = getEmployee(db, emp6x1)!;
      const result = validateWeek({
        weekStart: '2026-12-07',
        employees: [emp],
        entries: readEntries
      });
      expect(result.isValid).toBe(true);
    });

    it('12x36: banco -> tipos do motor -> validateWeek', () => {
      // 12x36: turnos de 07:00 às 19:00 em dias alternados com breakMinutes = 60
      const entries: ScheduleEntry[] = [
        { id: generateId(), employeeId: emp12x36, employeeNameSnapshot: 'E', date: '2026-12-07', kind: 'trabalho', start: '07:00', end: '19:00', breakMinutes: 60 },
        { id: generateId(), employeeId: emp12x36, employeeNameSnapshot: 'E', date: '2026-12-08', kind: 'folga', start: undefined, end: undefined, breakMinutes: 0 },
        { id: generateId(), employeeId: emp12x36, employeeNameSnapshot: 'E', date: '2026-12-09', kind: 'trabalho', start: '07:00', end: '19:00', breakMinutes: 60 },
        { id: generateId(), employeeId: emp12x36, employeeNameSnapshot: 'E', date: '2026-12-10', kind: 'folga', start: undefined, end: undefined, breakMinutes: 0 },
        { id: generateId(), employeeId: emp12x36, employeeNameSnapshot: 'E', date: '2026-12-11', kind: 'trabalho', start: '07:00', end: '19:00', breakMinutes: 60 },
        { id: generateId(), employeeId: emp12x36, employeeNameSnapshot: 'E', date: '2026-12-12', kind: 'folga', start: undefined, end: undefined, breakMinutes: 0 },
        { id: generateId(), employeeId: emp12x36, employeeNameSnapshot: 'E', date: '2026-12-13', kind: 'folga', start: undefined, end: undefined, breakMinutes: 0 },
      ];
      replaceWeekEntries(db, '2026-12-07', entries);

      const readEntries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-13', true).filter(e => e.employeeId === emp12x36);
      const emp = getEmployee(db, emp12x36)!;
      const result = validateWeek({
        weekStart: '2026-12-07',
        employees: [emp],
        entries: readEntries
      });
      expect(result.isValid).toBe(true);
    });

    it('personalizado: banco -> tipos do motor -> validateWeek', () => {
      const entries: ScheduleEntry[] = [
        { id: generateId(), employeeId: empCustom, employeeNameSnapshot: 'E', date: '2026-12-07', kind: 'trabalho', start: '09:00', end: '18:00', breakMinutes: 60 },
        { id: generateId(), employeeId: empCustom, employeeNameSnapshot: 'E', date: '2026-12-08', kind: 'trabalho', start: '09:00', end: '18:00', breakMinutes: 60 },
        { id: generateId(), employeeId: empCustom, employeeNameSnapshot: 'E', date: '2026-12-09', kind: 'folga', start: undefined, end: undefined, breakMinutes: 0 },
        { id: generateId(), employeeId: empCustom, employeeNameSnapshot: 'E', date: '2026-12-10', kind: 'trabalho', start: '09:00', end: '18:00', breakMinutes: 60 },
        { id: generateId(), employeeId: empCustom, employeeNameSnapshot: 'E', date: '2026-12-11', kind: 'trabalho', start: '09:00', end: '18:00', breakMinutes: 60 },
        { id: generateId(), employeeId: empCustom, employeeNameSnapshot: 'E', date: '2026-12-12', kind: 'folga', start: undefined, end: undefined, breakMinutes: 0 },
        { id: generateId(), employeeId: empCustom, employeeNameSnapshot: 'E', date: '2026-12-13', kind: 'folga', start: undefined, end: undefined, breakMinutes: 0 },
      ];
      replaceWeekEntries(db, '2026-12-07', entries);

      const readEntries = getScheduleEntriesInRange(db, '2026-12-07', '2026-12-13', true).filter(e => e.employeeId === empCustom);
      const emp = getEmployee(db, empCustom)!;
      const result = validateWeek({
        weekStart: '2026-12-07',
        employees: [emp],
        entries: readEntries
      });
      expect(result.isValid).toBe(true);
    });
  });

  describe('Meses', () => {
    it('gravar e ler status e snapshot (registro completo)', () => {
      const year = 2027;
      const month = 2;
      const employeesSnapshot = [
        { id: 'e1', name: 'João', contractType: '5x2', dailyHours: null, daysOffPerWeek: null, color: '#ff0000' },
        { id: 'e2', name: 'Maria', contractType: '6x1', dailyHours: null, daysOffPerWeek: null, color: '#00ff00' }
      ];

      setMonthStatus(db, year, month, 'aberto', employeesSnapshot);

      const status = getMonthStatus(db, year, month);
      expect(status).toBeDefined();
      expect(status?.status).toBe('aberto');
      expect(status?.closedAt).toBeNull();
      expect(status?.employeesSnapshot).toEqual(employeesSnapshot);
    });

    it('fechar mês define closed_at e exige snapshot', () => {
      const year = 2027;
      const month = 2;
      const employeesSnapshot = [
        { id: 'e1', name: 'João', contractType: '5x2', dailyHours: null, daysOffPerWeek: null, color: '#ff0000' }
      ];

      setMonthStatus(db, year, month, 'fechado', employeesSnapshot);

      const status = getMonthStatus(db, year, month);
      expect(status?.status).toBe('fechado');
      expect(status?.closedAt).toBeDefined();
      expect(status?.employeesSnapshot).toEqual(employeesSnapshot);
    });
  });

  describe('semana salva', () => {
    it('marcar semana como salva', () => {
      const weekStart = '2026-12-07';
      markWeekSaved(db, weekStart);
      const row = db.query('SELECT * FROM weeks WHERE week_start = ?').get(weekStart);
      expect(row).toBeDefined();
      expect(row.saved_at).toBeDefined();
    });
  });
});
