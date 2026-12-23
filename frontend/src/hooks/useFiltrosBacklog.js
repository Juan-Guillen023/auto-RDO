import { useDeferredValue, useMemo, useState } from 'react';
import { COLUNAS } from '../constants/backlog';
import { filtrarLinhas, opcoesDoFiltro, ordenarLinhas } from '../utils/filtrosBacklog';

/**
 * Busca, filtros por coluna e ordenação do backlog.
 * @param {import('../constants/backlog').LinhaBacklog[]} linhas
 */
export function useFiltrosBacklog(linhas) {
  const [filtros, setFiltros] = useState({});
  const [ordem, setOrdem] = useState(null);
  const [busca, setBusca] = useState('');
  const buscaAplicada = useDeferredValue(busca); // digitar não espera a tabela redesenhar

  const visiveis = useMemo(
    () => ordenarLinhas(filtrarLinhas(linhas, COLUNAS, { filtros, busca: buscaAplicada }), COLUNAS, ordem),
    [linhas, filtros, buscaAplicada, ordem]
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
    filtrando: Object.values(filtros).some(Boolean) || busca.trim() !== '',
    buscar: setBusca,
    ordenar: setOrdem,
    filtrarColuna,
    limpar,
    opcoesDe: (coluna) => opcoesDoFiltro(linhas, COLUNAS, { filtros, busca }, coluna),
  };
}
