import { expect, test } from 'vitest';
import { agruparPorArea } from './totaisBacklog';

test('áreas conhecidas aparecem mesmo vazias, depois as novas e as linhas sem área', () => {
  const grupos = agruparPorArea([
    { id: 1, area: null }, { id: 2, area: 'NOVA' }, { id: 3, area: 'NÍVEL' }, { id: 4, area: 'NÍVEL' },
  ]);
  expect(grupos.map(({ area, linhas }) => [area, linhas.length])).toEqual([
    ['ANALITICA', 0], ['CORROSÃO', 0], ['INSTRUMENTAÇÃO', 0], ['MEDIÇÃO', 0], ['NÍVEL', 2], ['NOVA', 1], ['', 1],
  ]);
});

test('sem linhas soltas não há grupo sem área', () => {
  expect(agruparPorArea([]).map(({ area }) => area)).not.toContain('');
});
