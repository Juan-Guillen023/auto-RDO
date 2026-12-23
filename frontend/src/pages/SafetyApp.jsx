import { useEffect, useRef } from 'react';
import { useSafetyApp } from '../hooks/useSafetyApp';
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

  return (
    <div className={base.container}>
      <header className={base.cabecalho}>
        <div>
          <h1 className={base.titulo}>safetyApp</h1>
          <p className={base.subtitulo}>Preenche o Site Safety com as jobs do jobs.xlsx, neste computador</p>
        </div>
        <button type="button" className={botoes.btnSecundario} onClick={onVoltar}>← Voltar</button>
      </header>

      {bot.conexao === 'conectando' && <p className={base.vazio}>Procurando o bot neste computador...</p>}
      {bot.conexao === 'desligada' && <ComoLigar />}
      {bot.conexao === 'recusada' && <p className={base.erro} role="alert">{bot.erro}</p>}
      {bot.conexao === 'pronta' && <PainelDoBot bot={bot} />}
    </div>
  );
}

function ComoLigar() {
  return (
    <section className={styles.cartao} role="status">
      <h2 className={styles.tituloCartao}>O bot não está ligado neste computador</h2>
      <ol className={styles.passos}>
        <li>Abra a pasta do bot (BotSiteSafety).</li>
        <li>Dê dois cliques em <strong>iniciar_safetyapp.bat</strong> e deixe a janela aberta.</li>
        <li>Se o navegador pedir acesso a este dispositivo ou à rede local, permita.</li>
      </ol>
      <p className={base.subtitulo}>Esta tela conecta sozinha assim que o bot estiver ligado.</p>
    </section>
  );
}

function PainelDoBot({ bot }) {
  const { rotulo, tom, rodando } = ESTADOS_BOT[bot.estado];
  const pendentes = bot.jobs.lista.filter(jobPendente).length;

  const handleParar = () => {
    if (window.confirm('Parar o bot agora? O Chrome dele será fechado e a job em andamento continuará pendente.')) bot.parar();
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
            <button type="button" className={botoes.btnAprovar} onClick={bot.iniciar} disabled={bot.enviando || pendentes === 0}>
              ▶ Rodar bot
            </button>
          )}
        </div>
        {bot.pausa && (
          <AvisoDePausa key={bot.pausa.numero} pausa={bot.pausa} onContinuar={bot.continuar} enviando={bot.enviando} />
        )}
      </section>

      <Jobs jobs={bot.jobs} pendentes={pendentes} onAtualizar={bot.atualizarJobs} />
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

function Jobs({ jobs, pendentes, onAtualizar }) {
  const { lista, erro } = jobs;
  return (
    <section className={styles.secao}>
      <div className={styles.linhaEstado}>
        <h2 className={styles.tituloCartao}>Jobs da planilha ({pendentes} {pendentes === 1 ? 'pendente' : 'pendentes'})</h2>
        <button type="button" className={botoes.btnSecundario} onClick={onAtualizar}>Atualizar</button>
      </div>
      {erro && <p className={base.erro} role="alert">{erro}</p>}
      {!erro && pendentes === 0 && (
        <p className={base.subtitulo}>
          Para rodar, acrescente uma linha na aba Jobs do jobs.xlsx com o Status vazio ou Pendente, salve e clique em Atualizar.
        </p>
      )}
      {lista.length > 0 && (
        <div className={styles.rolagem}>
          <table className={styles.tabela}>
            <thead>
              <tr><th>Job</th><th>Status</th><th>Processado em</th><th>Mensagem</th></tr>
            </thead>
            <tbody>
              {lista.map((job, indice) => (
                // O número da job pode se repetir na planilha; a posição, não
                <tr key={indice}>
                  <td>{job.job}</td>
                  <td>{job.status || 'Pendente'}</td>
                  <td>{job.processadoEm}</td>
                  <td>{job.mensagem}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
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
