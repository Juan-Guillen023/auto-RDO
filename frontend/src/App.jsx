import { Outlet } from 'react-router';
import { usePerfil } from './hooks/usePerfil';
import styles from './components/AuthGate.module.css';

/**
 * Moldura de todas as telas: só mostra a do endereço atual depois de saber que a
 * conta está liberada. As telas leem o perfil com `useOutletContext`.
 */
function App() {
  const { estado, acesso, admin, visualizador, tentarNovamente } = usePerfil();

  if (estado === 'carregando') return <p className={styles.estado}>Carregando...</p>;

  if (estado === 'erro') {
    return (
      <div className={styles.estado} role="alert">
        <p>Não foi possível verificar seu perfil de acesso. Verifique sua conexão.</p>
        <button type="button" className={styles.btnSair} onClick={tentarNovamente}>Tentar novamente</button>
      </div>
    );
  }

  if (acesso === 'pendente') {
    return (
      <div className={styles.estado} role="status">
        <h2 className={styles.tituloEstado}>Conta aguardando aprovação</h2>
        <p>
          Sua solicitação de acesso foi enviada ao administrador. Assim que ela for
          aprovada, você poderá usar o sistema.
        </p>
        <button type="button" className={styles.btnSair} onClick={tentarNovamente}>Verificar novamente</button>
      </div>
    );
  }

  if (acesso === 'recusado') {
    return (
      <div className={styles.estado} role="alert">
        <h2 className={styles.tituloEstado}>Acesso não aprovado</h2>
        <p>Sua solicitação de acesso não foi aprovada. Se achar que é um engano, fale com o administrador.</p>
      </div>
    );
  }

  return <Outlet context={{ admin, visualizador }} />;
}

export default App;
