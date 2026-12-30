import { expect, test } from 'vitest';
import { COLUNAS, horasTotais } from '../constants/backlog';
import { filtrarLinhas, opcoesDoFiltro, ordenarLinhas } from './filtrosBacklog';

const LINHAS = [
  { id: 1, so: '100', cliente: 'ACME', cidade: 'MACAÉ', valor_usd: 900, status: 'Agendar' },
  { id: 2, so: '200', cliente: 'Beta', cidade: null, valor_usd: 1000, status: 'Executado' },
  { id: 3, so: '300', cliente: 'ACME', cidade: 'BETIM', valor_usd: null, status: 'Planejado' },
];
const SEM_FILTRO = { filtros: {}, busca: '' };
const ids = (linhas) => linhas.map(({ id }) => id);
const coluna = (chave) => COLUNAS.find((c) => c.chave === chave);

test('filtros de colunas diferentes se somam, e o vazio também é um valor', () => {
  const filtros = { cliente: new Set(['ACME']), status: new Set(['Agendar', 'Executado']) };
  expect(ids(filtrarLinhas(LINHAS, COLUNAS, { filtros, busca: '' }))).toEqual([1]);
  expect(ids(filtrarLinhas(LINHAS, COLUNAS, { filtros: { cidade: new Set(['']) }, busca: '' }))).toEqual([2]);
});

test('a busca olha todas as colunas, sem acento nem maiúscula', () => {
  expect(ids(filtrarLinhas(LINHAS, COLUNAS, { filtros: {}, busca: 'macae' }))).toEqual([1]);
  expect(ids(filtrarLinhas(LINHAS, COLUNAS, { filtros: {}, busca: '1.000,00' }))).toEqual([2]);
});

test('ordena pelo valor, não pelo texto, com os vazios sempre no fim', () => {
  expect(ids(ordenarLinhas(LINHAS, COLUNAS, { chave: 'valor_usd', direcao: 'asc' }))).toEqual([1, 2, 3]);
  expect(ids(ordenarLinhas(LINHAS, COLUNAS, { chave: 'valor_usd', direcao: 'desc' }))).toEqual([2, 1, 3]);
  expect(ordenarLinhas(LINHAS, COLUNAS, null)).toBe(LINHAS);
});

test('o menu oferece os valores que restam dos outros filtros, contados', () => {
  expect(opcoesDoFiltro(LINHAS, COLUNAS, SEM_FILTRO, coluna('cliente')))
    .toEqual([{ texto: 'ACME', quantidade: 2 }, { texto: 'Beta', quantidade: 1 }]);

  const filtros = { cliente: new Set(['Beta']), status: new Set(['Agendar']) };
  expect(opcoesDoFiltro(LINHAS, COLUNAS, { filtros, busca: '' }, coluna('cliente')))
    .toEqual([{ texto: 'ACME', quantidade: 1 }]);
});

test('horas totais: embarcado conta 12 h por diária, os demais 8 h', () => {
  const visita = { diarias: 5, mob: 1, qtd_tecnicos: 2 };
  expect(horasTotais({ ...visita, categoria: 'EB' })).toBe(152);
  expect(horasTotais({ ...visita, categoria: 'AE' })).toBe(112);
  expect(horasTotais({ categoria: null, diarias: null, mob: 0, qtd_tecnicos: null })).toBe(0);
});
