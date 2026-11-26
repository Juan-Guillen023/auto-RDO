require('dotenv').config();

const tls = require('tls');

// Confia também nos certificados do sistema operacional. Numa rede
// corporativa com inspeção TLS, a CA do proxy só existe lá, e sem isso toda
// chamada HTTPS (Supabase, Gemini) falha com UNABLE_TO_GET_ISSUER_CERT_LOCALLY.
// Fica aqui, e não numa flag do `node`, para valer em `npm start` e `npm run dev`.
if (typeof tls.setDefaultCACertificates === 'function') {
  tls.setDefaultCACertificates([
    ...new Set([...tls.getCACertificates('default'), ...tls.getCACertificates('system')]),
  ]);
}

const { criarApp } = require('./app');
const { criarVerificadorSupabase } = require('./auth/verificarTokenSupabase');
const { lerOrigensPermitidas } = require('./config/origensPermitidas');

/** Falha na subida, e não na primeira requisição, se faltar configuração. */
function variavelObrigatoria(nome) {
  const valor = process.env[nome];
  if (!valor) {
    console.error(`Variável de ambiente ${nome} não configurada. Veja backend/.env.example.`);
    process.exit(1);
  }
  return valor;
}

let origensPermitidas;
try {
  origensPermitidas = lerOrigensPermitidas(variavelObrigatoria('CORS_ORIGINS'));
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
// Origem fora desta lista não recebe erro do servidor: o navegador é que
// bloqueia a resposta. Este log é a forma mais rápida de conferir em produção.
console.log(`CORS liberado para: ${origensPermitidas.join(', ')}`);

const app = criarApp({
  verificarToken: criarVerificadorSupabase(
    variavelObrigatoria('SUPABASE_URL'),
    variavelObrigatoria('SUPABASE_PUBLISHABLE_KEY')
  ),
  origensPermitidas,
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`🚀 Servidor rodando na porta ${PORT}`));
