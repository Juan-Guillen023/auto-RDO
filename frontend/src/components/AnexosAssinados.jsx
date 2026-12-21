import styles from '../pages/ListaRelatorios.module.css';

const ICONE = { pdf: '📄', email: '✉️' };

const formatarEnvio = (anexo) => {
  const quando = anexo.enviadoEm.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  return `Enviado ${anexo.enviadoPorEmail ? `por ${anexo.enviadoPorEmail} ` : ''}em ${quando}`;
};

/**
 * Anexos de RDO assinado de um relatório: cada um baixa ao clicar.
 * Sem `onRemover` (tela do visualizador) não aparece o botão de remover.
 * @param {{
 *   anexos: import('../repositories/SupabaseRdoAssinadoRepository').RdoAssinado[],
 *   ocupadoId: string | null,
 *   onBaixar: (anexo: any) => void,
 *   onRemover?: (anexo: any) => void,
 * }} props
 */
function AnexosAssinados({ anexos, ocupadoId, onBaixar, onRemover }) {
  if (anexos.length === 0) return null;

  return (
    <div className={styles.anexos} aria-label="RDO assinado">
      <span className={styles.anexosRotulo}>✔ Assinado:</span>
      {anexos.map((anexo) => (
        <span key={anexo.id} className={styles.anexo}>
          <button
            type="button"
            className={styles.anexoBaixar}
            onClick={() => onBaixar(anexo)}
            disabled={ocupadoId === anexo.id}
            title={formatarEnvio(anexo)}
            aria-label={`Baixar ${anexo.nomeOriginal}`}
          >
            {ocupadoId === anexo.id ? '...' : `${ICONE[anexo.tipo] ?? '📎'} ${anexo.nomeOriginal}`}
          </button>
          {onRemover && (
            <button
              type="button"
              className={styles.anexoRemover}
              onClick={() => onRemover(anexo)}
              disabled={ocupadoId === anexo.id}
              aria-label={`Remover ${anexo.nomeOriginal}`}
            >
              ×
            </button>
          )}
        </span>
      ))}
    </div>
  );
}

export default AnexosAssinados;
