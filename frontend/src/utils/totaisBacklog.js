import { COLUNA_AREA } from '../constants/backlog';

/** @typedef {import('../constants/backlog').LinhaBacklog} LinhaBacklog */

/** @param {LinhaBacklog[]} linhas @param {(linha: LinhaBacklog) => number | null | undefined} valorDe */
export const somar = (linhas, valorDe) => linhas.reduce((soma, linha) => soma + (valorDe(linha) ?? 0), 0);

/** @param {LinhaBacklog[]} linhas */
export const contarSos = (linhas) => new Set(linhas.map(({ so }) => so)).size;

/**
 * Linhas por área: as áreas conhecidas sempre aparecem, mesmo vazias; depois
 * as que só existem nos dados e, se houver, as linhas sem área ('').
 * @param {LinhaBacklog[]} linhas
 * @returns {{ area: string, linhas: LinhaBacklog[] }[]}
 */
export function agruparPorArea(linhas) {
  const grupos = new Map(COLUNA_AREA.opcoes.map((area) => [area, []]));
  const semArea = [];
  for (const linha of linhas) {
    if (!linha.area) semArea.push(linha);
    else if (grupos.has(linha.area)) grupos.get(linha.area).push(linha);
    else grupos.set(linha.area, [linha]);
  }
  if (semArea.length > 0) grupos.set('', semArea);
  return Array.from(grupos, ([area, doGrupo]) => ({ area, linhas: doGrupo }));
}
