import { useMemo, useRef, useState } from 'react';
import {
  conferirItens, resumir, itensParaCsv, linhasDoCsv, novaLinha, novoComissionamento,
  AVALIACOES_CRONOGRAMA, STATUS_OPCOES,
} from '../utils/comissionamento';
import { ChartColumn, Trash2 } from 'lucide-react';
import ComIcone from './ComIcone';
import styles from './PainelComissionamento.module.css';

const fmt = (n) => `${n.toFixed(1)}%`;

/** Data de hoje no fuso do usuário, no formato do campo de data (AAAA-MM-DD). */
const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Imprime só o painel: copia o HTML dele e os estilos da página para um
 * iframe invisível e imprime o iframe, sem o resto do formulário do RDO.
 */
function imprimirElemento(elemento, titulo) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(iframe);

  const estilos = [...document.querySelectorAll('style, link[rel="stylesheet"]')].map((n) => n.outerHTML).join('');
  const doc = iframe.contentDocument;
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8">${estilos}</head><body style="margin:0;background:#fff">${elemento.outerHTML}</body></html>`);
  doc.close();
  doc.title = titulo; // o navegador usa como nome sugerido do PDF

  let impresso = false;
  const imprimir = () => {
    if (impresso) return;
    impresso = true;
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    // print() só volta depois que o diálogo fecha
    setTimeout(() => iframe.remove(), 500);
  };
  // Espera as folhas de estilo do iframe carregarem; o timeout cobre o caso de não haver nenhuma
  iframe.addEventListener('load', imprimir, { once: true });
  setTimeout(imprimir, 800);
}

/**
 * Dashboard de progresso de comissionamento de UM relatório.
 *
 * Componente controlado: os dados vivem no relatório (useRdoForm) e são salvos
 * junto com ele. `dados = null` significa que o RDO ainda não tem dashboard.
 *
 * O painel fica em inglês (vai para o e-mail diário); a edição, em português.
 *
 * @param {{
 *   dados: { titulo: string, periodo: string, cronograma: string, itens: object[] } | null,
 *   onChange: (dados: object | null) => void,
 *   projeto: string,       - usado como título quando o campo próprio está vazio
 *   periodoRdo: string,    - idem para o período
 * }} props
 */
function PainelComissionamento({ dados, onChange, projeto, periodoRdo }) {
  if (!dados) {
    return (
      <section className={styles.vazio}>
        <div>
          <h3 className={styles.secaoTitulo}><ComIcone icone={ChartColumn}>Dashboard de comissionamento</ComIcone></h3>
          <p className={styles.ajuda}>Acompanhe o progresso dos instrumentos deste RDO, por sistema, num painel pronto para o e-mail diário.</p>
        </div>
        <button type="button" className={styles.btn} onClick={() => onChange(novoComissionamento())}>
          + Adicionar dashboard
        </button>
      </section>
    );
  }
  return <Painel dados={dados} onChange={onChange} projeto={projeto} periodoRdo={periodoRdo} />;
}

function Painel({ dados, onChange, projeto, periodoRdo }) {
  const [aviso, setAviso] = useState(null);
  const inputArquivo = useRef(null);
  const painelRef = useRef(null);

  const { validos, problemas } = useMemo(() => conferirItens(dados.itens), [dados.itens]);
  const resumo = useMemo(() => resumir(validos), [validos]);
  const sistemas = useMemo(() => [...new Set(validos.map((x) => x.sistema))], [validos]);
  const qtdProblemas = Object.keys(problemas).length;

  const titulo = dados.titulo || projeto || 'OFFSHORE COMMISSIONING CAMPAIGN';
  const periodo = dados.periodo || periodoRdo;

  const mudar = (novos) => onChange({ ...dados, ...novos });
  const mudarCampo = (campo) => (e) => mudar({ [campo]: e.target.value });

  const mudarLinha = (id, campo, valor) => {
    mudar({
      itens: dados.itens.map((x) => {
        if (x.id !== id) return x;
        const nova = { ...x, [campo]: valor };
        // Marcou como concluído sem data: sugere hoje (pode ser alterada)
        if (campo === 'status' && valor === 'Completed' && !x.data) nova.data = hoje();
        return nova;
      }),
    });
  };

  const adicionarLinha = () => {
    // A nova linha herda o sistema da última, que costuma ser o mesmo
    const ultima = dados.itens[dados.itens.length - 1];
    mudar({ itens: [...dados.itens, novaLinha({ sistema: ultima?.sistema || '' })] });
  };

  const removerLinha = (id) => mudar({ itens: dados.itens.filter((x) => x.id !== id) });

  const removerDashboard = () => {
    if (!window.confirm('Remover o dashboard de comissionamento deste relatório? A tabela de instrumentos será apagada.')) return;
    onChange(null);
  };

  const handleImportar = async (e) => {
    const arquivo = e.target.files?.[0];
    e.target.value = ''; // permite importar o mesmo arquivo de novo
    if (!arquivo) return;
    try {
      const itens = linhasDoCsv(await arquivo.text());
      if (!window.confirm(`Substituir a tabela atual pelas ${itens.length} linhas de "${arquivo.name}"?`)) return;
      mudar({ itens });
      setAviso({ tipo: 'ok', texto: `${itens.length} linhas importadas de "${arquivo.name}".` });
    } catch (err) {
      setAviso({ tipo: 'erro', texto: `Não foi possível importar: ${err.message}` });
    }
  };

  const handleExportar = () => {
    const blob = new Blob(['\uFEFF' + itensParaCsv(validos)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `commissioning_progress_${hoje()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  };

  const imprimir = () => imprimirElemento(painelRef.current, `Commissioning dashboard - ${titulo}`);

  // Enter num campo da tabela não pode enviar o formulário do RDO (que gera o PDF)
  const segurarEnter = (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
  };

  const cron = AVALIACOES_CRONOGRAMA[dados.cronograma] || AVALIACOES_CRONOGRAMA['not-verified'];
  const p = resumo.percentual;

  return (
    <section className={styles.secao} onKeyDown={segurarEnter}>
      <h3 className={styles.secaoTitulo}><ComIcone icone={ChartColumn}>Dashboard de comissionamento</ComIcone></h3>

      <div ref={painelRef} className={styles.painelImpressao}>
        <header className={styles.cabecalho}>
          <div>
            <h2 className={styles.titulo}>{titulo.toUpperCase()}</h2>
            <p className={styles.subtitulo}>
              Total items: {resumo.total}{periodo && `  |  Period: ${periodo}`}
            </p>
          </div>
          <div className={`${styles.selo} ${styles[cron.tom]}`}>{cron.selo}</div>
        </header>

        <div className={styles.paineis}>
          <div className={styles.painel}>
            <h4>OVERALL PROGRESS</h4>
            <div className={styles.geral}>
              <div
                className={styles.rosca}
                style={{ background: `conic-gradient(#1e9c4b 0 ${p}%, #cfd8e2 ${p}% 100%)` }}
                role="img"
                aria-label={`${fmt(p)} concluído`}
              >
                <div className={styles.roscaMiolo}>
                  <div className={styles.percentual}>{fmt(p)}</div>
                  <div className={styles.contagem}>{resumo.concluidos} of {resumo.total}</div>
                  <div className={styles.miudo}>Completed items</div>
                </div>
              </div>
              <div className={styles.legenda}>
                <div><span className={styles.ponto} /><b>Completed: {resumo.concluidos} ({fmt(p)})</b></div>
                <div><span className={`${styles.ponto} ${styles.cinza}`} /><b>Remaining: {resumo.restantes} ({fmt(resumo.total ? 100 - p : 0)})</b></div>
              </div>
            </div>
          </div>

          <div className={styles.painel}>
            <h4>PROGRESS BY SYSTEM</h4>
            {resumo.sistemas.length === 0 && <p className={styles.ajuda}>Preencha a tabela abaixo para ver o progresso.</p>}
            {resumo.sistemas.map((s) => (
              <div key={s.sistema} className={styles.grupo}>
                <div className={styles.grupoTopo}>
                  <span>{s.sistema.toUpperCase()}</span>
                  <span>{s.concluidos} of {s.total} ({fmt(s.percentual)})</span>
                </div>
                <div className={styles.trilho}><div className={styles.barra} style={{ width: `${s.percentual}%` }} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.tabelaPainel}>
          <div className={styles.secaoTopo}>
            <h4>ITEMS COMPLETED TO DATE ({resumo.concluidos})</h4>
            <small>Showing {resumo.concluidos} completed entries</small>
          </div>
          <div className={styles.rolagem}>
            <table>
              <thead>
                <tr><th>TAG / ACTIVITY</th><th>SYSTEM</th><th>DESCRIPTION</th><th>COMPLETION DATE</th></tr>
              </thead>
              <tbody>
                {resumo.itensConcluidos.length ? resumo.itensConcluidos.map((x) => (
                  <tr key={x.id}><td>{x.tag}</td><td>{x.sistema}</td><td>{x.descricao}</td><td>{x.data || '—'}</td></tr>
                )) : (
                  <tr><td colSpan={4}>No completed items yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className={styles.nota}>Progress is based on individual rows marked Completed; no dates or percentages are inferred.</p>
        </div>
      </div>

      <div className={styles.editor}>
        <div className={styles.campos}>
          <div className={styles.campo}>
            <label htmlFor="com-titulo">Título do dashboard</label>
            <input id="com-titulo" value={dados.titulo} onChange={mudarCampo('titulo')} placeholder='Titulo do dashboard' />
          </div>
          <div className={styles.campo}>
            <label htmlFor="com-periodo">Período</label>
            <input id="com-periodo" value={dados.periodo} onChange={mudarCampo('periodo')} placeholder={periodoRdo || 'Usa as datas do RDO'} />
          </div>
          <div className={styles.campo}>
            <label htmlFor="com-cron">Situação do cronograma (manual)</label>
            <select id="com-cron" value={dados.cronograma} onChange={mudarCampo('cronograma')}>
              {Object.entries(AVALIACOES_CRONOGRAMA).map(([v, { rotulo }]) => <option key={v} value={v}>{rotulo}</option>)}
            </select>
          </div>
        </div>

        <p className={styles.ajuda}>
          Inclua todo o escopo — concluídos e pendentes —, um instrumento por linha, com Tag única.
          Ao marcar <b>Completed</b>, a data de hoje é preenchida (dá para alterar).
        </p>

        <div className={styles.rolagem}>
          <table className={styles.tabelaEdicao}>
            <thead>
              <tr>
                <th>Tag</th><th>Sistema</th><th>Descrição</th><th>Status</th><th>Data de conclusão</th>
                <th><span className={styles.somenteLeitor}>Remover</span></th>
              </tr>
            </thead>
            <tbody>
              {dados.itens.map((x, i) => (
                <tr key={x.id} className={problemas[x.id] ? styles.linhaComProblema : undefined}>
                  <td>
                    <input value={x.tag} onChange={(e) => mudarLinha(x.id, 'tag', e.target.value)} placeholder="TE-1001" aria-label={`Tag da linha ${i + 1}`} />
                    {problemas[x.id] && <span className={styles.problema}>{problemas[x.id]}</span>}
                  </td>
                  <td>
                    <input value={x.sistema} onChange={(e) => mudarLinha(x.id, 'sistema', e.target.value)} list="com-sistemas" placeholder="Allocation" aria-label={`Sistema da linha ${i + 1}`} />
                  </td>
                  <td>
                    <input value={x.descricao} onChange={(e) => mudarLinha(x.id, 'descricao', e.target.value)} placeholder="Temperature element" aria-label={`Descrição da linha ${i + 1}`} />
                  </td>
                  <td>
                    <select
                      value={x.status}
                      onChange={(e) => mudarLinha(x.id, 'status', e.target.value)}
                      className={x.status === 'Completed' ? styles.statusConcluido : undefined}
                      aria-label={`Status da linha ${i + 1}`}
                    >
                      {STATUS_OPCOES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td>
                    <input type="date" value={x.data} onChange={(e) => mudarLinha(x.id, 'data', e.target.value)} aria-label={`Data de conclusão da linha ${i + 1}`} />
                  </td>
                  <td>
                    <button type="button" className={styles.btnRemover} onClick={() => removerLinha(x.id)} aria-label={`Remover linha ${i + 1}`} title="Remover linha">
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <datalist id="com-sistemas">
            {sistemas.map((s) => <option key={s} value={s} />)}
          </datalist>
        </div>

        <div className={styles.botoes}>
          <button type="button" className={styles.btn} onClick={adicionarLinha}>+ Adicionar linha</button>
          <button type="button" className={styles.btnSecundario} onClick={imprimir}>Imprimir / Salvar PDF do dashboard</button>
          <span className={styles.separador} />
          <button type="button" className={styles.btnDiscreto} onClick={handleExportar}>Exportar CSV</button>
          <button type="button" className={styles.btnDiscreto} onClick={() => inputArquivo.current?.click()}>Importar CSV</button>
          <button type="button" className={styles.btnDiscreto} onClick={removerDashboard}>Remover dashboard</button>
          <input ref={inputArquivo} type="file" accept=".csv,text/csv" hidden onChange={handleImportar} />
        </div>

        {qtdProblemas > 0 && (
          <p className={styles.erro} role="alert">
            {qtdProblemas === 1
              ? '1 linha com problema não entra no dashboard até ser corrigida.'
              : `${qtdProblemas} linhas com problema não entram no dashboard até serem corrigidas.`}
          </p>
        )}
        {aviso && <p className={aviso.tipo === 'erro' ? styles.erro : styles.aviso}>{aviso.texto}</p>}
        <p className={styles.rodape}>Salvo junto com este relatório. Para o e-mail diário, tire um print do painel ou use Imprimir / Salvar PDF do dashboard.</p>
      </div>
    </section>
  );
}

export default PainelComissionamento;
