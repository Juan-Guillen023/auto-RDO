import { useEffect, useState } from 'react';
import ListaRelatorios from './pages/ListaRelatorios';
import EditorRelatorio from './pages/EditorRelatorio';
import ConsultaRelatorios from './pages/ConsultaRelatorios';
import SolicitacoesAcesso from './pages/SolicitacoesAcesso';
import { usePerfil } from './hooks/usePerfil';
import { relatorioRepository, pdfRepository, rdoAssinadoRepository } from './repositories';
import * as solicitacoesService from './services/solicitacoesService';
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

/** Para admins, acrescenta o acesso à tela de solicitações de acesso. */
function AreaDoAdmin({ children }) {
  const [vendoSolicitacoes, setVendoSolicitacoes] = useState(false);
  const pendentes = usePendentes(vendoSolicitacoes);

  if (vendoSolicitacoes) {
    return <SolicitacoesAcesso servico={solicitacoesService} onVoltar={() => setVendoSolicitacoes(false)} />;
  }

  const rotulo = pendentes === 1 ? '1 solicitação pendente' : `${pendentes} solicitações pendentes`;

  return (
    <>
      <nav className={styles.barraAdmin}>
        <button
          type="button"
          className={`${styles.btnSair} ${pendentes > 0 ? styles.btnComPendentes : ''}`}
          onClick={() => setVendoSolicitacoes(true)}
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
