# Regras de Negócio - Escalona

Este documento descreve todas as regras de validação implementadas no motor de regras, com suas severidades, parâmetros e vigências.

## Aviso Importante

> **O Escalona não substitui orientação de contador, advogado trabalhista ou convenção coletiva.**

Esta ferramenta é um auxílio técnico para validação básica de escalas. Sempre consulte um profissional especializado para situações específicas.

---

## Família de Regras: Aderência ao Modelo de Contrato

### Regra: 5x2

- **ID**: `contract_5x2`
- **Descrição**: Funcionário deve ter exatamente 5 dias de trabalho e 2 de folga na semana
- **Severidade**: `erro`
- **Parâmetro**: N/A
- **Vigência**: Sempre

### Regra: 6x1 (Legado)

- **ID**: `contract_6x1`
- **Descrição**: Funcionário deve ter exatamente 6 dias de trabalho e 1 de folga na semana
- **Severidade**: `erro`
- **Parâmetro**: N/A
- **Vigência**: Válida nas semanas com começo até 15/12/2026. Gera erro na semana que contém 16/12/2026 ou depois.
- **Base Legal**: Emenda Constitucional nº 141/2026

### Regra: 12x36

- **ID**: `contract_12x36_pending` (aviso), `inter_shift_break_12x36` (erro)
- **Descrição**: Jornada de 12h com descanso de 36h até o próximo turno
- **Severidade**: Aviso permanente pela pendência regulamentação; Erro pelo limite de interjornada
- **Parâmetro**: N/A
- **Vigência**: Sempre
- **Observação**: **REGULAÇÃO PENDENTE** - verificar texto oficial da emenda e regulamentação do Ministério do Trabalho e Emprego
- **Notas**:
  - Não aplica limite diário de 8h nem semanal
  - Valida estrutura pelo padrão alternado
  - Requer janela maior que a semana para validação correta

### Regra: Personalizado

- **ID**: `contract_custom`
- **Descrição**: Seguir horas por dia e dias de folga cadastrados
- **Severidade**: `erro`
- **Parâmetro**: `daily_hours`, `days_off_per_week`
- **Vigência**: Sempre
- **Cálculo**: Carga semanal = horas_por_dia × (7 − dias_folga)

---

## Família de Regras: Aderência à Lei (CLT/Constituição)

### Regra: Jornada Diária Normal

- **ID**: `daily_hours_warning` (8h-10h), `daily_hours_error` (>10h)
- **Descrição**: Limite máximo de jornada diária
- **Severidade**: `aviso` (8h-10h), `erro` (>10h)
- **Parâmetro**: 10h
- **Vigência**: Sempre
- **Base Legal**: CLT arts. 58 e 59

### Regra: Intervalo Intrajornada

- **ID**: `break_duration`
- **Descrição**: Intervalo mínimo obrigatório
- **Severidade**: `erro`
- **Parâmetros**:
  - Jornada > 4h e ≤ 6h: mínimo 15 minutos
  - Jornada > 6h: mínimo 60 minutos
- **Vigência**: Sempre
- **Base Legal**: CLT art. 71

### Regra: Interjornada

- **ID**: `inter_shift_break`
- **Descrição**: Pausa mínima entre turnos
- **Severidade**: `erro`
- **Parâmetro**: 11 horas (660 minutos)
- **Vigência**: Sempre
- **Base Legal**: CLT art. 66

### Regra: Interjornada 12x36

- **ID**: `inter_shift_break_12x36`
- **Descrição**: Descanso mínimo de 36 horas entre turnos para contrato 12x36
- **Severidade**: `erro`
- **Parâmetro**: 36 horas (2160 minutos)
- **Vigência**: Sempre
- **Base Legal**: CLT art. 59-A

### Regra: Carga Semanal Máxima

- **ID**: `weekly_hours_limit`
- **Descrição**: Limite máximo de horas trabalhadas por semana
- **Severidade**: `erro`
- **Vigências**:
  - Até 15/12/2026: 44 horas
  - De 16/12/2026 a 15/12/2027: 42 horas
  - A partir de 16/12/2027: 40 horas
- **Base Legal**: 
  - Até 15/12/2026: CF art. 7º, XIII
  - A partir de 16/12/2026: Emenda Constitucional nº 141/2026
- **Nota**: O limite é o vigente no último dia da semana; se qualquer dia da semana cair em uma vigência mais rígida, vale a mais rígida (semana 14/12/2026 = 42h).

### Regra: Descanso Semanal

- **ID**: `weekly_rest`
- **Descrição**: Mínimo de folgas por semana
- **Severidade**: `erro`
- **Vigências**:
  - Até 15/12/2026: 1 folga mínima
  - A partir de 16/12/2026: 2 folgas mínimas
- **Base Legal**: CLT art. 67 e CF art. 7º, XV

### Regra: Dias Consecutivos

- **ID**: `consecutive_work_days`
- **Descrição**: Máximo de dias de trabalho consecutivos
- **Severidade**: `erro`
- **Parâmetro**: 6 dias consecutivos
- **Vigência**: Sempre
- **Observação**: Verifica na janela (semana anterior, atual e seguinte)

### Regra: Validação de Entrada/Saída

- **ID**: `invalid_week_start`, `invalid_entry_times`
- **Descrição**: 
  - `invalid_week_start`: Data de início da semana deve ser segunda-feira
  - `invalid_entry_times`: Hora de saída deve ser maior que hora de entrada
- **Severidade**: `erro`
- **Parâmetro**: N/A
- **Vigência**: Sempre

### Regra: validateCustomContractConfig

- **ID**: `contract_custom`
- **Descrição**: Valida se o número de folgas configurado é mínimo suficiente conforme vigência
- **Severidade**: `erro`
- **Parâmetro**: N/A
- **Vigência**: Sempre

---

## Pendências / Em Discussão

### Jornada Noturna

- Regra não implementada na V1
- Definir critérios para detecção de turno noturno
- Ajustar limites conforme CLT (art. 73)
- Base Legal: CLT art. 73

### Excel

- Exportação direta para Excel não implementada
- Alternativa: PDF via pdfmake

### Feriados

- Não considera feriados nacionais ou estaduais
- Planejado para V2

### Regulamentação 12x36

- **STATUS**: Pendente de regulamentação oficial
- A regra é aplicada mas com aviso de que está em discussão
- Verificar no texto oficial da emenda e regulamentação do Ministério do Trabalho e Emprego

---

## Última Revisão de Regras

**Data**: 2026-12-02

**Próxima Revisão Sugerida**: 2026-12-15