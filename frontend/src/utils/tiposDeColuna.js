import { dataBRParaISO, formatarDataBR, parseDataISO } from './datas';

/** O que a pessoa digitou não serve para o tipo da coluna. A mensagem é para ela. */
export class ValorInvalidoError extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'ValorInvalidoError';
  }
}

/**
 * Estratégia de um tipo de coluna: tudo que muda entre texto, número, data...
 * As telas só conversam com esta interface; tipo novo = estratégia nova.
 *
 * @typedef {{
 *   campo: 'texto' | 'textoLongo' | 'data' | 'opcoes',
 *   numerico?: boolean,
 *   exibicao?: 'etiqueta' | 'link',
 *   formatar: (valor: any) => string,
 *   paraCampo: (valor: any) => string,
 *   interpretar: (digitado: string) => any,
 *   interpretarColado: (texto: string) => any,
 *   comparar: (a: any, b: any) => number,
 * }} TipoDeColuna
 *
 * - exibicao:    como a célula se apresenta; sem ela, texto simples
 * - formatar:    valor como aparece na célula e na lista do filtro
 * - paraCampo:   valor como começa no campo de edição
 * - interpretar: texto do campo -> valor a gravar; vazio vira null
 * - interpretarColado: o mesmo, para o texto como a planilha o mostra
 * - comparar:    ordem crescente entre dois valores preenchidos
 */

const ordemAlfabetica = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

const paraTexto = (valor) => (valor == null ? '' : String(valor));

const interpretarTexto = (digitado) => digitado.trim() || null;

/** @type {TipoDeColuna} */
const texto = {
  campo: 'texto',
  formatar: paraTexto,
  paraCampo: paraTexto,
  interpretar: interpretarTexto,
  interpretarColado: interpretarTexto,
  comparar: ordemAlfabetica.compare,
};

/** "1.234,56", "1234,56", "1234.56" e "US$ 1.234" são aceitos. */
function interpretarNumero(digitado) {
  const limpo = digitado.replace(/US\$|\$|\s/g, '');
  if (!limpo) return null;

  const pontoSeparaMilhar = limpo.includes(',') || /^-?\d{1,3}(\.\d{3})+$/.test(limpo);
  const normalizado = pontoSeparaMilhar ? limpo.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.') : limpo;
  if (!/^-?\d+(\.\d+)?$/.test(normalizado)) throw new ValorInvalidoError('Digite um número, como 1.234,56.');
  return Number(normalizado);
}

/** @returns {TipoDeColuna} */
function criarNumero(opcoesDeFormato) {
  const formato = new Intl.NumberFormat('pt-BR', opcoesDeFormato);
  const semMilhar = new Intl.NumberFormat('pt-BR', { ...opcoesDeFormato, useGrouping: false });
  return {
    campo: 'texto',
    numerico: true,
    formatar: (valor) => (valor == null ? '' : formato.format(valor)),
    paraCampo: (valor) => (valor == null ? '' : semMilhar.format(valor)),
    interpretar: interpretarNumero,
    interpretarColado: interpretarNumero,
    comparar: (a, b) => a - b,
  };
}

function interpretarData(digitado) {
  if (!digitado) return null;
  const dia = parseDataISO(digitado);
  // Ano pela metade ("0026") ainda é uma data válida para o navegador
  if (!dia || dia.getFullYear() < 1990) throw new ValorInvalidoError('Digite uma data válida.');
  return digitado;
}

/** Datas vão e voltam como AAAA-MM-DD. @type {TipoDeColuna} */
const data = {
  campo: 'data',
  formatar: (valor) => {
    const dia = parseDataISO(valor);
    return dia ? formatarDataBR(dia) : '';
  },
  paraCampo: paraTexto,
  interpretar: interpretarData,
  interpretarColado: (texto) => interpretarData(dataBRParaISO(texto)),
  comparar: (a, b) => a.localeCompare(b),
};

/** @type {Readonly<Record<string, TipoDeColuna>>} */
export const TIPOS = Object.freeze({
  texto,
  textoLongo: { ...texto, campo: 'textoLongo' },
  opcoes: { ...texto, campo: 'opcoes', exibicao: 'etiqueta' },
  link: { ...texto, exibicao: 'link' },
  numero: criarNumero({ maximumFractionDigits: 2 }),
  moeda: criarNumero({ minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  data,
});
