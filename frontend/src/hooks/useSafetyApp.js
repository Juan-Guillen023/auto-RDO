import { useEffect, useRef, useState } from 'react';
import { AgenteDesligadoError } from '../services/safetyAppService';
import { mensagemDe, useComando } from './useComando';

const INTERVALO_MS = 1000;
const INTERVALO_DESLIGADO_MS = 3000;
const MAX_LINHAS = 2000;

const INICIAL = { conexao: 'conectando', estado: 'parado', pausa: null, linhas: [], erro: null };

/**
 * Acompanha o bot enquanto a tela está aberta. Fechar a tela não para o bot:
 * ao voltar, o log da execução é buscado de novo desde o começo.
 * @param {ReturnType<typeof import('../services/safetyAppService').criarSafetyAppService>} servico
 */
export function useSafetyApp(servico) {
  const [situacao, setSituacao] = useState(INICIAL);
  const { enviando, erro: erroComando, executar } = useComando();
  const lido = useRef({ execucao: 0, total: 0 }); // até onde o log já foi recebido

  useEffect(() => {
    let cancelado = false;
    let timer;

    async function consultar() {
      let intervalo = INTERVALO_MS;
      try {
        const nova = await servico.situacao(lido.current.total);
        if (cancelado) return;
        // Outra execução: descarta o log antigo e busca o novo desde o começo
        const recomecou = nova.execucao !== lido.current.execucao;
        const perdeuLinhas = recomecou && lido.current.total > 0;
        lido.current = { execucao: nova.execucao, total: perdeuLinhas ? 0 : nova.total };
        if (perdeuLinhas) intervalo = 0;
        setSituacao((atual) => ({
          conexao: 'pronta',
          estado: nova.estado,
          pausa: nova.pausa,
          linhas: perdeuLinhas ? [] : [...atual.linhas, ...nova.linhas].slice(-MAX_LINHAS),
          erro: null,
        }));
      } catch (err) {
        if (cancelado) return;
        const desligado = err instanceof AgenteDesligadoError;
        if (desligado) lido.current = { execucao: 0, total: 0 }; // pode voltar como outro processo
        intervalo = INTERVALO_DESLIGADO_MS;
        setSituacao((atual) => (desligado
          ? { ...INICIAL, conexao: 'desligada' }
          : { ...atual, conexao: 'recusada', erro: mensagemDe(err) }));
      }
      timer = setTimeout(consultar, intervalo);
    }

    lido.current = { execucao: 0, total: 0 };
    consultar();
    return () => { cancelado = true; clearTimeout(timer); };
  }, [servico]);

  const numeroPausa = situacao.pausa?.numero;

  const iniciar = () => executar(async () => {
    await servico.iniciar();
    setSituacao((atual) => ({ ...atual, estado: 'executando' }));
  });
  const continuar = () => executar(async () => {
    await servico.continuar(numeroPausa);
    setSituacao((atual) => (atual.pausa?.numero === numeroPausa
      ? { ...atual, estado: 'executando', pausa: null }
      : atual));
  });
  const parar = () => executar(servico.parar);

  return { ...situacao, enviando, erroComando, iniciar, continuar, parar };
}
