import { parseDataISO } from './datas';

const OUTUBRO = 9;
const SABADO = 6;
const MS_POR_DIA = 86_400_000;

/**
 * Calendário fiscal da Emerson, igual ao da aba "Dados" da planilha: o ano
 * começa em 1º de outubro, o período acompanha o mês e a semana vira no sábado
 * (W1 = semana do primeiro sábado do ano).
 * @param {string | null} iso - AAAA-MM-DD
 * @returns {{ fy: string, q: string, p: string, w: string } | null}
 */
export function calendarioFiscal(iso) {
  const data = parseDataISO(iso);
  if (!data) return null;

  const ano = data.getFullYear() + (data.getMonth() >= OUTUBRO ? 1 : 0);
  const periodo = ((data.getMonth() - OUTUBRO + 12) % 12) + 1;
  return {
    fy: `FY-${String(ano % 100).padStart(2, '0')}`,
    q: `Q${Math.ceil(periodo / 3)}`,
    p: `P${String(periodo).padStart(2, '0')}`,
    w: `W${semana(data)}`,
  };
}

function semana(data) {
  const diasDesdeSabado = (data.getDay() - SABADO + 7) % 7;
  const sabado = new Date(data.getFullYear(), data.getMonth(), data.getDate() - diasDesdeSabado);
  // Em UTC: o horário de verão não pode somar nem tirar um dia
  const inicioDoAno = Date.UTC(sabado.getFullYear(), 0, 1);
  const dias = (Date.UTC(sabado.getFullYear(), sabado.getMonth(), sabado.getDate()) - inicioDoAno) / MS_POR_DIA;
  return Math.floor(dias / 7) + 1;
}
