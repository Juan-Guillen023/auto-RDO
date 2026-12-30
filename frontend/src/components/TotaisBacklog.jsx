import { horasTotais } from '../constants/backlog';
import { TIPOS } from '../utils/tiposDeColuna';
import { contarSos, somar } from '../utils/totaisBacklog';
import styles from './TotaisBacklog.module.css';

/**
 * Totais do que está à vista, como no topo da planilha.
 * @param {{ linhas: import('../constants/backlog').LinhaBacklog[] }} props
 */
function TotaisBacklog({ linhas }) {
  const totais = [
    ['Linhas', TIPOS.numero.formatar(linhas.length)],
    ['SOs', TIPOS.numero.formatar(contarSos(linhas))],
    ['Valor', `US$ ${TIPOS.moeda.formatar(somar(linhas, (linha) => linha.valor_usd))}`],
    ['Diárias', TIPOS.numero.formatar(somar(linhas, (linha) => linha.diarias))],
    ['Horas', TIPOS.numero.formatar(somar(linhas, horasTotais))],
  ];
  return (
    <dl className={styles.totais}>
      {totais.map(([rotulo, valor]) => (
        <div key={rotulo}><dt>{rotulo}</dt><dd>{valor}</dd></div>
      ))}
    </dl>
  );
}

export default TotaisBacklog;
