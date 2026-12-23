import { useDeferredValue, useMemo, useState } from 'react';
import { filtrarLinhas, opcoesDoFiltro, ordenarLinhas } from '../utils/filtrosBacklog';

/**
 * Busca, filtros por coluna e ordenação do backlog.
 * @param {import('../constants/backlog').LinhaBacklog[]} linhas
 * @param {import('../constants/backlog').Coluna[]} colunas - as que estão à vista; as outras não filtram
 */
export function useFiltrosBacklog(linhas, colunas) {
  const [filtros, setFiltros] = useState({});
  const [ordem, setOrdem] = useState(null);
  const [busca, setBusca] = useState('');
  const buscaAplicada = useDeferredValue(busca); // digitar não espera a tabela redesenhar

  const visiveis = useMemo(
    () => ordenarLinhas(filtrarLinhas(linhas, colunas, { filtros, busca: buscaAplicada }), colunas, ordem),
    [linhas, colunas, filtros, buscaAplicada, ordem]
  );

  /** @param {string} chave @param {Set<string> | null} aceitos - null tira o filtro */
  const filtrarColuna = (chave, aceitos) => setFiltros((atuais) => ({ ...atuais, [chave]: aceitos }));

  const limpar = () => {
    setFiltros({});
    setBusca('');
  };

  return {
    visiveis,
    filtros,
    ordem,
    busca,
    filtrando: colunas.some(({ chave }) => filtros[chave]) || busca.trim() !== '',
    buscar: setBusca,
    ordenar: setOrdem,
    filtrarColuna,
    limpar,
    opcoesDe: (coluna) => opcoesDoFiltro(linhas, colunas, { filtros, busca }, coluna),
  };
}
