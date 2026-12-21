import { describe, expect, test, vi, beforeEach } from 'vitest';

vi.mock('./rdoService', () => ({
  gerarRdoPdf: vi.fn(),
  gerarEmailRdo: vi.fn(),
  gerarTimesheetPdf: vi.fn(),
  baixarBlob: vi.fn(),
}));

import { gerarRdoPdf } from './rdoService';
import { criarGeradorArquivamento, nomeDoArquivo } from './geradores';

const PDF = new Blob(['%PDF'], { type: 'application/pdf' });

describe('criarGeradorArquivamento', () => {
  let pdfRepository;

  beforeEach(() => {
    vi.mocked(gerarRdoPdf).mockReset().mockResolvedValue(PDF);
    pdfRepository = { salvar: vi.fn().mockResolvedValue(undefined) };
  });

  test('salva o relatório, gera o PDF consolidado e o arquiva com o id do relatório', async () => {
    const ordem = [];
    const salvarRelatorio = vi.fn(async () => { ordem.push('relatorio'); return true; });
    pdfRepository.salvar.mockImplementation(async () => { ordem.push('pdf'); });

    const gerador = criarGeradorArquivamento({ relatorioId: 'r1', pdfRepository, salvarRelatorio });
    await expect(gerador.executar({ cliente: 'ACME', dias: [] })).resolves.toBe(true);

    expect(gerarRdoPdf).toHaveBeenCalledWith({ cliente: 'ACME', dias: [], tipoLayout: 'residencial' });
    expect(pdfRepository.salvar).toHaveBeenCalledWith('r1', PDF);
    expect(ordem).toEqual(['relatorio', 'pdf']);
  });

  test('se o relatório não salvar, não gera nem arquiva o PDF', async () => {
    const gerador = criarGeradorArquivamento({
      relatorioId: 'r1',
      pdfRepository,
      salvarRelatorio: async () => false,
    });

    await expect(gerador.executar({ dias: [] })).rejects.toThrow();
    expect(gerarRdoPdf).not.toHaveBeenCalled();
    expect(pdfRepository.salvar).not.toHaveBeenCalled();
  });

  test('falha no upload propaga o erro (o relatório não deve virar finalizado)', async () => {
    pdfRepository.salvar.mockRejectedValue(new Error('sem permissão'));
    const gerador = criarGeradorArquivamento({ relatorioId: 'r1', pdfRepository, salvarRelatorio: async () => true });

    await expect(gerador.executar({ dias: [] })).rejects.toThrow('sem permissão');
  });
});

describe('nomeDoArquivo', () => {
  const periodo = { cliente: 'ACME Ltda', dataInicio: '01/09/2026', dataFim: '03/09/2026' };

  test('período: usa início e fim', () => {
    const dias = [{ data: '01/09/2026' }, { data: '02/09/2026' }];
    expect(nomeDoArquivo('RDO', { ...periodo, dias })).toBe('RDO_ACME_Ltda_01-09-2026_a_03-09-2026.pdf');
  });

  test('um dia: usa a data do dia, não o período do cabeçalho', () => {
    const dias = [{ data: '02/09/2026' }];
    expect(nomeDoArquivo('RDO', { ...periodo, dias })).toBe('RDO_ACME_Ltda_02-09-2026.pdf');
  });

  test('sem dias (PDF arquivado): usa o período', () => {
    expect(nomeDoArquivo('RDO', periodo)).toBe('RDO_ACME_Ltda_01-09-2026_a_03-09-2026.pdf');
  });
});
