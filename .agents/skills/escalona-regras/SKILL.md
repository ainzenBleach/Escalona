---
name: escalona-regras
description: Use ao alterar ou testar o motor de regras (packages/rules-engine): vigências, 12x36, 6x1, validateWeek, validateMonth, rules.config.json.
---
- Parâmetros e vigências ficam em rules.config.json; nenhuma data de vigência no código.
- Semana de transição: vale a regra mais rígida se qualquer dia da semana cair na vigência (limite pelo último dia da semana).
- 12x36: sem limite diário nem semanal; descanso mínimo de 36h em minutos absolutos (data + hora), janela de 3 semanas; aviso permanente de regulamentação pendente.
- 6x1: válida nas semanas que terminam até 15/12/2026; erro na semana que contém 16/12/2026.
- validateWeek recusa weekStart que não seja segunda-feira.
- Testes: use os helpers buildWeek*; confira o code da violação, não isValid; um teste de controle (semana perfeita) por modelo.
- Mudou regra? Atualize docs/regras.md e a data de revisão.