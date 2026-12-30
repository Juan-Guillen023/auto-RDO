import { formatarNumero } from '../utils/numeroRelatorio';
import styles from './TituloRelatorio.module.css';

/**
 * Título do cartão de um relatório: número do RDO e cliente.
 * @param {{ numero: string, cliente: string }} props - sem número, mostra só o cliente
 */
function TituloRelatorio({ numero, cliente }) {
  return (
    <span className={styles.titulo}>
      {numero && (
        <span className={styles.numero} title="Número do RDO na contagem do técnico">{formatarNumero(numero)}</span>
      )}
      {cliente || 'Sem cliente'}
    </span>
  );
}

export default TituloRelatorio;
