import { X } from 'lucide-react';
import styles from './ColunasExcluidas.module.css';

/**
 * Faixa do modo "Editar colunas": explica o modo e traz de volta o que foi excluído.
 * @param {{
 *   colunas: import('../constants/backlog').Coluna[],
 *   onRestaurar: (chave: string) => void,
 * }} props
 */
function ColunasExcluidas({ colunas, onRestaurar }) {
  return (
    <section className={styles.faixa} aria-label="Colunas excluídas">
      <p className={styles.texto}>
        Clique no <X className={styles.icone} size={14} aria-label="X" /> de uma coluna para excluí-la da aba, para todos os administradores.
        {colunas.length > 0 && ' Para trazer de volta, com os dados que tinha, clique nela aqui:'}
      </p>
      {colunas.length > 0 && (
        <div className={styles.lista}>
          {colunas.map(({ chave, rotulo }) => (
            <button
              key={chave}
              type="button"
              className={styles.coluna}
              aria-label={`Trazer de volta ${rotulo}`}
              onClick={() => onRestaurar(chave)}
            >
              + {rotulo}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export default ColunasExcluidas;
