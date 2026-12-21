import { beforeEach, describe, expect, test, vi } from 'vitest';

const { rpc, modo } = vi.hoisted(() => ({ rpc: vi.fn(), modo: { MODO_OFFLINE: false } }));
vi.mock('./supabaseClient', () => ({ supabase: { rpc } }));
vi.mock('../config/modo', () => ({ get MODO_OFFLINE() { return modo.MODO_OFFLINE; } }));

import { carregarPerfil } from './perfilService';

beforeEach(() => {
  rpc.mockReset();
  modo.MODO_OFFLINE = false;
});

describe('carregarPerfil', () => {
  test('devolve o perfil que o banco calculou', async () => {
    rpc.mockResolvedValue({ data: { acesso: 'pendente', admin: false, visualizador: false }, error: null });
    expect(await carregarPerfil()).toEqual({ acesso: 'pendente', admin: false, visualizador: false });
    expect(rpc).toHaveBeenCalledWith('meu_perfil');
  });

  test('falha na consulta lança erro, em vez de assumir um perfil', async () => {
    rpc.mockResolvedValue({ data: null, error: new Error('sem conexão') });
    await expect(carregarPerfil()).rejects.toThrow('sem conexão');
  });

  test('banco sem a migração 009 continua funcionando como antes', async () => {
    rpc.mockImplementation(async (funcao) => (funcao === 'meu_perfil'
      ? { data: null, error: { code: 'PGRST202', message: 'not found' } }
      : { data: true, error: null }));
    expect(await carregarPerfil()).toEqual({ acesso: 'liberado', admin: false, visualizador: true });
    expect(rpc).toHaveBeenCalledWith('eh_visualizador');
  });

  test('offline é sempre liberado e não consulta o banco', async () => {
    modo.MODO_OFFLINE = true;
    expect(await carregarPerfil()).toEqual({ acesso: 'liberado', admin: false, visualizador: false });
    expect(rpc).not.toHaveBeenCalled();
  });
});
