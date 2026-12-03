# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## Visão do Projeto

**Escalona** - Programa gratuito e open source para montar escalas semanais de trabalho em um calendário interativo, validando contra as regras de jornada do Brasil (CLT e Constituição). Distribuído via GitHub, roda 100% local com dados locais.

## Stack

- **Monorepo** com Bun workspaces
- **TypeScript** em todos os pacotes (strict mode habilitado)
- **@escalona/rules-engine**: Motor de validação puro (sem I/O, sem DOM)
- **@escalona/server**: Hono + SQLite via `bun:sqlite`, API REST
- **@escalona/web**: React + Vite, drag and drop com dnd-kit
- **PDF**: pdfmake gerado no navegador
- **Distribuição**: `bun build --compile` gerando executável único

## Base Legal Conhecida

- **CLT**: arts. 58 e 59 (jornada diária), art. 66 (interjornada), art. 67 (descanso semanal), art. 71 (intervalo)
- **Constituição Federal**: art. 7º, XV (descanso semanal)
- **Emenda Constitucional nº 141/2026**: limites semanais (44h/42h/40h)

Outras bases: "a confirmar no texto oficial"

## Como Rodar

```bash
# Instalar dependências (necessário após clonar)
bun install

# Executar testes
bun test

# Executar servidor de desenvolvimento
bun dev

# Build da aplicação
bun run build
```

## Estrutura

```
escalona/
├── package.json              # Monorepo config
├── tsconfig.base.json        # TypeScript base config (strict: true)
├── README.md
├── docs/
│   ├── regras.md             # Regras de negócio detalhadas
│   └── decisoes.md           # Decisões arquiteturais
├── packages/
│   ├── rules-engine/
│   │   ├── src/
│   │   │   ├── index.ts      # Funções validateWeek, validateMonth
│   │   │   ├── types.ts      # Tipos TypeScript
│   │   │   ├── config.ts     # Configuração carregada
│   │   │   ├── time.ts       # Helpers de data/hora
│   │   │   ├── contract-rules.ts
│   │   │   └── legal-rules.ts
│   │   ├── rules.config.json # Parâmetros, vigências, bases legais
│   │   ├── tsconfig.json
│   │   └── tests/
│   ├── server/
│   │   ├── src/
│   │   ├── tsconfig.json
│   │   └── migrations/
│   └── web/
│       ├── src/
│       │   ├── i18n/pt-BR.ts
│       │   ├── main.tsx
│       │   └── App.tsx
│       ├── tsconfig.json
│       └── index.html
└── .github/workflows/
```

## O Coração do Projeto: rules-engine

A lógica de negócio fica **só no rules-engine**. Funções principais:

- `validateWeek(input: WeekInput): ValidationResult`
- `validateMonth(input: MonthInput): ValidationResult`

## Modelos de Contrato Implementados

- `5x2`: 5 dias trabalho, 2 folgas
- `6x1`: 6 dias trabalho, 1 folga (válido até 15/12/2026, erro depois)
- `12x36`: jornada 12h, descanso 36h (com aviso de pendência regulatória)
- `custom`: horas/dias definidos manualmente

## Constantes Importantes

- `MAX_EMPLOYEES = 5` - máximo de funcionários simultâneos

## Regras Implementadas (v.1.0.1)

### Aderência ao Modelo
- contract_5x2: exatamente 5 dias de trabalho
- contract_6x1: exatamente 6 dias (válido até 15/12/2026, erro depois)
- contract_12x36: aviso de pendência regulatória
- contract_custom: horas × (7 - dias_folga)

### Lei/CLT
- daily_hours_warning: 8h-10h (aviso)
- daily_hours_error: >10h (erro)
- break_duration: intervalo mínimo (>4h: 15min, >6h: 60min)
- inter_shift_break: mínimo 11h entre turnos
- weekly_hours_limit: transição 44h→42h→40h (16/12/2026 e 16/12/2027)
- weekly_rest: 1 folga → 2 folgas (16/12/2026)
- consecutive_work_days: máximo 6 dias consecutivos
- invalid_entry_times: saída deve ser maior que entrada

## Regra de Transição de Vigências

Quando qualquer dia da semana é igual ou posterior a uma data de vigência, a semana inteira usa a regra mais rígida:

- Semana 07/12 a 13/12/2026: limite 44h, 1 folga mínima
- Semana 14/12 a 20/12/2026: limite 42h, 2 folgas mínimas
- Semana 14/12 a 20/12/2027: limite 40h

⚠️ **CONFIRMAR COM CONTADOR**

## Dados no rules.config.json

Todas as datas de vigência, limites e severidades estão centralizados em `rules.config.json`:
- Vigências de carga semanal (44h, 42h, 40h)
- Vigências de descanso semanal (1, 2 folgas)
- Limite de 6x1 expirado (2026-12-16)
- Bases legais e severidades