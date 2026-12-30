import { COLUNAS_EDITAVEIS } from '../constants/backlog';

export const TABELA_BACKLOG = 'backlog';

// O PostgREST devolve no máximo 1000 linhas por consulta
const LINHAS_POR_PAGINA = 1000;
const COLUNAS_DO_BANCO = ['id', ...COLUNAS_EDITAVEIS.map(({ chave }) => chave)].join(', ');

/**
 * Backlog de serviços. Quem pode ver e alterar é decidido pelo banco (migração
 * 010); este código não sabe quem é admin.
 *
 * @typedef {import('../constants/backlog').LinhaBacklog} LinhaBacklog
 */
export class SupabaseBacklogRepository {
  /**
   * @param {import('@supabase/supabase-js').SupabaseClient} client
   * @param {{ linhasPorPagina?: number }} [opcoes]
   */
  constructor(client, { linhasPorPagina = LINHAS_POR_PAGINA } = {}) {
    this.client = client;
    this.linhasPorPagina = linhasPorPagina;
  }

  /** @returns {Promise<LinhaBacklog[]>} na ordem em que foram cadastradas */
  async listar() {
    const linhas = [];
    let pagina;
    do {
      const { data, error } = await this.client
        .from(TABELA_BACKLOG)
        .select(COLUNAS_DO_BANCO)
        .order('id', { ascending: true })
        .range(linhas.length, linhas.length + this.linhasPorPagina - 1);
      if (error) throw error;
      pagina = data;
      linhas.push(...pagina);
    } while (pagina.length === this.linhasPorPagina);
    return linhas;
  }

  /**
   * Grava todas em um só comando: ou entram todas, ou nenhuma.
   * @param {Omit<LinhaBacklog, 'id'>[]} linhas
   * @returns {Promise<LinhaBacklog[]>} na ordem em que foram cadastradas
   */
  async adicionar(linhas) {
    const { data, error } = await this.client.from(TABELA_BACKLOG).insert(linhas).select(COLUNAS_DO_BANCO);
    if (error) throw error;
    return data.sort((a, b) => a.id - b.id);
  }

  /**
   * Envia só o que mudou: duas pessoas podem editar células diferentes da
   * mesma linha sem uma desfazer a outra.
   * @param {number} id
   * @param {Partial<LinhaBacklog>} mudancas
   */
  async alterar(id, mudancas) {
    // `.select()` porque linha já removida, ou sem permissão, altera zero linhas sem erro
    const { data, error } = await this.client.from(TABELA_BACKLOG).update(mudancas).eq('id', id).select('id');
    if (error) throw error;
    if (data.length === 0) throw new Error('Linha não encontrada ou sem permissão para alterá-la.');
  }

  /**
   * @param {number[]} ids
   * @returns {Promise<number[]>} as que foram mesmo removidas
   */
  async excluir(ids) {
    const { data, error } = await this.client.from(TABELA_BACKLOG).delete().in('id', ids).select('id');
    if (error) throw error;
    return data.map(({ id }) => id);
  }
}
