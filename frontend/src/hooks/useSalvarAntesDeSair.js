import { useCallback, useEffect } from 'react';
import { useBlocker } from 'react-router';

/**
 * Segura qualquer saída da tela (botão da página, "voltar" do navegador, link)
 * até salvar o que falta. Se não der para salvar, quem decide é o usuário.
 * @param {{ temAlteracoes: boolean, salvar: () => Promise<boolean>, enderecoProprio: string }} params
 *   `enderecoProprio`: ir para ele não é sair (é o relatório novo ganhando a URL dele)
 * @returns {boolean} true enquanto a saída está sendo tratada
 */
export function useSalvarAntesDeSair({ temAlteracoes, salvar, enderecoProprio }) {
  const saida = useBlocker(useCallback(
    ({ nextLocation }) => temAlteracoes && nextLocation.pathname !== enderecoProprio,
    [temAlteracoes, enderecoProprio]
  ));
  const { state: estado, proceed: sair, reset: ficar } = saida;

  useEffect(() => {
    if (estado !== 'blocked') return undefined;
    let cancelado = false;
    salvar().then((salvou) => {
      if (cancelado) return;
      const podeSair = salvou || window.confirm(
        'Não foi possível salvar as últimas alterações. Sair mesmo assim e perdê-las?'
      );
      if (podeSair) sair();
      else ficar();
    });
    return () => { cancelado = true; };
  }, [estado, sair, ficar, salvar]);

  return estado !== 'unblocked';
}
