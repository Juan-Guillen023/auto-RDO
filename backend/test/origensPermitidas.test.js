const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { lerOrigensPermitidas } = require('../config/origensPermitidas');

describe('lerOrigensPermitidas', () => {
  test('separa por vírgula e ignora espaços e entradas vazias', () => {
    assert.deepEqual(
      lerOrigensPermitidas(' http://localhost:5173 , ,https://auto-rdo.vercel.app '),
      ['http://localhost:5173', 'https://auto-rdo.vercel.app']
    );
  });

  test('normaliza para o formato do cabeçalho Origin (sem barra, sem caminho, minúsculas)', () => {
    assert.deepEqual(
      lerOrigensPermitidas('https://Auto-RDO.vercel.app/,https://auto-rdo.vercel.app/login'),
      ['https://auto-rdo.vercel.app']
    );
  });

  test('entrada que não é URL impede a subida', () => {
    assert.throws(() => lerOrigensPermitidas('auto-rdo.vercel.app'), /Origem inválida/);
  });

  test('lista vazia impede a subida', () => {
    assert.throws(() => lerOrigensPermitidas(' , '), /nenhuma origem/);
  });
});
