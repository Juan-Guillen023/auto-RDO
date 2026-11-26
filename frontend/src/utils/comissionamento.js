/**
 * Regras do Dashboard de Comissionamento (sem React, para poder testar).
 *
 * Formato de dados: CSV com o cabeçalho
 *   Tag,System,Description,Status,Completion Date
 * O mesmo formato do template HTML original, para que os CSVs já exportados
 * por ele possam ser importados aqui sem ajuste.
 */

export const CABECALHO = ['Tag', 'System', 'Description', 'Status', 'Completion Date'];

/** Status oficiais, na ordem do menu. Só "Completed" conta como concluído. */
export const STATUS_OPCOES = ['Completed', 'In Progress', 'Pending', 'Not Started'];

/** Aceita também os nomes em português vindos de CSV. */
const STATUS_ALIAS = {
  completed: 'Completed',
  concluido: 'Completed',
  'concluído': 'Completed',
  'in progress': 'In Progress',
  'em andamento': 'In Progress',
  pending: 'Pending',
  pendente: 'Pending',
  'not started': 'Not Started',
  'nao iniciado': 'Not Started',
  'não iniciado': 'Not Started',
};

export const AVALIACOES_CRONOGRAMA = {
  'not-verified': { rotulo: 'Não verificado', selo: 'SCHEDULE NOT VERIFIED', tom: 'neutro' },
  'on-schedule': { rotulo: 'No prazo', selo: '✓ ON SCHEDULE', tom: 'ok' },
  'at-risk': { rotulo: 'Em risco', selo: '! AT RISK', tom: 'alerta' },
  behind: { rotulo: 'Atrasado', selo: '! BEHIND SCHEDULE', tom: 'atrasado' },
};

export const CSV_EXEMPLO = `Tag,System,Description,Status,Completion Date
TE-1001,Allocation,Temperature element,Completed,2026-11-01
TIT-1001,Allocation,Temperature transmitter,Completed,2026-11-01
PIT-1002,Allocation,Pressure transmitter,Completed,2026-11-02
FIT-1003,Allocation,Flow transmitter,Pending,
TE-2001,Custody Transfer,Temperature element,Completed,2026-11-03
TIT-2001,Custody Transfer,Temperature transmitter,Completed,2026-11-03
PIT-2002,Custody Transfer,Pressure transmitter,Pending,
FIT-2003,Custody Transfer,Flow transmitter,Pending,
PIT-3001,Fiscal,Pressure transmitter,Pending,
TIT-3002,Fiscal,Temperature transmitter,Pending,
FIT-3003,Fiscal,Flow transmitter,Pending,
TE-3004,Fiscal,Temperature element,Pending,`;

/**
 * Parser de CSV com suporte a campos entre aspas (vírgulas e "" escapadas).
 * Linhas totalmente vazias são ignoradas.
 * @param {string} texto
 * @returns {string[][]}
 */
export function parseCsv(texto) {
  // Remove BOM do Excel, se houver
  const t = texto.replace(/^\uFEFF/, '');
  const linhas = [];
  let linha = [];
  let campo = '';
  let entreAspas = false;

  const fecharLinha = () => {
    linha.push(campo.trim());
    if (linha.some((x) => x !== '')) linhas.push(linha);
    linha = [];
    campo = '';
  };

  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '"') {
      if (entreAspas && t[i + 1] === '"') { campo += '"'; i++; }
      else entreAspas = !entreAspas;
    } else if (ch === ',' && !entreAspas) {
      linha.push(campo.trim());
      campo = '';
    } else if ((ch === '\n' || ch === '\r') && !entreAspas) {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      fecharLinha();
    } else {
      campo += ch;
    }
  }
  if (entreAspas) throw new Error('Aspas abertas e não fechadas no CSV.');
  fecharLinha();
  return linhas;
}

/**
 * Converte o CSV em itens validados. Lança Error com mensagem para o usuário.
 * @param {string} texto
 * @returns {{ tag: string, sistema: string, descricao: string, status: string, data: string }[]}
 */
export function lerItens(texto) {
  const linhas = parseCsv(texto);
  if (linhas.length < 2) throw new Error('Informe o cabeçalho e pelo menos um instrumento ou atividade.');

  const cabecalhoOk = CABECALHO.every((h, i) => (linhas[0][i] || '').toLowerCase() === h.toLowerCase());
  if (!cabecalhoOk) throw new Error(`Cabeçalho esperado: ${CABECALHO.join(',')}`);

  const vistos = new Set();
  return linhas.slice(1).map((r, i) => {
    const n = i + 2;
    if (r.length !== 5 || !r[0] || !r[1]) {
      throw new Error(`Linha ${n} inválida: são esperadas 5 colunas, com Tag e System preenchidos.`);
    }
    const status = STATUS_ALIAS[r[3].toLowerCase()];
    if (!status) {
      throw new Error(`Linha ${n}: status deve ser Completed, Pending, In Progress ou Not Started.`);
    }
    const chave = r[0].toLowerCase();
    if (vistos.has(chave)) throw new Error(`Linha ${n}: a Tag "${r[0]}" está duplicada. Cada linha deve ser única.`);
    vistos.add(chave);
    return { tag: r[0], sistema: r[1], descricao: r[2], status, data: r[4] };
  });
}

export const estaConcluido = (item) => item.status === 'Completed';

/** Linha que o usuário ainda não começou a preencher: não conta nem gera erro. */
export const linhaVazia = (x) => !x.tag?.trim() && !x.sistema?.trim() && !x.descricao?.trim();

/**
 * Confere as linhas digitadas na tabela.
 * @returns {{ validos: object[], problemas: Record<string, string> }} problemas por id da linha
 */
export function conferirItens(itens) {
  const problemas = {};
  const contagem = new Map();
  for (const x of itens) {
    const k = x.tag.trim().toLowerCase();
    if (k) contagem.set(k, (contagem.get(k) || 0) + 1);
  }
  const validos = [];
  for (const x of itens) {
    if (linhaVazia(x)) continue;
    if (!x.tag.trim()) problemas[x.id] = 'Informe a Tag.';
    else if (!x.sistema.trim()) problemas[x.id] = 'Informe o sistema.';
    else if (contagem.get(x.tag.trim().toLowerCase()) > 1) problemas[x.id] = 'Tag repetida.';
    else validos.push({ ...x, tag: x.tag.trim(), sistema: x.sistema.trim(), descricao: x.descricao.trim() });
  }
  return { validos, problemas };
}

const campoCsv = (v) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Gera o CSV no formato do template (para backup ou para levar a outro computador). */
export function itensParaCsv(itens) {
  return [CABECALHO, ...itens.map((x) => [x.tag, x.sistema, x.descricao, x.status, x.data || ''])]
    .map((linha) => linha.map((v) => campoCsv(String(v ?? ''))).join(','))
    .join('\r\n');
}

/**
 * Totais gerais e por sistema (na ordem em que os sistemas aparecem).
 * Nenhuma data ou percentual é inferido: conta só o que está marcado Completed.
 */
export function resumir(itens) {
  const total = itens.length;
  const concluidos = itens.filter(estaConcluido);
  const porSistema = new Map();
  for (const x of itens) {
    const g = porSistema.get(x.sistema) || { sistema: x.sistema, total: 0, concluidos: 0 };
    g.total++;
    if (estaConcluido(x)) g.concluidos++;
    porSistema.set(x.sistema, g);
  }
  const pct = (a, b) => (b ? (100 * a) / b : 0);
  return {
    total,
    concluidos: concluidos.length,
    restantes: total - concluidos.length,
    percentual: pct(concluidos.length, total),
    sistemas: [...porSistema.values()].map((g) => ({ ...g, percentual: pct(g.concluidos, g.total) })),
    itensConcluidos: concluidos,
  };
}

/** Linha nova da tabela de edição (cada linha tem um id estável para o React). */
export const novaLinha = (dados = {}) => {
  const linha = { tag: '', sistema: '', descricao: '', status: 'Pending', data: '', ...dados };
  return { ...linha, id: linha.id || crypto.randomUUID() };
};

/** "25/11/2026" → "2026-11-25" (o campo de data só entende o formato ISO). */
function dataIso(texto) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto || '');
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : texto || '';
}

/** CSV → linhas da tabela. Lança Error com mensagem para o usuário se o CSV for inválido. */
export const linhasDoCsv = (csv) => lerItens(csv).map((x) => novaLinha({ ...x, data: dataIso(x.data) }));

/**
 * Dashboard vazio de um relatório. Título e período em branco = usar o
 * Projeto e as datas do próprio RDO.
 * @returns {{ titulo: string, periodo: string, cronograma: string, itens: object[] }}
 */
export const novoComissionamento = () => ({ titulo: '', periodo: '', cronograma: 'not-verified', itens: [novaLinha()] });
