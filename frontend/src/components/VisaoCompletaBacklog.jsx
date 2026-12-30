import { useCallback, useState } from 'react';
import AdicionarAoBacklog from './AdicionarAoBacklog';
import BarraBacklog from './BarraBacklog';
import ColunasExcluidas from './ColunasExcluidas';
import TabelaBacklog from './TabelaBacklog';
import TotaisBacklog from './TotaisBacklog';
import { useFiltrosBacklog } from '../hooks/useFiltrosBacklog';
import base from '../pages/ListaRelatorios.module.css';
import botoes from '../pages/SolicitacoesAcesso.module.css';

const contarLinhas = (n) => (n === 1 ? '1 linha' : `${n} linhas`);

/**
 * Todas as linhas, com todas as colunas que não foram excluídas, para editar.
 * @param {{
 *   backlog: ReturnType<typeof import('../hooks/useBacklog').useBacklog>,
 *   colunas: ReturnType<typeof import('../hooks/useColunasBacklog').useColunasBacklog>,
 * }} props
 */
function VisaoCompletaBacklog({ backlog, colunas }) {
  const filtro = useFiltrosBacklog(backlog.linhas, colunas.visiveis);
  const [editandoColunas, setEditandoColunas] = useState(false);
  const [selecionadas, setSelecionadas] = useState(() => new Set());
  const [adicionando, setAdicionando] = useState(false);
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

  const handleAdicionar = async (linhas) => {
    setAviso(null);
    const novas = await backlog.adicionar(linhas);
    if (!novas) return;
    setAdicionando(false);
    filtro.limpar(); // um filtro ativo poderia esconder as linhas recém-criadas
    setAviso({
      texto: novas.length === 1 ? `Linha da SO ${novas[0].so} adicionada.` : `${novas.length} linhas adicionadas.`,
      linhaId: novas[0].id,
    });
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
    <>
      {aviso && <p className={botoes.aviso} role="status">{aviso.texto}</p>}

      {adicionando && (
        <AdicionarAoBacklog
          existentes={backlog.linhas}
          ocultas={colunas.ocultas}
          enviando={backlog.enviando}
          onAdicionar={handleAdicionar}
          onCancelar={() => setAdicionando(false)}
        />
      )}

      <TotaisBacklog linhas={filtro.visiveis} />

      <BarraBacklog filtro={filtro}>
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
      </BarraBacklog>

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
  );
}

export default VisaoCompletaBacklog;
