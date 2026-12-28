import { doUsuario } from './filtrosRelatorio';

/**
 * Número do RDO: cada técnico tem a própria contagem, a partir do 1. É a fonte
 * única do número que aparece na lista, no formulário e no nome do PDF.
 *
 * @typedef {import('../repositories/RelatorioRepository').ResumoRelatorio} ResumoRelatorio
 */

/**
 * Preenche o número dos relatórios que ainda não têm um guardado (anteriores a
 * este campo), pela ordem de criação entre os do mesmo técnico.
 *
 * @param {ResumoRelatorio[]} resumos - precisa conter TODOS os relatórios de cada
 *   técnico, ou a contagem sai menor
 * @returns {ResumoRelatorio[]} cópias numeradas, na mesma ordem recebida
 */
export function numerarRelatorios(resumos) {
  const contagemPorDono = new Map();
  const posicoes = new Map();

  for (const { id, userId } of [...resumos].sort((a, b) => a.criadoEm - b.criadoEm)) {
    const posicao = (contagemPorDono.get(userId) ?? 0) + 1;
    contagemPorDono.set(userId, posicao);
    posicoes.set(id, posicao);
  }

  return resumos.map((resumo) => ({ ...resumo, numero: resumo.numero || String(posicoes.get(resumo.id)) }));
}

/**
 * Número de um relatório; o que ainda não está na lista recebe o próximo livre.
 * @param {ResumoRelatorio[]} resumos
 * @param {{ id: string, userId: string }} relatorio
 * @returns {string}
 */
export function numeroDoRelatorio(resumos, { id, userId }) {
  const doDono = numerarRelatorios(resumos.filter(doUsuario(userId)));
  return doDono.find((resumo) => resumo.id === id)?.numero ?? String(proximoNumero(doDono));
}

/** Um a mais que o maior já usado: excluir um relatório do meio não repete número. */
const proximoNumero = (doDono) => Math.max(0, ...doDono.map(({ numero }) => Number(numero))) + 1;

/** "1" → "01" */
export const formatarNumero = (numero) => String(numero).padStart(2, '0');
