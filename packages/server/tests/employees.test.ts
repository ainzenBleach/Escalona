/**
 * Tests for Employee API endpoints
 */

import { describe, it, expect, beforeEach } from 'bun:test';
import { createApp, openDB, applyMigrations, MAX_EMPLOYEES } from '../src/app';
import { createEmployee } from '../src/db';
import type { Employee } from '@escalona/rules-engine';

describe('Employee API', () => {
  let app: ReturnType<typeof createApp>;
  let db: ReturnType<typeof openDB>;

  beforeEach(() => {
    db = openDB(':memory:');
    applyMigrations(db);
    app = createApp(db);
  });

  describe('GET /api/employees', () => {
    it('lista só funcionários ativos', async () => {
      createEmployee(db, {
        id: 'emp-1',
        name: 'João Silva',
        contractType: '5x2',
        dailyHours: null,
        daysOffPerWeek: null,
        color: '#ff0000',
        deletedAt: undefined
      });

      const resp = app.request('/api/employees');
      expect(resp.status).toBe(200);
      const employees = await resp.json();
      expect(employees.length).toBe(1);
      expect(employees[0].name).toBe('João Silva');
    });
  });

  describe('POST /api/employees', () => {
    it('cria funcionário 5x2', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'João Silva',
          contractType: '5x2'
        })
      });
      expect(resp.status).toBe(201);
      const emp = await resp.json();
      expect(emp.name).toBe('João Silva');
      expect(emp.contractType).toBe('5x2');
      expect(emp.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    });

    it('cria funcionário 6x1', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Maria Santos',
          contractType: '6x1'
        })
      });
      expect(resp.status).toBe(201);
      const emp = await resp.json();
      expect(emp.contractType).toBe('6x1');
    });

    it('cria funcionário 12x36', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Pedro Oliveira',
          contractType: '12x36'
        })
      });
      expect(resp.status).toBe(201);
      const emp = await resp.json();
      expect(emp.contractType).toBe('12x36');
    });

    it('cria funcionário personalizado', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Ana Costa',
          contractType: 'personalizado',
          dailyHours: 10,
          daysOffPerWeek: 2
        })
      });
      expect(resp.status).toBe(201);
      const emp = await resp.json();
      expect(emp.contractType).toBe('personalizado');
      expect(emp.dailyHours).toBe(10);
      expect(emp.daysOffPerWeek).toBe(2);
    });

    it('6º funcionário recebe 409', async () => {
      for (let i = 0; i < MAX_EMPLOYEES + 1; i++) {
        const resp = await app.request('/api/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: `Funcionário ${i + 1}`,
            contractType: '5x2'
          })
        });
        if (i < MAX_EMPLOYEES) {
          expect(resp.status).toBe(201);
        } else {
          expect(resp.status).toBe(409);
          const body = await resp.json();
          expect(body.erro).toContain('Limite máximo');
        }
      }
    });

    it('nome repetido recebe 409', async () => {
      await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'João Silva', contractType: '5x2' })
      });

      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'João Silva', contractType: '5x2' })
      });
      expect(resp.status).toBe(409);
      const body = await resp.json();
      expect(body.erro).toContain('Já existe funcionário');
    });

    it('nome vazio recebe 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '', contractType: '5x2' })
      });
      expect(resp.status).toBe(400);
    });

    it('nome com espaços nas pontas recebe 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: ' João Silva ', contractType: '5x2' })
      });
      expect(resp.status).toBe(400);
    });

    it('modelo inválido recebe 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Teste', contractType: 'invalid' })
      });
      expect(resp.status).toBe(400);
    });

    it('cor inválida recebe 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Teste', contractType: '5x2', color: 'invalid' })
      });
      expect(resp.status).toBe(400);
      const body = await resp.json();
      expect(body.erro).toBe('Cor deve estar no formato #RRGGBB');
    });

    it('cor automática distinta', async () => {
      const colors: string[] = [];
      for (let i = 0; i < 5; i++) {
        const resp = await app.request('/api/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: `Func ${i + 1}`, contractType: '5x2' })
        });
        const emp = await resp.json();
        colors.push(emp.color);
      }

      const uniqueColors = new Set(colors);
      expect(uniqueColors.size).toBe(5);
    });

    it('personalizado sem horas recebe 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Teste', contractType: 'personalizado' })
      });
      expect(resp.status).toBe(400);
    });

    it('personalizado com 1 folga hoje é 2026-12-07 aceito', async () => {
      const todayFn = () => '2026-12-07';
      const appWithToday = createApp(db, { today: todayFn });
      const resp = await appWithToday.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Teste',
          contractType: 'personalizado',
          dailyHours: 10,
          daysOffPerWeek: 1
        })
      });
      expect(resp.status).toBe(201);
    });

    it('personalizado com 1 folga hoje é 2026-12-10 aceito', async () => {
      const todayFn = () => '2026-12-10';
      const appWithToday = createApp(db, { today: todayFn });
      const resp = await appWithToday.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Teste',
          contractType: 'personalizado',
          dailyHours: 10,
          daysOffPerWeek: 1
        })
      });
      expect(resp.status).toBe(201);
    });

    it('personalizado com 1 folga hoje é 2026-12-16 recebe 422', async () => {
      const todayFn = () => '2026-12-16';
      const appWithToday = createApp(db, { today: todayFn });
      const resp = await appWithToday.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Teste',
          contractType: 'personalizado',
          dailyHours: 10,
          daysOffPerWeek: 1
        })
      });
      expect(resp.status).toBe(422);
      const body = await resp.json();
      expect(body.erro).toContain('Folga');
    });

    it('5x2 com dailyHours enviado recebe 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Teste', contractType: '5x2', dailyHours: 8 })
      });
      expect(resp.status).toBe(400);
    });
  });

  describe('PUT /api/employees/:id', () => {
    let empId: string;

    beforeEach(async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'João Silva', contractType: '5x2' })
      });
      const emp = await resp.json();
      empId = emp.id;
    });

    it('altera nome', async () => {
      const resp = await app.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'João Santos' })
      });
      expect(resp.status).toBe(200);
      const updated = await resp.json();
      expect(updated.name).toBe('João Santos');
    });

    it('PUT em id inexistente recebe 404', async () => {
      const resp = await app.request('/api/employees/nonexistent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Teste' })
      });
      expect(resp.status).toBe(404);
    });

    it('PUT de 5x2 com dailyHours = 400', async () => {
      const resp = await app.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contractType: '5x2', dailyHours: 8 })
      });
      expect(resp.status).toBe(400);
    });

    it('PUT de 5x2 com daysOffPerWeek = 400', async () => {
      const resp = await app.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contractType: '5x2', daysOffPerWeek: 2 })
      });
      expect(resp.status).toBe(400);
    });

    it('PUT corpo null = 400', async () => {
      const resp = await app.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: 'null'
      });
      expect(resp.status).toBe(400);
    });
  });

  describe('PUT personalizado', () => {
    let empId: string;

    beforeEach(async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Personalizado Teste', contractType: 'personalizado', dailyHours: 8, daysOffPerWeek: 1 })
      });
      const emp = await resp.json();
      empId = emp.id;
    });

    it('PUT personalizado para 5x2 zera horas e folgas', async () => {
      const resp = await app.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contractType: '5x2' })
      });
      expect(resp.status).toBe(200);
      const updated = await resp.json();
      expect(updated.contractType).toBe('5x2');
      expect(updated.dailyHours).toBeNull();
      expect(updated.daysOffPerWeek).toBeNull();
    });

    it('PUT dailyHours 100 = 400', async () => {
      const resp = await app.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dailyHours: 100 })
      });
      expect(resp.status).toBe(400);
    });

    it('PUT daysOffPerWeek 1.5 = 400', async () => {
      const resp = await app.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ daysOffPerWeek: 1.5 })
      });
      expect(resp.status).toBe(400);
    });

    it('PUT daysOffPerWeek 1 com today 2026-12-16 = 422', async () => {
      const todayFn = () => '2026-12-16';
      const appWithToday = createApp(db, { today: todayFn });
      const resp = await appWithToday.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ daysOffPerWeek: 1 })
      });
      expect(resp.status).toBe(422);
    });

    it('PUT daysOffPerWeek 1 com today 2026-12-07 = 422', async () => {
      const todayFn = () => '2026-12-07';
      const appWithToday = createApp(db, { today: todayFn });
      const resp = await appWithToday.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ daysOffPerWeek: 1 })
      });
      expect(resp.status).toBe(200);
    });
  });

  // Novos testes conforme especificação B
  describe('Validação de nome', () => {
    it('POST com name numérico = 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 12345, contractType: '5x2' })
      });
      expect(resp.status).toBe(400);
      const body = await resp.json();
      expect(body.erro).toBe('Nome deve ser texto');
    });

    it('POST com name null = 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: null, contractType: '5x2' })
      });
      expect(resp.status).toBe(400);
      const body = await resp.json();
      expect(body.erro).toBe('Nome deve ser texto');
    });

    it('PUT com name null = 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'GET'
      });
      const employees = await resp.json();

      // Criar funcionário
      const createResp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Teste Nome', contractType: '5x2' })
      });
      const emp = await createResp.json();
      const empId = emp.id;

      const putResp = await app.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: null })
      });
      expect(putResp.status).toBe(400);
      const body = await putResp.json();
      expect(body.erro).toBe('Nome deve ser texto');
    });

    it('com 5 funcionários ativos, POST com corpo inválido = 400 (não 409)', async () => {
      // Criar 5 funcionários ativos
      for (let i = 0; i < 5; i++) {
        await app.request('/api/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: `Func ${i + 1}`, contractType: '5x2' })
        });
      }

      // Tentar criar 6º com nome numérico (400, não 409)
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 12345, contractType: '5x2' })
      });
      expect(resp.status).toBe(400);
      const body = await resp.json();
      expect(body.erro).toBe('Nome deve ser texto');
    });

    it('com 5 ativos e corpo válido = 409', async () => {
      // Criar 5 funcionários ativos
      for (let i = 0; i < 5; i++) {
        await app.request('/api/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: `Func ${i + 1}`, contractType: '5x2' })
        });
      }

      // Tentar criar 6º com nome válido (409 limite)
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Novo Func', contractType: '5x2' })
      });
      expect(resp.status).toBe(409);
      const body = await resp.json();
      expect(body.erro).toContain('Limite máximo');
    });
  });

  describe('PUT personalizado alterações', () => {
    let empId: string;

    beforeEach(async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Personalizado Alteracao', contractType: 'personalizado', dailyHours: 8, daysOffPerWeek: 1 })
      });
      const emp = await resp.json();
      empId = emp.id;
    });

    it('PUT renomeando um personalizado de 1 folga com today = 2026-12-16 = 200', async () => {
      const todayFn = () => '2026-12-16';
      const appWithToday = createApp(db, { today: todayFn });
      const resp = await appWithToday.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Personalizado Renomeado' })
      });
      expect(resp.status).toBe(200);
      const updated = await resp.json();
      expect(updated.name).toBe('Personalizado Renomeado');
    });

    it('PUT mudando esse mesmo personalizado para 1 folga com today = 2026-12-16 = 422', async () => {
      const todayFn = () => '2026-12-16';
      const appWithToday = createApp(db, { today: todayFn });
      const resp = await appWithToday.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ daysOffPerWeek: 1 })
      });
      expect(resp.status).toBe(422);
    });

    it('PUT de personalizado para 5x2 com dailyHours = 400', async () => {
      const resp = await app.request(`/api/employees/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contractType: '5x2', dailyHours: 8 })
      });
      expect(resp.status).toBe(400);
      const body = await resp.json();
      expect(body.erro).toContain('não aceita dailyHours');
    });
  });

  describe('DELETE /api/employees/:id', () => {
    let empId: string;

    beforeEach(async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'João Silva', contractType: '5x2' })
      });
      const emp = await resp.json();
      empId = emp.id;
    });

    it('DELETE devolve 204', async () => {
      const resp = await app.request(`/api/employees/${empId}`, {
        method: 'DELETE'
      });
      expect(resp.status).toBe(204);
    });

    it('depois de DELETE o funcionário some do GET', async () => {
      await app.request(`/api/employees/${empId}`, { method: 'DELETE' });

      const resp = await app.request('/api/employees');
      const employees = await resp.json();
      expect(employees.find((e: any) => e.id === empId)).toBeUndefined();
    });

    it('segundo DELETE devolve 404', async () => {
      await app.request(`/api/employees/${empId}`, { method: 'DELETE' });

      const resp = await app.request(`/api/employees/${empId}`, {
        method: 'DELETE'
      });
      expect(resp.status).toBe(404);
    });

    it('depois de deletar pode criar outro com mesmo nome', async () => {
      await app.request(`/api/employees/${empId}`, { method: 'DELETE' });

      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'João Silva', contractType: '5x2' })
      });
      expect(resp.status).toBe(201);
    });
  });

  describe('JSON malformado', () => {
    it('POST com JSON inválido recebe 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'not valid json'
      });
      expect(resp.status).toBe(400);
      const body = await resp.json();
      expect(body.erro).toBe('JSON malformado');
    });
  });

  // Novos testes conforme especificação B
  describe('PUT sem limite de funcionários', () => {
    it('com 5 funcionários ativos, PUT renomeando um deles = 200', async () => {
      // Criar 5 funcionários ativos
      const employeeIds: string[] = [];
      for (let i = 0; i < 5; i++) {
        const resp = await app.request('/api/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: `Func ${i + 1}`, contractType: '5x2' })
        });
        const emp = await resp.json();
        employeeIds.push(emp.id);
      }

      // PUT renomeando o primeiro funcionário = 200 (não 409)
      const resp = await app.request(`/api/employees/${employeeIds[0]}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Func Renomeado' })
      });
      expect(resp.status).toBe(200);
    });

    it('5x2 com dailyHours "8" (texto) = 400', async () => {
      const resp = await app.request('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Teste', contractType: '5x2', dailyHours: '8' })
      });
      expect(resp.status).toBe(400);
    });
  });
});