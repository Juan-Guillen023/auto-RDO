import { Link } from 'react-router';
import { CAMINHOS } from '../rotas/caminhos';
import styles from '../components/AuthGate.module.css';

/** Endereço que não existe ou que o perfil do usuário não pode abrir. */
function PaginaNaoEncontrada() {
  return (
    <div className={styles.estado} role="alert">
      <h1 className={styles.tituloEstado}>Página não encontrada</h1>
      <p>O endereço está errado ou sua conta não tem acesso a esta página.</p>
      <Link className={styles.btnSair} to={CAMINHOS.inicio}>Ir para o início</Link>
    </div>
  );
}

export default PaginaNaoEncontrada;
