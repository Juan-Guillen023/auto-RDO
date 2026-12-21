/**
 * Filtros da lista de relatórios. Cada filtro é um predicado
 * `(relatorio) => boolean`, e `combinar` junta vários com E lógico.
 * Um filtro novo (status, período...) é só mais uma função: a tela
 * não muda a forma de filtrar.
 *
 * @typedef {import('../repositories/RelatorioRepository').ResumoRelatorio} ResumoRelatorio
 * @typedef {(relatorio: ResumoRelatorio) => boolean} Predicado
 */

/** @param {string} userId @returns {Predicado} */
export const doUsuario = (userId) => (relatorio) => relatorio.userId === userId;

/** @param {string} userId @returns {Predicado} */
export const deOutrosUsuarios = (userId) => (relatorio) => relatorio.userId !== userId;

/**
 * Relatórios de um autor específico. E-mail vazio não filtra nada
 * (é a opção "Todos os técnicos").
 * @param {string} email
 * @returns {Predicado}
 */
export const doAutor = (email) =>
  email ? (relatorio) => relatorio.autorEmail === email : () => true;

/** @type {Predicado} */
export const estaFinalizado = (relatorio) => relatorio.status === 'finalizado';

/**
 * Separa a lista nas seções da tela. Tudo que não está finalizado conta como
 * "em andamento" (inclusive status ausente), então nenhum relatório some.
 * @param {ResumoRelatorio[]} relatorios
 */
export const separarPorStatus = (relatorios) => ({
  emAndamento: relatorios.filter((r) => !estaFinalizado(r)),
  finalizados: relatorios.filter(estaFinalizado),
});

/** @param {...Predicado} predicados @returns {Predicado} */
export const combinar = (...predicados) => (relatorio) => predicados.every((p) => p(relatorio));

/**
 * E-mails distintos, em ordem alfabética, para sugerir no campo de busca.
 * @param {ResumoRelatorio[]} relatorios
 */
export const emailsDosAutores = (relatorios) =>
  [...new Set(relatorios.map((r) => r.autorEmail).filter(Boolean))].sort();

/** Minúsculas, sem acentos e sem espaços nas pontas: "  José " → "jose" */
const normalizar = (texto) =>
  String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Relatórios cujo campo contém o termo digitado, sem diferenciar maiúsculas
 * nem acentos ("jose" acha "José Silva"). Termo vazio não filtra nada.
 * @param {'task' | 'po' | 'cliente' | 'tecnico'} campo
 * @param {string} termo
 * @returns {Predicado}
 */
export const contem = (campo, termo) => {
  const procurado = normalizar(termo);
  return procurado ? (relatorio) => normalizar(relatorio[campo]).includes(procurado) : () => true;
};

/**
 * Junta os campos de busca preenchidos (task, PO, cliente, técnico) num só
 * predicado. Campos vazios ou ausentes não filtram.
 * @param {Partial<Record<'task' | 'po' | 'cliente' | 'tecnico', string>>} termos
 * @returns {Predicado}
 */
export const porCampos = (termos) =>
  combinar(...CAMPOS_DE_TEXTO.filter((campo) => campo in termos).map((campo) => contem(campo, termos[campo])));

const CAMPOS_DE_TEXTO = ['task', 'po', 'cliente', 'tecnico'];

/**
 * Filtro "Assinado / Não assinado". Quem tem RDO assinado vem de fora (dos
 * anexos), por isso recebe o conjunto de ids. Vazio não filtra nada.
 * Relatório em andamento nunca tem anexo, então conta como não assinado.
 * @param {'' | 'assinado' | 'nao_assinado'} situacao
 * @param {Set<string>} idsAssinados
 * @returns {Predicado}
 */
export const porAssinatura = (situacao, idsAssinados) => {
  if (situacao === 'assinado') return (relatorio) => idsAssinados.has(relatorio.id);
  if (situacao === 'nao_assinado') return (relatorio) => !idsAssinados.has(relatorio.id);
  return () => true;
};

/** Estado inicial dos filtros: nada digitado, nada filtrado */
export const FILTROS_VAZIOS = Object.freeze({ task: '', po: '', cliente: '', tecnico: '', assinatura: '' });

/** Algum filtro em uso? (só espaços não conta) */
export const temFiltroAtivo = (filtros) => Object.values(filtros).some((valor) => String(valor ?? '').trim());
