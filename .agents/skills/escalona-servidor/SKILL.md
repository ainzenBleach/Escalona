---
name: escalona-servidor
description: Use ao mexer no banco, nas migrações ou nos endpoints (packages/server).
---
- bun:sqlite: parâmetros em .get()/.all()/.run(), nunca como 2º argumento de db.query(sql).
- No SQLite um CHECK que avalia NULL passa; use IS e comparações que não deem NULL.
- Migrações em packages/server/migrations, uma transação por migração (db.transaction); nunca editar migração já aplicada com dados reais.
- PRAGMA foreign_keys = ON em cada conexão; testes com :memory: e banco novo por teste (beforeEach).
- Gravar semana = apagar os 7 dias da semana dos funcionários ativos e inserir o novo conjunto, numa transação.
- Datas com os helpers do motor (addDays), não new Date.
- API: mensagens em pt-BR; 400 entrada inválida, 409 conflito ou limite, 422 regra violada.