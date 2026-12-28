// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { backlogRepository, colunasBacklogRepository, relatorioRepository, pdfRepository, rdoAssinadoRepository } = vi.hoisted(() => ({
  colunasBacklogRepository: { listarOcultas: vi.fn().mockResolvedValue([]) },
  backlogRepository: { listar: vi.fn().mockReturnValue(new Promise(() => {})) },
  relatorioRepository: { listar: vi.fn() },
  pdfRepository: { baixar: vi.fn() },
  rdoAssinadoRepository: { listar: vi.fn(), baixar: vi.fn(), enviar: vi.fn(), excluir: vi.fn() },
}));
vi.mock('./repositories', () => ({ backlogRepository, colunasBacklogRepository, relatorioRepository, pdfRepository, rdoAssinadoRepository }));
vi.mock('./services/perfilService', () => ({ carregarPerfil: vi.fn() }));
vi.mock('./services/solicitacoesService', () => ({
  DECISOES: ['tecnico', 'visualizador', 'recusar'],
  listarSolicitacoes: vi.fn(),
  decidirSolicitacao: vi.fn(),
}));
vi.mock('./services/safetyAppService', () => ({
  LINK_LIGAR: '',
  safetyAppService: {
    situacao: vi.fn().mockReturnValue(new Promise(() => {})),
    lerPlanilha: vi.fn().mockReturnValue(new Promise(() => {})),
  },
}));
vi.mock('./services/rdoService', () => ({ baixarBlob: vi.fn() }));

import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { rotas } from './rotas/rotas';
import { UsuarioContext } from './contexts/UsuarioContext';
import { carregarPerfil } from './services/perfilService';
import { listarSolicitacoes, decidirSolicitacao } from './services/solicitacoesService';

const TECNICO = { acesso: 'liberado', admin: false, visualizador: false };
const VISUALIZADOR = { ...TECNICO, visualizador: true };
const ADMIN = { ...TECNICO, admin: true };
import { baixarBlob } from './services/rdoService';

const relatorio = (dados) => ({
  userId: 'tecnico', autorEmail: 't@x.com', tecnico: 'João', po: '', task: '',
  dataInicio: '01/09/2026', dataFim: '03/09/2026', numero: '', so: '', idioma: '', criadoEm: new Date(2026, 8, 1), atualizadoEm: new Date(), ...dados,
});
const FINALIZADO = relatorio({ id: 'r1', cliente: 'ACME', status: 'finalizado' });
const EM_ANDAMENTO = relatorio({ id: 'r2', cliente: 'Beta', status: 'em_andamento' });
const ANEXO = {
  id: 'a1', relatorioId: 'r1', caminho: 'r1/u.pdf', nomeOriginal: 'RDO assinado.pdf',
  tipo: 'pdf', tamanho: 10, enviadoPorEmail: 't@x.com', enviadoEm: new Date(),
};

let raiz;
let tela;
let roteador;

const renderizar = (endereco = '/') => act(async () => {
  roteador = createMemoryRouter(rotas, { initialEntries: [endereco] });
  raiz.render(<UsuarioContext value={{ id: 'eu', email: 'eu@x.com' }}><RouterProvider router={roteador} /></UsuarioContext>);
});
// Botão só com ícone não tem texto: vale o aria-label
const nomeDe = (acao) => acao.textContent || acao.getAttribute('aria-label');
// Ações da tela; a chave "Só assinados" é filtro, não ação
const botoes = () => [...tela.querySelectorAll('a, button:not([role="switch"])')].map(nomeDe);
const clicar = (texto) => act(async () => {
  [...tela.querySelectorAll('a, button')].find((b) => nomeDe(b) === texto).click();
});

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  relatorioRepository.listar.mockResolvedValue([FINALIZADO, EM_ANDAMENTO]);
  rdoAssinadoRepository.listar.mockResolvedValue([]);
  tela = document.createElement('div');
  raiz = createRoot(tela);
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  vi.restoreAllMocks();
});

describe('visualizador', () => {
  beforeEach(() => carregarPerfil.mockResolvedValue(VISUALIZADOR));

  test('vê só os finalizados, e a única ação é baixar o PDF', async () => {
    await renderizar();

    expect(tela.textContent).toContain('ACME');
    expect(tela.textContent).not.toContain('Beta');
    expect(botoes()).toEqual(['PDF']);
  });

  test('baixa o PDF arquivado com o nome padrão', async () => {
    const pdf = new Blob(['%PDF']);
    pdfRepository.baixar.mockResolvedValue(pdf);
    await renderizar();
    await clicar('PDF');

    expect(pdfRepository.baixar).toHaveBeenCalledWith('r1');
    expect(baixarBlob).toHaveBeenCalledWith(pdf, '01 - 03 set 2026 - ACME_PT.pdf');
  });

  test('PDF indisponível mostra o erro e libera o botão', async () => {
    pdfRepository.baixar.mockRejectedValue(new Error('Object not found'));
    await renderizar();
    await clicar('PDF');

    expect(tela.querySelector('[role="alert"]').textContent).toContain('Não foi possível baixar o PDF');
    expect(tela.querySelector('button').disabled).toBe(false);
  });

  test('falha ao listar permite tentar de novo', async () => {
    relatorioRepository.listar.mockRejectedValueOnce(new Error('rede'));
    await renderizar();
    await clicar('Tentar novamente');

    expect(botoes()).toEqual(['PDF']);
  });

  test('baixa o RDO assinado, sem poder enviar nem remover', async () => {
    const blob = new Blob(['%PDF']);
    rdoAssinadoRepository.listar.mockResolvedValue([ANEXO]);
    rdoAssinadoRepository.baixar.mockResolvedValue(blob);
    await renderizar();

    expect(botoes()).toEqual(['PDF', 'RDO assinado.pdf']);
    expect(tela.querySelector('input[type="file"]')).toBeNull();

    await clicar('RDO assinado.pdf');
    expect(rdoAssinadoRepository.baixar).toHaveBeenCalledWith(ANEXO);
    expect(baixarBlob).toHaveBeenCalledWith(blob, 'RDO assinado.pdf');
  });
});

const alternarSoAssinados = () => act(async () => {
  tela.querySelector('[role="switch"]').click();
});

describe('chave "Só assinados"', () => {
  const OUTRO = relatorio({ id: 'r3', cliente: 'Gama', status: 'finalizado' });

  beforeEach(() => {
    relatorioRepository.listar.mockResolvedValue([FINALIZADO, OUTRO, EM_ANDAMENTO]);
    rdoAssinadoRepository.listar.mockResolvedValue([ANEXO]); // só r1 (ACME) assinado
  });

  test('visualizador liga e desliga a chave', async () => {
    carregarPerfil.mockResolvedValue(VISUALIZADOR);
    await renderizar();

    await alternarSoAssinados();
    expect(tela.querySelector('[role="switch"]').getAttribute('aria-checked')).toBe('true');
    expect(tela.textContent).toContain('ACME');
    expect(tela.textContent).not.toContain('Gama');

    await alternarSoAssinados();
    expect(tela.textContent).toContain('ACME');
    expect(tela.textContent).toContain('Gama');
  });

  test('técnico filtra os finalizados pelos assinados', async () => {
    carregarPerfil.mockResolvedValue(TECNICO);
    await renderizar();
    await clicar('Finalizados (2)');

    await alternarSoAssinados();
    expect(botoes()).toContain('Finalizados (1)');
    expect(tela.textContent).toContain('ACME');
    expect(tela.textContent).not.toContain('Gama');
  });
});

describe('RDO assinado na lista do técnico', () => {
  beforeEach(() => {
    carregarPerfil.mockResolvedValue(TECNICO);
  });

  const abrirFinalizados = () => clicar('Finalizados (1)');

  test('botão aparece só nos finalizados, ao lado da lixeira', async () => {
    await renderizar();
    expect(botoes()).not.toContain('Adicionar RDO assinado');

    await abrirFinalizados();
    const acoes = botoes();
    expect(acoes.indexOf('Adicionar RDO assinado')).toBe(acoes.indexOf('Excluir relatório ACME') - 1);
  });

  test('envia o arquivo escolhido e mostra o anexo', async () => {
    rdoAssinadoRepository.enviar.mockResolvedValue(ANEXO);
    await renderizar();
    await abrirFinalizados();
    await clicar('Adicionar RDO assinado');

    const input = tela.querySelector('input[type="file"]');
    const arquivo = new File(['x'], 'RDO assinado.pdf', { type: 'application/pdf' });
    Object.defineProperty(input, 'files', { value: [arquivo] });
    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));

    expect(rdoAssinadoRepository.enviar).toHaveBeenCalledWith('r1', arquivo);
    expect(botoes()).toContain('RDO assinado.pdf');
  });

  test('remove o anexo depois de confirmar', async () => {
    rdoAssinadoRepository.listar.mockResolvedValue([ANEXO]);
    rdoAssinadoRepository.excluir.mockResolvedValue();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderizar();
    await abrirFinalizados();
    await clicar('Remover RDO assinado.pdf');

    expect(rdoAssinadoRepository.excluir).toHaveBeenCalledWith(ANEXO);
    expect(botoes()).not.toContain('RDO assinado.pdf');
  });
});

describe('número do relatório do técnico', () => {
  const MEU = { userId: 'eu', status: 'finalizado', cliente: 'ACME' };

  beforeEach(() => {
    carregarPerfil.mockResolvedValue(TECNICO);
    relatorioRepository.listar.mockResolvedValue([
      relatorio({ ...MEU, id: 'm2', cliente: 'Gama', so: '2251537', idioma: 'EN', criadoEm: new Date(2026, 8, 5) }),
      relatorio({ ...MEU, id: 'm1', criadoEm: new Date(2026, 8, 1) }),
    ]);
  });

  test('entra no nome do PDF baixado da lista', async () => {
    const pdf = new Blob(['%PDF']);
    pdfRepository.baixar.mockResolvedValue(pdf);
    await renderizar();
    await clicar('Finalizados (2)');
    expect(tela.textContent).toContain('02Gama');
    expect(tela.textContent).toContain('01ACME');
    await act(async () => tela.querySelector('[aria-label="Baixar PDF do relatório Gama"]').click());

    expect(baixarBlob).toHaveBeenCalledWith(pdf, '02. 01 - 03 set 2026 - Gama - 2251537_EN.pdf');
  });

  const numeroNoFormulario = () => tela.querySelector('form input').value;

  test('relatório novo já abre com o próximo número', async () => {
    await renderizar();
    await clicar('+ Novo relatório');
    expect(numeroNoFormulario()).toBe('3');
  });

  test('sem conseguir contar, o formulário abre com o número em branco', async () => {
    await renderizar();
    relatorioRepository.listar.mockRejectedValue(new Error('rede'));
    await clicar('+ Novo relatório');
    expect(numeroNoFormulario()).toBe('');
  });
});

test('técnico continua na tela de sempre', async () => {
  carregarPerfil.mockResolvedValue(TECNICO);
  await renderizar();
  expect(botoes()).toContain('+ Novo relatório');
});

test('perfil desconhecido não abre tela nenhuma até a consulta dar certo', async () => {
  carregarPerfil.mockRejectedValueOnce(new Error('rede')).mockResolvedValueOnce(TECNICO);
  await renderizar();
  expect(botoes()).toEqual(['Tentar novamente']);

  await clicar('Tentar novamente');
  expect(botoes()).toContain('+ Novo relatório');
});

describe('aprovação de contas', () => {
  const ID = 'u-novo';
  const PENDENTE = {
    userId: ID, email: 'novo@x.com', status: 'pendente', perfil: null,
    solicitadoEm: new Date('2026-12-21T10:00:00Z'), decididoEm: null, decididoPorEmail: '',
  };

  test('conta pendente vê só o aviso, sem os relatórios', async () => {
    carregarPerfil.mockResolvedValue({ ...TECNICO, acesso: 'pendente' });
    await renderizar();

    expect(tela.textContent).toContain('Conta aguardando aprovação');
    expect(botoes()).toEqual(['Verificar novamente']);
    expect(relatorioRepository.listar).not.toHaveBeenCalled();
  });

  test('conta recusada vê o aviso e nenhuma ação', async () => {
    carregarPerfil.mockResolvedValue({ ...TECNICO, acesso: 'recusado' });
    await renderizar();

    expect(tela.textContent).toContain('Acesso não aprovado');
    expect(botoes()).toEqual([]);
  });

  test('técnico comum não vê a tela de solicitações', async () => {
    carregarPerfil.mockResolvedValue(TECNICO);
    await renderizar();
    expect(botoes()).not.toContain('Solicitações de acesso');
  });

  test('só o admin vê a aba safetyApp', async () => {
    carregarPerfil.mockResolvedValue(TECNICO);
    await renderizar();
    expect(botoes()).not.toContain('safetyApp');
  });

  test('só o admin vê e abre a aba Backlog', async () => {
    carregarPerfil.mockResolvedValue(TECNICO);
    await renderizar();
    expect(botoes()).not.toContain('Backlog');

    await act(async () => raiz.unmount());
    raiz = createRoot(tela);
    carregarPerfil.mockResolvedValue(ADMIN);
    listarSolicitacoes.mockResolvedValue([]);
    await renderizar();
    await clicar('Backlog');
    expect(tela.querySelector('h1').textContent).toBe('Backlog');
  });

  test('admin abre a aba safetyApp e volta', async () => {
    carregarPerfil.mockResolvedValue(ADMIN);
    listarSolicitacoes.mockResolvedValue([]);
    await renderizar();
    await clicar('safetyApp');
    expect(tela.querySelector('h1').textContent).toBe('safetyApp');

    await clicar('Voltar');
    expect(botoes()).toContain('+ Novo relatório');
  });

  test('admin aprova uma solicitação pendente como visualizador', async () => {
    carregarPerfil.mockResolvedValue(ADMIN);
    listarSolicitacoes.mockResolvedValue([PENDENTE]);
    // Depois de decidir, o banco passa a devolver a solicitação aprovada
    decidirSolicitacao.mockImplementationOnce(async () => {
      listarSolicitacoes.mockResolvedValue([{ ...PENDENTE, status: 'aprovada', perfil: 'visualizador', decididoEm: new Date() }]);
    });
    await renderizar();
    await clicar('Solicitações de acesso1');

    expect(tela.textContent).toContain('1 pessoa aguardando aprovação');
    await clicar('Aprovar como visualizador');

    expect(decidirSolicitacao).toHaveBeenCalledWith(ID, 'visualizador');
    expect(tela.textContent).toContain('novo@x.com aprovado como visualizador');
    expect(botoes()).toContain('Mudar decisão');

    // De volta à lista, o selo some porque não há mais pendentes
    await clicar('Voltar');
    expect(botoes()).toContain('Solicitações de acesso');
  });

  test('selo mostra quantas solicitações esperam decisão', async () => {
    carregarPerfil.mockResolvedValue(ADMIN);
    listarSolicitacoes.mockResolvedValue([PENDENTE, { ...PENDENTE, userId: 'u-2', email: 'outro@x.com' }]);
    await renderizar();

    const botao = [...tela.querySelectorAll('a')].find((b) => b.textContent.startsWith('Solicitações'));
    expect(botao.textContent).toBe('Solicitações de acesso2');
    expect(botao.getAttribute('aria-label')).toBe('Solicitações de acesso: 2 solicitações pendentes');
  });

  test('falha ao contar só esconde o selo', async () => {
    carregarPerfil.mockResolvedValue(ADMIN);
    listarSolicitacoes.mockRejectedValue(new Error('rede'));
    await renderizar();
    expect(botoes()).toContain('Solicitações de acesso');
    expect(botoes()).toContain('+ Novo relatório');
  });

  test('recusar pede confirmação antes', async () => {
    carregarPerfil.mockResolvedValue(ADMIN);
    listarSolicitacoes.mockResolvedValue([PENDENTE]);
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await renderizar();
    await clicar('Solicitações de acesso1');
    await clicar('Recusar');

    expect(window.confirm).toHaveBeenCalled();
    expect(decidirSolicitacao).not.toHaveBeenCalled();
  });
});
