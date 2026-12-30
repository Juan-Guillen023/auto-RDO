import { useEffect, useState } from 'react';
import { CalendarDays, Download, HardHat } from 'lucide-react';
import { Link } from 'react-router';
import ComIcone from '../components/ComIcone';
import { estaFinalizado, porCampos, porAssinatura, combinar, FILTROS_VAZIOS } from '../utils/filtrosRelatorio';
import FiltrosRelatorio from '../components/FiltrosRelatorio';
import AnexosAssinados from '../components/AnexosAssinados';
import TituloRelatorio from '../components/TituloRelatorio';
import { formatarIdentificacao, formatarPeriodo } from '../utils/formatacaoRelatorio';
import { nomeDoArquivo } from '../services/nomesDeArquivo';
import { baixarBlob } from '../services/rdoService';
import { CAMINHOS } from '../rotas/caminhos';
// Mesma aparência da lista do técnico: os estilos são compartilhados de propósito
import styles from './ListaRelatorios.module.css';

/**
 * Tela do visualizador: relatórios finalizados, só com downloads (PDF e RDO assinado).
 * @param {{
 *   repositorio: Pick<import('../repositories/RelatorioRepository').RelatorioRepository, 'listar'>,
 *   pdfRepository: Pick<import('../repositories/SupabasePdfRepository').SupabasePdfRepository, 'baixar'>,
 *   rdoAssinadoRepository?: Pick<import('../repositories/SupabaseRdoAssinadoRepository').SupabaseRdoAssinadoRepository, 'listar' | 'baixar'> | null,
 *   apenasId?: string,   - mostra só este relatório (quem abriu o link dele)
 * }} props
 */
function ConsultaRelatorios({ repositorio, pdfRepository, rdoAssinadoRepository = null, apenasId }) {
  const [carga, setCarga] = useState({ estado: 'carregando', relatorios: [] });
  const [versao, setVersao] = useState(0); // incrementar = buscar a lista de novo
  const [baixandoId, setBaixandoId] = useState(null);
  const [erroDownload, setErroDownload] = useState(null);
  const [filtros, setFiltros] = useState(FILTROS_VAZIOS);
  const [anexos, setAnexos] = useState([]);
  const [anexoBaixandoId, setAnexoBaixandoId] = useState(null);

  useEffect(() => {
    let cancelado = false;
    repositorio.listar().then(
      // O banco já não envia os de outros em andamento; o filtro cobre os
      // próprios, de quem era técnico antes de virar visualizador
      (relatorios) => !cancelado && setCarga({ estado: 'pronto', relatorios: relatorios.filter(estaFinalizado) }),
      (err) => {
        console.error('Erro ao listar relatórios:', err);
        if (!cancelado) setCarga({ estado: 'erro', relatorios: [] });
      }
    );
    return () => { cancelado = true; };
  }, [repositorio, versao]);

  // Só leitura: o visualizador baixa o RDO assinado, mas não envia nem remove
  useEffect(() => {
    if (!rdoAssinadoRepository) return undefined;
    let cancelado = false;
    rdoAssinadoRepository.listar().then(
      (lista) => !cancelado && setAnexos(lista),
      (err) => console.error('Erro ao listar RDOs assinados:', err)
    );
    return () => { cancelado = true; };
  }, [rdoAssinadoRepository, versao]);

  const idsAssinados = new Set(anexos.map((a) => a.relatorioId));
  const relatorios = apenasId ? carga.relatorios.filter(({ id }) => id === apenasId) : carga.relatorios;
  const visiveis = relatorios.filter(combinar(porCampos(filtros), porAssinatura(filtros.assinatura, idsAssinados)));

  const handleBaixarAssinado = async (anexo) => {
    setAnexoBaixandoId(anexo.id);
    setErroDownload(null);
    try {
      baixarBlob(await rdoAssinadoRepository.baixar(anexo), anexo.nomeOriginal);
    } catch (err) {
      console.error('Erro ao baixar RDO assinado:', err);
      setErroDownload('Não foi possível baixar o RDO assinado. Tente novamente.');
    } finally {
      setAnexoBaixandoId(null);
    }
  };

  const handleBaixarPdf = async (relatorio) => {
    setBaixandoId(relatorio.id);
    setErroDownload(null);
    try {
      // Sem número calculado: o visualizador não vê os relatórios em andamento,
      // e contar só os finalizados daria um número errado
      baixarBlob(await pdfRepository.baixar(relatorio.id), nomeDoArquivo('rdo', relatorio));
    } catch (err) {
      console.error('Erro ao baixar PDF arquivado:', err);
      setErroDownload('Não foi possível baixar o PDF. Se o erro continuar, peça ao técnico para reabrir e finalizar o relatório novamente.');
    } finally {
      setBaixandoId(null);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.cabecalho}>
        <div>
          <h1 className={styles.titulo}>Relatórios finalizados</h1>
          <p className={styles.subtitulo}>Consulte os relatórios e baixe o PDF</p>
        </div>
        {apenasId && <Link className={styles.linkVerTodos} to={CAMINHOS.inicio}>Ver todos os relatórios</Link>}
      </header>

      {erroDownload && <p className={styles.erro} role="alert">{erroDownload}</p>}

      {carga.estado === 'carregando' && <p className={styles.vazio}>Carregando relatórios...</p>}

      {carga.estado === 'erro' && (
        <div className={styles.erro} role="alert">
          Não foi possível carregar os relatórios. Verifique sua conexão.{' '}
          <button type="button" className={styles.btnLink} onClick={() => setVersao((v) => v + 1)}>
            Tentar novamente
          </button>
        </div>
      )}

      {carga.estado === 'pronto' && relatorios.length === 0 && (
        <p className={styles.vazio}>
          {apenasId ? 'Este relatório não existe ou ainda não foi finalizado.' : 'Nenhum relatório finalizado.'}
        </p>
      )}

      {!apenasId && relatorios.length > 0 && (
        <FiltrosRelatorio
          filtros={filtros}
          onChange={setFiltros}
          encontrados={visiveis.length}
          total={relatorios.length}
          mostrarAssinatura={Boolean(rdoAssinadoRepository)}
        />
      )}

      {relatorios.length > 0 && visiveis.length === 0 && (
        <p className={styles.vazio}>Nenhum relatório encontrado com esses filtros.</p>
      )}

      {visiveis.length > 0 && (
        <ul className={styles.lista}>
          {visiveis.map((relatorio) => (
            <li key={relatorio.id} className={styles.item}>
              <div className={styles.itemSomenteLeitura}>
                <TituloRelatorio numero={relatorio.numero} cliente={relatorio.cliente} />
                <span className={styles.itemInfo}><ComIcone icone={HardHat}>{formatarIdentificacao(relatorio)}</ComIcone></span>
                <span className={styles.itemDetalhe}><ComIcone icone={CalendarDays}>{formatarPeriodo(relatorio)}</ComIcone></span>
              </div>

              <button
                type="button"
                className={styles.btnPdf}
                onClick={() => handleBaixarPdf(relatorio)}
                disabled={baixandoId === relatorio.id}
                aria-label={`Baixar PDF do relatório ${relatorio.cliente || 'sem cliente'}`}
              >
                {baixandoId === relatorio.id ? '...' : <ComIcone icone={Download}>PDF</ComIcone>}
              </button>

              <AnexosAssinados
                anexos={anexos.filter((a) => a.relatorioId === relatorio.id)}
                ocupadoId={anexoBaixandoId}
                onBaixar={handleBaixarAssinado}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default ConsultaRelatorios;
