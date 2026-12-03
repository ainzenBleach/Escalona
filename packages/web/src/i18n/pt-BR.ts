/**
 * Internacionalização - Português (Brasil)
 * Todos os textos da interface em português
 */

export const i18n = {
  // Cabeçalho
  header: {
    monthPrev: 'Mês anterior',
    monthNext: 'Próximo mês',
    week: 'Semana',
    save: 'Salvar',
    validate: 'Validar',
    closeMonth: 'Fechar mês',
    exportPDF: 'Exportar PDF'
  },

  // Cadastro de funcionários
  employees: {
    title: 'Funcionários',
    maxReached: 'Máximo de {max} funcionários atingido',
    maxExplanation: 'Para adicionar mais funcionários, remova alguns existentes primeiro.',
    create: 'Criar funcionário',
    edit: 'Editar',
    delete: 'Excluir',
    fields: {
      name: 'Nome',
      contractType: 'Tipo de contrato',
      dailyHours: 'Horas diárias',
      daysOff: 'Dias de folga por semana',
      color: 'Cor'
    },
    contractTypes: {
      '5x2': '5x2',
      '6x1': '6x1 (legado)',
      '12x36': '12x36',
      'custom': 'Personalizado'
    }
  },

  // Grade da semana
  week: {
    monday: 'Segunda',
    tuesday: 'Terça',
    wednesday: 'Quarta',
    thursday: 'Quinta',
    friday: 'Sexta',
    saturday: 'Sábado',
    sunday: 'Domingo',
    totalHours: 'Total de horas'
  },

  // Diálogo de alocação
  allocation: {
    title: 'Alocação',
    entry: 'Entrada',
    exit: 'Saída',
    break: 'Intervalo',
    breakDefault: '60 min',
    dayOff: 'Folga',
    save: 'Salvar',
    cancel: 'Cancelar'
  },

  // Avisos
  warnings: {
    disclaimer: 'O Escalona não substitui orientação de contador, advogado trabalhista ou convenção coletiva.',
    monthClosed: 'Este mês está fechado.',
    monthCloseIncomplete: 'Este mês não está completo.',
    missingEntries: 'Faltam {count} dia(s) com status definido.',
    errorsInWeek: 'Há {count} erro(s) nesta semana.'
  },

  // Validação
  validation: {
    title: 'Relatório de validação',
    errors: 'Erros',
    warnings: 'Avisos',
    none: 'Nenhum problema encontrado'
  },

  // Botões
  buttons: {
    save: 'Salvar',
    saveDraft: 'Salvar rascunho',
    close: 'Fechar',
    reopen: 'Reabrir',
    export: 'Exportar',
    delete: 'Excluir',
    cancel: 'Cancelar'
  }
} as const;

export type I18n = typeof i18n;