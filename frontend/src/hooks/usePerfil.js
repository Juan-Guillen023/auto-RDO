import { useEffect, useState } from 'react';
import { carregarPerfil } from '../services/perfilService';

const CARREGANDO = { estado: 'carregando', acesso: 'liberado', admin: false, visualizador: false };

/**
 * Perfil do usuário logado, consultado uma vez ao entrar no app.
 * @returns {{
 *   estado: 'carregando' | 'pronto' | 'erro',
 *   acesso: 'liberado' | 'pendente' | 'recusado',
 *   admin: boolean,
 *   visualizador: boolean,
 *   tentarNovamente: () => void,
 * }}
 */
export function usePerfil() {
  const [perfil, setPerfil] = useState(CARREGANDO);
  const [tentativa, setTentativa] = useState(0); // incrementar = consultar de novo

  useEffect(() => {
    let cancelado = false;
    carregarPerfil().then(
      (dados) => !cancelado && setPerfil({ estado: 'pronto', ...dados }),
      (err) => {
        console.error('Erro ao consultar o perfil:', err);
        if (!cancelado) setPerfil({ ...CARREGANDO, estado: 'erro' });
      }
    );
    return () => { cancelado = true; };
  }, [tentativa]);

  const tentarNovamente = () => {
    setPerfil(CARREGANDO);
    setTentativa((t) => t + 1);
  };

  return { ...perfil, tentarNovamente };
}
