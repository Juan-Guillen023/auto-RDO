import { useCallback, useState } from 'react';
import { COLUNAS_EDITAVEIS } from '../constants/backlog';
import { ColagemInvalidaError, lerColagem } from '../utils/colagemBacklog';
import { camposIniciais, interpretarLinha } from '../utils/linhaNova';

/**
 * @typedef {{
 *   id: number,
 *   campos: Record<string, string>,
 *   avisos: Record<string, string>,
 * }} LinhaColada - avisos: por coluna, o que precisa de atenção
 */

const VAZIA = { linhas: [], chavesColadas: new Set(), ignoradas: [], proximoId: 1, erro: null };

const semChave = (objeto, chave) => Object.fromEntries(Object.entries(objeto).filter(([outra]) => outra !== chave));

function juntar(atual, { colunas, ignoradas, linhas }) {
  const novas = linhas.map(({ campos, avisos }, i) => ({
    id: atual.proximoId + i,
    // Célula vazia na planilha não apaga o valor padrão da coluna
    campos: { ...camposIniciais(COLUNAS_EDITAVEIS), ...Object.fromEntries(Object.entries(campos).filter(([, v]) => v)) },
    avisos,
  }));
  return {
    linhas: [...atual.linhas, ...novas],
    chavesColadas: new Set([...atual.chavesColadas, ...colunas.map(({ chave }) => chave)]),
    ignoradas,
    proximoId: atual.proximoId + novas.length,
    erro: null,
  };
}

/** Linhas coladas da planilha, em edição até serem gravadas todas juntas. */
export function useColagemBacklog() {
  const [colagem, setColagem] = useState(VAZIA);

  /** Colar de novo acrescenta linhas, sem perder o que já foi preenchido. */
  const colar = (texto) => {
    try {
      const lida = lerColagem(texto);
      setColagem((atual) => juntar(atual, lida));
    } catch (err) {
      if (!(err instanceof ColagemInvalidaError)) throw err;
      setColagem((atual) => ({ ...atual, erro: err.message }));
    }
  };

  const alterar = useCallback((id, chave, digitado) => setColagem((atual) => ({
    ...atual,
    linhas: atual.linhas.map((linha) => (linha.id === id
      ? { ...linha, campos: { ...linha.campos, [chave]: digitado }, avisos: semChave(linha.avisos, chave) }
      : linha)),
  })), []);

  const remover = useCallback((id) => setColagem((atual) => {
    const linhas = atual.linhas.filter((linha) => linha.id !== id);
    return linhas.length > 0 ? { ...atual, linhas } : VAZIA;
  }), []);

  /** @returns {Record<string, string | number | null>[] | null} null se há campo a corrigir */
  const interpretar = () => {
    const lidas = colagem.linhas.map(({ campos }) => interpretarLinha(COLUNAS_EDITAVEIS, campos));
    if (lidas.every(({ erros }) => Object.keys(erros).length === 0)) return lidas.map(({ valores }) => valores);
    setColagem((atual) => ({
      ...atual,
      linhas: atual.linhas.map((linha, i) => ({ ...linha, avisos: { ...linha.avisos, ...lidas[i].erros } })),
    }));
    return null;
  };

  return { ...colagem, colar, alterar, remover, interpretar };
}
