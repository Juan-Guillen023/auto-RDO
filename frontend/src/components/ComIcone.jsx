import styles from './ComIcone.module.css';

/**
 * Texto com um ícone do Lucide na frente, do tamanho da letra. O ícone é só
 * decorativo: leitores de tela leem apenas o texto.
 * @param {{ icone: import('lucide-react').LucideIcon, children: import('react').ReactNode }} props
 */
function ComIcone({ icone: Icone, children }) {
  return (
    <span>
      <Icone className={styles.icone} size="1.15em" aria-hidden="true" />
      {children}
    </span>
  );
}

export default ComIcone;
