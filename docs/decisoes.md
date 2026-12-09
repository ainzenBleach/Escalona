# Decisões do Projeto e Pendências

## Decisões Tomadas

### Arquitetura
- ✅ Monorepo com Bun workspaces - escolhido pela simplicidade e performance
- ✅ TypeScript em todos os pacotes - consistência
- ✅ Motor de regras puro - testabilidade e reusabilidade

### Modelo de Dados
- ✅ Soft delete em funcionários - preserva escalas históricas
- ✅ Post-its com cores personalizáveis - UX melhorada
- ✅ Máximo 5 funcionários por padrão - limite definido em `MAX_EMPLOYEES = 5`

### Validação
- ✅ Validação em lote (janela de 3 semanas) - trata interjornada
- ✅ Erros bloqueiam salvamento, avisos são permissos
- ✅ Fechamento de mês requer completude

### UI/UX
- ✅ Layout de 3 colunas fixas (HUD)
- ✅ Interface totalmente em português
- ✅ Drag and drop com dnd-kit

### Arquivos de Configuração
- ✅ Regras em JSON versionado - facilita atualizações
- ✅ Textos de UI em arquivos de i18n separados

### TypeScript
- ✅ tsconfig.base.json com strict mode na raiz
- ✅ tsconfig.json em cada pacote estendendo o base
- ✅ Tipos exportados corretamente

### Configuração de Pacotes
- ✅ Pacotes renomeados para @escalona/*
- ✅ Dependências de workspace configuradas

### Regla de Transição de Vigências
- ✅ Implementada no motor de regras com leitura do rules.config.json
- ✅ Semana usa regra mais rígida se cruzar ponto de mudança
- ✅ 07/12 a 13/12/2026: limite 44h, 1 folga mínima
- ✅ 14/12 a 20/12/2026: limite 42h, 2 folgas mínimas
- ✅ 14/12 a 20/12/2027: limite 40h
- ✅ Testes de transição de ponta a ponta implementados
- ⚠️ **CONFIRMAR COM CONTADOR**

### Bases Legais Revisadas
- ✅ CLT arts. 58 e 59 (jornada diária)
- ✅ CLT art. 66 (interjornada)
- ✅ CLT art. 67 (descanso semanal)
- ✅ CLT art. 71 (intervalo intrajornada)
- ✅ Constituição Federal art. 7º, XV (descanso semanal)
- ✅ Emenda Constitucional nº 141/2026 (limites semanais)
- ℹ️ Outras bases marcadas como "a confirmar no texto oficial"

### Medição de Jornada
- ✅ O motor mede a duração da jornada como: **horas trabalhadas = saída - entrada - intervalo**
- ✅ O cálculo é feito em minutos usando a função `hoursBetween()` em `time.ts`
- ✅ Para validações > 6h, considera-se a duração total com intervalo descontado
- ⚠️ **CONFIRMAR COM CONTADOR** a precisão do cálculo para jornadas noturnas e turnos que ultrapassam meia-noite

## Pendências a Serem Resolvidas

### Fase 1 (Imediata)
- [ ] Definir forma de exportar tipos para uso entre pacotes
- [ ] Configurar TypeScript strict mode
- [ ] Adicionar tsconfig.json para cada pacote

### Fase 2
- [ ] Configurar Vite com plugin React
- [ ] Definir esquema de rotas do Hono

### Fase 3
- [ ] Implementar drag and drop dos post-its
- [ ] Criar formulário de entrada/saída/intervalo

### Fase 4 - Pendências Técnicas
- [ ] Como serializar/deserializar horários (HH:mm → minutos)
- [ ] Tratamento de DST ( Daylight Saving Time ) - não previsto para V1
- [ ] Persistência offline do SQLite

### Fase 5 - PDF
- [ ] Definir layout do PDF (fontes, compressão)
- [ ] Testar geração em navegadores diferentes

### Fase 6 - Distribuição
- [ ] Cross-compilation do Bun para Windows/Linux/macOS
- [ ] Assinatura digital do executável (opcional)
- [ ] Auto-update (não implementado inicialmente)

## Perguntas Não Resolvidas

1. **Como tratar funcionários que trocam de modelo?**
   - Proposta: Manter histórico nos dados salvos, validar com modelo anterior

2. **Feriados nacionais - considerar ou não?**
   - Decisão atual: Não considera na V1, plano para V2

3. **Exportação para Excel - priorizar?**
   - Decisão: PDF é suficiente para V1, Excel na V2

## Registro de Mudanças

| Data | Decisão | Responsável |
|------|---------|-------------|
| 2026-12-02 | Escolhido Bun como runtime | Produto |
| 2026-12-02 | Máximo 5 funcionários | Produto |
| 2026-12-02 | Soft delete em funcionários | Produto |
| 2026-12-02 | Regras em JSON versionado | Arquitetura |
| 2026-12-02 | UI em português | UX |
### Validação de Contrato Personalizado
- A folga do contrato personalizado é validada na data de hoje no cadastro, usando `validateCustomContractConfig` do rules-engine.
- A validação semanal do motor continua valendo (contract_custom e weekly_rest).
- **Mudança de contrato**: Trocar o contrato de alguém com semanas salvas pode torná-las inválidas. Isso só aparece na próxima revalidação ou no fechamento do mês.
