/**
 * Gera e guarda no bucket `pdfs` o PDF dos relatórios que já estavam
 * FINALIZADOS antes de existir o arquivamento automático.
 *
 * Seguro por padrão:
 *   - Só ACRESCENTA arquivos: o upload usa upsert:false, então um PDF que já
 *     existe no bucket nunca é sobrescrito (o Supabase recusa).
 *   - Não altera nenhuma linha da tabela `relatorios` nem as fotos.
 *   - Usa o SEU login (chave pública + e-mail/senha). Nada de service_role:
 *     o RLS do banco continua decidindo o que você pode ler e gravar.
 *   - Sem flag nenhuma, só SIMULA: lista o que falta e não grava nada.
 *
 * Uso (dentro da pasta backend):
 *   node scripts/arquivarPdfsAntigos.js voce@empresa.com                 → simulação
 *   node scripts/arquivarPdfsAntigos.js voce@empresa.com --gerar-local   → gera os PDFs em backend/pdfs-gerados/ para conferir, sem enviar
 *   node scripts/arquivarPdfsAntigos.js voce@empresa.com --enviar        → gera e envia para o bucket os que faltam
 *
 * Opcional: --id=<uuid> para processar um único relatório (bom para testar antes).
 *
 * Senha: digitada no terminal (aparece como ****) ou pela variável RDO_SENHA.
 * Lê SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY do backend/.env.
 * A conta precisa ser ADMIN para enxergar os relatórios de todos; com conta
 * comum, só os seus aparecem.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { createClient } = require('@supabase/supabase-js');

const { resolverDocumento } = require('../documentos/registro');
const { gerarPdf } = require('../documentos/gerarPdf');
const { validarPayload } = require('../documentos/validarPayload');

const BUCKET_PDFS = 'pdfs';
const BUCKET_FOTOS = 'fotos';
const PASTA_LOCAL = path.join(__dirname, '..', 'pdfs-gerados');

async function main() {
  const args = process.argv.slice(2);
  const email = args.find((a) => !a.startsWith('--'));
  const enviar = args.includes('--enviar');
  const gerarLocal = args.includes('--gerar-local');
  const soId = args.find((a) => a.startsWith('--id='))?.slice(5);

  if (!email) {
    console.log('Uso: node scripts/arquivarPdfsAntigos.js <seu-email> [--gerar-local | --enviar] [--id=<uuid>]');
    process.exit(1);
  }
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error('SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY precisam estar no backend/.env');
  }

  const modo = enviar ? 'ENVIAR para o bucket' : gerarLocal ? 'GERAR LOCALMENTE (sem enviar)' : 'SIMULAÇÃO (nada é gravado)';
  console.log(`\nModo: ${modo}\n`);

  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: true },
  });
  // Testa a conexão antes do login: o supabase-js esconde a causa de um "fetch failed"
  try {
    await fetch(`${SUPABASE_URL}/auth/v1/health`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } });
  } catch (err) {
    const causa = err.cause ?? err;
    throw new Error(`Não consegui conectar em ${SUPABASE_URL}: ${causa.code ?? ''} ${causa.message ?? causa}`);
  }

  const senha = await perguntarSenha(`Senha de ${email}: `);
  const { error: erroLogin } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (erroLogin) {
    const causa = erroLogin.cause ?? erroLogin.originalError?.cause;
    throw new Error(`Login falhou: ${erroLogin.message}${causa ? ` (causa: ${causa.code ?? ''} ${causa.message ?? causa})` : ''}`);
  }

  let consulta = supabase.from('relatorios').select('id, cliente, data_inicio, data_fim').eq('status', 'finalizado');
  if (soId) consulta = consulta.eq('id', soId);
  const { data: finalizados, error: erroLista } = await consulta.order('atualizado_em', { ascending: true });
  if (erroLista) throw erroLista;

  const existentes = await listarPdfsExistentes(supabase);
  const faltando = finalizados.filter((r) => !existentes.has(`${r.id}.pdf`));

  console.log(`Relatórios finalizados que você enxerga: ${finalizados.length}`);
  console.log(`Já têm PDF no bucket:                    ${finalizados.length - faltando.length}`);
  console.log(`Sem PDF (serão processados):             ${faltando.length}\n`);
  faltando.forEach((r) => console.log(`  - ${r.id}  ${r.cliente}  ${r.data_inicio} a ${r.data_fim}`));

  if (!enviar && !gerarLocal) {
    console.log('\nSimulação concluída. Nada foi gravado. Rode com --gerar-local para conferir os PDFs, ou --enviar para arquivá-los.');
    return;
  }
  if (gerarLocal) fs.mkdirSync(PASTA_LOCAL, { recursive: true });

  const { documento, estrategia } = resolverDocumento('rdo', 'residencial');
  const falhas = [];
  let ok = 0;

  for (const r of faltando) {
    try {
      const { data: linha, error } = await supabase.from('relatorios').select('dados').eq('id', r.id).single();
      if (error) throw error;

      // Mesmo payload que o botão "Finalizar" monta (recortarPayload, escopo período)
      const diasDados = await trocarCaminhosPorFotos(supabase, linha.dados.diasDados ?? []);
      const payload = { ...linha.dados.campos, dias: diasDados, tipoLayout: 'residencial' };
      const erroPayload = validarPayload(payload);
      if (erroPayload) throw new Error(erroPayload);

      const pdf = await gerarPdf(estrategia, documento.opcoesPdf, payload);

      if (gerarLocal) {
        fs.writeFileSync(path.join(PASTA_LOCAL, `${r.id}.pdf`), pdf);
        console.log(`  ✓ gerado localmente  ${r.id}`);
      } else {
        const { error: erroUpload } = await supabase.storage.from(BUCKET_PDFS)
          .upload(`${r.id}.pdf`, pdf, { contentType: 'application/pdf', upsert: false, cacheControl: '0' });
        if (erroUpload) throw erroUpload;
        console.log(`  ✓ enviado            ${r.id}`);
      }
      ok += 1;
    } catch (err) {
      falhas.push({ id: r.id, erro: err.message ?? String(err) });
      console.log(`  ✗ falhou             ${r.id}: ${err.message ?? err}`);
    }
  }

  console.log(`\nConcluído: ${ok} ok, ${falhas.length} com falha.`);
  if (gerarLocal) console.log(`PDFs em: ${PASTA_LOCAL}`);
  await supabase.auth.signOut();
}

/** Nomes dos arquivos já presentes na raiz do bucket `pdfs`. */
async function listarPdfsExistentes(supabase) {
  const nomes = new Set();
  const porPagina = 1000;
  for (let offset = 0; ; offset += porPagina) {
    const { data, error } = await supabase.storage.from(BUCKET_PDFS).list('', { limit: porPagina, offset });
    if (error) throw error;
    data.forEach((o) => nomes.add(o.name));
    if (data.length < porPagina) return nomes;
  }
}

/** No banco as fotos são caminhos no bucket `fotos`; o gerador espera data URLs. */
async function trocarCaminhosPorFotos(supabase, diasDados) {
  return Promise.all(diasDados.map(async (dia) => ({
    ...dia,
    atividades: await Promise.all((dia.atividades ?? []).map(async (atv) => ({
      ...atv,
      imagens: await Promise.all((atv.imagens ?? []).map((caminho) => baixarFotoComoDataUrl(supabase, caminho))),
    }))),
  })));
}

async function baixarFotoComoDataUrl(supabase, caminho) {
  if (typeof caminho === 'string' && caminho.startsWith('data:')) return caminho;
  const { data, error } = await supabase.storage.from(BUCKET_FOTOS).download(caminho);
  if (error) throw new Error(`Foto ${caminho}: ${error.message}`);
  const buffer = Buffer.from(await data.arrayBuffer());
  return `data:${data.type || 'image/jpeg'};base64,${buffer.toString('base64')}`;
}

/**
 * Senha: usa a variável de ambiente RDO_SENHA se existir; senão pergunta no
 * terminal mostrando * a cada tecla (funciona no PowerShell / VS Code).
 */
function perguntarSenha(pergunta) {
  if (process.env.RDO_SENHA) return Promise.resolve(process.env.RDO_SENHA);

  const stdin = process.stdin;
  if (!stdin.isTTY) {
    return new Promise((resolve) => {
      const rl = readline.createInterface({ input: stdin, output: process.stdout });
      rl.question(pergunta, (r) => { rl.close(); resolve(r.trim()); });
    });
  }

  return new Promise((resolve) => {
    process.stdout.write(pergunta);
    let senha = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const aoDigitar = (texto) => {
      for (const c of texto) {
        if (c === '\r' || c === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', aoDigitar);
          process.stdout.write('\n');
          resolve(senha);
          return;
        }
        if (c === '\u0003') { process.stdout.write('\n'); process.exit(130); } // Ctrl+C
        if (c === '\u0008' || c === '\u007f') { // Backspace
          if (senha.length > 0) { senha = senha.slice(0, -1); process.stdout.write('\b \b'); }
          continue;
        }
        if (c >= ' ') { senha += c; process.stdout.write('*'); }
      }
    };
    stdin.on('data', aoDigitar);
  });
}

main().catch((err) => {
  console.error('\nErro:', err.message ?? err);
  if (err.cause) console.error('Causa:', err.cause.code ?? '', err.cause.message ?? err.cause);
  process.exit(1);
});
