import { COLUNAS_EDITAVEIS } from '../constants/backlog';
import { ehErroDePlanilha, separarCelulas } from './planilhaColada';
import { ValorInvalidoError } from './tiposDeColuna';

/**
 * Colunas da planilha de validação, na ordem dela. Vale quando a colagem vem
 * sem o cabeçalho.
 */
export const COLUNAS_DA_PLANILHA = [
  { titulo: 'INDEX', chave: 'indice' },
  { titulo: 'SO', chave: 'so' },
  { titulo: 'SOLD TO', chave: 'cliente' },
  { titulo: 'CIDADE', chave: 'cidade' },
  { titulo: 'SALES PERSON', chave: 'vendedor' },
  { titulo: 'VALOR USD', chave: 'valor_usd' },
  { titulo: 'PO DATE', chave: 'po_recebido_em' },
  { titulo: 'QUOTE', chave: 'proposta' },
  { titulo: 'PO Customer', chave: 'po_contrato' },
];

const TITULOS_PARA_SER_CABECALHO = 2;

/** A colagem não pôde ser entendida. A mensagem é para a pessoa. */
export class ColagemInvalidaError extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'ColagemInvalidaError';
  }
}

const normalizar = (titulo) => (
  titulo.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim().toUpperCase()
);

const colunaPorChave = new Map(COLUNAS_EDITAVEIS.map((coluna) => [coluna.chave, coluna]));
// Aceita os títulos da planilha e também os nomes usados na aba
const colunaPorTitulo = new Map([
  ...COLUNAS_EDITAVEIS.map((coluna) => [normalizar(coluna.rotulo), coluna]),
  ...COLUNAS_DA_PLANILHA.map(({ titulo, chave }) => [normalizar(titulo), colunaPorChave.get(chave)]),
]);

/** @returns {(import('../constants/backlog').Coluna | undefined)[] | null} null se não for um cabeçalho */
function lerCabecalho(celulas) {
  const usadas = new Set();
  const colunas = celulas.map((titulo) => {
    const coluna = colunaPorTitulo.get(normalizar(titulo));
    if (!coluna || usadas.has(coluna)) return undefined;
    usadas.add(coluna);
    return coluna;
  });
  return usadas.size >= TITULOS_PARA_SER_CABECALHO ? colunas : null;
}

function colunasNaOrdemPadrao(linhas) {
  const quantas = Math.max(...linhas.map((celulas) => celulas.findLastIndex(Boolean) + 1));
  if (quantas > COLUNAS_DA_PLANILHA.length) {
    throw new ColagemInvalidaError(
      `Vieram ${quantas} colunas, mas são esperadas ${COLUNAS_DA_PLANILHA.length}. `
      + 'Copie só as colunas indicadas ou inclua a linha de títulos na cópia.'
    );
  }
  return COLUNAS_DA_PLANILHA.slice(0, quantas).map(({ chave }) => colunaPorChave.get(chave));
}

/** Uma célula que não serve fica vazia, com um aviso do que veio nela. */
function lerCelula({ tipo }, texto) {
  const recusada = { campo: '', aviso: `Veio "${texto}" da planilha.` };
  if (ehErroDePlanilha(texto)) return recusada;
  try {
    return { campo: tipo.paraCampo(tipo.interpretarColado(texto)) };
  } catch (err) {
    if (!(err instanceof ValorInvalidoError)) throw err;
    return recusada;
  }
}

/**
 * Entende as linhas copiadas da planilha, com ou sem a linha de títulos.
 * @param {string} texto
 * @returns {{
 *   colunas: import('../constants/backlog').Coluna[],
 *   ignoradas: string[],
 *   linhas: { campos: Record<string, string>, avisos: Record<string, string> }[],
 * }} campos: o texto de cada campo de edição; ignoradas: títulos sem coluna no backlog
 * @throws {ColagemInvalidaError}
 */
export function lerColagem(texto) {
  const celulas = separarCelulas(texto);
  if (celulas.every((linha) => linha.length < 2)) {
    throw new ColagemInvalidaError('Não encontrei células de planilha. Selecione as linhas na planilha, copie e cole aqui.');
  }

  const cabecalho = lerCabecalho(celulas[0]);
  const corpo = cabecalho ? celulas.slice(1) : celulas;
  if (corpo.length === 0) throw new ColagemInvalidaError('Só veio a linha de títulos. Copie também as linhas abaixo dela.');
  const colunas = cabecalho ?? colunasNaOrdemPadrao(corpo);

  return {
    colunas: colunas.filter(Boolean),
    ignoradas: cabecalho ? celulas[0].filter((titulo, i) => titulo && !cabecalho[i]) : [],
    linhas: corpo.map((linha) => {
      const campos = {};
      const avisos = {};
      colunas.forEach((coluna, i) => {
        if (!coluna) return;
        const { campo, aviso } = lerCelula(coluna, linha[i] ?? '');
        campos[coluna.chave] = campo;
        if (aviso) avisos[coluna.chave] = aviso;
      });
      return { campos, avisos };
    }),
  };
}
