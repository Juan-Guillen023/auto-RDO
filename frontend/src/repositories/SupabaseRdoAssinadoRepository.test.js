import { describe, expect, test } from 'vitest';
import {
  SupabaseRdoAssinadoRepository,
  ArquivoAssinadoInvalidoError,
  validarArquivoAssinado,
} from './SupabaseRdoAssinadoRepository';

/** Supabase falso: Storage em memória e uma "tabela" rdos_assinados. */
function criarSupabaseFalso({ falharInsert = false, semPermissaoDelete = false } = {}) {
  const arquivos = new Map();
  const linhas = [];
  let proximoId = 1;

  const storage = {
    from: (bucket) => ({
      upload: async (caminho, blob, opcoes) => {
        arquivos.set(`${bucket}/${caminho}`, { blob, opcoes });
        return { error: null };
      },
      download: async (caminho) => {
        const arquivo = arquivos.get(`${bucket}/${caminho}`);
        return arquivo ? { data: arquivo.blob, error: null } : { data: null, error: new Error('Object not found') };
      },
      remove: async (caminhos) => {
        caminhos.forEach((c) => arquivos.delete(`${bucket}/${c}`));
        return { error: null };
      },
    }),
  };

  const from = () => ({
    select: () => ({
      order: async () => ({ data: [...linhas], error: null }),
    }),
    insert: (valores) => ({
      select: () => ({
        single: async () => {
          if (falharInsert) return { data: null, error: new Error('violates row-level security policy') };
          const linha = { id: `a${proximoId++}`, enviado_por_email: 'eu@x.com', enviado_em: '2026-12-21T10:00:00Z', ...valores };
          linhas.push(linha);
          return { data: linha, error: null };
        },
      }),
    }),
    delete: () => ({
      eq: (_coluna, id) => ({
        select: async () => {
          if (semPermissaoDelete) return { data: [], error: null };
          const i = linhas.findIndex((l) => l.id === id);
          return { data: i >= 0 ? linhas.splice(i, 1) : [], error: null };
        },
      }),
    }),
  });

  return { client: { storage, from }, arquivos, linhas };
}

const arquivo = (nome, conteudo = 'x', type = '') => new File([conteudo], nome, { type });
const novoRepo = (client) => new SupabaseRdoAssinadoRepository(client, { gerarId: () => 'uuid1' });

describe('validarArquivoAssinado', () => {
  test.each([
    ['rdo.PDF', 'pdf', 'application/pdf'],
    ['aceite.eml', 'email', 'message/rfc822'],
    ['aceite.msg', 'email', 'application/vnd.ms-outlook'],
  ])('%s é aceito como %s', (nome, tipo, contentType) => {
    expect(validarArquivoAssinado(arquivo(nome))).toMatchObject({ tipo, contentType });
  });

  test.each(['foto.jpg', 'pdf', 'rdo.docx'])('%s é recusado', (nome) => {
    expect(() => validarArquivoAssinado(arquivo(nome))).toThrow(ArquivoAssinadoInvalidoError);
  });

  test('arquivo vazio é recusado', () => {
    expect(() => validarArquivoAssinado(arquivo('rdo.pdf', ''))).toThrow('vazio');
  });
});

describe('SupabaseRdoAssinadoRepository', () => {
  test('envia para <relatorio>/<uuid>.<ext> com o content-type da extensão e registra na tabela', async () => {
    const { client, arquivos, linhas } = criarSupabaseFalso();
    // O navegador costuma mandar .msg como octet-stream
    const anexo = await novoRepo(client).enviar('r1', arquivo('Aceite cliente.msg', 'x', 'application/octet-stream'));

    expect(arquivos.get('rdos-assinados/r1/uuid1.msg').opcoes).toMatchObject({
      contentType: 'application/vnd.ms-outlook', upsert: false,
    });
    expect(linhas[0]).toMatchObject({ relatorio_id: 'r1', caminho: 'r1/uuid1.msg', nome_original: 'Aceite cliente.msg', tipo: 'email' });
    expect(anexo).toMatchObject({ relatorioId: 'r1', nomeOriginal: 'Aceite cliente.msg', tipo: 'email', enviadoPorEmail: 'eu@x.com' });
    expect(anexo.enviadoEm).toBeInstanceOf(Date);
  });

  test('extensão inválida não chega ao Storage', async () => {
    const { client, arquivos } = criarSupabaseFalso();
    await expect(novoRepo(client).enviar('r1', arquivo('foto.png'))).rejects.toThrow(ArquivoAssinadoInvalidoError);
    expect(arquivos.size).toBe(0);
  });

  test('se o banco recusar o registro, o arquivo enviado é apagado', async () => {
    const { client, arquivos } = criarSupabaseFalso({ falharInsert: true });
    await expect(novoRepo(client).enviar('r1', arquivo('rdo.pdf'))).rejects.toThrow('row-level security');
    expect(arquivos.size).toBe(0);
  });

  test('lista, baixa e remove', async () => {
    const { client, arquivos } = criarSupabaseFalso();
    const repo = novoRepo(client);
    await repo.enviar('r1', arquivo('rdo.pdf', 'assinado'));

    const [anexo] = await repo.listar();
    expect(await (await repo.baixar(anexo)).text()).toBe('assinado');

    await repo.excluir(anexo);
    expect(await repo.listar()).toEqual([]);
    expect(arquivos.size).toBe(0);
  });

  test('remover sem permissão (zero linhas) é erro e mantém o arquivo', async () => {
    const { client, arquivos } = criarSupabaseFalso({ semPermissaoDelete: true });
    const repo = novoRepo(client);
    const anexo = await repo.enviar('r1', arquivo('rdo.pdf'));

    await expect(repo.excluir(anexo)).rejects.toThrow('sem permissão');
    expect(arquivos.size).toBe(1);
  });
});
