import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Download, HardHat, Mail, Paperclip, Trash2, Users } from 'lucide-react';
import { Link } from 'react-router';
import ComIcone from '../components/ComIcone';
import DraftBanner from '../components/DraftBanner';
import { loadDraft, clearDraft } from '../services/draftService';
import { useUsuario } from '../contexts/UsuarioContext';
import { doUsuario, deOutrosUsuarios, doAutor, emailsDosAutores, porCampos, porAssinatura, combinar, separarPorStatus, FILTROS_VAZIOS } from '../utils/filtrosRelatorio';
import FiltrosRelatorio from '../components/FiltrosRelatorio';
import AnexosAssinados from '../components/AnexosAssinados';
import TituloRelatorio from '../components/TituloRelatorio';
import { EXTENSOES_ACEITAS, ArquivoAssinadoInvalidoError } from '../repositories/SupabaseRdoAssinadoRepository';
import { formatarIdentificacao, formatarPeriodo } from '../utils/formatacaoRelatorio';
import { nomeDoArquivo } from '../services/nomesDeArquivo';
import { numerarRelatorios } from '../utils/numeroRelatorio';
import { baixarBlob } from '../services/rdoService';
import { CAMINHOS } from '../rotas/caminhos';
import styles from './ListaRelatorios.module.css';

const ROTULO_STATUS = {
  em_andamento: 'Em andamento',
  finalizado: 'Finalizado',
};

// Os ids são as chaves devolvidas por separarPorStatus
const ABAS_STATUS = [
  { id: 'emAndamento', rotulo: 'Em andamento' },
  { id: 'finalizados', rotulo: 'Finalizados' },
];

const formatarAtualizacao = (data) =>
  data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * "Meus relatórios": lista, abre, exclui e cria relatórios.
 * @param {{
 *   repositorio: import('../repositories/RelatorioRepository').RelatorioRepository,
 *   pdfRepository: import('../repositories/SupabasePdfRepository').SupabasePdfRepository | null,
 *   rdoAssinadoRepository?: import('../repositories/SupabaseRdoAssinadoRepository').SupabaseRdoAssinadoRepository | null,
 * }} props
 */
function ListaRelatorios({ repositorio, pdfRepository, rdoAssinadoRepository = null }) {
  const usuario = useUsuario();
  const [filtro, setFiltro] = useState('todos'); // 'todos' | 'meus'
  const [filtroEmail, setFiltroEmail] = useState(''); // '' = todos os técnicos
  const [abaStatus, setAbaStatus] = useState('emAndamento'); // chave de separarPorStatus
  const [filtros, setFiltros] = useState(FILTROS_VAZIOS); // task, PO, cliente, técnico, assinatura
  const [carga, setCarga] = useState({ estado: 'carregando', relatorios: [] });
  const [versao, setVersao] = useState(0); // incrementar = buscar a lista de novo
  const [erroAcao, setErroAcao] = useState(null);
  const [excluindoId, setExcluindoId] = useState(null);
  const [baixandoId, setBaixandoId] = useState(null);
  const [rascunhoLocal, setRascunhoLocal] = useState(loadDraft);
  const [importando, setImportando] = useState(false);
  const [anexos, setAnexos] = useState([]); // RDOs assinados de todos os relatórios visíveis
  const [enviandoId, setEnviandoId] = useState(null); // relatório recebendo um RDO assinado
  const [anexoOcupadoId, setAnexoOcupadoId] = useState(null); // anexo baixando ou sendo removido
  const inputArquivoRef = useRef(null);
  const relatorioDoEnvioRef = useRef(null); // relatório escolhido antes de abrir o seletor de arquivo

  useEffect(() => {
    let cancelado = false;
    repositorio.listar().then(
      (relatorios) => !cancelado && setCarga({ estado: 'pronto', relatorios }),
      (err) => {
        console.error('Erro ao listar relatórios:', err);
        if (!cancelado) setCarga((atual) => ({ ...atual, estado: 'erro' }));
      }
    );
    return () => { cancelado = true; };
  }, [repositorio, versao]);

  // Os anexos vêm à parte: se falharem, a lista continua funcionando, só sem eles
  useEffect(() => {
    if (!rdoAssinadoRepository) return undefined;
    let cancelado = false;
    rdoAssinadoRepository.listar().then(
      (lista) => !cancelado && setAnexos(lista),
      (err) => console.error('Erro ao listar RDOs assinados:', err)
    );
    return () => { cancelado = true; };
  }, [rdoAssinadoRepository, versao]);

  const recarregar = () => setVersao((v) => v + 1);
  const anexosDo = (relatorioId) => anexos.filter((a) => a.relatorioId === relatorioId);

  // Só um admin recebe relatórios de outros usuários (o RLS decide isso no
  // banco); a tela apenas reage ao que chegou, sem precisar saber quem é admin.
  const ehMeu = doUsuario(usuario.id);
  const relatorios = numerarRelatorios(carga.relatorios);
  const meus = relatorios.filter(ehMeu);
  const deOutros = relatorios.filter(deOutrosUsuarios(usuario.id));
  const temDeOutros = deOutros.length > 0;
  // As abas são disjuntas: "Todos" = relatórios da equipe, "Meus" = os próprios.
  // Sem relatórios de outros (usuário comum, ou admin após excluir o último),
  // as abas somem e a lista cai para os próprios — nunca fica vazia por engano.
  const naAbaEquipe = temDeOutros && filtro === 'todos';
  const emails = emailsDosAutores(deOutros);
  // Se o último relatório do técnico escolhido for excluído, o e-mail some da
  // lista; em vez de mostrar uma lista vazia, volta para "Todos os técnicos".
  const emailSelecionado = emails.includes(filtroEmail) ? filtroEmail : '';
  const daSelecao = naAbaEquipe ? deOutros.filter(doAutor(emailSelecionado)) : meus;
  // Os campos de busca valem para as duas abas de status; as contagens das
  // abas já mostram quantos sobraram em cada uma
  const idsAssinados = new Set(anexos.map((a) => a.relatorioId));
  const visiveis = daSelecao.filter(combinar(porCampos(filtros), porAssinatura(filtros.assinatura, idsAssinados)));
  const porStatus = separarPorStatus(visiveis);
  const daAba = porStatus[abaStatus];

  const handleExcluir = async (relatorio) => {
    const nome = relatorio.cliente || 'sem cliente';
    const avisoDeOutroUsuario = ehMeu(relatorio)
      ? ''
      : `\n\nATENÇÃO: este relatório é de outro usuário (${relatorio.tecnico || 'técnico não informado'}).`;
    const confirmou = window.confirm(
      `Excluir o relatório "${nome}" (${formatarPeriodo(relatorio)})?${avisoDeOutroUsuario}\n\nEsta ação não pode ser desfeita.`
    );
    if (!confirmou) return;

    setExcluindoId(relatorio.id);
    setErroAcao(null);
    try {
      await repositorio.excluir(relatorio.id);
      // Remove da tela sem buscar tudo de novo
      setCarga((atual) => ({ ...atual, relatorios: atual.relatorios.filter((r) => r.id !== relatorio.id) }));
    } catch (err) {
      console.error('Erro ao excluir relatório:', err);
      setErroAcao('Não foi possível excluir o relatório. Tente novamente.');
    } finally {
      setExcluindoId(null);
    }
  };

  const handleBaixarPdf = async (relatorio) => {
    setBaixandoId(relatorio.id);
    setErroAcao(null);
    try {
      baixarBlob(await pdfRepository.baixar(relatorio.id), nomeDoArquivo('rdo', relatorio));
    } catch (err) {
      console.error('Erro ao baixar PDF arquivado:', err);
      // Relatórios finalizados antes desta funcionalidade não têm PDF arquivado
      setErroAcao('PDF arquivado não encontrado. Reabra o relatório e finalize-o novamente para gerá-lo.');
    } finally {
      setBaixandoId(null);
    }
  };

  const handleEscolherAssinado = (relatorio) => {
    relatorioDoEnvioRef.current = relatorio;
    inputArquivoRef.current.value = ''; // permite escolher o mesmo arquivo de novo
    inputArquivoRef.current.click();
  };

  const handleEnviarAssinado = async (evento) => {
    const arquivo = evento.target.files?.[0];
    const relatorio = relatorioDoEnvioRef.current;
    if (!arquivo || !relatorio) return;

    setEnviandoId(relatorio.id);
    setErroAcao(null);
    try {
      const anexo = await rdoAssinadoRepository.enviar(relatorio.id, arquivo);
      setAnexos((atuais) => [...atuais, anexo]);
    } catch (err) {
      console.error('Erro ao enviar RDO assinado:', err);
      setErroAcao(err instanceof ArquivoAssinadoInvalidoError
        ? err.message
        : 'Não foi possível enviar o RDO assinado. Tente novamente.');
    } finally {
      setEnviandoId(null);
      relatorioDoEnvioRef.current = null;
    }
  };

  const handleBaixarAssinado = async (anexo) => {
    setAnexoOcupadoId(anexo.id);
    setErroAcao(null);
    try {
      baixarBlob(await rdoAssinadoRepository.baixar(anexo), anexo.nomeOriginal);
    } catch (err) {
      console.error('Erro ao baixar RDO assinado:', err);
      setErroAcao('Não foi possível baixar o RDO assinado. Tente novamente.');
    } finally {
      setAnexoOcupadoId(null);
    }
  };

  const handleRemoverAssinado = async (anexo) => {
    if (!window.confirm(`Remover o RDO assinado "${anexo.nomeOriginal}"?\n\nEsta ação não pode ser desfeita.`)) return;

    setAnexoOcupadoId(anexo.id);
    setErroAcao(null);
    try {
      await rdoAssinadoRepository.excluir(anexo);
      setAnexos((atuais) => atuais.filter((a) => a.id !== anexo.id));
    } catch (err) {
      console.error('Erro ao remover RDO assinado:', err);
      setErroAcao('Não foi possível remover o RDO assinado. Tente novamente.');
    } finally {
      setAnexoOcupadoId(null);
    }
  };

  const handleImportarRascunho = async () => {
    setImportando(true);
    setErroAcao(null);
    try {
      await repositorio.salvar({
        id: crypto.randomUUID(),
        campos: rascunhoLocal.campos,
        diasDados: rascunhoLocal.diasDados,
      });
      // Só apaga do navegador depois de garantido no banco
      clearDraft();
      setRascunhoLocal(null);
      recarregar();
    } catch (err) {
      console.error('Erro ao importar rascunho:', err);
      setErroAcao('Não foi possível importar o rascunho. Ele continua salvo neste navegador.');
    } finally {
      setImportando(false);
    }
  };

  const handleDescartarRascunho = () => {
    if (!window.confirm('Descartar o rascunho antigo deste navegador? Ele não poderá ser recuperado.')) return;
    clearDraft();
    setRascunhoLocal(null);
  };

  return (
    <div className={styles.container}>
      <header className={styles.cabecalho}>
        <div>
          <h1 className={styles.titulo}>Meus relatórios</h1>
          <p className={styles.subtitulo}>Continue um relatório em andamento ou comece um novo</p>
        </div>
        <Link className={styles.btnNovo} to={CAMINHOS.novoRelatorio}>+ Novo relatório</Link>
      </header>

      {rascunhoLocal && (
        <DraftBanner
          salvoEm={rascunhoLocal.savedAt ? new Date(rascunhoLocal.savedAt) : null}
          importando={importando}
          onImportar={handleImportarRascunho}
          onDescartar={handleDescartarRascunho}
        />
      )}

      {erroAcao && <p className={styles.erro} role="alert">{erroAcao}</p>}

      {rdoAssinadoRepository && (
        <input
          ref={inputArquivoRef}
          type="file"
          accept={EXTENSOES_ACEITAS}
          className={styles.inputArquivoOculto}
          onChange={handleEnviarAssinado}
          data-testid="input-rdo-assinado"
        />
      )}

      {carga.estado === 'carregando' && <p className={styles.vazio}>Carregando relatórios...</p>}

      {carga.estado === 'erro' && (
        <div className={styles.erro} role="alert">
          Não foi possível carregar seus relatórios. Verifique sua conexão.{' '}
          <button type="button" className={styles.btnLink} onClick={recarregar}>Tentar novamente</button>
        </div>
      )}

      {carga.estado === 'pronto' && carga.relatorios.length === 0 && (
        <p className={styles.vazio}>
          Nenhum relatório ainda. Clique em <strong>+ Novo relatório</strong> para começar.
        </p>
      )}

      {temDeOutros && (
        <div className={styles.filtros} role="group" aria-label="Filtrar relatórios">
          <button
            type="button"
            className={filtro === 'todos' ? styles.filtroAtivo : styles.filtro}
            aria-pressed={filtro === 'todos'}
            onClick={() => setFiltro('todos')}
          >
            Todos ({deOutros.length})
          </button>
          <button
            type="button"
            className={filtro === 'meus' ? styles.filtroAtivo : styles.filtro}
            aria-pressed={filtro === 'meus'}
            onClick={() => setFiltro('meus')}
          >
            Meus ({meus.length})
          </button>
        </div>
      )}

      {naAbaEquipe && (
        <div className={styles.buscaEmail}>
          <label htmlFor="filtro-email" className={styles.buscaRotulo}>Filtrar por e-mail do técnico</label>
          <select
            id="filtro-email"
            className={styles.buscaCampo}
            value={emailSelecionado}
            onChange={(e) => setFiltroEmail(e.target.value)}
          >
            <option value="">Todos os técnicos ({deOutros.length})</option>
            {emails.map((email) => (
              <option key={email} value={email}>
                {email} ({deOutros.filter(doAutor(email)).length})
              </option>
            ))}
          </select>
        </div>
      )}

      {filtro === 'meus' && temDeOutros && meus.length === 0 && (
        <p className={styles.vazio}>Você ainda não tem relatórios próprios.</p>
      )}

      {daSelecao.length > 0 && (
        <FiltrosRelatorio
          filtros={filtros}
          onChange={setFiltros}
          encontrados={visiveis.length}
          total={daSelecao.length}
          mostrarAssinatura={Boolean(rdoAssinadoRepository)}
        />
      )}

      {daSelecao.length > 0 && visiveis.length === 0 && (
        <p className={styles.vazio}>Nenhum relatório encontrado com esses filtros.</p>
      )}

      {visiveis.length > 0 && (
        <div className={`${styles.filtros} ${styles.abasStatus}`} role="group" aria-label="Filtrar por status">
          {ABAS_STATUS.map(({ id, rotulo }) => (
            <button
              key={id}
              type="button"
              className={abaStatus === id ? styles.filtroAtivo : styles.filtro}
              aria-pressed={abaStatus === id}
              onClick={() => setAbaStatus(id)}
            >
              {rotulo} ({porStatus[id].length})
            </button>
          ))}
        </div>
      )}

      {visiveis.length > 0 && daAba.length === 0 && (
        <p className={styles.vazio}>
          {abaStatus === 'finalizados' ? 'Nenhum relatório finalizado.' : 'Nenhum relatório em andamento.'}
        </p>
      )}

      {daAba.length > 0 && (
        <ul className={styles.lista}>
          {daAba.map((relatorio) => (
            <li key={relatorio.id} className={styles.item}>
              <Link className={styles.itemPrincipal} to={CAMINHOS.relatorio(relatorio.id)}>
                <TituloRelatorio numero={relatorio.numero} cliente={relatorio.cliente} />
                <span className={styles.itemInfo}><ComIcone icone={HardHat}>{formatarIdentificacao(relatorio)}</ComIcone></span>
                {!ehMeu(relatorio) && relatorio.autorEmail && (
                  <span className={styles.itemDetalhe}><ComIcone icone={Mail}>{relatorio.autorEmail}</ComIcone></span>
                )}
                <span className={styles.itemDetalhe}>
                  <ComIcone icone={CalendarDays}>
                    {formatarPeriodo(relatorio)} · Atualizado em {formatarAtualizacao(relatorio.atualizadoEm)}
                  </ComIcone>
                </span>
              </Link>

              {!ehMeu(relatorio) && (
                <span className={styles.seloOutro} title="Relatório de outro usuário (você pode editar e excluir como administrador)">
                  <ComIcone icone={Users}>Equipe</ComIcone>
                </span>
              )}

              <span className={`${styles.status} ${styles[relatorio.status]}`}>
                {ROTULO_STATUS[relatorio.status]}
              </span>

              {pdfRepository && relatorio.status === 'finalizado' && (
                <button
                  type="button"
                  className={styles.btnPdf}
                  onClick={() => handleBaixarPdf(relatorio)}
                  disabled={baixandoId === relatorio.id}
                  aria-label={`Baixar PDF do relatório ${relatorio.cliente || 'sem cliente'}`}
                >
                  {baixandoId === relatorio.id ? '...' : <ComIcone icone={Download}>PDF</ComIcone>}
                </button>
              )}

              {rdoAssinadoRepository && relatorio.status === 'finalizado' && (
                <button
                  type="button"
                  className={styles.btnAssinado}
                  onClick={() => handleEscolherAssinado(relatorio)}
                  disabled={enviandoId === relatorio.id}
                  title="Enviar o PDF do RDO assinado ou o e-mail (.eml/.msg) com o de acordo do cliente"
                  aria-label={`Adicionar RDO assinado ao relatório ${relatorio.cliente || 'sem cliente'}`}
                >
                  {enviandoId === relatorio.id ? 'Enviando...' : <ComIcone icone={Paperclip}>Adicionar RDO assinado</ComIcone>}
                </button>
              )}

              <button
                type="button"
                className={styles.btnExcluir}
                onClick={() => handleExcluir(relatorio)}
                disabled={excluindoId === relatorio.id}
                aria-label={`Excluir relatório ${relatorio.cliente || 'sem cliente'}`}
              >
                {excluindoId === relatorio.id ? '...' : <Trash2 size={16} aria-hidden="true" />}
              </button>

              {relatorio.status === 'finalizado' && (
                <AnexosAssinados
                  anexos={anexosDo(relatorio.id)}
                  ocupadoId={anexoOcupadoId}
                  onBaixar={handleBaixarAssinado}
                  onRemover={handleRemoverAssinado}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default ListaRelatorios;
