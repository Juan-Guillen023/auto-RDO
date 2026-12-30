import { interpretarCelula } from '../constants/backlog';
import { ValorInvalidoError } from './tiposDeColuna';

/** @param {import('../constants/backlog').Coluna[]} colunas */
export const camposIniciais = (colunas) => (
  Object.fromEntries(colunas.map(({ chave, padrao }) => [chave, padrao ?? '']))
);

/**
 * Converte todos os campos de uma linha, juntando os erros por coluna.
 * @param {import('../constants/backlog').Coluna[]} colunas
 * @param {Record<string, string>} campos
 * @returns {{ valores: Record<string, string | number | null>, erros: Record<string, string> }}
 */
export function interpretarLinha(colunas, campos) {
  const valores = {};
  const erros = {};
  for (const coluna of colunas) {
    try {
      valores[coluna.chave] = interpretarCelula(coluna, campos[coluna.chave]);
    } catch (err) {
      if (!(err instanceof ValorInvalidoError)) throw err;
      erros[coluna.chave] = err.message;
    }
  }
  return { valores, erros };
}
