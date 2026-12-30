import { useEffect, useState } from 'react';
import ListaRelatorios from './pages/ListaRelatorios';
import EditorRelatorio from './pages/EditorRelatorio';
import ConsultaRelatorios from './pages/ConsultaRelatorios';
import SolicitacoesAcesso from './pages/SolicitacoesAcesso';
import SafetyApp from './pages/SafetyApp';
import Backlog from './pages/Backlog';
import { usePerfil } from './hooks/usePerfil';
import {
  backlogRepository, colunasBacklogRepository, relatorioRepository, pdfRepository, rdoAssinadoRepository,
} from './repositories';
import * as solicitacoesService from './services/solicitacoesService';
import { safetyAppService } from './services/safetyAppService';
import styles from './components/AuthGate.module.css';

/**
 * Escolhe a área do app conforme o perfil do usuário.
 *
 * É também neste arquivo que o repositório é INJETADO nas telas: elas o recebem por
 * props e nunca importam uma implementação concreta — o que permite testá-las
 * com um repositório falso.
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

  const area = visualizador
    ? (
      <ConsultaRelatorios
        repositorio={relatorioRepository}
        pdfRepository={pdfRepository}
        rdoAssinadoRepository={rdoAssinadoRepository}
      />
    )
    : <AreaDoTecnico />;

  return admin ? <AreaDoAdmin>{area}</AreaDoAdmin> : area;
}

/** Telas só do admin: cada chave é uma aba da barra. */
const TELAS_ADMIN = {
  backlog: (voltar) => (
    <Backlog repositorio={backlogRepository} colunasRepository={colunasBacklogRepository} onVoltar={voltar} />
  ),
  solicitacoes: (voltar) => <SolicitacoesAcesso servico={solicitacoesService} onVoltar={voltar} />,
  safetyApp: (voltar) => <SafetyApp servico={safetyAppService} onVoltar={voltar} />,
};

/** Para admins, acrescenta a barra com as abas de administração. */
function AreaDoAdmin({ children }) {
  const [aba, setAba] = useState(null); // null = a área normal do usuário
  const pendentes = usePendentes(aba === 'solicitacoes');

  if (aba) return TELAS_ADMIN[aba](() => setAba(null));

  const rotulo = pendentes === 1 ? '1 solicitação pendente' : `${pendentes} solicitações pendentes`;

  return (
    <>
      <nav className={styles.barraAdmin} aria-label="Administração">
        <button type="button" className={styles.btnSair} onClick={() => setAba('backlog')}>
          📋 Backlog
        </button>
        <button type="button" className={styles.btnSair} onClick={() => setAba('safetyApp')}>
          🦺 safetyApp
        </button>
        <button
          type="button"
          className={`${styles.btnSair} ${pendentes > 0 ? styles.btnComPendentes : ''}`}
          onClick={() => setAba('solicitacoes')}
          aria-label={pendentes > 0 ? `Solicitações de acesso: ${rotulo}` : undefined}
        >
          👥 Solicitações de acesso
          {pendentes > 0 && <span className={styles.seloPendentes} aria-hidden="true">{pendentes}</span>}
        </button>
      </nav>
      {children}
    </>
  );
}

/**
 * Quantas solicitações esperam decisão. Conta de novo ao voltar da tela de
 * solicitações. Falha na consulta só esconde o selo: não atrapalha o resto do app.
 * @param {boolean} vendoSolicitacoes
 */
function usePendentes(vendoSolicitacoes) {
  const [pendentes, setPendentes] = useState(0);

  useEffect(() => {
    if (vendoSolicitacoes) return undefined;
    let cancelado = false;
    solicitacoesService.listarSolicitacoes().then(
      (lista) => !cancelado && setPendentes(lista.filter((s) => s.status === 'pendente').length),
      (err) => console.error('Erro ao contar solicitações pendentes:', err)
    );
    return () => { cancelado = true; };
  }, [vendoSolicitacoes]);

  return pendentes;
}

/** Navegação entre "Meus relatórios" e o editor. */
function AreaDoTecnico() {
  const [tela, setTela] = useState({ nome: 'lista' });

  const voltarParaLista = () => setTela({ nome: 'lista' });

  if (tela.nome === 'editor') {
    return (
      <EditorRelatorio
        key={tela.id}
        repositorio={relatorioRepository}
        pdfRepository={pdfRepository}
        id={tela.id}
        novo={tela.novo}
        onVoltar={voltarParaLista}
      />
    );
  }

  return (
    <ListaRelatorios
      repositorio={relatorioRepository}
      pdfRepository={pdfRepository}
      rdoAssinadoRepository={rdoAssinadoRepository}
      onAbrir={(id) => setTela({ nome: 'editor', id, novo: false })}
      // O id nasce no navegador: o relatório só vai para o banco no primeiro salvamento
      onNovo={() => setTela({ nome: 'editor', id: crypto.randomUUID(), novo: true })}
    />
  );
}

export default App;
