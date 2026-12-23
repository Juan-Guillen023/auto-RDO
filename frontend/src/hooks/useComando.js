import { useCallback, useState } from 'react';

export const mensagemDe = (err) => err.message || 'Algo deu errado. Tente novamente.';

/** Executa ações uma por vez, guardando o "enviando" e a mensagem de erro. */
export function useComando() {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);

  /** @param {() => Promise<unknown>} acao @returns {Promise<boolean>} se deu certo */
  const executar = useCallback(async (acao) => {
    setEnviando(true);
    setErro(null);
    try {
      await acao();
      return true;
    } catch (err) {
      setErro(mensagemDe(err));
      return false;
    } finally {
      setEnviando(false);
    }
  }, []);

  return { enviando, erro, executar };
}
