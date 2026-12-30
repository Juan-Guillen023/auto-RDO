// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { relatorioRepository } = vi.hoisted(() => ({
  relatorioRepository: { listar: vi.fn(), abrir: vi.fn(), salvar: vi.fn() },
}));
vi.mock('../repositories', () => ({
  relatorioRepository,
  pdfRepository: null,
  rdoAssinadoRepository: null,
  backlogRepository: { listar: vi.fn().mockReturnValue(new Promise(() => {})) },
  colunasBacklogRepository: { listarOcultas: vi.fn().mockResolvedValue([]) },
}));
vi.mock('../services/perfilService', () => ({ carregarPerfil: vi.fn() }));
vi.mock('../services/solicitacoesService', () => ({
  DECISOES: [], listarSolicitacoes: vi.fn().mockResolvedValue([]), decidirSolicitacao: vi.fn(),
}));
vi.mock('../services/safetyAppService', () => ({ LINK_LIGAR: '', safetyAppService: {} }));

import { UsuarioContext } from '../contexts/UsuarioContext';
import { carregarPerfil } from '../services/perfilService';
import { rotas } from './rotas';

const TECNICO = { acesso: 'liberado', admin: false, visualizador: false };
const resumo = (id, cliente, status) => ({
  id, cliente, status, userId: 'eu', autorEmail: '', tecnico: 'João', po: '', task: '',
  dataInicio: '', dataFim: '', atualizadoEm: new Date(),
});

let raiz;
let tela;
let roteador;

const abrir = (...enderecos) => act(async () => {
  roteador = createMemoryRouter(rotas, { initialEntries: enderecos });
  raiz.render(
    <UsuarioContext value={{ id: 'eu', email: 'eu@x.com' }}><RouterProvider router={roteador} /></UsuarioContext>
  );
});
const endereco = () => roteador.state.location.pathname;
const titulo = () => tela.querySelector('h1').textContent;
const campoCliente = () => tela.querySelector('input[placeholder="Nome do cliente..."]');
const clicar = (texto) => act(async () => {
  [...tela.querySelectorAll('a, button')].find((e) => e.textContent.includes(texto)).click();
});
const digitarCliente = (valor) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(campoCliente(), valor);
  campoCliente().dispatchEvent(new Event('input', { bubbles: true }));
});
const voltarNoNavegador = () => act(async () => { await roteador.navigate(-1); });

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  carregarPerfil.mockResolvedValue(TECNICO);
  relatorioRepository.listar.mockResolvedValue([resumo('r1', 'ACME', 'finalizado'), resumo('r2', 'Beta', 'finalizado')]);
  relatorioRepository.abrir.mockResolvedValue({ id: 'r1', status: 'em_andamento', campos: { cliente: 'ACME' }, diasDados: [] });
  relatorioRepository.salvar.mockResolvedValue(undefined);
  tela = document.createElement('div');
  document.body.append(tela);
  raiz = createRoot(tela);
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  tela.remove();
  vi.restoreAllMocks();
});

describe('link de um relatório', () => {
  test('abre direto no relatório para o técnico', async () => {
    await abrir('/relatorios/r1');
    expect(relatorioRepository.abrir).toHaveBeenCalledWith('r1');
    expect(campoCliente().value).toBe('ACME');
  });

  test('mostra só ele para o visualizador, que pode voltar à lista toda', async () => {
    carregarPerfil.mockResolvedValue({ ...TECNICO, visualizador: true });
    await abrir('/relatorios/r1');
    expect(relatorioRepository.abrir).not.toHaveBeenCalled();
    expect(tela.textContent).toContain('ACME');
    expect(tela.textContent).not.toContain('Beta');

    await clicar('Ver todos');
    expect(tela.textContent).toContain('Beta');
  });

  test('avisa o visualizador quando o relatório não está finalizado', async () => {
    carregarPerfil.mockResolvedValue({ ...TECNICO, visualizador: true });
    await abrir('/relatorios/r9');
    expect(tela.textContent).toContain('ainda não foi finalizado');
  });
});

describe('telas de administração', () => {
  test('o admin abre pelo endereço', async () => {
    carregarPerfil.mockResolvedValue({ ...TECNICO, admin: true });
    await abrir('/backlog');
    expect(titulo()).toBe('Backlog');
  });

  test.each(['/backlog', '/solicitacoes', '/safetyapp', '/qualquer'])('%s não abre para o técnico', async (caminho) => {
    await abrir(caminho);
    expect(titulo()).toBe('Página não encontrada');
    await clicar('Ir para o início');
    expect(titulo()).toBe('Meus relatórios');
  });
});

describe('relatório novo', () => {
  test('ganha endereço próprio ao salvar, sem recarregar o formulário', async () => {
    await abrir('/', '/relatorios/novo');
    await digitarCliente('Gama');
    await clicar('Salvar agora');

    const { id } = relatorioRepository.salvar.mock.calls[0][0];
    expect(endereco()).toBe(`/relatorios/${id}`);
    expect(campoCliente().value).toBe('Gama');
    expect(relatorioRepository.abrir).not.toHaveBeenCalled();

    await voltarNoNavegador();
    expect(endereco()).toBe('/');
  });
});

describe('sair com alterações pendentes', () => {
  test('o "voltar" do navegador salva antes', async () => {
    await abrir('/', '/relatorios/novo');
    await digitarCliente('Gama');
    await voltarNoNavegador();

    expect(relatorioRepository.salvar).toHaveBeenCalledTimes(1);
    expect(endereco()).toBe('/');
    expect(titulo()).toBe('Meus relatórios');
  });

  test('se não der para salvar, só sai com a confirmação do usuário', async () => {
    relatorioRepository.salvar.mockRejectedValue(new Error('rede'));
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await abrir('/', '/relatorios/r1');
    await digitarCliente('Outro');

    await clicar('Meus relatórios');
    expect(endereco()).toBe('/relatorios/r1');
    expect(campoCliente().value).toBe('Outro');

    confirmar.mockReturnValue(true);
    await clicar('Meus relatórios');
    expect(endereco()).toBe('/');
  });
});
