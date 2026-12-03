# Escalona

Programa gratuito e open source para montar escalas semanais de trabalho em um calendário interativo, validando contra as regras de jornada do Brasil (CLT e Constituição).

![Status: Em desenvolvimento](https://img.shields.io/badge/status-em%20desenvolvimento-orange)
![Licença: MIT](https://img.shields.io/badge/licença-MIT-blue)

## Visão

O Escalona é uma ferramenta que ajuda gestores e contadores a montar escalas semanais de trabalho de forma rápida e segura, com validação automática contra as regras da CLT e da Constituição Federal.

## Stack

- **Monorepo** com Bun workspaces
- **TypeScript** em todos os pacotes (strict mode)
- **@escalona/rules-engine**: Motor de validação puro (sem I/O, sem DOM)
- **@escalona/server**: Hono + SQLite via `bun:sqlite`, API REST
- **@escalona/web**: React + Vite, drag and drop com dnd-kit

## Funcionalidades (MVP)

- ✅ Cadastro de até 5 funcionários
- ✅ Modelos de contrato: 5x2, 6x1, 12x36, personalizado
- ✅ Preenchimento de escalas com drag and drop
- ✅ Validação automática de regras trabalhistas
- ✅ Exportação para PDF
- ⬜ Fechamento de mês
- ⬜ Histórico de escalas

## Requisitos

- [Bun](https://bun.sh/) (versão 1.0+)

## Instalação

```bash
# Clone o repositório
git clone https://github.com/seu-usuario/escalona.git
cd escalona

# Instale as dependências
bun install
```

## Desenvolvimento

```bash
# Executar todos os testes
bun test

# Executar servidor de desenvolvimento
bun dev

# Build da aplicação
bun run build
```

## Estrutura do Projeto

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
│   │   ├── rules.config.json # Vigências, limites, bases legais
│   │   ├── tsconfig.json
│   │   └── tests/
│   │       └── rules.test.ts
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

## Regras Implementadas

### Aderência ao Modelo
- contract_5x2: exatamente 5 dias de trabalho
- contract_6x1: exatamente 6 dias (válido até 15/12/2026, erro depois)
- contract_12x36: aviso de pendência regulatória
- contract_custom: horas × (7 - dias_folga)

### Lei/CLT
- daily_hours: CLT arts. 58 e 59 (aviso 8h-10h, erro >10h)
- break_duration: CLT art. 71 (intervalo mínimo)
- inter_shift_break: CLT art. 66 (mínimo 11h)
- weekly_hours_limit: transição 44h→42h→40h (16/12/2026 e 16/12/2027)
- weekly_rest: CLT art. 67 e CF art. 7º, XV (1 folga → 2 folgas)
- consecutive_work_days: máximo 6 dias consecutivos

## Licença

MIT - veja o arquivo LICENSE para mais detalhes.