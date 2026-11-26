import { describe, it, expect } from 'vitest';
import { parseCsv, lerItens, resumir, conferirItens, itensParaCsv, CSV_EXEMPLO } from './comissionamento';

const linha = (id, tag, sistema, status = 'Pending', descricao = '') => ({ id, tag, sistema, descricao, status, data: '' });

describe('parseCsv', () => {
  it('lida com aspas, vírgulas dentro de campos, CRLF e BOM', () => {
    const linhas = parseCsv('\uFEFFa,b\r\n"x, y","diz ""oi"""\r\n\r\n');
    expect(linhas).toEqual([['a', 'b'], ['x, y', 'diz "oi"']]);
  });

  it('acusa aspas não fechadas', () => {
    expect(() => parseCsv('a,"b')).toThrow(/Aspas/);
  });
});

describe('lerItens', () => {
  it('lê o exemplo do template', () => {
    const itens = lerItens(CSV_EXEMPLO);
    expect(itens).toHaveLength(12);
    expect(itens[0]).toMatchObject({ tag: 'TE-1001', sistema: 'Allocation', status: 'Completed', data: '2026-11-01' });
  });

  it('normaliza status em português', () => {
    const itens = lerItens('Tag,System,Description,Status,Completion Date\nA,S,d,Concluído,\nB,S,d,pendente,');
    expect(itens.map((x) => x.status)).toEqual(['Completed', 'Pending']);
  });

  it('rejeita cabeçalho errado, status inválido e tag duplicada', () => {
    expect(() => lerItens('Tag,Sys\nA,B')).toThrow(/Cabeçalho/);
    expect(() => lerItens('Tag,System,Description,Status,Completion Date\nA,S,d,Talvez,')).toThrow(/Linha 2/);
    expect(() => lerItens('Tag,System,Description,Status,Completion Date\nA,S,d,Pending,\na,S,d,Pending,')).toThrow(/duplicada/);
  });
});

describe('conferirItens', () => {
  it('ignora linhas vazias e aponta problemas por linha', () => {
    const { validos, problemas } = conferirItens([
      linha('1', 'A', 'S'),
      linha('2', '', ''),
      linha('3', 'B', ''),
      linha('4', ' a ', 'S'),
    ]);
    expect(validos).toEqual([]);
    expect(problemas).toEqual({ 1: 'Tag repetida.', 3: 'Informe o sistema.', 4: 'Tag repetida.' });
  });
});

describe('itensParaCsv', () => {
  it('ida e volta pelo CSV preserva os dados, inclusive vírgulas', () => {
    const itens = [{ ...linha('1', 'A', 'S, norte', 'Completed', 'diz "oi"'), data: '2026-11-25' }];
    expect(lerItens(itensParaCsv(itens))).toEqual([
      { tag: 'A', sistema: 'S, norte', descricao: 'diz "oi"', status: 'Completed', data: '2026-11-25' },
    ]);
  });
});

describe('resumir', () => {
  it('calcula totais gerais e por sistema', () => {
    const r = resumir(lerItens(CSV_EXEMPLO));
    expect(r).toMatchObject({ total: 12, concluidos: 5, restantes: 7 });
    expect(r.percentual).toBeCloseTo(41.67, 1);
    expect(r.sistemas.map((s) => [s.sistema, s.concluidos, s.total])).toEqual([
      ['Allocation', 3, 4],
      ['Custody Transfer', 2, 4],
      ['Fiscal', 0, 4],
    ]);
  });
});

describe('linhasDoCsv', () => {
  it('cria ids e converte datas DD/MM/AAAA', async () => {
    const { linhasDoCsv } = await import('./comissionamento');
    const [l] = linhasDoCsv('Tag,System,Description,Status,Completion Date\nA,S,d,Completed,5/11/2026');
    expect(l.id).toBeTruthy();
    expect(l.data).toBe('2026-11-05');
  });
});
