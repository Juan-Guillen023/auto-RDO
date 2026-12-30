import { expect, test } from 'vitest';
import { SupabaseColunasBacklogRepository } from './SupabaseColunasBacklogRepository';

function criarSupabaseFalso({ erroAoListar = null } = {}) {
  const chaves = new Set();
  const from = () => ({
    select: async () => (erroAoListar
      ? { data: null, error: erroAoListar }
      : { data: Array.from(chaves, (chave) => ({ chave })), error: null }),
    upsert: async ({ chave }) => { chaves.add(chave); return { error: null }; },
    delete: () => ({ eq: async (_c, chave) => { chaves.delete(chave); return { error: null }; } }),
  });
  return { from };
}

test('oculta e restaura colunas', async () => {
  const repo = new SupabaseColunasBacklogRepository(criarSupabaseFalso());
  await repo.ocultar('fy');
  await repo.ocultar('w');
  await repo.restaurar('fy');
  expect(await repo.listarOcultas()).toEqual(['w']);
});

test('banco sem a migração 011 mostra todas as colunas; outro erro sobe', async () => {
  const listarCom = (erroAoListar) => (
    new SupabaseColunasBacklogRepository(criarSupabaseFalso({ erroAoListar })).listarOcultas()
  );
  expect(await listarCom({ code: 'PGRST205' })).toEqual([]);
  await expect(listarCom({ code: '500' })).rejects.toMatchObject({ code: '500' });
});
