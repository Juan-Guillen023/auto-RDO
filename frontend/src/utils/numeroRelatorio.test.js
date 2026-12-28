import { describe, expect, test } from 'vitest';
import { numeroDoRelatorio } from './numeroRelatorio';

const resumo = (id, dia, dados) => ({ id, userId: 'joao', numero: '', criadoEm: new Date(2026, 5, dia), ...dados });

describe('numeroDoRelatorio', () => {
  // Fora de ordem e misturado com outro técnico, como o admin recebe
  const LISTA = [resumo('c', 20), resumo('x', 1, { userId: 'maria' }), resumo('a', 5), resumo('b', 10)];

  test('conta só os relatórios do dono, na ordem de criação', () => {
    expect(numeroDoRelatorio(LISTA, { id: 'c', userId: 'joao' })).toBe('3');
    expect(numeroDoRelatorio(LISTA, { id: 'x', userId: 'maria' })).toBe('1');
  });

  test('relatório novo recebe o próximo número', () => {
    expect(numeroDoRelatorio(LISTA, { id: 'novo', userId: 'joao' })).toBe('4');
    expect(numeroDoRelatorio([], { id: 'novo', userId: 'joao' })).toBe('1');
  });

  test('número guardado prevalece, e o próximo segue o maior deles', () => {
    const comExcluidos = [resumo('a', 5, { numero: '1' }), resumo('e', 10, { numero: '9' })];
    expect(numeroDoRelatorio(comExcluidos, { id: 'e', userId: 'joao' })).toBe('9');
    expect(numeroDoRelatorio(comExcluidos, { id: 'novo', userId: 'joao' })).toBe('10');
  });
});
