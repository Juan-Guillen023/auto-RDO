/** Endereço de cada tela. É o único lugar que conhece o formato das URLs. */

const ID_NOVO = 'novo';

export const CAMINHOS = {
  inicio: '/',
  relatorio: (id) => `/relatorios/${id}`,
  novoRelatorio: `/relatorios/${ID_NOVO}`,
  backlog: '/backlog',
  solicitacoes: '/solicitacoes',
  safetyApp: '/safetyapp',
};

/** O `:id` da URL é o de um relatório que ainda não foi criado? */
export const ehNovo = (id) => id === ID_NOVO;
