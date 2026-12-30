import { expect, test } from 'vitest';
import { ColagemInvalidaError, lerColagem } from './colagemBacklog';
import { ehErroDePlanilha, separarCelulas } from './planilhaColada';

const campos = (texto) => lerColagem(texto).linhas.map((linha) => linha.campos);

test('separa células, inclusive as que têm aspas, tabulação e quebra de linha', () => {
  expect(separarCelulas('a\t"b\n""c""\td"\r\n\t\r\n"sem fim\t e \r\n')).toEqual([
    ['a', 'b\n"c"\td'],
    ['"sem fim', 'e'],
  ]);
  expect(separarCelulas('')).toEqual([]);
});

test.each([['#N/D', true], ['#VALOR!', true], ['#NOME?', true], ['####', true], ['#12', false], ['PO #A1', false]])(
  '"%s" é erro de planilha: %s', (texto, esperado) => expect(ehErroDePlanilha(texto)).toBe(esperado)
);

test('sem títulos, vale a ordem da planilha', () => {
  expect(campos('1/1.1\t1\tACME\tSANTOS\tANA\t$ 9.017,49\t28/07/2025\t5:1\t45')).toEqual([{
    indice: '1/1.1', so: '1', cliente: 'ACME', cidade: 'SANTOS', vendedor: 'ANA', valor_usd: '9017,49',
    po_recebido_em: '2025-07-28', proposta: '5:1', po_contrato: '45',
  }]);
});

test('com títulos, vale a ordem deles; os desconhecidos são ignorados', () => {
  const lida = lerColagem('Verificação\tSold to\tSO\tDiárias\nOK\tACME\t1\t2');
  expect(lida.ignoradas).toEqual(['Verificação']);
  expect(lida.linhas[0].campos).toEqual({ cliente: 'ACME', so: '1', diarias: '2' });
});

test('célula que não serve fica vazia, com aviso', () => {
  const [linha] = lerColagem('SO\tVALOR USD\tPO DATE\n1\tabc\t31/02/2026').linhas;
  expect(linha.campos).toEqual({ so: '1', valor_usd: '', po_recebido_em: '' });
  expect(Object.keys(linha.avisos)).toEqual(['valor_usd', 'po_recebido_em']);
});

test.each([
  ['texto solto', 'Não encontrei células'],
  ['', 'Não encontrei células'],
  ['INDEX\tSO', 'Só veio a linha de títulos'],
  ['OK\t1/1\t1\tACME\tSANTOS\tANA\t1\t28/07/2025\t5\t45', 'Vieram 10 colunas'],
])('recusa "%s"', (texto, mensagem) => {
  expect(() => lerColagem(texto)).toThrow(ColagemInvalidaError);
  expect(() => lerColagem(texto)).toThrow(mensagem);
});
