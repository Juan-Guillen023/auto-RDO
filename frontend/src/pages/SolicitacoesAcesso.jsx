import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import ComIcone from '../components/ComIcone';
import base from './ListaRelatorios.module.css';
import styles from './SolicitacoesAcesso.module.css';

const ROTULO_DECISAO = {
  tecnico: 'Aprovar como técnico',
  visualizador: 'Aprovar como visualizador',
  recusar: 'Recusar',
};

const NOME_PERFIL = { tecnico: 'técnico', visualizador: 'visualizador' };

const formatarDataHora = (data) => data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function descreverDecisao(s) {
  if (s.status === 'pendente') return null;
  const quem = s.decididoPorEmail ? ` por ${s.decididoPorEmail}` : '';
  const quando = s.decididoEm ? ` em ${formatarDataHora(s.decididoEm)}` : '';
  return s.status === 'aprovada'
    ? `Aprovada como ${NOME_PERFIL[s.perfil]}${quem}${quando}`
    : `Recusada${quem}${quando}`;
}

function perguntaDeConfirmacao(email, decisao) {
  return decisao === 'recusar'
    ? `Recusar o acesso de ${email}?`
    : `Aprovar ${email} como ${NOME_PERFIL[decisao]}?`;
}

/**
 * Tela do admin: quem pediu para criar conta, e a decisão de cada um.
 * @param {{
 *   servico: Pick<typeof import('../services/solicitacoesService'), 'listarSolicitacoes' | 'decidirSolicitacao'>,
 *   onVoltar: () => void,
 * }} props
 */
function SolicitacoesAcesso({ servico, onVoltar }) {
  const [carga, setCarga] = useState({ estado: 'carregando', lista: [] });
  const [versao, setVersao] = useState(0); // incrementar = buscar a lista de novo
  const [decidindoId, setDecidindoId] = useState(null);
  const [erro, setErro] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [editandoId, setEditandoId] = useState(null);

  useEffect(() => {
    let cancelado = false;
    servico.listarSolicitacoes().then(
      (lista) => !cancelado && setCarga({ estado: 'pronto', lista }),
      (err) => {
        console.error('Erro ao listar solicitações:', err);
        if (!cancelado) setCarga({ estado: 'erro', lista: [] });
      }
    );
    return () => { cancelado = true; };
  }, [servico, versao]);

  const decidir = async (solicitacao, decisao) => {
    setDecidindoId(solicitacao.userId);
    setErro(null);
    setAviso(null);
    try {
      await servico.decidirSolicitacao(solicitacao.userId, decisao);
      setAviso(decisao === 'recusar'
        ? `Acesso de ${solicitacao.email} recusado.`
        : `${solicitacao.email} aprovado como ${NOME_PERFIL[decisao]}.`);
      setEditandoId(null);
      setVersao((v) => v + 1);
    } catch (err) {
      console.error('Erro ao decidir solicitação:', err);
      setErro('Não foi possível registrar a decisão. Tente novamente.');
    } finally {
      setDecidindoId(null);
    }
  };

  const handleBotao = (solicitacao, decisao) => {
    if (decisao === 'recusar' && !window.confirm(perguntaDeConfirmacao(solicitacao.email, decisao))) return;
    decidir(solicitacao, decisao);
  };

  const { lista } = carga;
  const pendentes = lista.filter((s) => s.status === 'pendente').length;

  return (
    <div className={base.container}>
      <header className={base.cabecalho}>
        <div>
          <h1 className={base.titulo}>Solicitações de acesso</h1>
          <p className={base.subtitulo}>
            {pendentes === 1 ? '1 pessoa aguardando aprovação' : `${pendentes} pessoas aguardando aprovação`}
          </p>
        </div>
        <button type="button" className={styles.btnSecundario} onClick={onVoltar}><ComIcone icone={ArrowLeft}>Voltar</ComIcone></button>
      </header>

      {erro && <p className={base.erro} role="alert">{erro}</p>}
      {aviso && <p className={styles.aviso} role="status">{aviso}</p>}

      {carga.estado === 'carregando' && <p className={base.vazio}>Carregando solicitações...</p>}
      {carga.estado === 'erro' && (
        <div className={base.erro} role="alert">
          Não foi possível carregar as solicitações.{' '}
          <button type="button" className={base.btnLink} onClick={() => setVersao((v) => v + 1)}>Tentar novamente</button>
        </div>
      )}
      {carga.estado === 'pronto' && lista.length === 0 && (
        <p className={base.vazio}>Nenhuma solicitação de acesso até agora.</p>
      )}

      {lista.length > 0 && (
        <ul className={base.lista}>
          {lista.map((s) => {
            const mostrarBotoes = s.status === 'pendente' || editandoId === s.userId;
            const ocupado = decidindoId !== null;
            return (
              <li key={s.userId} className={styles.item}>
                <div className={styles.itemTopo}>
                  <span className={base.itemTitulo}>{s.email || '(sem e-mail)'}</span>
                  <span className={`${styles.selo} ${styles[s.status]}`}>{s.status}</span>
                </div>
                <p className={base.itemDetalhe}>Solicitado em {formatarDataHora(s.solicitadoEm)}</p>
                {s.status !== 'pendente' && <p className={base.itemDetalhe}>{descreverDecisao(s)}</p>}

                {mostrarBotoes ? (
                  <div className={styles.acoes}>
                    {Object.entries(ROTULO_DECISAO).map(([decisao, rotulo]) => (
                      <button
                        key={decisao}
                        type="button"
                        className={decisao === 'recusar' ? styles.btnRecusar : styles.btnAprovar}
                        onClick={() => handleBotao(s, decisao)}
                        disabled={ocupado}
                      >
                        {decidindoId === s.userId ? 'Salvando...' : rotulo}
                      </button>
                    ))}
                    {s.status !== 'pendente' && (
                      <button type="button" className={styles.btnSecundario} onClick={() => setEditandoId(null)} disabled={ocupado}>
                        Cancelar
                      </button>
                    )}
                  </div>
                ) : (
                  <button type="button" className={base.btnLink} onClick={() => setEditandoId(s.userId)}>
                    Mudar decisão
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default SolicitacoesAcesso;
