import { useEffect, useState } from 'react';
import { ClipboardList, HardHat, Users } from 'lucide-react';
import { Link, Outlet, useOutletContext } from 'react-router';
import ComIcone from '../components/ComIcone';
import * as solicitacoesService from '../services/solicitacoesService';
import styles from '../components/AuthGate.module.css';
import { CAMINHOS } from './caminhos';

/** Telas de trabalho (lista e relatório). O admin vê, acima delas, a barra de administração. */
function AreaPrincipal() {
  const perfil = useOutletContext();
  return (
    <>
      {perfil.admin && <BarraDoAdmin />}
      <Outlet context={perfil} />
    </>
  );
}

function BarraDoAdmin() {
  const pendentes = usePendentes();
  const rotulo = pendentes === 1 ? '1 solicitação pendente' : `${pendentes} solicitações pendentes`;

  return (
    <nav className={styles.barraAdmin} aria-label="Administração">
      <Link className={styles.btnSair} to={CAMINHOS.backlog}>
        <ComIcone icone={ClipboardList}>Backlog</ComIcone>
      </Link>
      <Link className={styles.btnSair} to={CAMINHOS.safetyApp}>
        <ComIcone icone={HardHat}>safetyApp</ComIcone>
      </Link>
      <Link
        className={`${styles.btnSair} ${pendentes > 0 ? styles.btnComPendentes : ''}`}
        to={CAMINHOS.solicitacoes}
        aria-label={pendentes > 0 ? `Solicitações de acesso: ${rotulo}` : undefined}
      >
        <ComIcone icone={Users}>Solicitações de acesso</ComIcone>
        {pendentes > 0 && <span className={styles.seloPendentes} aria-hidden="true">{pendentes}</span>}
      </Link>
    </nav>
  );
}

/**
 * Quantas solicitações esperam decisão. A barra sai da tela nas abas de
 * administração, então a conta é refeita ao voltar delas. Falha na consulta só
 * esconde o selo: não atrapalha o resto do app.
 */
function usePendentes() {
  const [pendentes, setPendentes] = useState(0);

  useEffect(() => {
    let cancelado = false;
    solicitacoesService.listarSolicitacoes().then(
      (lista) => !cancelado && setPendentes(lista.filter((s) => s.status === 'pendente').length),
      (err) => console.error('Erro ao contar solicitações pendentes:', err)
    );
    return () => { cancelado = true; };
  }, []);

  return pendentes;
}

export default AreaPrincipal;
