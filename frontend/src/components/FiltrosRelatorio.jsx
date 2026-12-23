import { X } from 'lucide-react';
import ComIcone from './ComIcone';
import { FILTROS_VAZIOS, temFiltroAtivo } from '../utils/filtrosRelatorio';
import styles from './FiltrosRelatorio.module.css';

// Ordem dos campos na tela; o id é o campo do resumo do relatório
const CAMPOS = [
  { id: 'task', rotulo: 'Task', exemplo: 'Ex.: 42' },
  { id: 'po', rotulo: 'PO', exemplo: 'Ex.: 4500123' },
  { id: 'cliente', rotulo: 'Cliente', exemplo: 'Nome do cliente' },
  { id: 'tecnico', rotulo: 'Técnico', exemplo: 'Nome do técnico' },
];

/**
 * Busca por task, PO, cliente e técnico (parte do texto, sem acentos) e,
 * com `mostrarAssinatura`, a chave "Só assinados" (desligada = todos).
 * Só desenha os campos: quem filtra é a tela, com `porCampos(filtros)` e
 * `porAssinatura(filtros.assinatura, ...)`.
 * @param {{
 *   filtros: typeof FILTROS_VAZIOS,
 *   onChange: (filtros: typeof FILTROS_VAZIOS) => void,
 *   encontrados: number,
 *   total: number,
 *   mostrarAssinatura?: boolean,
 * }} props
 */
function FiltrosRelatorio({ filtros, onChange, encontrados, total, mostrarAssinatura = false }) {
  const ativo = temFiltroAtivo(filtros);

  return (
    <div className={styles.painel} role="search" aria-label="Filtrar relatórios">
      {CAMPOS.map(({ id, rotulo, exemplo }) => (
        <div key={id} className={styles.campo}>
          <label htmlFor={`filtro-${id}`} className={styles.rotulo}>{rotulo}</label>
          <input
            id={`filtro-${id}`}
            type="search"
            className={styles.entrada}
            placeholder={exemplo}
            value={filtros[id]}
            onChange={(e) => onChange({ ...filtros, [id]: e.target.value })}
          />
        </div>
      ))}
      {mostrarAssinatura && (
        <div className={styles.campo}>
          <span className={styles.rotulo}>RDO assinado</span>
          <button
            type="button"
            role="switch"
            id="filtro-assinatura"
            aria-checked={filtros.assinatura === 'assinado'}
            className={styles.chave}
            onClick={() => onChange({ ...filtros, assinatura: filtros.assinatura === 'assinado' ? '' : 'assinado' })}
          >
            <span className={styles.chaveTrilho} aria-hidden="true"><span className={styles.chaveBolinha} /></span>
            Só assinados
          </button>
        </div>
      )}
      <div className={styles.rodape}>
        <span className={styles.contagem} aria-live="polite">
          {ativo ? `${encontrados} de ${total} relatórios` : `${total} relatórios`}
        </span>
        {ativo && (
          <button type="button" className={styles.limpar} onClick={() => onChange(FILTROS_VAZIOS)}>
            <ComIcone icone={X}>Limpar filtros</ComIcone>
          </button>
        )}
      </div>
    </div>
  );
}

export default FiltrosRelatorio;
