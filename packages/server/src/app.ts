/**
 * API - Servidor Escalona
 *
 * Endpoints REST com Hono
 */

import { Hono } from 'hono';
import type { Database } from 'bun:sqlite';
import type { Employee, ScheduleEntry } from '@escalona/rules-engine';
import { openDB, applyMigrations, createEmployee, getEmployee, getEmployees, updateEmployee, deleteEmployee, getSoftDeletedEmployees, replaceWeekEntries, getScheduleEntriesInRange, markWeekSaved, getMonthStatus, setMonthStatus } from './db';
import { validateEmployeeInput } from './validation';
import { MAX_EMPLOYEES } from '@escalona/rules-engine';
import { mondayOf } from '@escalona/rules-engine';

// Fixed color palette for automatic assignment
const COLOR_PALETTE = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff'];

type ContractType = '5x2' | '6x1' | '12x36' | 'personalizado';

const validContractTypes: ContractType[] = ['5x2', '6x1', '12x36', 'personalizado'];

/**
 * Creates the Hono app with all routes
 * @param db - SQLite database connection
 * @param opts - Options including today() function
 */
export function createApp(db: Database, opts?: { today?: () => string }): Hono {
  const app = new Hono();
  const today = opts?.today ?? (() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  // Health check
  app.get('/health', (c) => c.json({ status: 'ok' }));

  // Root
  app.get('/', (c) => c.json({
    name: 'Escalona',
    version: '0.2.0',
    api: '/api/employees'
  }));

  // GET /api/employees - list active employees only
  app.get('/api/employees', (c) => {
    const employees = getEmployees(db);
    return c.json(employees);
  });

  // POST /api/employees - create employee
  app.post('/api/employees', async (c) => {
    type PostData = {
      name?: string;
      contractType?: string;
      dailyHours?: number | null;
      daysOffPerWeek?: number | null;
      color?: string;
      [key: string]: unknown;
    };
    let data: PostData = {};

    try {
      data = await c.req.json();
    } catch (e) {
      return c.json({ erro: 'JSON malformado' }, 400);
    }

    // Body que não é objeto
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return c.json({ erro: 'JSON malformado' }, 400);
    }

    const { name, contractType, dailyHours, daysOffPerWeek, color: colorInput } = data;

    // Get active employees for validation
    const activeEmployees = getEmployees(db);

    // Validate input - use mondayOf for rules-engine validation
    const validation = validateEmployeeInput(
      { name, contractType, dailyHours, daysOffPerWeek, color: colorInput, isUpdate: false },
      {
        activeEmployees,
        today: mondayOf(today()),
        MAX_EMPLOYEES
      }
    );

    if (!validation.valid) {
      return c.json({ erro: validation.message }, validation.status as 400 | 409 | 422);
    }

    // Assign color if not provided
    let color = colorInput;
    if (!color) {
      // Assign first available color from palette
      const usedColors = new Set(activeEmployees.map(e => e.color?.toLowerCase() ?? ''));
      for (const paletteColor of COLOR_PALETTE) {
        if (!usedColors.has(paletteColor.toLowerCase())) {
          color = paletteColor;
          break;
        }
      }
      if (!color) {
        color = COLOR_PALETTE[0];
      }
    }

    // Create employee
    const trimmedName = name!.trim();
    const emp: Employee = {
      id: crypto.randomUUID(),
      name: trimmedName,
      contractType: contractType as ContractType,
      dailyHours: contractType === 'personalizado' ? (dailyHours ?? 0) : null,
      daysOffPerWeek: contractType === 'personalizado' ? (daysOffPerWeek ?? 0) : null,
      color,
      deletedAt: undefined
    };

    createEmployee(db, emp);

    const response = {
      id: emp.id,
      name: emp.name,
      contractType: emp.contractType,
      dailyHours: emp.dailyHours,
      daysOffPerWeek: emp.daysOffPerWeek,
      color: emp.color
    };

    return c.json(response, 201);
  });

  // PUT /api/employees/:id - update employee
  app.put('/api/employees/:id', async (c) => {
    const id = c.req.param('id');

    // Check if employee exists and is active
    const existingEmp = getEmployee(db, id);
    if (!existingEmp) {
      return c.json({ erro: 'Funcionário não encontrado' }, 404);
    }

    type PutData = {
      name?: string;
      contractType?: string;
      color?: string;
      dailyHours?: number | null;
      daysOffPerWeek?: number | null;
      [key: string]: unknown;
    };
    let data: PutData = {};

    try {
      data = await c.req.json();
    } catch (e) {
      return c.json({ erro: 'JSON malformado' }, 400);
    }

    // Body que não é objeto
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return c.json({ erro: 'JSON malformado' }, 400);
    }

    const { name, contractType, dailyHours, daysOffPerWeek, color: colorInput } = data;

    // Get active employees for validation (excluding current one)
    const activeEmployees = getEmployees(db).filter(e => e.id !== id);
    const currentEmployeesCount = activeEmployees.length;

    // Determine if contract fields are changing
    const hasContractChanges = contractType !== undefined || dailyHours !== undefined || daysOffPerWeek !== undefined;

    // Build the final record for validation
    const newContractType = (contractType as ContractType) ?? existingEmp.contractType;

    // Determine final dailyHours/daysOffPerWeek based on contract type change
    let finalDailyHours: number | null;
    let finalDaysOffPerWeek: number | null;

    if (existingEmp.contractType === 'personalizado' && newContractType !== 'personalizado') {
      // Switching from personalizado to non-personalizado
      if ((dailyHours !== undefined && dailyHours !== null) ||
          (daysOffPerWeek !== undefined && daysOffPerWeek !== null && typeof daysOffPerWeek === 'number')) {
        return c.json({ erro: `ContractType ${newContractType} não aceita dailyHours ou daysOffPerWeek` }, 400);
      }
      finalDailyHours = null;
      finalDaysOffPerWeek = null;
    } else if (newContractType !== 'personalizado') {
      // Staying non-personalizado - or switching to non-personalizado
      finalDailyHours = dailyHours ?? existingEmp.dailyHours ?? null;
      finalDaysOffPerWeek = daysOffPerWeek ?? existingEmp.daysOffPerWeek ?? null;
    } else if (newContractType === 'personalizado') {
      // Staying or switching to personalizado
      finalDailyHours = dailyHours ?? existingEmp.dailyHours!;
      finalDaysOffPerWeek = daysOffPerWeek ?? existingEmp.daysOffPerWeek!;
    } else {
      // Not personalizado, staying same
      finalDailyHours = dailyHours ?? existingEmp.dailyHours ?? null;
      finalDaysOffPerWeek = daysOffPerWeek ?? existingEmp.daysOffPerWeek ?? null;
    }

    // Validate input - use mondayOf for rules-engine validation
    const validation = validateEmployeeInput(
      {
        name,
        contractType: newContractType,
        dailyHours: finalDailyHours,
        daysOffPerWeek: finalDaysOffPerWeek,
        color: colorInput,
        isUpdate: true,
        existingContractType: existingEmp.contractType,
        hasContractChanges
      },
      {
        activeEmployees,
        today: mondayOf(today()),
        MAX_EMPLOYEES
      }
    );

    if (!validation.valid) {
      return c.json({ erro: validation.message }, validation.status as 400 | 409 | 422);
    }

    // Build updates object
    const updates: Partial<Employee> = {};
    if (name !== undefined && name !== null) updates.name = name.trim();
    if (contractType !== undefined) updates.contractType = contractType as ContractType;
    if (dailyHours !== undefined) updates.dailyHours = dailyHours;
    if (daysOffPerWeek !== undefined) updates.daysOffPerWeek = daysOffPerWeek;
    if (colorInput !== undefined) updates.color = colorInput;

    if (Object.keys(updates).length > 0) {
      updateEmployee(db, id, updates);
    }

    // Return updated employee
    const updatedEmp = getEmployee(db, id)!;
    return c.json({
      id: updatedEmp.id,
      name: updatedEmp.name,
      contractType: updatedEmp.contractType,
      dailyHours: updatedEmp.dailyHours,
      daysOffPerWeek: updatedEmp.daysOffPerWeek,
      color: updatedEmp.color
    });
  });

  // DELETE /api/employees/:id - soft delete
  app.delete('/api/employees/:id', (c) => {
    const id = c.req.param('id');

    // Check if employee exists and is active
    const existingEmp = getEmployee(db, id);
    if (!existingEmp) {
      return c.json({ erro: 'Funcionário não encontrado' }, 404);
    }

    deleteEmployee(db, id);

    return c.text('', 204);
  });

  // Error handlers
  app.onError((err, c) => {
    console.error(err.stack);
    return c.json({ erro: 'Erro interno do servidor' }, 500);
  });

  app.notFound((c) => {
    return c.json({ erro: 'Rota não encontrada' }, 404);
  });

  return app;
}

export { openDB, applyMigrations, MAX_EMPLOYEES };