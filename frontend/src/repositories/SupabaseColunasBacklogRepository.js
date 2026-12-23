export const TABELA_COLUNAS_OCULTAS = 'backlog_colunas_ocultas';

// Banco ainda sem a migração 011 (códigos do PostgREST e do Postgres)
const TABELA_INEXISTENTE = ['PGRST205', '42P01'];

/** Colunas que os administradores tiraram da aba Backlog. Os dados delas continuam no banco. */
export class SupabaseColunasBacklogRepository {
  /** @param {import('@supabase/supabase-js').SupabaseClient} client */
  constructor(client) {
    this.client = client;
  }

  /** @returns {Promise<string[]>} chaves das colunas ocultas */
  async listarOcultas() {
    const { data, error } = await this.client.from(TABELA_COLUNAS_OCULTAS).select('chave');
    if (TABELA_INEXISTENTE.includes(error?.code)) return [];
    if (error) throw error;
    return data.map(({ chave }) => chave);
  }

  /** @param {string} chave */
  async ocultar(chave) {
    // upsert: outro admin pode ter tirado a mesma coluna
    const { error } = await this.client.from(TABELA_COLUNAS_OCULTAS).upsert({ chave });
    if (error) throw error;
  }

  /** @param {string} chave */
  async restaurar(chave) {
    const { error } = await this.client.from(TABELA_COLUNAS_OCULTAS).delete().eq('chave', chave);
    if (error) throw error;
  }
}
