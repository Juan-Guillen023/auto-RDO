import { ErroApi, tokenDaSessao } from './apiClient';

const ENDERECO = (import.meta.env.VITE_SAFETYAPP_URL || 'http://127.0.0.1:3718').replace(/\/$/, '');

/** O programa local não respondeu: está fechado ou o navegador bloqueou o acesso. */
export class AgenteDesligadoError extends Error {
  constructor(causa) {
    super('O programa do safetyApp não respondeu.', { cause: causa });
    this.name = 'AgenteDesligadoError';
  }
}

/**
 * Cliente do agente local (pasta safetyapp/), que comanda o bot neste
 * computador. O agente confere no Supabase se o token é de um admin.
 *
 * @typedef {'parado' | 'executando' | 'aguardando' | 'interrompido' | 'concluido' | 'falhou'} EstadoBot
 * @typedef {{ numero: number, tipo: string, texto: string }} Pausa
 * @typedef {{ execucao: number, estado: EstadoBot, pausa: Pausa | null, linhas: string[], total: number }} Situacao
 * @typedef {{ job: string, status: string, mensagem: string, processadoEm: string }} Job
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
    if (!resposta.ok) throw new ErroApi(resposta.status, dados?.error);
    return dados;
  }

  return {
    /** @param {number} desde - total de linhas já recebidas @returns {Promise<Situacao>} */
    situacao: (desde) => pedir('GET', `/situacao?desde=${desde}`),
    /** @returns {Promise<Job[]>} */
    listarJobs: async () => (await pedir('GET', '/jobs')).jobs,
    iniciar: () => pedir('POST', '/iniciar'),
    /** @param {number} pausa - número da pausa que a pessoa está vendo */
    continuar: (pausa) => pedir('POST', '/continuar', { pausa }),
    parar: () => pedir('POST', '/parar'),
  };
}

export const safetyAppService = criarSafetyAppService({ endereco: ENDERECO, obterToken: tokenDaSessao });
