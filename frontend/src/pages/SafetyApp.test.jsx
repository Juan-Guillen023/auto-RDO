// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('../services/supabaseClient', () => ({ supabase: {} }));

import SafetyApp from './SafetyApp';
import { AgenteDesligadoError } from '../services/safetyAppService';
import { ErroApi } from '../services/apiClient';

const PENDENTE = {
  linha: 2, valores: { Job: '989261', Data: '2026-11-28' }, status: 'Pendente', mensagem: '', processadoEm: '',
};
const planilhaCom = (...jobs) => ({
  campos: [{ nome: 'Job', tipo: 'texto' }, { nome: 'Data', tipo: 'data' }],
  jobs,
  padroes: [{ nome: 'contato_emergencia', valor: 'Fulano' }],
});
const PARADO = { execucao: 0, estado: 'parado', pausa: null, linhas: [], total: 0 };
const ASSINATURA = {
  execucao: 1, estado: 'aguardando', pausa: { numero: 7, tipo: 'assinatura_final', texto: 'PAUSA...' }, linhas: ['Job 989261'], total: 1,
};

let raiz;
let tela;
let servico;

const renderizar = () => act(async () => raiz.render(<SafetyApp servico={servico} onVoltar={() => {}} />));
const avancar = (ms) => act(async () => vi.advanceTimersByTimeAsync(ms));
const botao = (texto) => [...tela.querySelectorAll('button')].find((b) => b.textContent === texto);
const preencher = (rotulo, valor) => act(async () => {
  const { htmlFor } = [...tela.querySelectorAll('label')].find((l) => l.textContent.startsWith(rotulo));
  const input = [...tela.querySelectorAll('input')].find((i) => i.id === htmlFor);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, valor);
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
const clicar = (texto) => act(async () => botao(texto).click());

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  servico = {
    situacao: vi.fn().mockResolvedValue(PARADO),
    lerPlanilha: vi.fn().mockResolvedValue(planilhaCom(PENDENTE)),
    adicionarJob: vi.fn().mockResolvedValue({ ok: true }),
    editarJob: vi.fn().mockResolvedValue({ ok: true }),
    excluirJob: vi.fn().mockResolvedValue({ ok: true }),
    salvarPadroes: vi.fn().mockResolvedValue({ ok: true }),
    iniciar: vi.fn().mockResolvedValue({ ok: true }),
    continuar: vi.fn().mockResolvedValue({ ok: true }),
    parar: vi.fn().mockResolvedValue({ ok: true }),
  };
  tela = document.createElement('div');
  document.body.append(tela); // submit só dispara com o formulário no documento
  raiz = createRoot(tela);
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  tela.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('bot desligado oferece ligar e conecta sozinho depois', async () => {
  servico.situacao.mockRejectedValueOnce(new AgenteDesligadoError());
  await renderizar();
  expect(tela.querySelector('a').getAttribute('href')).toBe('safetyapp://ligar');
  expect(tela.textContent).toContain('instalar_safetyapp.bat');

  await avancar(3000);
  expect(botao('▶ Rodar bot').disabled).toBe(false);
});

test('recusa do agente aparece na tela', async () => {
  servico.situacao.mockRejectedValue(new ErroApi(403, 'Apenas administradores podem usar o safetyApp.'));
  await renderizar();
  expect(tela.querySelector('[role="alert"]').textContent).toContain('Apenas administradores');
});

test('sem job pendente não dá para rodar', async () => {
  servico.lerPlanilha.mockResolvedValue(planilhaCom({ ...PENDENTE, status: 'Preenchido' }));
  await renderizar();
  expect(botao('▶ Rodar bot').disabled).toBe(true);
});

test('roda, mostra o log e continua a pausa que está na tela', async () => {
  await renderizar();
  await clicar('▶ Rodar bot');
  expect(servico.iniciar).toHaveBeenCalledOnce();

  servico.situacao.mockResolvedValue(ASSINATURA);
  await avancar(1000);
  expect(tela.querySelector('pre').textContent).toBe('Job 989261');

  await clicar('Já revisei, assinei e enviei todas');
  expect(servico.continuar).toHaveBeenCalledWith(7);
});

test('nova execução descarta o log da anterior', async () => {
  servico.situacao.mockResolvedValueOnce({ ...PARADO, execucao: 1, estado: 'concluido', linhas: ['antiga'], total: 1 });
  servico.situacao.mockResolvedValueOnce({ ...PARADO, execucao: 2, estado: 'executando', linhas: [], total: 1 });
  servico.situacao.mockResolvedValue({ ...PARADO, execucao: 2, estado: 'executando', linhas: ['nova'], total: 1 });
  await renderizar();
  await act(async () => vi.advanceTimersByTimeAsync(1001));

  expect(servico.situacao.mock.calls.map(([desde]) => desde)).toEqual([0, 1, 0]);
  expect(tela.querySelector('pre').textContent).toBe('nova');
});

test('parar pede confirmação', async () => {
  servico.situacao.mockResolvedValue(ASSINATURA);
  const confirmar = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  await renderizar();
  await clicar('Parar bot');
  expect(servico.parar).not.toHaveBeenCalled();
  await clicar('Parar bot');
  expect(confirmar).toHaveBeenCalledTimes(2);
  expect(servico.parar).toHaveBeenCalledOnce();
});

test('cadastra uma job pelo formulário', async () => {
  await renderizar();
  await clicar('+ Nova job');
  await preencher('Número da job', '1028033');
  await preencher('Data', '2026-12-23');
  servico.lerPlanilha.mockResolvedValue(planilhaCom(PENDENTE, { ...PENDENTE, linha: 3, valores: { Job: '1028033', Data: '2026-12-23' } }));
  await clicar('Adicionar job');

  expect(servico.adicionarJob).toHaveBeenCalledWith({ Job: '1028033', Data: '2026-12-23' });
  expect(tela.textContent).toContain('Jobs (2 pendentes)');
  expect(tela.textContent).toContain('23/12/2026');
  expect(botao('Adicionar job')).toBeUndefined();
});

test('erro ao salvar mantém o formulário preenchido', async () => {
  servico.editarJob.mockRejectedValue(new ErroApi(503, 'Não consegui gravar.'));
  await renderizar();
  await clicar('Editar');
  await clicar('Salvar e deixar pendente');

  expect(servico.editarJob).toHaveBeenCalledWith(PENDENTE, PENDENTE.valores);
  expect(tela.querySelector('[role="alert"]').textContent).toBe('Não consegui gravar.');
  expect(tela.querySelector('input').value).toBe('989261');
});

test('exclui a job depois de confirmar', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await renderizar();
  await clicar('Excluir');
  expect(servico.excluirJob).toHaveBeenCalledWith(PENDENTE);
});

test('salva os dados que se repetem', async () => {
  await renderizar();
  await preencher('Contato de emergência', 'Beltrano');
  await clicar('Salvar dados');
  expect(servico.salvarPadroes).toHaveBeenCalledWith({ contato_emergencia: 'Beltrano' });
});

test('com o bot rodando não dá para mexer nas jobs', async () => {
  servico.situacao.mockResolvedValue(ASSINATURA);
  await renderizar();
  expect(botao('+ Nova job')).toBeUndefined();
  expect(botao('Editar')).toBeUndefined();
  expect(botao('Salvar dados')).toBeUndefined();
});
