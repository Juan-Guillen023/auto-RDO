import { calendarioFiscal } from '../utils/calendarioFiscal';
import { TIPOS, ValorInvalidoError } from '../utils/tiposDeColuna';

const HORAS_POR_MOBILIZACAO = 16;
const HORAS_POR_DIARIA = 8;
const HORAS_POR_DIARIA_EMBARCADO = 12;
const EMBARCADO = 'EB';

/**
 * Mesma conta da coluna "Horas totais" da planilha.
 * @param {LinhaBacklog} linha
 */
export function horasTotais({ categoria, diarias, mob, qtd_tecnicos: tecnicos }) {
  const horasPorDiaria = categoria === EMBARCADO ? HORAS_POR_DIARIA_EMBARCADO : HORAS_POR_DIARIA;
  return ((diarias ?? 0) * horasPorDiaria + (mob ?? 0) * HORAS_POR_MOBILIZACAO) * (tecnicos ?? 0);
}

const parteFiscal = (parte) => (linha) => calendarioFiscal(linha.data_execucao)?.[parte] ?? null;

/**
 * Uma linha do backlog, com os nomes das colunas do banco (migração 010).
 * @typedef {{ id: number, [coluna: string]: string | number | null }} LinhaBacklog
 *
 * @typedef {'cinza' | 'azul' | 'ciano' | 'violeta' | 'ambar' | 'verde'} Tom
 *
 * @typedef {{
 *   chave: string,
 *   rotulo: string,
 *   tipo: import('../utils/tiposDeColuna').TipoDeColuna,
 *   largura: number,
 *   elastica?: boolean,
 *   obrigatoria?: boolean,
 *   sugerir?: boolean,
 *   opcoes?: string[],
 *   tons?: Record<string, Tom>,
 *   padrao?: string,
 *   consolidar?: (valores: any[]) => any,
 *   calcular?: (linha: LinhaBacklog) => string | number | null,
 * }} Coluna
 *
 * - elastica: ocupa a sobra quando a tela é mais larga que a tabela; `largura` vira o mínimo
 * - sugerir:  oferece, ao digitar, o que já foi usado na coluna
 * - tons:     cor da etiqueta de cada opção; sem tom, cinza
 * - consolidar: junta os valores (preenchidos) das linhas de uma SO na visão
 *   parcial; sem ele, vale o primeiro
 * - calcular: coluna que não existe no banco e por isso não é editável
 */

/** @param {number[]} valores - nenhum preenchido continua vazio, e não zero */
const somarValores = (valores) => (valores.length > 0 ? valores.reduce((soma, valor) => soma + valor, 0) : null);

/** Colunas da aba, na ordem da planilha. @type {Coluna[]} */
export const COLUNAS = [
  { chave: 'indice', rotulo: 'Index', tipo: TIPOS.texto, largura: 125 },
  { chave: 'so', rotulo: 'SO', tipo: TIPOS.texto, largura: 100, obrigatoria: true },
  { chave: 'cliente', rotulo: 'Cliente', tipo: TIPOS.texto, largura: 270, obrigatoria: true, sugerir: true },
  { chave: 'cidade', rotulo: 'Cidade', tipo: TIPOS.texto, largura: 160, sugerir: true },
  { chave: 'vendedor', rotulo: 'Sales Person', tipo: TIPOS.texto, largura: 190, sugerir: true },
  { chave: 'valor_usd', rotulo: 'Valor (US$)', tipo: TIPOS.moeda, largura: 125, consolidar: somarValores },
  { chave: 'descricao', rotulo: 'Descrição', tipo: TIPOS.textoLongo, largura: 330 },
  {
    chave: 'area', rotulo: 'Área', tipo: TIPOS.opcoes, largura: 165,
    opcoes: ['ANALITICA', 'CORROSÃO', 'INSTRUMENTAÇÃO', 'MEDIÇÃO', 'NÍVEL'],
    tons: { ANALITICA: 'violeta', CORROSÃO: 'ambar', INSTRUMENTAÇÃO: 'azul', MEDIÇÃO: 'verde', NÍVEL: 'ciano' },
  },
  { chave: 'po_recebido_em', rotulo: 'PO recebida em', tipo: TIPOS.data, largura: 145 },
  { chave: 'proposta', rotulo: 'Proposta', tipo: TIPOS.texto, largura: 120 },
  { chave: 'po_contrato', rotulo: 'PO / Contrato', tipo: TIPOS.texto, largura: 200 },
  {
    chave: 'categoria', rotulo: 'Categoria', tipo: TIPOS.opcoes, largura: 110,
    opcoes: ['AE', 'AINT', 'CO', 'CT', EMBARCADO, 'GA'],
  },
  { chave: 'tecnico', rotulo: 'Técnico', tipo: TIPOS.texto, largura: 180, sugerir: true },
  { chave: 'diarias', rotulo: 'Diárias', tipo: TIPOS.numero, largura: 95 },
  { chave: 'qtd_tecnicos', rotulo: 'Qtd. técnicos', tipo: TIPOS.numero, largura: 140 },
  { chave: 'mob', rotulo: 'Mob/Desmob', tipo: TIPOS.numero, largura: 135 },
  { chave: 'horas', rotulo: 'Horas totais', tipo: TIPOS.numero, largura: 130, calcular: horasTotais },
  { chave: 'data_execucao', rotulo: 'Data execução', tipo: TIPOS.data, largura: 145 },
  {
    chave: 'status', rotulo: 'Status', tipo: TIPOS.opcoes, largura: 145, padrao: 'Agendar',
    opcoes: [
      'Agendar', 'Planejado', 'Agendado', 'Confirmado', 'Em execução', 'Executado', 'Medição efetuada', 'Faturado',
    ],
    tons: {
      Planejado: 'azul', Agendado: 'azul', Confirmado: 'ciano', 'Em execução': 'ambar',
      Executado: 'verde', 'Medição efetuada': 'verde', Faturado: 'verde',
    },
  },
  { chave: 'observacao', rotulo: 'Observação', tipo: TIPOS.textoLongo, largura: 260 },
  { chave: 'docs', rotulo: 'Docs', tipo: TIPOS.texto, largura: 130 },
  { chave: 'docs_url', rotulo: 'Link dos docs', tipo: TIPOS.link, largura: 150 },
  { chave: 'fy', rotulo: 'FY', tipo: TIPOS.texto, largura: 80, calcular: parteFiscal('fy') },
  { chave: 'q', rotulo: 'Q', tipo: TIPOS.texto, largura: 65, calcular: parteFiscal('q') },
  { chave: 'p', rotulo: 'P', tipo: TIPOS.texto, largura: 70, calcular: parteFiscal('p') },
  { chave: 'w', rotulo: 'W', tipo: TIPOS.texto, largura: 70, calcular: parteFiscal('w') },
];

const colunaDe = (chave) => COLUNAS.find((coluna) => coluna.chave === chave);

/**
 * As únicas colunas da visão parcial, com larguras justas para caber o máximo na
 * tela. A área vem logo após a SO, para aparecer sem rolar.
 */
export const COLUNAS_DA_VISAO_PARCIAL = [
  ['so', 85],
  ['area', 166],
  ['cliente', 260],
  ['vendedor', 185],
  ['valor_usd', 115],
  ['descricao', 280],
  ['po_contrato', 145],
  ['diarias', 85],
  ['qtd_tecnicos', 120],
  ['status', 125],
  ['docs_url', 125],
].map(([chave, largura]) => ({ ...colunaDe(chave), largura, elastica: chave === 'descricao' }));

export const COLUNA_AREA = colunaDe('area');

export const COLUNAS_EDITAVEIS = COLUNAS.filter((coluna) => !coluna.calcular);

/** @param {Coluna} coluna @param {LinhaBacklog} linha */
export const valorDaCelula = (coluna, linha) => (coluna.calcular ? coluna.calcular(linha) : linha[coluna.chave]);

/** @param {Coluna} coluna @param {LinhaBacklog} linha */
export const textoDaCelula = (coluna, linha) => coluna.tipo.formatar(valorDaCelula(coluna, linha));

/**
 * Converte o que foi digitado, conferindo também se a coluna aceita ficar vazia.
 * @param {Coluna} coluna
 * @param {string} digitado
 * @throws {import('../utils/tiposDeColuna').ValorInvalidoError}
 */
export function interpretarCelula(coluna, digitado) {
  const valor = coluna.tipo.interpretar(digitado);
  if (valor === null && coluna.obrigatoria) throw new ValorInvalidoError(`${coluna.rotulo} não pode ficar vazio.`);
  return valor;
}
