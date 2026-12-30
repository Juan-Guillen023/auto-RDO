import { useCallback, useEffect, useState } from 'react';

/**
 * @typedef {import('../constants/backlog').LinhaBacklog} LinhaBacklog
 */

const trocarCelula = (linhas, id, chave, trocar) => (
  linhas.map((linha) => (linha.id === id ? { ...linha, [chave]: trocar(linha[chave]) } : linha))
);

/**
 * Linhas do backlog e as alterações, gravadas uma a uma no banco.
 * @param {import('../repositories/SupabaseBacklogRepository').SupabaseBacklogRepository} repositorio
 */
export function useBacklog(repositorio) {
  const [carga, setCarga] = useState({ estado: 'carregando', linhas: [] });
  const [versao, setVersao] = useState(0); // incrementar = buscar de novo
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let cancelado = false;
    repositorio.listar().then(
      (linhas) => !cancelado && setCarga({ estado: 'pronto', linhas }),
      (err) => {
        console.error('Erro ao carregar o backlog:', err);
        if (!cancelado) setCarga({ estado: 'erro', linhas: [] });
      }
    );
    return () => { cancelado = true; };
  }, [repositorio, versao]);

  const mudarLinhas = useCallback((mudar) => {
    setCarga((atual) => ({ ...atual, linhas: mudar(atual.linhas) }));
  }, []);

  /** Mostra o valor novo na hora e volta atrás se o banco recusar. */
  const alterarCelula = useCallback(async (linha, chave, valor) => {
    const anterior = linha[chave];
    setErro(null);
    mudarLinhas((linhas) => trocarCelula(linhas, linha.id, chave, () => valor));
    try {
      await repositorio.alterar(linha.id, { [chave]: valor });
    } catch (err) {
      console.error('Erro ao alterar o backlog:', err);
      // Só desfaz se a célula não foi editada de novo enquanto isso
      mudarLinhas((linhas) => trocarCelula(linhas, linha.id, chave, (atual) => (atual === valor ? anterior : atual)));
      setErro(`Não foi possível salvar a alteração na SO ${linha.so}. O valor anterior foi mantido.`);
    }
  }, [repositorio, mudarLinhas]);

  const enviar = async (acao, mensagemDeErro) => {
    setEnviando(true);
    setErro(null);
    try {
      return await acao();
    } catch (err) {
      console.error(mensagemDeErro, err);
      setErro(mensagemDeErro);
      return null;
    } finally {
      setEnviando(false);
    }
  };

  /**
   * @param {Omit<LinhaBacklog, 'id'>[]} valores
   * @returns {Promise<LinhaBacklog[] | null>} null se não gravou nenhuma
   */
  const adicionar = (valores) => enviar(async () => {
    const novas = await repositorio.adicionar(valores);
    mudarLinhas((linhas) => [...linhas, ...novas]);
    return novas;
  }, `Não foi possível adicionar ${valores.length === 1 ? 'a linha' : 'as linhas'}. Tente novamente.`);

  /** @param {number[]} ids @returns {Promise<number[] | null>} null se não removeu */
  const excluir = (ids) => enviar(async () => {
    const removidas = await repositorio.excluir(ids);
    const fora = new Set(removidas);
    mudarLinhas((linhas) => linhas.filter(({ id }) => !fora.has(id)));
    return removidas;
  }, 'Não foi possível remover as linhas. Tente novamente.');

  const recarregar = () => {
    setErro(null);
    setCarga({ estado: 'carregando', linhas: [] });
    setVersao((v) => v + 1);
  };

  return { ...carga, erro, enviando, alterarCelula, adicionar, excluir, recarregar };
}
