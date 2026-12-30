import { describe, expect, test } from 'vitest';
import { TIPOS, ValorInvalidoError } from './tiposDeColuna';

describe('números', () => {
  test.each([
    ['1.234,56', 1234.56],
    ['1234,5', 1234.5],
    ['1234.56', 1234.56],
    ['1.234', 1234],
    ['1.234.567,8', 1234567.8],
    ['US$ 920,44', 920.44],
    ['-10', -10],
    ['0', 0],
    [' ', null],
  ])('"%s" vira %s', (digitado, valor) => {
    expect(TIPOS.moeda.interpretar(digitado)).toBe(valor);
  });

  test.each(['abc', '1,2,3', '12x', '1.2.3'])('"%s" é recusado', (digitado) => {
    expect(() => TIPOS.numero.interpretar(digitado)).toThrow(ValorInvalidoError);
  });

  test('o que o campo mostra volta a ser o mesmo valor', () => {
    expect(TIPOS.moeda.formatar(1234.5)).toBe('1.234,50');
    expect(TIPOS.moeda.interpretar(TIPOS.moeda.paraCampo(1234.5))).toBe(1234.5);
  });
});

describe('datas', () => {
  test('aparecem em DD/MM/AAAA e são gravadas em AAAA-MM-DD', () => {
    expect(TIPOS.data.formatar('2026-12-01')).toBe('01/12/2026');
    expect(TIPOS.data.interpretar('2026-12-01')).toBe('2026-12-01');
    expect(TIPOS.data.interpretar('')).toBeNull();
  });

  test.each([
    ['28/07/2025', '2025-07-28'], ['3/9/26', '2026-09-03'], ['2026-09-03', '2026-09-03'], ['', null],
  ])('"%s" colado da planilha vira %s', (texto, valor) => {
    expect(TIPOS.data.interpretarColado(texto)).toBe(valor);
  });

  test.each(['31/02/2026', '13/2026', 'amanhã'])('"%s" colado é recusado', (texto) => {
    expect(() => TIPOS.data.interpretarColado(texto)).toThrow(ValorInvalidoError);
  });

  test('ano pela metade é recusado', () => {
    expect(() => TIPOS.data.interpretar('0026-12-01')).toThrow(ValorInvalidoError);
  });
});

test('texto em branco vira vazio', () => {
  expect(TIPOS.texto.interpretar('  ')).toBeNull();
  expect(TIPOS.texto.interpretar(' ACME ')).toBe('ACME');
});
