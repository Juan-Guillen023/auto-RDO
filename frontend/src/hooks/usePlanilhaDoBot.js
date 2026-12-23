import { useCallback, useEffect, useState } from 'react';
import { mensagemDe, useComando } from './useComando';

const VAZIA = { campos: [], jobs: [], padroes: [] };

/**
 * Jobs e dados fixos do bot. Toda alteração é seguida de uma nova leitura.
 * @param {ReturnType<typeof import('../services/safetyAppService').criarSafetyAppService>} servico
 * @param {boolean} ligado - só lê com o programa local no ar
 * @param {string} momento - muda quando o bot pode ter gravado resultados
 */
export function usePlanilhaDoBot(servico, ligado, momento) {
  const [carga, setCarga] = useState({ estado: 'carregando', dados: VAZIA, erro: null });
  const { enviando, erro, executar } = useComando();

  const recarregar = useCallback(() => servico.lerPlanilha().then(
    (dados) => setCarga({ estado: 'pronta', dados, erro: null }),
    (err) => setCarga((atual) => ({ ...atual, estado: 'erro', erro: mensagemDe(err) }))
  ), [servico]);

  useEffect(() => {
    if (ligado) recarregar();
  }, [ligado, momento, recarregar]);

  const alterar = async (acao) => {
    const deuCerto = await executar(acao);
    await recarregar();
    return deuCerto;
  };

  return {
    ...carga.dados,
    estado: carga.estado,
    erroLeitura: carga.erro,
    erroAlteracao: erro,
    enviando,
    recarregar,
    /** @param {import('../services/safetyAppService').Job | null} job - null = job nova */
    salvarJob: (job, valores) => alterar(() => (job ? servico.editarJob(job, valores) : servico.adicionarJob(valores))),
    excluirJob: (job) => alterar(() => servico.excluirJob(job)),
    salvarPadroes: (valores) => alterar(() => servico.salvarPadroes(valores)),
  };
}
