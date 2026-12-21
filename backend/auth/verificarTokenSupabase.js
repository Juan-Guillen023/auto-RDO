const { createClient } = require('@supabase/supabase-js');

/**
 * Verificador de token que pergunta ao próprio Supabase se a sessão é válida.
 * Usa a chave PÚBLICA: validar um token não exige privilégio nenhum.
 *
 * @param {string} url
 * @param {string} chavePublica
 * @returns {import('./autenticar').VerificarToken}
 */
function criarVerificadorSupabase(url, chavePublica) {
  const supabase = createClient(url, chavePublica, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return async (token) => {
    const { data, error } = await supabase.auth.getUser(token);
    if (error) {
      // 4xx = o token é que é ruim; qualquer outra coisa é falha de verificação
      if (error.status >= 400 && error.status < 500) return null;
      throw error;
    }
    return {
      id: data.user.id,
      email: data.user.email,
      pendente: await contaPendente(url, chavePublica, token),
    };
  };
}

// PostgREST responde com este código quando a função não existe no banco
const FUNCAO_INEXISTENTE = 'PGRST202';

/**
 * Pergunta ao banco, COMO o próprio usuário (o token dele vai no cabeçalho),
 * se a conta ainda espera aprovação. Sem isso, um pendente poderia gerar PDFs
 * e e-mails pela API, gastando cota do Gemini, mesmo bloqueado no banco.
 */
async function contaPendente(url, chavePublica, token) {
  const cliente = createClient(url, chavePublica, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await cliente.rpc('eh_pendente');
  if (error) {
    // Banco ainda sem a migração 009: não existe aprovação, ninguém é pendente
    if (error.code === FUNCAO_INEXISTENTE) return false;
    throw error;
  }
  return data === true;
}

module.exports = { criarVerificadorSupabase };
