import { useId } from 'react';
import styles from './InputDinamico.module.css';

/**
 * Campo de escolha com a mesma aparência do InputDinamico.
 * @param {{
 *   label: string,
 *   value: string,
 *   onChange: (evento: import('react').ChangeEvent<HTMLSelectElement>) => void,
 *   opcoes: { valor: string, rotulo: string }[],
 * }} props
 */
function SelectDinamico({ label, value, onChange, opcoes }) {
  const id = useId();
  return (
    <div className={styles.grupo}>
      <label className={styles.label} htmlFor={id}>{label}</label>
      <select id={id} className={styles.input} value={value} onChange={onChange}>
        {opcoes.map(({ valor, rotulo }) => <option key={valor} value={valor}>{rotulo}</option>)}
      </select>
    </div>
  );
}

export default SelectDinamico;
