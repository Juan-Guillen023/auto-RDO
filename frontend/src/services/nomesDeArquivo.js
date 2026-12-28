import { formatarPeriodoCurto } from '../utils/datas';
import { formatarNumero } from '../utils/numeroRelatorio';
import { IDIOMA_PADRAO } from '../constants/idiomas';

/**
 * Datas que o documento cobre. O PDF de um único dia leva a data desse dia,
 * mesmo que o cabeçalho mostre o período inteiro — senão colidiria com o nome
 * do PDF do período.
 */
function periodoDoDocumento({ dataInicio, dataFim, dias }) {
  return dias?.length === 1
    ? { inicio: dias[0].data, fim: dias[0].data }
    : { inicio: dataInicio, fim: dataFim };
}

/**
 * Ex: "01. 15 - 19 jun 2026 - Usina São Francisco - 2251537_EN"
 * Número ou SO não preenchidos ficam de fora, sem deixar separador sobrando.
 */
function nomeDoRdo({ numero, cliente, so, idioma, ...datas }) {
  const { inicio, fim } = periodoDoDocumento(datas);
  const prefixo = numero ? `${formatarNumero(numero)}. ` : '';
  const partes = [formatarPeriodoCurto(inicio, fim), cliente?.trim() || 'sem cliente', so?.trim()];
  return `${prefixo}${partes.filter(Boolean).join(' - ')}_${idioma || IDIOMA_PADRAO}`;
}

/** Ex: Timesheet_ACME_12-03-2026 ou Timesheet_ACME_10-03-2026_a_14-03-2026 */
function nomeDoTimesheet({ cliente, ...datas }) {
  const { inicio, fim } = periodoDoDocumento(datas);
  const nomeCliente = (cliente || 'sem-cliente').trim().replace(/\s+/g, '_');
  const periodo = inicio === fim ? inicio : `${inicio}_a_${fim}`;
  return `Timesheet_${nomeCliente}_${periodo}`;
}

/** Estratégias de nome, uma por documento. Todas devolvem o nome sem extensão. */
const NOMEADORES = {
  rdo: nomeDoRdo,
  timesheet: nomeDoTimesheet,
};

/** Troca o que o Windows não aceita em nomes de arquivo (ex: "Petrobras S/A"). */
const semCaracteresProibidos = (nome) => nome.replace(/[\\/:*?"<>|]/g, '-');

/**
 * @param {keyof typeof NOMEADORES} documento
 * @param {object} dados - campos do relatório ou resumo, com `dias` opcional
 * @returns {string} nome do PDF, com extensão
 */
export const nomeDoArquivo = (documento, dados) =>
  `${semCaracteresProibidos(NOMEADORES[documento](dados))}.pdf`;
