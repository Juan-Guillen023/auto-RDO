/**
 * Utilitários de data no formato brasileiro DD/MM/AAAA, usado em todo o formulário.
 */

/**
 * Converte "DD/MM/AAAA" em Date (meia-noite local). Retorna null se a string
 * estiver incompleta ou representar uma data inexistente (ex: 31/02/2026).
 * @param {string} texto
 * @returns {Date | null}
 */
export function parseDataBR(texto) {
  if (!texto || texto.length !== 10) return null;

  const [dia, mes, ano] = texto.split('/').map(Number);
  const data = new Date(ano, mes - 1, dia);

  // new Date(2026, 1, 31) "transborda" para março — detecta isso
  const valida =
    data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia;
  return valida ? data : null;
}

/**
 * Converte "D/M/AAAA" ou "D/M/AA" em "AAAA-MM-DD". O que não tiver esse
 * formato volta igual, para quem chamou validar.
 * @param {string} texto
 * @returns {string}
 */
export function dataBRParaISO(texto) {
  const partes = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(texto.trim());
  if (!partes) return texto;
  const [, dia, mes, ano] = partes;
  return [ano.padStart(4, '20'), mes.padStart(2, '0'), dia.padStart(2, '0')].join('-');
}

/**
 * Converte Date em "DD/MM/AAAA".
 * @param {Date} data
 * @returns {string}
 */
export function formatarDataBR(data) {
  const dd = String(data.getDate()).padStart(2, '0');
  const mm = String(data.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${data.getFullYear()}`;
}

/**
 * Compara apenas dia/mês/ano, ignorando horário.
 * @param {Date | null} a
 * @param {Date | null} b
 * @returns {boolean}
 */
export function mesmoDia(a, b) {
  return (
    !!a && !!b &&
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Monta a grade de 6 semanas (42 dias) exibida no calendário para um mês,
 * começando no domingo — inclui os dias "vizinhos" do mês anterior/seguinte.
 * @param {number} ano
 * @param {number} mes - 0 a 11
 * @returns {Date[]}
 */
export function gradeDoMes(ano, mes) {
  const primeiroDoMes = new Date(ano, mes, 1);
  const inicioGrade = new Date(ano, mes, 1 - primeiroDoMes.getDay());

  return Array.from({ length: 42 }, (_, i) =>
    new Date(inicioGrade.getFullYear(), inicioGrade.getMonth(), inicioGrade.getDate() + i)
  );
}

/**
 * Converte "AAAA-MM-DD" (banco e <input type="date">) em Date (meia-noite
 * local), ou null se estiver vazia ou não existir.
 * @param {string | null | undefined} iso
 * @returns {Date | null}
 */
export function parseDataISO(iso) {
  return iso ? parseDataBR(iso.split('-').reverse().join('/')) : null;
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/**
 * Período por extenso, sem repetir o mês e o ano que as duas datas têm em comum:
 * "15 jun 2026", "15 - 19 jun 2026", "29 jun - 03 jul 2026" ou
 * "28 dez 2026 - 02 jan 2027".
 * @param {string} inicio - DD/MM/AAAA
 * @param {string} fim    - DD/MM/AAAA
 * @returns {string} vazio se alguma das datas for inválida
 */
export function formatarPeriodoCurto(inicio, fim) {
  const datas = [parseDataBR(inicio), parseDataBR(fim)];
  if (datas.includes(null)) return '';

  const [de, ate] = datas.map((data) => ({
    dia: String(data.getDate()).padStart(2, '0'),
    mes: MESES_CURTOS[data.getMonth()],
    ano: data.getFullYear(),
  }));
  const completo = `${ate.dia} ${ate.mes} ${ate.ano}`;

  if (inicio === fim) return completo;
  if (de.ano !== ate.ano) return `${de.dia} ${de.mes} ${de.ano} - ${completo}`;
  if (de.mes !== ate.mes) return `${de.dia} ${de.mes} - ${completo}`;
  return `${de.dia} - ${completo}`;
}
