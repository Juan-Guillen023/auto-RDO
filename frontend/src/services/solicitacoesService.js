import { supabase } from './supabaseClient';

/**
 * Solicitações de acesso (migração 009). Só administradores conseguem usar:
 * as funções do banco recusam qualquer outra pessoa.
 *
 * @typedef {'pendente' | 'aprovada' | 'recusada'} StatusSolicitacao
 * @typedef {'tecnico' | 'visualizador'} PerfilAprovado
 * @typedef {PerfilAprovado | 'recusar'} Decisao
 * @typedef {{
 *   userId: string,
 *   email: string,
 *   status: StatusSolicitacao,
 *   perfil: PerfilAprovado | null,
 *   solicitadoEm: Date,
 *   decididoEm: Date | null,
 *   decididoPorEmail: string,
 * }} Solicitacao
 */

export const DECISOES = /** @type {const} */ (['tecnico', 'visualizador', 'recusar']);

/** @returns {Promise<Solicitacao[]>} pendentes primeiro, mais recentes no topo */
export async function listarSolicitacoes() {
  const { data, error } = await supabase.rpc('listar_solicitacoes_acesso');
  if (error) throw error;
  return (data ?? []).map((linha) => ({
    userId: linha.user_id,
    email: linha.email,
    status: linha.status,
    perfil: linha.perfil,
    solicitadoEm: new Date(linha.solicitado_em),
    decididoEm: linha.decidido_em ? new Date(linha.decidido_em) : null,
    decididoPorEmail: linha.decidido_por_email ?? '',
  }));
}

/**
 * @param {string} userId
 * @param {Decisao} decisao
 */
export async function decidirSolicitacao(userId, decisao) {
  if (!DECISOES.includes(decisao)) throw new Error(`Decisão inválida: ${decisao}`);
  const { error } = await supabase.rpc('decidir_solicitacao_acesso', { solicitante: userId, decisao });
  if (error) throw error;
}
