import { ErroApi, tokenDaSessao } from './apiClient';

const ENDERECO = (import.meta.env.VITE_SAFETYAPP_URL || 'http://127.0.0.1:3718').replace(/\/$/, '');

/** O programa local não respondeu: está fechado ou o navegador bloqueou o acesso. */
export class AgenteDesligadoError extends Error {
  constructor(causa) {
    super('O programa do safetyApp não respondeu.', { cause: causa });
    this.name = 'AgenteDesligadoError';
  }
}

/** Endereço que o instalar_safetyapp.bat registra no Windows para ligar o programa. */
export const LINK_LIGAR = 'safetyapp://ligar';

const DESATUALIZADO = 'O programa do bot neste computador está desatualizado. Feche a janela dele e ligue de novo.';

/**
 * Cliente do agente local (pasta safetyapp/), que comanda o bot neste
 * computador. O agente confere no Supabase se o token é de um admin.
 *
 * @typedef {'parado' | 'executando' | 'aguardando' | 'interrompido' | 'concluido' | 'falhou'} EstadoBot
 * @typedef {{ numero: number, tipo: string, texto: string }} Pausa
 * @typedef {{ execucao: number, estado: EstadoBot, pausa: Pausa | null, linhas: string[], total: number }} Situacao
 * @typedef {{ nome: string, tipo: 'texto' | 'data' }} Campo - datas vão e voltam como AAAA-MM-DD
 * @typedef {{ linha: number, valores: Record<string, string>, status: string, mensagem: string, processadoEm: string }} Job
 * @typedef {{ campos: Campo[], jobs: Job[], padroes: { nome: string, valor: string }[] }} Planilha
 *
 * @param {{ endereco: string, obterToken: () => Promise<string> }} opcoes
 */
export function criarSafetyAppService({ endereco, obterToken }) {
  async function pedir(metodo, rota, corpo) {
    const headers = { Authorization: `Bearer ${await obterToken()}` };
    if (corpo) headers['Content-Type'] = 'application/json';

    let resposta;
    try {
      resposta = await fetch(`${endereco}${rota}`, {
        method: metodo,
        headers,
        body: corpo && JSON.stringify(corpo),
        cache: 'no-store',
      });
    } catch (err) {
      throw new AgenteDesligadoError(err);
    }

    const dados = await resposta.json().catch(() => null);
    if (resposta.status === 404) throw new ErroApi(404, DESATUALIZADO);
    if (!resposta.ok) throw new ErroApi(resposta.status, dados?.error);
    return dados;
  }

  // O agente confere se a linha ainda é desta job antes de mexer nela
  const identificar = (job) => ({ linha: job.linha, job: job.valores.Job });

  return {
    /** @param {number} desde - total de linhas já recebidas @returns {Promise<Situacao>} */
    situacao: (desde) => pedir('GET', `/situacao?desde=${desde}`),
    /** @returns {Promise<Planilha>} */
    lerPlanilha: () => pedir('GET', '/planilha'),
    /** @param {Record<string, string>} valores */
    adicionarJob: (valores) => pedir('POST', '/jobs/adicionar', { valores }),
    /** Volta a job para Pendente. @param {Job} job @param {Record<string, string>} valores */
    editarJob: (job, valores) => pedir('POST', '/jobs/editar', { ...identificar(job), valores }),
    /** @param {Job} job */
    excluirJob: (job) => pedir('POST', '/jobs/excluir', identificar(job)),
    /** @param {Record<string, string>} valores */
    salvarPadroes: (valores) => pedir('POST', '/padroes', { valores }),
    iniciar: () => pedir('POST', '/iniciar'),
    /** @param {number} pausa - número da pausa que a pessoa está vendo */
    continuar: (pausa) => pedir('POST', '/continuar', { pausa }),
    parar: () => pedir('POST', '/parar'),
  };
}

export const safetyAppService = criarSafetyAppService({ endereco: ENDERECO, obterToken: tokenDaSessao });
