import { expect, test } from 'vitest';
import { SupabaseBacklogRepository } from './SupabaseBacklogRepository';

/** Tabela em memória; `semPermissao` imita o RLS: afeta zero linhas, sem erro. */
function criarSupabaseFalso({ quantas = 3, semPermissao = false } = {}) {
  let linhas = Array.from({ length: quantas }, (_, i) => ({ id: i + 1, so: String(i + 1), status: 'Agendar' }));
  const consultas = [];
  const afetar = (teste, mudar) => {
    const alvo = semPermissao ? [] : linhas.filter(teste);
    mudar(alvo);
    return { select: async () => ({ data: alvo.map(({ id }) => ({ id })), error: null }) };
  };
  const from = () => ({
    select: () => ({
      order: () => ({
        range: async (de, ate) => {
          consultas.push([de, ate]);
          return { data: linhas.slice(de, ate + 1), error: null };
        },
      }),
    }),
    insert: (valores) => ({
      select: () => ({
        single: async () => {
          const linha = { id: linhas.length + 1, ...valores };
          linhas.push(linha);
          return { data: linha, error: null };
        },
      }),
    }),
    update: (mudancas) => ({
      eq: (_c, id) => afetar((l) => l.id === id, (alvo) => alvo.forEach((l) => Object.assign(l, mudancas))),
    }),
    delete: () => ({
      in: (_c, ids) => afetar((l) => ids.includes(l.id), (alvo) => { linhas = linhas.filter((l) => !alvo.includes(l)); }),
    }),
  });
  return { client: { from }, consultas };
}

test.each([[3, 2], [5, 3]])('lista %i linhas de 2 em 2, sem perder nenhuma', async (quantas, paginas) => {
  const { client, consultas } = criarSupabaseFalso({ quantas });
  const linhas = await new SupabaseBacklogRepository(client, { linhasPorPagina: 2 }).listar();
  expect(linhas).toHaveLength(quantas);
  expect(consultas).toHaveLength(paginas);
});

test('adiciona, altera e exclui', async () => {
  const repo = new SupabaseBacklogRepository(criarSupabaseFalso().client);
  expect(await repo.adicionar({ so: '9' })).toMatchObject({ id: 4, so: '9' });
  await repo.alterar(1, { status: 'Executado' });
  expect(await repo.excluir([2, 3])).toEqual([2, 3]);
  expect(await repo.listar()).toMatchObject([{ id: 1, status: 'Executado' }, { id: 4 }]);
});

test('alterar zero linhas (removida ou sem permissão) é erro', async () => {
  const repo = new SupabaseBacklogRepository(criarSupabaseFalso({ semPermissao: true }).client);
  await expect(repo.alterar(1, { status: 'X' })).rejects.toThrow('sem permissão');
  expect(await repo.excluir([1])).toEqual([]);
});
