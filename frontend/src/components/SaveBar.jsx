import { Check, Save, TriangleAlert } from 'lucide-react';
import ComIcone from './ComIcone';
import styles from './SaveBar.module.css';

const formatarHora = (data) =>
  data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

const APRESENTACAO = {
  salvo:    { classe: styles.salvo,    icone: Check, texto: (ultimo) => (ultimo ? `Salvo às ${formatarHora(ultimo)}` : 'Tudo salvo') },
  pendente: { classe: styles.pendente, texto: () => 'Alterações não salvas' },
  salvando: { classe: styles.salvando, texto: () => 'Salvando...' },
  erro:     { classe: styles.erro,     icone: TriangleAlert, texto: () => 'Não foi possível salvar. Tentando novamente...' },
  conflito: {
    classe: styles.erro,
    icone: TriangleAlert,
    texto: () => 'Outra pessoa alterou este relatório enquanto você editava. Suas últimas alterações NÃO foram salvas — volte para a lista e abra-o de novo para ver a versão atual.',
  },
};

/**
 * Barra de status do salvamento, com botão para salvar na hora.
 * @param {{
 *   estado: import('../hooks/useRelatorioPersistence').EstadoSalvamento,
 *   ultimoSalvamento: Date | null,
 *   onSalvar: () => void,
 * }} props
 */
function SaveBar({ estado, ultimoSalvamento, onSalvar }) {
  const { classe, icone, texto } = APRESENTACAO[estado];
  const mensagem = texto(ultimoSalvamento);

  return (
    <div className={`${styles.savebar} ${classe}`}>
      <button
        type="button"
        className={styles.btnSalvar}
        onClick={onSalvar}
        disabled={estado === 'salvando' || estado === 'salvo' || estado === 'conflito'}
      >
        <ComIcone icone={Save}>Salvar agora</ComIcone>
      </button>
      <span className={styles.status} role="status">
        {icone ? <ComIcone icone={icone}>{mensagem}</ComIcone> : mensagem}
      </span>
    </div>
  );
}

export default SaveBar;
