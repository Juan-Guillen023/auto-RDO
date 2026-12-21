/**
 * RDO assinado: o PDF assinado pelo cliente, ou o e-mail (.eml/.msg) com o
 * "de acordo" dele, anexado a um relatório finalizado.
 *
 * O arquivo vai para o bucket privado `rdos-assinados` (caminho
 * `<relatorio_id>/<uuid>.<ext>`) e cada envio vira uma linha na tabela
 * `rdos_assinados`, que é o que a lista consulta. Quem pode enviar, baixar ou
 * remover é decidido pelo banco (migração 008); este código não sabe quem é
 * admin ou visualizador.
 */

export const TABELA_ASSINADOS = 'rdos_assinados';
export const EXTENSOES_ACEITAS = '.pdf,.eml,.msg';
export const TAMANHO_MAXIMO = 25 * 1024 * 1024; // igual ao file_size_limit do bucket

// O content-type sai da extensão: o navegador costuma mandar .eml/.msg como
// application/octet-stream, que o bucket recusaria
const POR_EXTENSAO = {
  pdf: { tipo: 'pdf', contentType: 'application/pdf' },
  eml: { tipo: 'email', contentType: 'message/rfc822' },
  msg: { tipo: 'email', contentType: 'application/vnd.ms-outlook' },
};

export class ArquivoAssinadoInvalidoError extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'ArquivoAssinadoInvalidoError';
  }
}

/**
 * Confere extensão e tamanho antes de enviar.
 * @param {File} arquivo
 * @returns {{ extensao: string, tipo: 'pdf' | 'email', contentType: string }}
 */
export function validarArquivoAssinado(arquivo) {
  const extensao = (arquivo.name.split('.').pop() || '').toLowerCase();
  const formato = arquivo.name.includes('.') ? POR_EXTENSAO[extensao] : undefined;
  if (!formato) {
    throw new ArquivoAssinadoInvalidoError('Envie o PDF assinado (.pdf) ou o e-mail do cliente (.eml ou .msg).');
  }
  if (arquivo.size > TAMANHO_MAXIMO) {
    throw new ArquivoAssinadoInvalidoError('O arquivo passa de 25 MB.');
  }
  if (arquivo.size === 0) {
    throw new ArquivoAssinadoInvalidoError('O arquivo está vazio.');
  }
  return { extensao, ...formato };
}

const COLUNAS = 'id, relatorio_id, caminho, nome_original, tipo, tamanho, enviado_por_email, enviado_em';

/**
 * @typedef {{
 *   id: string, relatorioId: string, caminho: string, nomeOriginal: string,
 *   tipo: 'pdf' | 'email', tamanho: number, enviadoPorEmail: string, enviadoEm: Date,
 * }} RdoAssinado
 */

export class SupabaseRdoAssinadoRepository {
  /**
   * @param {import('@supabase/supabase-js').SupabaseClient} client
   * @param {{ bucket?: string, gerarId?: () => string }} [opcoes]
   */
  constructor(client, { bucket = 'rdos-assinados', gerarId = () => crypto.randomUUID() } = {}) {
    this.client = client;
    this.bucket = bucket;
    this.gerarId = gerarId;
  }

  /**
   * Todos os anexos que a pessoa pode ver (o RLS filtra), mais antigos primeiro.
   * @returns {Promise<RdoAssinado[]>}
   */
  async listar() {
    const { data, error } = await this.client
      .from(TABELA_ASSINADOS)
      .select(COLUNAS)
      .order('enviado_em', { ascending: true });
    if (error) throw error;
    return data.map(paraDominio);
  }

  /**
   * @param {string} relatorioId
   * @param {File} arquivo
   * @returns {Promise<RdoAssinado>}
   */
  async enviar(relatorioId, arquivo) {
    const { extensao, tipo, contentType } = validarArquivoAssinado(arquivo);
    const caminho = `${relatorioId}/${this.gerarId()}.${extensao}`;

    const { error: erroUpload } = await this.client.storage
      .from(this.bucket)
      .upload(caminho, arquivo, { contentType, upsert: false });
    if (erroUpload) throw erroUpload;

    const { data, error } = await this.client
      .from(TABELA_ASSINADOS)
      .insert({ relatorio_id: relatorioId, caminho, nome_original: arquivo.name, tipo, tamanho: arquivo.size })
      .select(COLUNAS)
      .single();

    if (error) {
      // Sem a linha ninguém acha o arquivo: não deixa lixo no Storage
      await this.client.storage.from(this.bucket).remove([caminho]);
      throw error;
    }
    return paraDominio(data);
  }

  /**
   * @param {RdoAssinado} anexo
   * @returns {Promise<Blob>}
   */
  async baixar(anexo) {
    const { data, error } = await this.client.storage.from(this.bucket).download(anexo.caminho);
    if (error) throw error;
    return data;
  }

  /** @param {RdoAssinado} anexo */
  async excluir(anexo) {
    // Banco primeiro; `.select()` porque sem permissão o RLS apaga zero linhas sem erro
    const { data, error } = await this.client.from(TABELA_ASSINADOS).delete().eq('id', anexo.id).select('id');
    if (error) throw error;
    if (data.length === 0) throw new Error('Anexo não encontrado ou sem permissão para removê-lo.');

    const { error: erroStorage } = await this.client.storage.from(this.bucket).remove([anexo.caminho]);
    // A linha já saiu: o arquivo que sobrar é só lixo invisível, não vale falhar a ação
    if (erroStorage) console.error('Anexo removido, mas o arquivo ficou no Storage:', erroStorage);
  }
}

/** @returns {RdoAssinado} */
const paraDominio = (linha) => ({
  id: linha.id,
  relatorioId: linha.relatorio_id,
  caminho: linha.caminho,
  nomeOriginal: linha.nome_original,
  tipo: linha.tipo,
  tamanho: Number(linha.tamanho ?? 0),
  enviadoPorEmail: linha.enviado_por_email ?? '',
  enviadoEm: new Date(linha.enviado_em),
});
