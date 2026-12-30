import { memo, useCallback, useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import CelulaBacklog from './CelulaBacklog';
import FiltroDeColuna from './FiltroDeColuna';
import styles from './TabelaBacklog.module.css';

const LARGURA_SELECAO = 40;
const NENHUMA = new Set();

/**
 * Tabela do backlog, com filtro em cada coluna. Seleção e edição são opcionais:
 * sem `onAlterar`, a tabela é só de consulta.
 * @param {{
 *   colunas: import('../constants/backlog').Coluna[],
 *   filtro: ReturnType<typeof import('../hooks/useFiltrosBacklog').useFiltrosBacklog>,
 *   selecionadas?: Set<number>,
 *   destacada?: number | null,
 *   editandoColunas?: boolean,
 *   onExcluirColuna?: (chave: string) => void,
 *   onSelecionar?: (id: number) => void,
 *   onSelecionarVisiveis?: (marcar: boolean) => void,
 *   onAlterar?: (linha: object, chave: string, valor: string | number | null) => void,
 * }} props
 */
function TabelaBacklog({
  colunas, filtro, selecionadas = NENHUMA, destacada = null, editandoColunas = false,
  onExcluirColuna, onSelecionar, onSelecionarVisiveis, onAlterar,
}) {
  const [menu, setMenu] = useState(null); // { coluna, ancora }
  const fecharMenu = useCallback(() => setMenu(null), []);

  const { visiveis } = filtro;
  const editavel = Boolean(onAlterar);
  const todasSelecionadas = visiveis.length > 0 && visiveis.every(({ id }) => selecionadas.has(id));
  const larguraTotal = colunas.reduce((soma, { largura }) => soma + largura, editavel ? LARGURA_SELECAO : 0);
  const largura = colunas.some(({ elastica }) => elastica)
    ? { width: '100%', minWidth: larguraTotal }
    : { width: larguraTotal };

  return (
    <>
      <div className={styles.rolagem} onScroll={menu ? fecharMenu : undefined}>
        <table className={`${styles.tabela} ${editavel ? styles.comSelecao : ''}`} style={largura}>
          <colgroup>
            {editavel && <col style={{ width: LARGURA_SELECAO }} />}
            {/* Sem largura, a coluna fica com o que sobrar das outras */}
            {colunas.map(({ chave, largura: daColuna, elastica }) => (
              <col key={chave} style={elastica ? undefined : { width: daColuna }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {editavel && (
                <th className={styles.selecao}>
                  <input
                    type="checkbox"
                    aria-label="Selecionar todas as linhas visíveis"
                    checked={todasSelecionadas}
                    onChange={() => onSelecionarVisiveis(!todasSelecionadas)}
                  />
                </th>
              )}
              {colunas.map((coluna) => (editandoColunas
                ? <CabecalhoEmEdicao key={coluna.chave} coluna={coluna} onExcluir={onExcluirColuna} />
                : (
                  <Cabecalho
                    key={coluna.chave}
                    coluna={coluna}
                    filtrada={Boolean(filtro.filtros[coluna.chave])}
                    ordem={filtro.ordem}
                    onAbrir={(ancora) => setMenu({ coluna, ancora })}
                  />
                )
              ))}
            </tr>
          </thead>
          <tbody>
            {visiveis.map((linha) => (
              <Linha
                key={linha.id}
                linha={linha}
                colunas={colunas}
                selecionada={selecionadas.has(linha.id)}
                destacada={linha.id === destacada}
                onSelecionar={onSelecionar}
                onAlterar={onAlterar}
              />
            ))}
          </tbody>
        </table>
      </div>

      {menu && (
        <FiltroDeColuna
          key={menu.coluna.chave}
          coluna={menu.coluna}
          ancora={menu.ancora}
          opcoes={filtro.opcoesDe(menu.coluna)}
          aceitos={filtro.filtros[menu.coluna.chave]}
          ordem={filtro.ordem}
          onOrdenar={filtro.ordenar}
          onFiltrar={(aceitos) => filtro.filtrarColuna(menu.coluna.chave, aceitos)}
          onFechar={fecharMenu}
        />
      )}
    </>
  );
}

const SETAS = { asc: ArrowUp, desc: ArrowDown };
const ARIA_ORDEM = { asc: 'ascending', desc: 'descending' };

function Cabecalho({ coluna, filtrada, ordem, onAbrir }) {
  const direcao = ordem?.chave === coluna.chave ? ordem.direcao : null;
  const Seta = SETAS[direcao];
  return (
    <th aria-sort={direcao ? ARIA_ORDEM[direcao] : undefined}>
      <button
        type="button"
        className={`${styles.botaoColuna} ${filtrada ? styles.filtrada : ''}`}
        aria-label={`Filtrar ${coluna.rotulo}${filtrada ? ' (filtro ativo)' : ''}`}
        onClick={(e) => onAbrir(e.currentTarget.getBoundingClientRect())}
      >
        <span>{coluna.rotulo} {Seta && <Seta className={styles.seta} size={13} aria-hidden="true" />}</span>
        <svg className={styles.funil} viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
          <path d="M2 3h12L9.5 8.4V13l-3-1.6v-3z" />
        </svg>
      </button>
    </th>
  );
}

/** Sem as colunas obrigatórias não dá para cadastrar uma linha: essas ficam. */
function CabecalhoEmEdicao({ coluna, onExcluir }) {
  return (
    <th className={styles.emEdicao}>
      <div className={styles.tituloEmEdicao}>
        <span>{coluna.rotulo}</span>
        {!coluna.obrigatoria && (
          <button
            type="button"
            className={styles.btnExcluirColuna}
            aria-label={`Excluir a coluna ${coluna.rotulo}`}
            title="Excluir coluna"
            onClick={() => onExcluir(coluna.chave)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </th>
  );
}

const rolarAteAqui = (elemento) => elemento?.scrollIntoView({ block: 'center' });

/** Memorizada: editar uma célula redesenha só a linha dela, não o backlog inteiro. */
const Linha = memo(function Linha({ linha, colunas, selecionada, destacada, onSelecionar, onAlterar }) {
  const classe = [selecionada && styles.selecionada, destacada && styles.destacada].filter(Boolean).join(' ');
  return (
    <tr ref={destacada ? rolarAteAqui : undefined} className={classe}>
      {onAlterar && (
        <td className={styles.selecao}>
          <input
            type="checkbox"
            aria-label={`Selecionar ${linha.indice || `SO ${linha.so}`}`}
            checked={selecionada}
            onChange={() => onSelecionar(linha.id)}
          />
        </td>
      )}
      {colunas.map((coluna) => (
        <CelulaBacklog key={coluna.chave} coluna={coluna} linha={linha} onAlterar={onAlterar} />
      ))}
    </tr>
  );
});

export default TabelaBacklog;
