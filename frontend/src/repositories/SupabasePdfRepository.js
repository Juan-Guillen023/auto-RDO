/**
 * Arquivo dos PDFs de relatórios finalizados, no Storage do Supabase
 * (bucket privado `pdfs`, um arquivo `<relatorio_id>.pdf` por relatório).
 *
 * Quem pode ler ou gravar é decidido pelo banco (migração 006): o mesmo
 * acesso que a pessoa tem ao relatório. Este código não sabe quem é admin.
 */
export class SupabasePdfRepository {
  /**
   * @param {import('@supabase/supabase-js').SupabaseClient} client
   * @param {{ bucket?: string }} [opcoes]
   */
  constructor(client, { bucket = 'pdfs' } = {}) {
    this.client = client;
    this.bucket = bucket;
  }

  /**
   * Grava (ou sobrescreve) o PDF do relatório.
   * @param {string} relatorioId
   * @param {Blob} pdf
   */
  async salvar(relatorioId, pdf) {
    const { error } = await this.client.storage
      .from(this.bucket)
      // cacheControl 0: depois de refinalizar, o download não pode vir do cache com o PDF antigo
      .upload(caminhoDo(relatorioId), pdf, { contentType: 'application/pdf', upsert: true, cacheControl: '0' });

    if (error) throw error;
  }

  /**
   * @param {string} relatorioId
   * @returns {Promise<Blob>}
   */
  async baixar(relatorioId) {
    const { data, error } = await this.client.storage.from(this.bucket).download(caminhoDo(relatorioId));
    if (error) throw error;
    return data;
  }
}

const caminhoDo = (relatorioId) => `${relatorioId}.pdf`;
