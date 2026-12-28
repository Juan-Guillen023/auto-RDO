import { describe, expect, test } from 'vitest';
import { nomeDoArquivo } from './nomesDeArquivo';

const RDO = {
  numero: '1', cliente: 'Usina São Francisco', so: '2251537', idioma: 'EN',
  dataInicio: '15/06/2026', dataFim: '19/06/2026',
};

describe('nome do RDO', () => {
  test('segue o padrão número, período, cliente, SO e idioma', () => {
    expect(nomeDoArquivo('rdo', RDO)).toBe('01. 15 - 19 jun 2026 - Usina São Francisco - 2251537_EN.pdf');
  });

  test.each([
    ['01/06/2026', '01/06/2026', '01 jun 2026'],
    ['29/06/2026', '03/07/2026', '29 jun - 03 jul 2026'],
    ['28/12/2026', '02/01/2027', '28 dez 2026 - 02 jan 2027'],
    ['15/06/2025', '19/06/2026', '15 jun 2025 - 19 jun 2026'],
  ])('período de %s a %s', (dataInicio, dataFim, periodo) => {
    expect(nomeDoArquivo('rdo', { ...RDO, dataInicio, dataFim }))
      .toBe(`01. ${periodo} - Usina São Francisco - 2251537_EN.pdf`);
  });

  test('PDF de um dia usa a data do dia, não o período do cabeçalho', () => {
    expect(nomeDoArquivo('rdo', { ...RDO, numero: '10', dias: [{ data: '16/06/2026' }] }))
      .toBe('10. 16 jun 2026 - Usina São Francisco - 2251537_EN.pdf');
  });

  test('relatório antigo, sem número, SO e idioma, não deixa separadores sobrando', () => {
    expect(nomeDoArquivo('rdo', { ...RDO, numero: '', so: '', idioma: '' }))
      .toBe('15 - 19 jun 2026 - Usina São Francisco_PT.pdf');
  });

  test('troca caracteres que o Windows não aceita', () => {
    expect(nomeDoArquivo('rdo', { ...RDO, cliente: 'Petrobras S/A' }))
      .toBe('01. 15 - 19 jun 2026 - Petrobras S-A - 2251537_EN.pdf');
  });
});

describe('nome do Timesheet', () => {
  const TIMESHEET = { cliente: 'ACME Ltda', dataInicio: '01/09/2026', dataFim: '03/09/2026' };

  test('período: usa início e fim', () => {
    expect(nomeDoArquivo('timesheet', TIMESHEET)).toBe('Timesheet_ACME_Ltda_01-09-2026_a_03-09-2026.pdf');
  });

  test('um dia: usa a data do dia', () => {
    expect(nomeDoArquivo('timesheet', { ...TIMESHEET, dias: [{ data: '02/09/2026' }] }))
      .toBe('Timesheet_ACME_Ltda_02-09-2026.pdf');
  });
});
