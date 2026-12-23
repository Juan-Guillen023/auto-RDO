import { useEffect, useRef } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import ComIcone from '../components/ComIcone';
import { useSafetyApp } from '../hooks/useSafetyApp';
import { usePlanilhaDoBot } from '../hooks/usePlanilhaDoBot';
import { LINK_LIGAR } from '../services/safetyAppService';
import JobsDoBot from '../components/JobsDoBot';
import { ESTADOS_BOT, descreverPausa, jobPendente } from '../constants/safetyApp';
import base from './ListaRelatorios.module.css';
import botoes from './SolicitacoesAcesso.module.css';
import styles from './SafetyApp.module.css';

/**
 * Tela do admin para rodar, neste computador, o bot que preenche o Site Safety.
 * @param {{
 *   servico: ReturnType<typeof import('../services/safetyAppService').criarSafetyAppService>,
 *   onVoltar: () => void,
 * }} props
 */
function SafetyApp({ servico, onVoltar }) {
  const bot = useSafetyApp(servico);
  // O bot grava o resultado ao fim de cada job, e é aí que o estado ou a pausa muda
  const planilha = usePlanilhaDoBot(servico, bot.conexao === 'pronta', `${bot.estado}-${bot.pausa?.numero}`);

  return (
    <div className={base.container}>
      <header className={base.cabecalho}>
        <div>
          <h1 className={base.titulo}>safetyApp</h1>
          <p className={base.subtitulo}>Preenche o Site Safety com as jobs cadastradas aqui</p>
        </div>
        <button type="button" className={botoes.btnSecundario} onClick={onVoltar}><ComIcone icone={ArrowLeft}>Voltar</ComIcone></button>
      </header>

      {bot.conexao === 'conectando' && <p className={base.vazio}>Procurando o bot neste computador...</p>}
      {bot.conexao === 'desligada' && <ComoLigar />}
      {bot.conexao === 'recusada' && <p className={base.erro} role="alert">{bot.erro}</p>}
      {bot.conexao === 'pronta' && <PainelDoBot bot={bot} planilha={planilha} />}
    </div>
  );
}

function ComoLigar() {
  return (
    <section className={styles.cartao}>
      <div className={styles.linhaEstado}>
        <h2 className={styles.tituloCartao} role="status">O bot está desligado</h2>
        {/* Link, e não fetch: é o Windows que abre o programa */}
        <a className={styles.btnLigar} href={LINK_LIGAR}>Ligar o bot</a>
      </div>
      <p className={styles.instrucao}>
        Se o navegador perguntar, permita abrir o programa e o acesso a este dispositivo. A tela conecta sozinha em alguns segundos.
      </p>
      <details className={styles.detalhes}>
        <summary>Não aconteceu nada? Configure este computador (só uma vez)</summary>
        <ol className={styles.passos}>
          <li>Abra a pasta do bot (BotSiteSafety).</li>
          <li>Dê dois cliques em <strong>instalar_safetyapp.bat</strong>.</li>
          <li>Volte aqui e clique em <strong>Ligar o bot</strong>.</li>
        </ol>
      </details>
    </section>
  );
}

function PainelDoBot({ bot, planilha }) {
  const { rotulo, tom, rodando } = ESTADOS_BOT[bot.estado];
  const pendentes = planilha.jobs.filter(jobPendente).length;

  const handleParar = () => {
    if (window.confirm('Parar o bot agora? O Chrome dele será fechado. A job em andamento continuará pendente, e as que esperam assinatura ficam nas listas incompletas do Site Safety.')) bot.parar();
  };

  return (
    <>
      {bot.erroComando && <p className={base.erro} role="alert">{bot.erroComando}</p>}

      <section className={styles.cartao}>
        <div className={styles.linhaEstado}>
          <span className={`${styles.selo} ${styles[tom]}`} role="status">{rotulo}</span>
          {rodando ? (
            <button type="button" className={botoes.btnRecusar} onClick={handleParar} disabled={bot.enviando}>
              Parar bot
            </button>
          ) : (
            <button
              type="button"
              className={botoes.btnAprovar}
              onClick={bot.iniciar}
              disabled={bot.enviando || planilha.enviando || pendentes === 0}
            >
              <ComIcone icone={Play}>Rodar bot</ComIcone>
            </button>
          )}
        </div>
        {bot.pausa && (
          <AvisoDePausa key={bot.pausa.numero} pausa={bot.pausa} onContinuar={bot.continuar} enviando={bot.enviando} />
        )}
      </section>

      <JobsDoBot planilha={planilha} pendentes={pendentes} bloqueado={rodando} />
      <Registro linhas={bot.linhas} />
    </>
  );
}

function AvisoDePausa({ pausa, onContinuar, enviando }) {
  const { titulo, instrucao, botao } = descreverPausa(pausa);
  return (
    <div className={styles.pausa} role="alert">
      <h2 className={styles.tituloCartao}>{titulo}</h2>
      <p className={styles.instrucao}>{instrucao}</p>
      <button type="button" className={botoes.btnAprovar} onClick={onContinuar} disabled={enviando}>{botao}</button>
    </div>
  );
}

function Registro({ linhas }) {
  const caixa = useRef(null);
  const noFim = useRef(true); // quem rolou para cima está lendo: não puxar de volta

  useEffect(() => {
    if (noFim.current && caixa.current) caixa.current.scrollTop = caixa.current.scrollHeight;
  }, [linhas]);

  if (linhas.length === 0) return null;

  const handleRolar = ({ currentTarget: c }) => {
    noFim.current = c.scrollHeight - c.scrollTop - c.clientHeight < 24;
  };

  return (
    <section className={styles.secao}>
      <h2 className={styles.tituloCartao}>O que o bot está fazendo</h2>
      <pre ref={caixa} className={styles.registro} onScroll={handleRolar} tabIndex={0}>{linhas.join('\n')}</pre>
    </section>
  );
}

export default SafetyApp;
