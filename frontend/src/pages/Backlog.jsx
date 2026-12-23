import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import ComIcone from '../components/ComIcone';
import { SugestoesBacklog } from '../components/CampoBacklog';
import VisaoCompletaBacklog from '../components/VisaoCompletaBacklog';
import VisaoParcialBacklog from '../components/VisaoParcialBacklog';
import { COLUNAS_EDITAVEIS } from '../constants/backlog';
import { useBacklog } from '../hooks/useBacklog';
import { useColunasBacklog } from '../hooks/useColunasBacklog';
import base from './ListaRelatorios.module.css';
import botoes from './SolicitacoesAcesso.module.css';
import styles from './Backlog.module.css';

/** Formas de ver o backlog, na ordem da chave. Visão nova = entrada nova aqui. */
const VISOES = {
  parcial: {
    rotulo: 'Parcial',
    instrucao: 'Só para consulta. Selecione uma ou mais áreas para ver as SOs. Em amarelo, o que muda entre as linhas da mesma SO.',
    Visao: VisaoParcialBacklog,
  },
  completo: {
    rotulo: 'Completo',
    instrucao: 'Clique em uma célula para editar. Enter salva e Esc cancela.',
    Visao: VisaoCompletaBacklog,
  },
};
const VISAO_INICIAL = 'parcial';

/**
 * Tela do admin: o backlog de serviços, para editar como planilha ou consultar por área.
 * @param {{
 *   repositorio: import('../repositories/SupabaseBacklogRepository').SupabaseBacklogRepository,
 *   colunasRepository: import('../repositories/SupabaseColunasBacklogRepository').SupabaseColunasBacklogRepository,
 *   onVoltar: () => void,
 * }} props
 */
function Backlog({ repositorio, colunasRepository, onVoltar }) {
  const backlog = useBacklog(repositorio);
  const colunas = useColunasBacklog(colunasRepository);
  const [visao, setVisao] = useState(VISAO_INICIAL);
  const estado = colunas.carregando && backlog.estado === 'pronto' ? 'carregando' : backlog.estado;
  const { Visao, instrucao } = VISOES[visao];

  return (
    <div className={styles.container}>
      <header className={`${base.cabecalho} ${styles.cabecalho}`}>
        <div>
          <h1 className={base.titulo}>Backlog</h1>
          <p className={base.subtitulo}>{instrucao}</p>
        </div>
        <div className={styles.acoes}>
          <div className={`${base.filtros} ${styles.visoes}`} role="group" aria-label="Visual do backlog">
            {Object.entries(VISOES).map(([chave, { rotulo }]) => (
              <button
                key={chave}
                type="button"
                className={chave === visao ? base.filtroAtivo : base.filtro}
                aria-pressed={chave === visao}
                onClick={() => setVisao(chave)}
              >
                {rotulo}
              </button>
            ))}
          </div>
          <button type="button" className={botoes.btnSecundario} onClick={onVoltar}><ComIcone icone={ArrowLeft}>Voltar</ComIcone></button>
        </div>
      </header>

      {backlog.erro && <p className={base.erro} role="alert">{backlog.erro}</p>}
      {colunas.erro && <p className={base.erro} role="alert">{colunas.erro}</p>}

      {estado === 'carregando' && <p className={base.vazio}>Carregando o backlog...</p>}
      {estado === 'erro' && (
        <p className={base.erro} role="alert">
          Não foi possível carregar o backlog.{' '}
          <button type="button" className={base.btnLink} onClick={backlog.recarregar}>Tentar novamente</button>
        </p>
      )}
      {estado === 'pronto' && (
        <>
          <SugestoesBacklog colunas={COLUNAS_EDITAVEIS} linhas={backlog.linhas} />
          <Visao backlog={backlog} colunas={colunas} />
        </>
      )}
    </div>
  );
}

export default Backlog;
