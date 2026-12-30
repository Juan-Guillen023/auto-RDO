// Célula entre aspas (o Excel usa quando há quebra de linha dentro dela) ou texto até o próximo separador
const CELULA = /"((?:[^"]|"")*)"(?=[\t\r\n]|$)|[^\t\r\n]*/y;
const QUEBRA_DE_LINHA = /\r\n|\r|\n/y;

/**
 * Separa em linhas e células o texto que Excel e Google Planilhas põem na área
 * de transferência. Linhas em branco são descartadas.
 * @param {string} texto
 * @returns {string[][]}
 */
export function separarCelulas(texto) {
  const linhas = [[]];
  let posicao = 0;
  const ler = (padrao) => {
    padrao.lastIndex = posicao;
    const achado = padrao.exec(texto);
    if (achado) posicao = padrao.lastIndex;
    return achado;
  };

  while (posicao <= texto.length) {
    const [tudo, entreAspas] = ler(CELULA);
    linhas.at(-1).push((entreAspas?.replaceAll('""', '"') ?? tudo).trim());
    if (posicao === texto.length) break;
    if (texto[posicao] === '\t') posicao += 1;
    else if (ler(QUEBRA_DE_LINHA)) linhas.push([]);
  }
  return linhas.filter((celulas) => celulas.some(Boolean));
}

/** "#N/D", "#VALOR!" ou "####" (coluna estreita demais): o Excel copia o aviso, não o valor. */
export const ehErroDePlanilha = (texto) => /^#(#+|N\/[AD]|[^\s\d]+[!?])$/i.test(texto);
