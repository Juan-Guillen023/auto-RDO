// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('../services/supabaseClient', () => ({ supabase: {} }));

import SafetyApp from './SafetyApp';
import { AgenteDesligadoError } from '../services/safetyAppService';
import { ErroApi } from '../services/apiClient';

const PENDENTE = { job: '989261', status: 'Pendente', mensagem: '', processadoEm: '' };
const PARADO = { execucao: 0, estado: 'parado', pausa: null, linhas: [], total: 0 };
const ASSINATURA = {
  execucao: 1, estado: 'aguardando', pausa: { numero: 7, tipo: 'assinatura', texto: 'PAUSA...' }, linhas: ['Job 989261'], total: 1,
};

let raiz;
let tela;
let servico;

const renderizar = () => act(async () => raiz.render(<SafetyApp servico={servico} onVoltar={() => {}} />));
const avancar = (ms) => act(async () => vi.advanceTimersByTimeAsync(ms));
const botao = (texto) => [...tela.querySelectorAll('button')].find((b) => b.textContent === texto);
const clicar = (texto) => act(async () => botao(texto).click());

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  servico = {
    situacao: vi.fn().mockResolvedValue(PARADO),
    listarJobs: vi.fn().mockResolvedValue([PENDENTE]),
    iniciar: vi.fn().mockResolvedValue({ ok: true }),
    continuar: vi.fn().mockResolvedValue({ ok: true }),
    parar: vi.fn().mockResolvedValue({ ok: true }),
  };
  tela = document.createElement('div');
  raiz = createRoot(tela);
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('bot desligado explica como ligar e conecta sozinho depois', async () => {
  servico.situacao.mockRejectedValueOnce(new AgenteDesligadoError());
  await renderizar();
  expect(tela.textContent).toContain('iniciar_safetyapp.bat');

  await avancar(3000);
  expect(botao('▶ Rodar bot').disabled).toBe(false);
});

test('recusa do agente aparece na tela', async () => {
  servico.situacao.mockRejectedValue(new ErroApi(403, 'Apenas administradores podem usar o safetyApp.'));
  await renderizar();
  expect(tela.querySelector('[role="alert"]').textContent).toContain('Apenas administradores');
});

test('sem job pendente não dá para rodar', async () => {
  servico.listarJobs.mockResolvedValue([{ ...PENDENTE, status: 'Preenchido' }]);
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

  await clicar('Já revisei, assinei e enviei');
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
