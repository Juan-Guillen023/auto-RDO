import base from '../pages/ListaRelatorios.module.css';
import botoes from '../pages/SolicitacoesAcesso.module.css';
import styles from './BarraBacklog.module.css';

/**
 * Busca geral e limpeza dos filtros; as ações de cada visão entram como filhos.
 * @param {{
 *   filtro: ReturnType<typeof import('../hooks/useFiltrosBacklog').useFiltrosBacklog>,
 *   children?: import('react').ReactNode,
 * }} props
 */
function BarraBacklog({ filtro, children }) {
  return (
    <div className={styles.barra}>
      <input
        type="search"
        className={`${base.buscaCampo} ${styles.busca}`}
        placeholder="Buscar em todas as colunas"
        aria-label="Buscar em todas as colunas"
        value={filtro.busca}
        onChange={(e) => filtro.buscar(e.target.value)}
      />
      {filtro.filtrando && (
        <button type="button" className={botoes.btnSecundario} onClick={filtro.limpar}>Limpar filtros</button>
      )}
      {children}
    </div>
  );
}

export default BarraBacklog;
