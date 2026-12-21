import { supabase } from './supabaseClient';
import { MODO_OFFLINE } from '../config/modo';

/**
 * @typedef {{
 *   acesso: 'liberado' | 'pendente' | 'recusado',
 *   admin: boolean,
 *   visualizador: boolean,
 * }} Perfil
 */

/** Offline não há perfis: o usuário é dono de tudo neste computador. */
const PERFIL_OFFLINE = Object.freeze({ acesso: 'liberado', admin: false, visualizador: false });

// PostgREST responde com este código quando a função não existe no banco
const FUNCAO_INEXISTENTE = 'PGRST202';

/**
 * Perfil do usuário logado: se a conta já foi aprovada e qual área do app ele vê.
 *
 * Serve apenas para escolher a tela: quem impede um pendente de ver dados, ou
 * um visualizador de alterá-los, é o banco (migrações 007 e 009).
 * @returns {Promise<Perfil>}
 */
export async function carregarPerfil() {
  if (MODO_OFFLINE) return PERFIL_OFFLINE;

  const { data, error } = await supabase.rpc('meu_perfil');
  if (!error) {
    return {
      acesso: data?.acesso ?? 'liberado',
      admin: Boolean(data?.admin),
      visualizador: Boolean(data?.visualizador),
    };
  }
  // Banco ainda sem a migração 009: sem aprovação de contas, como antes
  if (error.code === FUNCAO_INEXISTENTE) {
    return { acesso: 'liberado', admin: false, visualizador: await ehVisualizador() };
  }
  throw error;
}

/** @returns {Promise<boolean>} */
async function ehVisualizador() {
  const { data, error } = await supabase.rpc('eh_visualizador');
  if (error) throw error;
  return data;
}
