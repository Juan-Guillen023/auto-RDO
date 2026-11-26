import { supabase } from '../services/supabaseClient';
import { MODO_OFFLINE, USUARIO_LOCAL } from '../config/modo';
import { SupabaseRelatorioRepository } from './SupabaseRelatorioRepository';
import { IndexedDbRelatorioRepository } from './IndexedDbRelatorioRepository';
import { SupabasePdfRepository } from './SupabasePdfRepository';

/**
 * Raiz de composição: o ÚNICO lugar do app que sabe qual implementação de
 * RelatorioRepository está em uso. Para trocar de armazenamento (ex: IndexedDB
 * offline, API própria), só esta linha muda.
 *
 * @type {import('./RelatorioRepository').RelatorioRepository | null}
 */
export const relatorioRepository = MODO_OFFLINE
  ? new IndexedDbRelatorioRepository({ usuario: USUARIO_LOCAL })
  : supabase ? new SupabaseRelatorioRepository(supabase) : null;

/**
 * Arquivo dos PDFs finalizados. Só existe online por enquanto: com `null`,
 * as telas simplesmente não arquivam nem mostram o botão de download.
 *
 * @type {import('./SupabasePdfRepository').SupabasePdfRepository | null}
 */
export const pdfRepository = !MODO_OFFLINE && supabase ? new SupabasePdfRepository(supabase) : null;
