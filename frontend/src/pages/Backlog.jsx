import { useCallback, useState } from 'react';
import ColunasExcluidas from '../components/ColunasExcluidas';
import NovaLinhaBacklog from '../components/NovaLinhaBacklog';
import TabelaBacklog from '../components/TabelaBacklog';
import { SugestoesBacklog } from '../components/CampoBacklog';
import { COLUNAS_EDITAVEIS, horasTotais } from '../constants/backlog';
import { useBacklog } from '../hooks/useBacklog';
import { useColunasBacklog } from '../hooks/useColunasBacklog';
import { useFiltrosBacklog } from '../hooks/useFiltrosBacklog';
import { TIPOS } from '../utils/tiposDeColuna';
import base from './ListaRelatorios.module.css';
import botoes from './SolicitacoesAcesso.module.css';
import styles from './Backlog.module.css';

const contarLinhas = (n) => (n === 1 ? '1 linha' : `${n} linhas`);

/**
 * Tela do admin: o backlog de serviços, editável como numa planilha.
 * @param {{
 *   repositorio: import('../repositories/SupabaseBacklogRepository').SupabaseBacklogRepository,
 *   colunasRepository: import('../repositories/SupabaseColunasBacklogRepository').SupabaseColunasBacklogRepository,
 *   onVoltar: () => void,
 * }} props
 */
function Backlog({ repositorio, colunasRepository, onVoltar }) {
  const backlog = useBacklog(repositorio);
  const colunas = useColunasBacklog(colunasRepository);
  const filtro = useFiltrosBacklog(backlog.linhas, colunas.visiveis);
  const estado = colunas.carregando && backlog.estado === 'pronto' ? 'carregando' : backlog.estado;
  const [selecionadas, setSelecionadas] = useState(() => new Set());
  const [adicionando, setAdicionando] = useState(false);
  const [editandoColunas, setEditandoColunas] = useState(false);
  const [aviso, setAviso] = useState(null); // { texto, linhaId? }

  // Só vale o que está à vista: ninguém remove sem querer uma linha que o filtro escondeu
  const paraRemover = filtro.visiveis.filter(({ id }) => selecionadas.has(id));

  const handleSelecionar = useCallback((id) => setSelecionadas((atuais) => {
    const novas = new Set(atuais);
    if (!novas.delete(id)) novas.add(id);
    return novas;
  }), []);

  const handleExcluirColuna = (chave) => {
    filtro.filtrarColuna(chave, null); // senão o filtro voltaria junto com a coluna
    colunas.ocultar(chave);
  };

  const handleAdicionar = async (valores) => {
    setAviso(null);
    const nova = await backlog.adicionar(valores);
    if (!nova) return;
    setAdicionando(false);
    filtro.limpar(); // um filtro ativo poderia esconder a linha recém-criada
    setAviso({ texto: `Linha da SO ${nova.so} adicionada.`, linhaId: nova.id });
  };

  const handleRemover = async () => {
    const quantas = contarLinhas(paraRemover.length);
    if (!window.confirm(`Remover ${quantas} do backlog? Não dá para desfazer.`)) return;
    setAviso(null);
    const removidas = await backlog.excluir(paraRemover.map(({ id }) => id));
    if (!removidas) return;
    setSelecionadas(new Set());
    setAviso({ texto: removidas.length === 1 ? '1 linha removida.' : `${removidas.length} linhas removidas.` });
  };

  return (
    <div className={styles.container}>
      <header className={`${base.cabecalho} ${styles.cabecalho}`}>
        <div>
          <h1 className={base.titulo}>Backlog</h1>
          <p className={base.subtitulo}>Clique em uma célula para editar. Enter salva e Esc cancela.</p>
        </div>
        <button type="button" className={botoes.btnSecundario} onClick={onVoltar}>← Voltar</button>
      </header>

      {backlog.erro && <p className={base.erro} role="alert">{backlog.erro}</p>}
      {colunas.erro && <p className={base.erro} role="alert">{colunas.erro}</p>}
      {aviso && <p className={botoes.aviso} role="status">{aviso.texto}</p>}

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

          {adicionando && (
            <NovaLinhaBacklog
              colunas={COLUNAS_EDITAVEIS}
              ocultas={colunas.ocultas}
              enviando={backlog.enviando}
              onAdicionar={handleAdicionar}
              onCancelar={() => setAdicionando(false)}
            />
          )}

          <Totais linhas={filtro.visiveis} />

          <div className={styles.barra}>
            <input
              type="search"
              className={`${base.buscaCampo} ${styles.busca}`}
              placeholder="Buscar em todas as colunas"
              aria-label="Buscar em todas as colunas"
              value={filtro.busca}
              onChange={(e) => filtro.buscar(e.target.value)}
            />
            {filtro.filtrando && (
              <button type="button" className={botoes.btnSecundario} onClick={filtro.limpar}>Limpar filtros</button>
            )}
            {paraRemover.length > 0 && (
              <button type="button" className={botoes.btnRecusar} onClick={handleRemover} disabled={backlog.enviando}>
                Remover {contarLinhas(paraRemover.length)}
              </button>
            )}
            <button
              type="button"
              className={botoes.btnSecundario}
              aria-pressed={editandoColunas}
              onClick={() => setEditandoColunas((editando) => !editando)}
            >
              {editandoColunas ? 'Concluir edição' : 'Editar colunas'}
            </button>
            {!adicionando && (
              <button type="button" className={botoes.btnAprovar} onClick={() => setAdicionando(true)}>+ Nova linha</button>
            )}
          </div>

          {editandoColunas && <ColunasExcluidas colunas={colunas.ocultas} onRestaurar={colunas.restaurar} />}

          {/* A tabela continua na tela mesmo sem resultado: é nela que se desfaz o filtro */}
          <TabelaBacklog
            colunas={colunas.visiveis}
            editandoColunas={editandoColunas}
            onExcluirColuna={handleExcluirColuna}
            filtro={filtro}
            selecionadas={selecionadas}
            destacada={aviso?.linhaId ?? null}
            onSelecionar={handleSelecionar}
            onSelecionarVisiveis={(marcar) => (
              setSelecionadas(new Set(marcar ? filtro.visiveis.map(({ id }) => id) : []))
            )}
            onAlterar={backlog.alterarCelula}
          />
          {filtro.visiveis.length === 0 && (
            <p className={base.vazio}>
              {filtro.filtrando ? 'Nenhuma linha com esses filtros.' : 'O backlog está vazio.'}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** Totais do que está à vista, como no topo da planilha. */
function Totais({ linhas }) {
  const somar = (valorDe) => linhas.reduce((soma, linha) => soma + (valorDe(linha) ?? 0), 0);
  const totais = [
    ['Linhas', TIPOS.numero.formatar(linhas.length)],
    ['SOs', TIPOS.numero.formatar(new Set(linhas.map(({ so }) => so)).size)],
    ['Valor', `US$ ${TIPOS.moeda.formatar(somar((linha) => linha.valor_usd))}`],
    ['Diárias', TIPOS.numero.formatar(somar((linha) => linha.diarias))],
    ['Horas', TIPOS.numero.formatar(somar(horasTotais))],
  ];
  return (
    <dl className={styles.totais}>
      {totais.map(([rotulo, valor]) => (
        <div key={rotulo}><dt>{rotulo}</dt><dd>{valor}</dd></div>
      ))}
    </dl>
  );
}

export default Backlog;
