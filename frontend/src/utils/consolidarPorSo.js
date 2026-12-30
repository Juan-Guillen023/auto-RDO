/**
 * @typedef {import('../constants/backlog').Coluna} Coluna
 * @typedef {import('../constants/backlog').LinhaBacklog} LinhaBacklog
 * @typedef {LinhaBacklog & { divergencias: Record<string, (string | number)[]> }} LinhaConsolidada
 *   divergencias: colunas em que as linhas da SO não concordam, com os valores encontrados
 */

const manterPrimeiro = (valores) => valores[0] ?? null;

/**
 * Junta as linhas da mesma SO em uma só. Cada coluna decide como, em
 * `consolidar`; por padrão vale o primeiro valor preenchido, sem somar.
 * @param {LinhaBacklog[]} linhas
 * @param {Coluna[]} colunas
 * @returns {LinhaConsolidada[]} na ordem em que cada SO aparece
 */
export function consolidarPorSo(linhas, colunas) {
  return [...Map.groupBy(linhas, ({ so }) => so).values()].map((daSo) => juntar(daSo, colunas));
}

function juntar(linhas, colunas) {
  const consolidada = { id: linhas[0].id, divergencias: {} };
  for (const { chave, consolidar } of colunas) {
    const preenchidos = linhas.map((linha) => linha[chave]).filter((valor) => valor != null);
    consolidada[chave] = (consolidar ?? manterPrimeiro)(preenchidos);

    const distintos = [...new Set(preenchidos)];
    if (!consolidar && distintos.length > 1) consolidada.divergencias[chave] = distintos;
  }
  return consolidada;
}
