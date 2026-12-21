import { describe, expect, test } from 'vitest';
import { combinar, contem, porCampos, porAssinatura, temFiltroAtivo, FILTROS_VAZIOS, deOutrosUsuarios, doAutor, doUsuario, emailsDosAutores, separarPorStatus } from './filtrosRelatorio';

const relatorios = [
  { id: '1', userId: 'eu', autorEmail: 'eu@x.com' },
  { id: '2', userId: 'joao', autorEmail: 'joao@x.com' },
  { id: '3', userId: 'maria', autorEmail: 'maria@x.com' },
  { id: '4', userId: 'joao', autorEmail: 'joao@x.com' },
];

const ids = (lista) => lista.map((r) => r.id);

describe('abas', () => {
  test('"Meus" e "Todos" são disjuntas e juntas cobrem a lista', () => {
    const meus = relatorios.filter(doUsuario('eu'));
    const deOutros = relatorios.filter(deOutrosUsuarios('eu'));

    expect(ids(meus)).toEqual(['1']);
    expect(ids(deOutros)).toEqual(['2', '3', '4']);
    expect(meus.length + deOutros.length).toBe(relatorios.length);
  });
});

describe('doAutor', () => {
  test('filtra pelo e-mail exato', () => {
    expect(ids(relatorios.filter(doAutor('joao@x.com')))).toEqual(['2', '4']);
  });

  test('e-mail vazio não filtra ("Todos os técnicos")', () => {
    expect(relatorios.filter(doAutor(''))).toHaveLength(relatorios.length);
  });
});

test('combinar aplica todos os filtros (E lógico)', () => {
  const filtro = combinar(deOutrosUsuarios('eu'), doAutor('maria@x.com'));
  expect(ids(relatorios.filter(filtro))).toEqual(['3']);
});

describe('separarPorStatus', () => {
  test('separa finalizados dos em andamento, mantendo a ordem', () => {
    const lista = [
      { id: 'a', status: 'finalizado' },
      { id: 'b', status: 'em_andamento' },
      { id: 'c', status: 'finalizado' },
    ];
    const { emAndamento, finalizados } = separarPorStatus(lista);

    expect(ids(emAndamento)).toEqual(['b']);
    expect(ids(finalizados)).toEqual(['a', 'c']);
  });

  test('status ausente ou desconhecido conta como em andamento (nada some)', () => {
    const { emAndamento, finalizados } = separarPorStatus([{ id: 'x' }, { id: 'y', status: 'outro' }]);

    expect(ids(emAndamento)).toEqual(['x', 'y']);
    expect(finalizados).toEqual([]);
  });
});

test('emailsDosAutores: distintos, ordenados e sem vazios', () => {
  const comVazio = [...relatorios, { id: '5', userId: 'x', autorEmail: '' }];
  expect(emailsDosAutores(comVazio)).toEqual(['eu@x.com', 'joao@x.com', 'maria@x.com']);
});

describe('contem', () => {
  const lista = [
    { id: 'a', cliente: 'Petrobras', tecnico: 'José Silva', po: '4500123', task: '42' },
    { id: 'b', cliente: 'Vale', tecnico: 'Maria', po: '4500999', task: '420' },
    { id: 'c', cliente: null, tecnico: undefined, po: '', task: '7' },
  ];

  test('acha parte do texto, sem diferenciar maiúsculas nem acentos', () => {
    expect(ids(lista.filter(contem('tecnico', 'jose')))).toEqual(['a']);
    expect(ids(lista.filter(contem('cliente', ' PETRO ')))).toEqual(['a']);
    expect(ids(lista.filter(contem('task', '42')))).toEqual(['a', 'b']);
  });

  test('termo vazio não filtra; campo vazio não quebra', () => {
    expect(lista.filter(contem('po', '  '))).toHaveLength(lista.length);
    expect(ids(lista.filter(contem('cliente', 'vale')))).toEqual(['b']);
  });

  test('combina vários campos com E lógico', () => {
    const filtro = combinar(contem('po', '4500'), contem('task', '420'));
    expect(ids(lista.filter(filtro))).toEqual(['b']);
  });
});

describe('porCampos', () => {
  const lista = [
    { id: 'a', cliente: 'Petrobras', tecnico: 'José', po: '4500123', task: '42' },
    { id: 'b', cliente: 'Vale', tecnico: 'Maria', po: '4500999', task: '420' },
  ];

  test('só os campos preenchidos filtram', () => {
    expect(ids(lista.filter(porCampos({ task: '', po: '4500', cliente: '', tecnico: 'mar' })))).toEqual(['b']);
    expect(lista.filter(porCampos({ task: '', po: '', cliente: '', tecnico: '' }))).toHaveLength(2);
  });
});

describe('porAssinatura', () => {
  const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const assinados = new Set(['b']);

  test('separa assinados dos não assinados', () => {
    expect(ids(lista.filter(porAssinatura('assinado', assinados)))).toEqual(['b']);
    expect(ids(lista.filter(porAssinatura('nao_assinado', assinados)))).toEqual(['a', 'c']);
  });

  test('vazio não filtra', () => {
    expect(lista.filter(porAssinatura('', assinados))).toHaveLength(3);
  });

  test('porCampos ignora o campo de assinatura', () => {
    expect(lista.filter(porCampos({ ...FILTROS_VAZIOS, assinatura: 'assinado' }))).toHaveLength(3);
  });

  test('assinatura escolhida conta como filtro ativo', () => {
    expect(temFiltroAtivo(FILTROS_VAZIOS)).toBe(false);
    expect(temFiltroAtivo({ ...FILTROS_VAZIOS, assinatura: 'nao_assinado' })).toBe(true);
  });
});
