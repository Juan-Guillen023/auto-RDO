import { textoDaCelula, valorDaCelula } from '../constants/backlog';

/**
 * Filtros por coluna, no estilo do Excel. Funções puras.
 *
 * @typedef {import('../constants/backlog').Coluna} Coluna
 * @typedef {import('../constants/backlog').LinhaBacklog} LinhaBacklog
 * @typedef {Record<string, Set<string> | null>} Filtros - por coluna, os textos aceitos; coluna ausente ou null aceita tudo
 * @typedef {{ chave: string, direcao: 'asc' | 'desc' } | null} Ordem
 */

const normalizar = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Busca que ignora maiúsculas e acentos. @param {string} texto @param {string} busca */
export const contem = (texto, busca) => normalizar(texto).includes(normalizar(busca.trim()));

/**
 * @param {LinhaBacklog[]} linhas
 * @param {Coluna[]} colunas
 * @param {{ filtros: Filtros, busca: string }} criterios
 * @returns {LinhaBacklog[]}
 */
export function filtrarLinhas(linhas, colunas, { filtros, busca }) {
  const filtradas = colunas.filter(({ chave }) => filtros[chave]);
  return linhas.filter((linha) => (
    filtradas.every((coluna) => filtros[coluna.chave].has(textoDaCelula(coluna, linha)))
    && (!busca.trim() || colunas.some((coluna) => contem(textoDaCelula(coluna, linha), busca)))
  ));
}

/** Vazios sempre no fim, nas duas direções. */
function compararCelulas(coluna, sentido) {
  return (a, b) => {
    const [x, y] = [valorDaCelula(coluna, a), valorDaCelula(coluna, b)];
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    return sentido * coluna.tipo.comparar(x, y);
  };
}

/**
 * @param {LinhaBacklog[]} linhas
 * @param {Coluna[]} colunas
 * @param {Ordem} ordem - null mantém a ordem em que as linhas entraram
 * @returns {LinhaBacklog[]}
 */
export function ordenarLinhas(linhas, colunas, ordem) {
  const coluna = colunas.find(({ chave }) => chave === ordem?.chave);
  if (!coluna) return linhas; // sem ordem, ou a coluna dela foi excluída
  return linhas.toSorted(compararCelulas(coluna, ordem.direcao === 'asc' ? 1 : -1));
}

/**
 * Valores que o filtro de uma coluna oferece: só os das linhas que passam nos
 * filtros das OUTRAS colunas.
 * @param {LinhaBacklog[]} linhas
 * @param {Coluna[]} colunas
 * @param {{ filtros: Filtros, busca: string }} criterios
 * @param {Coluna} coluna
 * @returns {{ texto: string, quantidade: number }[]}
 */
export function opcoesDoFiltro(linhas, colunas, { filtros, busca }, coluna) {
  const outros = { ...filtros, [coluna.chave]: null };
  const quantidades = new Map();
  const candidatas = filtrarLinhas(linhas, colunas, { filtros: outros, busca });
  for (const linha of candidatas.toSorted(compararCelulas(coluna, 1))) {
    const texto = textoDaCelula(coluna, linha);
    quantidades.set(texto, (quantidades.get(texto) ?? 0) + 1);
  }
  return Array.from(quantidades, ([texto, quantidade]) => ({ texto, quantidade }));
}
