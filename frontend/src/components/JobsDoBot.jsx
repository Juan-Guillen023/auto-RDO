import { useState } from 'react';
import CamposDoBot from './CamposDoBot';
import base from '../pages/ListaRelatorios.module.css';
import botoes from '../pages/SolicitacoesAcesso.module.css';
import styles from './JobsDoBot.module.css';

const FECHADO = { aberto: false, job: null };

const formatarData = (iso) => iso.split('-').reverse().join('/');

/**
 * Jobs que o bot vai preencher: cadastrar, editar e excluir, mais os dados
 * que se repetem em todas. Com o bot rodando, só mostra.
 * @param {{
 *   planilha: ReturnType<typeof import('../hooks/usePlanilhaDoBot').usePlanilhaDoBot>,
 *   pendentes: number,
 *   bloqueado: boolean,
 * }} props
 */
function JobsDoBot({ planilha, pendentes, bloqueado }) {
  const [formulario, setFormulario] = useState(FECHADO);
  const { campos, jobs, padroes, enviando } = planilha;

  if (planilha.estado === 'carregando') return <p className={base.vazio}>Carregando jobs...</p>;

  const handleSalvar = async (valores) => {
    if (await planilha.salvarJob(formulario.job, valores)) setFormulario(FECHADO);
  };
  const handleExcluir = (job) => {
    if (window.confirm(`Excluir a job ${job.valores.Job} da lista?`)) planilha.excluirJob(job);
  };

  const mostrarFormulario = formulario.aberto && !bloqueado;
  const podeAlterar = !bloqueado && !formulario.aberto;

  return (
    <section className={styles.secao}>
      <div className={styles.topo}>
        <h2 className={styles.titulo}>Jobs ({pendentes} {pendentes === 1 ? 'pendente' : 'pendentes'})</h2>
        {podeAlterar && campos.length > 0 && (
          <button type="button" className={botoes.btnAprovar} onClick={() => setFormulario({ aberto: true, job: null })}>
            + Nova job
          </button>
        )}
      </div>

      {planilha.erroLeitura && (
        <p className={base.erro} role="alert">
          {planilha.erroLeitura}{' '}
          <button type="button" className={base.btnLink} onClick={planilha.recarregar}>Tentar novamente</button>
        </p>
      )}
      {planilha.erroAlteracao && <p className={base.erro} role="alert">{planilha.erroAlteracao}</p>}
      {bloqueado && <p className={base.subtitulo}>Para cadastrar ou alterar jobs, espere o bot terminar.</p>}

      {mostrarFormulario && (
        <div className={styles.cartao}>
          <h3 className={styles.titulo}>{formulario.job ? `Editar job ${formulario.job.valores.Job}` : 'Nova job'}</h3>
          <CamposDoBot
            campos={campos}
            iniciais={formulario.job?.valores ?? {}}
            rotuloSalvar={formulario.job ? 'Salvar e deixar pendente' : 'Adicionar job'}
            enviando={enviando}
            onSalvar={handleSalvar}
            onCancelar={() => setFormulario(FECHADO)}
          />
        </div>
      )}

      {planilha.estado === 'pronta' && jobs.length === 0 && !mostrarFormulario && (
        <p className={base.vazio}>Nenhuma job cadastrada. Clique em &quot;+ Nova job&quot; para começar.</p>
      )}
      {jobs.length > 0 && (
        <div className={styles.rolagem}>
          <table className={styles.tabela}>
            <thead>
              <tr><th>Job</th><th>Cliente</th><th>Data</th><th>Status</th><th><span className={styles.soLeitor}>Ações</span></th></tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.linha}>
                  <td>{job.valores.Job}</td>
                  <td>{job.valores.Cliente_Busca}</td>
                  <td>{formatarData(job.valores.Data ?? '')}</td>
                  <td>
                    {job.status || 'Pendente'}
                    {job.processadoEm && <span className={styles.detalhe}>{job.processadoEm}</span>}
                    {job.mensagem && <span className={styles.detalhe}>{job.mensagem}</span>}
                  </td>
                  <td className={styles.acoes}>
                    {podeAlterar && (
                      <>
                        <button type="button" className={base.btnLink} disabled={enviando} onClick={() => setFormulario({ aberto: true, job })}>Editar</button>
                        <button type="button" className={base.btnLink} disabled={enviando} onClick={() => handleExcluir(job)}>Excluir</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {padroes.length > 0 && !bloqueado && (
        <details className={styles.fixos}>
          <summary>Dados que se repetem em todas as jobs</summary>
          <CamposDoBot
            // Remonta quando o que está gravado muda
            key={JSON.stringify(padroes)}
            campos={padroes}
            iniciais={Object.fromEntries(padroes.map(({ nome, valor }) => [nome, valor]))}
            rotuloSalvar="Salvar dados"
            enviando={enviando}
            onSalvar={planilha.salvarPadroes}
          />
        </details>
      )}
    </section>
  );
}

export default JobsDoBot;
