import { expect, test } from 'vitest';
import { COLUNAS_DA_VISAO_PARCIAL } from '../constants/backlog';
import { consolidarPorSo } from './consolidarPorSo';

const consolidar = (linhas) => consolidarPorSo(linhas, COLUNAS_DA_VISAO_PARCIAL);

test('uma linha por SO: soma só o valor', () => {
  const visita = { cliente: 'ACME', diarias: 5, qtd_tecnicos: 2, mob: 1 };
  const linhas = consolidar([
    { id: 1, so: '100', valor_usd: 1000, ...visita },
    { id: 2, so: '200', valor_usd: 50, ...visita },
    { id: 3, so: '100', valor_usd: 500.5, ...visita },
  ]);
  expect(linhas).toHaveLength(2);
  expect(linhas[0]).toMatchObject({ id: 1, so: '100', valor_usd: 1500.5, ...visita, divergencias: {} });
});

test('o que falta em uma linha vem da outra, sem contar como diferença', () => {
  const [linha] = consolidar([{ id: 1, so: '100', docs_url: null }, { id: 2, so: '100', docs_url: 'https://x' }]);
  expect(linha).toMatchObject({ docs_url: 'https://x', valor_usd: null, divergencias: {} });
});

test('valores diferentes na mesma SO ficam registrados', () => {
  const [linha] = consolidar([{ id: 1, so: '100', diarias: 5 }, { id: 2, so: '100', diarias: 4 }, { id: 3, so: '100', diarias: 5 }]);
  expect(linha.diarias).toBe(5);
  expect(linha.divergencias).toEqual({ diarias: [5, 4] });
});
