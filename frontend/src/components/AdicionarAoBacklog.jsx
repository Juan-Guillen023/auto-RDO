import { useState } from 'react';
import ColagemBacklog from './ColagemBacklog';
import NovaLinhaBacklog from './NovaLinhaBacklog';
import { COLUNAS_EDITAVEIS } from '../constants/backlog';
import base from '../pages/ListaRelatorios.module.css';

/** Formas de adicionar. Forma nova = entrada nova aqui; todas entregam uma lista de linhas. */
const FORMAS = {
  uma: {
    rotulo: 'Uma linha',
    Forma: ({ onAdicionar, ocultas, enviando, onCancelar }) => (
      <NovaLinhaBacklog
        colunas={COLUNAS_EDITAVEIS}
        ocultas={ocultas}
        enviando={enviando}
        onAdicionar={(valores) => onAdicionar([valores])}
        onCancelar={onCancelar}
      />
    ),
  },
  colar: { rotulo: 'Colar da planilha', Forma: ColagemBacklog },
};

/**
 * @param {{
 *   existentes: import('../constants/backlog').LinhaBacklog[],
 *   ocultas: import('../constants/backlog').Coluna[],
 *   enviando: boolean,
 *   onAdicionar: (linhas: Record<string, string | number | null>[]) => void,
 *   onCancelar: () => void,
 * }} props
 */
function AdicionarAoBacklog(props) {
  const [ativa, setAtiva] = useState('uma');
  return (
    <>
      <div className={base.filtros} role="group" aria-label="Forma de adicionar">
        {Object.entries(FORMAS).map(([chave, { rotulo }]) => (
          <button
            key={chave}
            type="button"
            className={chave === ativa ? base.filtroAtivo : base.filtro}
            aria-pressed={chave === ativa}
            onClick={() => setAtiva(chave)}
          >
            {rotulo}
          </button>
        ))}
      </div>
      {/* A outra forma só se esconde: trocar não perde o que já foi preenchido */}
      {Object.entries(FORMAS).map(([chave, { Forma }]) => (
        <div key={chave} hidden={chave !== ativa}><Forma {...props} /></div>
      ))}
    </>
  );
}

export default AdicionarAoBacklog;
