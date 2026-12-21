/** Textos de um resumo de relatório, iguais em todas as listas do app. */

export const formatarPeriodo = ({ dataInicio, dataFim }) =>
  dataInicio && dataFim ? `${dataInicio} a ${dataFim}` : 'Período não definido';

/** "👷 João · PO 4500123 · Task 42" — omite o que estiver vazio */
export const formatarIdentificacao = ({ tecnico, po, task }) =>
  [
    `👷 ${tecnico || 'Técnico não informado'}`,
    po && `PO ${po}`,
    task && `Task ${task}`,
  ].filter(Boolean).join(' · ');
