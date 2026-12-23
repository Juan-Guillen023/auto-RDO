/**
 * Como cada estado do bot aparece na tela.
 * @type {Record<import('../services/safetyAppService').EstadoBot, { rotulo: string, tom: string, rodando: boolean }>}
 */
export const ESTADOS_BOT = {
  parado: { rotulo: 'Pronto para rodar', tom: 'neutro', rodando: false },
  executando: { rotulo: 'Rodando', tom: 'ativo', rodando: true },
  aguardando: { rotulo: 'Esperando você', tom: 'atencao', rodando: true },
  concluido: { rotulo: 'Terminou', tom: 'sucesso', rodando: false },
  interrompido: { rotulo: 'Parado por você', tom: 'neutro', rodando: false },
  falhou: { rotulo: 'Terminou com falha', tom: 'erro', rodando: false },
};

/**
 * O que pedir em cada tipo de pausa (os nomes vêm de safetyapp/agente/pausas.py).
 * Sem `instrucao`, a tela mostra o texto que o próprio bot escreveu.
 */
const PAUSAS = {
  login: {
    titulo: 'Confira o login',
    instrucao: 'No Chrome que o bot abriu, confira se você está logado no Site Safety.',
    botao: 'Estou logado, começar',
  },
  assinatura_final: {
    titulo: 'Revise e assine todas',
    instrucao: 'No Chrome do bot há uma aba por job, com o número no título. Em cada uma, confira o cliente e as respostas, assine e envie. Só depois continue: essas abas serão fechadas.',
    botao: 'Já revisei, assinei e enviei todas',
  },
  // Versão do bot que para a cada job
  assinatura: {
    titulo: 'Revise e assine',
    instrucao: 'No Chrome do bot, revise as respostas, assine e envie o formulário. Só depois continue.',
    botao: 'Já revisei, assinei e enviei',
  },
  excel_aberto: {
    titulo: 'Feche a planilha jobs.xlsx',
    instrucao: 'O bot não consegue gravar a planilha enquanto ela está aberta no Excel.',
    botao: 'Já fechei, tentar de novo',
  },
};

const PAUSA_GENERICA = { titulo: 'O bot está esperando', instrucao: null, botao: 'Continuar' };

/** @param {import('../services/safetyAppService').Pausa} pausa */
export function descreverPausa(pausa) {
  const descricao = PAUSAS[pausa.tipo] ?? PAUSA_GENERICA;
  return { ...descricao, instrucao: descricao.instrucao ?? pausa.texto };
}

/** Mesmo critério do bot (ler_jobs): status vazio ou "pendente". */
export const jobPendente = (job) => ['', 'pendente'].includes(job.status.toLowerCase());

/**
 * Como cada coluna da planilha aparece no formulário. Coluna nova sem entrada
 * aqui funciona do mesmo jeito, com o próprio nome como rótulo.
 */
const CAMPOS = {
  Job: { rotulo: 'Número da job', obrigatorio: true },
  Cliente_Busca: { rotulo: 'Cliente (nome o mais completo possível)', obrigatorio: true },
  Tecnico: { rotulo: 'Técnico (como buscar no Site Safety)', obrigatorio: true },
  Data: { rotulo: 'Data', obrigatorio: true },
  Rep_Cliente: { rotulo: 'Representante do cliente' },
  Email_Cliente: { rotulo: 'E-mail do cliente', tipoInput: 'email' },
  contato_emergencia: { rotulo: 'Contato de emergência' },
  telefone_emergencia: { rotulo: 'Telefone de emergência', tipoInput: 'tel' },
  business_group: { rotulo: 'Business Group (igual ao site)' },
  business_unit: { rotulo: 'Business Unit (igual ao site)' },
  inspection_type: { rotulo: 'Inspection Type (igual ao site)' },
};

const INPUT_POR_TIPO = { texto: 'text', data: 'date' };

/** @param {{ nome: string, tipo?: 'texto' | 'data' }} campo */
export function descreverCampo({ nome, tipo = 'texto' }) {
  const { rotulo = nome.replaceAll('_', ' '), obrigatorio = false, tipoInput = INPUT_POR_TIPO[tipo] } = CAMPOS[nome] ?? {};
  return { rotulo, obrigatorio, tipoInput };
}
