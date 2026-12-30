import styles from '../components/AuthGate.module.css';

/** Mostrada quando uma tela quebra, no lugar da página de erro do React Router. */
function ErroInesperado() {
  return (
    <div className={styles.estado} role="alert">
      <h1 className={styles.tituloEstado}>Algo deu errado nesta tela</h1>
      <p>Recarregue a página. Se o erro continuar, avise o administrador.</p>
      <button type="button" className={styles.btnSair} onClick={() => window.location.reload()}>Recarregar</button>
    </div>
  );
}

export default ErroInesperado;
