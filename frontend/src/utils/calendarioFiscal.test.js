import { expect, test } from 'vitest';
import { calendarioFiscal } from './calendarioFiscal';

// Valores conferidos com a aba "Dados" da planilha
test.each([
  ['2023-10-01', 'FY-24', 'Q1', 'P01', 'W39'],
  ['2023-12-30', 'FY-24', 'Q1', 'P03', 'W52'],
  ['2024-01-01', 'FY-24', 'Q2', 'P04', 'W52'], // ainda na semana do ano anterior
  ['2024-01-06', 'FY-24', 'Q2', 'P04', 'W1'],
  ['2024-04-01', 'FY-24', 'Q3', 'P07', 'W13'],
  ['2025-09-30', 'FY-25', 'Q4', 'P12', 'W39'],
  ['2025-10-01', 'FY-26', 'Q1', 'P01', 'W39'],
])('%s é %s %s %s %s', (data, fy, q, p, w) => {
  expect(calendarioFiscal(data)).toEqual({ fy, q, p, w });
});

test.each([null, '', '2026-02-31'])('sem data válida (%s) não há período', (data) => {
  expect(calendarioFiscal(data)).toBeNull();
});
