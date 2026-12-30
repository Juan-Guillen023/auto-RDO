import { useEffect, useMemo, useState } from 'react';
import { COLUNAS } from '../constants/backlog';

/**
 * Quais colunas do backlog aparecem. Tirar uma coluna vale para todos os
 * administradores, e ela pode voltar com os dados que tinha.
 * @param {import('../repositories/SupabaseColunasBacklogRepository').SupabaseColunasBacklogRepository} repositorio
 */
export function useColunasBacklog(repositorio) {
  const [carregando, setCarregando] = useState(true);
  const [chavesOcultas, setChavesOcultas] = useState(() => new Set());
  const [erro, setErro] = useState(null);

  useEffect(() => {
    let cancelado = false;
    repositorio.listarOcultas().then(
      (chaves) => !cancelado && setChavesOcultas(new Set(chaves)),
      // Falha aqui não impede de usar o backlog: aparecem todas as colunas
      (err) => console.error('Erro ao carregar as colunas do backlog:', err)
    ).finally(() => !cancelado && setCarregando(false));
    return () => { cancelado = true; };
  }, [repositorio]);

  const marcar = (chave, oculta) => setChavesOcultas((atuais) => {
    const novas = new Set(atuais);
    if (oculta) novas.add(chave);
    else novas.delete(chave);
    return novas;
  });

  /** Muda na hora e volta atrás se o banco recusar. */
  const mudar = async (chave, oculta, gravar) => {
    setErro(null);
    marcar(chave, oculta);
    try {
      await gravar();
    } catch (err) {
      console.error('Erro ao alterar as colunas do backlog:', err);
      marcar(chave, !oculta);
      setErro('Não foi possível alterar as colunas. Confira se a migração 011 já foi executada no Supabase.');
    }
  };

  // Memorizadas: lista nova a cada render redesenharia a tabela inteira
  const { visiveis, ocultas } = useMemo(() => ({
    visiveis: COLUNAS.filter(({ chave }) => !chavesOcultas.has(chave)),
    ocultas: COLUNAS.filter(({ chave }) => chavesOcultas.has(chave)),
  }), [chavesOcultas]);

  return {
    carregando,
    visiveis,
    ocultas,
    erro,
    ocultar: (chave) => mudar(chave, true, () => repositorio.ocultar(chave)),
    restaurar: (chave) => mudar(chave, false, () => repositorio.restaurar(chave)),
  };
}
