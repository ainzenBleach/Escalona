# Escalona
Programa gratuito (GitHub) que monta escalas semanais e valida contra CLT e EC 141/2026. Roda 100% local. UI só em pt-BR.
## Stack
Bun workspaces, TypeScript strict. packages/rules-engine (puro, sem I/O), packages/server (Hono + bun:sqlite), packages/web (React + Vite + dnd-kit; PDF com pdfmake no navegador). Distribuição: bun build --compile.
## Regras de trabalho (sempre valem)
- Git: NÃO faça commit, push, rebase, merge, reset, troca de branch nem force push. O usuário faz o Git.
- Execute só a etapa pedida e PARE ao final.
- Testes: `bun test --bail`. Mostre só a contagem final e as falhas, nunca a saída inteira. Se não conseguir rodar, diga "não rodei". Nunca informe número de testes que não viu na saída.
- Não apague nem enfraqueça testes. Não use sed ou substituição em lote em código.
- Cada regra de negócio tem UMA implementação, em rules-engine. O servidor só persiste e orquestra.
- Datas AAAA-MM-DD e horas HH:mm como texto. Nunca new Date('AAAA-MM-DD'); use os helpers do motor. Semana de segunda a domingo. Em teste com data, confira o dia da semana (2026-12-07 é segunda).
- Dependências com `bun add` (nunca digita versão). Caminhos relativos à raiz; depois de criar arquivos, liste a pasta.
- Responda "feito" ou "não feito" com prova.
## Documentos (leia só quando a tarefa pedir)
docs/regras.md (regras, vigências, base legal) · docs/decisoes.md · docs/fases/ (roteiro por etapa) · packages/rules-engine/rules.config.json
## Estado atual
Fase 1 (motor) concluída. Fase 2: Etapa A (banco) em correção; depois B funcionários, C semanas e validação, D meses. Depois: front, grade, salvar e PDF, empacotamento.
Bases legais a confirmar com contador; EC 141/2026 sem número de artigo.