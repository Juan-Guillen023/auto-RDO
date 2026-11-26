import { describe, expect, test } from 'vitest';
import { SupabasePdfRepository } from './SupabasePdfRepository';

/** Storage falso em memória: só `upload` (com upsert) e `download`. */
function criarSupabaseFalso() {
  const arquivos = new Map();
  const storage = {
    from: (bucket) => ({
      upload: async (caminho, blob, opcoes) => {
        if (arquivos.has(`${bucket}/${caminho}`) && !opcoes.upsert) {
          return { error: new Error('Arquivo já existe') };
        }
        arquivos.set(`${bucket}/${caminho}`, { blob, opcoes });
        return { error: null };
      },
      download: async (caminho) => {
        const arquivo = arquivos.get(`${bucket}/${caminho}`);
        return arquivo ? { data: arquivo.blob, error: null } : { data: null, error: new Error('Object not found') };
      },
    }),
  };
  return { client: { storage }, arquivos };
}

const pdf = (conteudo) => new Blob([conteudo], { type: 'application/pdf' });

describe('SupabasePdfRepository', () => {
  test('salva no bucket pdfs como <id>.pdf', async () => {
    const { client, arquivos } = criarSupabaseFalso();
    await new SupabasePdfRepository(client).salvar('r1', pdf('v1'));

    const salvo = arquivos.get('pdfs/r1.pdf');
    expect(salvo.opcoes.contentType).toBe('application/pdf');
  });

  test('finalizar de novo sobrescreve o PDF anterior', async () => {
    const { client } = criarSupabaseFalso();
    const repo = new SupabasePdfRepository(client);

    await repo.salvar('r1', pdf('v1'));
    await repo.salvar('r1', pdf('v2'));

    expect(await (await repo.baixar('r1')).text()).toBe('v2');
  });

  test('baixar sem PDF arquivado lança erro', async () => {
    const { client } = criarSupabaseFalso();
    await expect(new SupabasePdfRepository(client).baixar('inexistente')).rejects.toThrow('Object not found');
  });
});
