import { memo, useMemo } from 'react';
import CampoBacklog from './CampoBacklog';
import { COLUNAS_EDITAVEIS } from '../constants/backlog';
import { useColagemBacklog } from '../hooks/useColagemBacklog';
import { COLUNAS_DA_PLANILHA } from '../utils/colagemBacklog';
import base from '../pages/ListaRelatorios.module.css';
import botoes from '../pages/SolicitacoesAcesso.module.css';
import formulario from './JobsDoBot.module.css';
import styles from './ColagemBacklog.module.css';

const contar = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Index de cada linha colada que já existe no backlog ou se repete na própria colagem. */
function acharRepetidos(coladas, existentes) {
  const vistos = new Set(existentes.map(({ indice }) => indice).filter(Boolean));
  const repetidos = new Set();
  for (const { id, campos } of coladas) {
    const indice = campos.indice.trim();
    if (indice && vistos.has(indice)) repetidos.add(id);
    vistos.add(indice);
  }
  return repetidos;
}

/**
 * Várias linhas de uma vez: cola as colunas da planilha, preenche o resto à mão
 * e grava tudo junto.
 * @param {{
 *   existentes: import('../constants/backlog').LinhaBacklog[],
 *   ocultas: import('../constants/backlog').Coluna[],
 *   enviando: boolean,
 *   onAdicionar: (linhas: Record<string, string | number | null>[]) => void,
 *   onCancelar: () => void,
 * }} props
 */
function ColagemBacklog({ existentes, ocultas, enviando, onAdicionar, onCancelar }) {
  const { linhas, chavesColadas, ignoradas, erro, colar, alterar, remover, interpretar } = useColagemBacklog();
  const repetidos = useMemo(() => acharRepetidos(linhas, existentes), [linhas, existentes]);
  const coladas = useMemo(() => COLUNAS_EDITAVEIS.filter(({ chave }) => chavesColadas.has(chave)), [chavesColadas]);
  // Obrigatória aparece sempre: sem ela na tela, não haveria como corrigir a linha
  const aPreencher = useMemo(() => COLUNAS_EDITAVEIS.filter((coluna) => (
    !chavesColadas.has(coluna.chave) && (coluna.obrigatoria || !ocultas.includes(coluna))
  )), [chavesColadas, ocultas]);
  const colunas = useMemo(() => [...coladas, ...aPreencher], [coladas, aPreencher]);
  const comAviso = linhas.reduce((soma, { avisos }) => soma + Object.keys(avisos).length, 0);

  const handleAdicionar = () => {
    const valores = interpretar();
    if (valores) onAdicionar(valores);
  };
  const handleCancelar = () => {
    const quantas = contar(linhas.length, 'linha colada', 'linhas coladas');
    if (linhas.length === 0 || window.confirm(`Descartar ${quantas}?`)) onCancelar();
  };

  return (
    <section className={formulario.cartao} aria-label="Colar da planilha">
      <h2 className={formulario.titulo}>Colar da planilha</h2>
      <p className={styles.instrucao}>
        Copie as linhas na planilha com as colunas nesta ordem. Se a ordem for outra, copie junto a linha de títulos.
      </p>
      <ol className={styles.ordem}>
        {COLUNAS_DA_PLANILHA.map(({ titulo }) => <li key={titulo}>{titulo}</li>)}
      </ol>
      <textarea
        className={styles.alvo}
        rows={linhas.length > 0 ? 1 : 3}
        aria-label="Área de colagem"
        placeholder={linhas.length > 0 ? 'Cole aqui para acrescentar mais linhas' : 'Clique aqui e cole com Ctrl+V'}
        value=""
        onChange={() => {}} // só recebe colagem; o que for digitado é ignorado
        onPaste={(e) => {
          e.preventDefault();
          colar(e.clipboardData.getData('text/plain'));
        }}
      />
      {erro && <p className={base.erro} role="alert">{erro}</p>}
      {ignoradas.length > 0 && (
        <p className={styles.instrucao}>Colunas que não existem no backlog e foram ignoradas: {ignoradas.join(', ')}.</p>
      )}

      {linhas.length > 0 && (
        <div className={styles.rolagem}>
          <table className={styles.tabela}>
            <thead>
              <tr>
                <th rowSpan={2} className={styles.fixa}>Linha</th>
                <th colSpan={coladas.length}>Da planilha</th>
                {aPreencher.length > 0 && <th colSpan={aPreencher.length} className={styles.aMao}>Preencher à mão</th>}
              </tr>
              <tr>
                {colunas.map(({ chave, rotulo, largura, obrigatoria }) => (
                  <th key={chave} className={chavesColadas.has(chave) ? undefined : styles.aMao} style={{ minWidth: largura }}>
                    {rotulo}{obrigatoria && ' *'}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linhas.map((linha, i) => (
                <LinhaColada
                  key={linha.id}
                  numero={i + 1}
                  linha={linha}
                  colunas={colunas}
                  repetida={repetidos.has(linha.id)}
                  onAlterar={alterar}
                  onRemover={remover}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {repetidos.size > 0 && (
        <p className={styles.atencao} role="status">
          {contar(repetidos.size, 'linha tem', 'linhas têm')} um Index que já está no backlog ou se repete aqui.
          Remova o que não quiser duplicar.
        </p>
      )}
      {comAviso > 0 && (
        <p className={styles.erro} role="alert">
          {contar(comAviso, 'campo precisa', 'campos precisam')} de atenção, em vermelho na tabela.
        </p>
      )}

      <div className={botoes.acoes}>
        {linhas.length > 0 && (
          <button type="button" className={botoes.btnAprovar} onClick={handleAdicionar} disabled={enviando}>
            {enviando ? 'Salvando...' : `Adicionar ${contar(linhas.length, 'linha', 'linhas')}`}
          </button>
        )}
        <button type="button" className={botoes.btnSecundario} onClick={handleCancelar} disabled={enviando}>Cancelar</button>
      </div>
    </section>
  );
}

// memo: digitar em uma linha não redesenha as outras
const LinhaColada = memo(function LinhaColada({ numero, linha, colunas, repetida, onAlterar, onRemover }) {
  return (
    <tr>
      <th scope="row" className={`${styles.fixa} ${repetida ? styles.repetida : ''}`}>
        <span>{linha.campos.so ? `SO ${linha.campos.so}` : `Linha ${numero}`}</span>
        <button
          type="button"
          className={base.btnLink}
          aria-label={`Remover a linha ${numero}`}
          onClick={() => onRemover(linha.id)}
        >
          Remover
        </button>
      </th>
      {colunas.map((coluna) => {
        const { chave, rotulo } = coluna;
        const aviso = linha.avisos[chave];
        return (
          <td key={chave}>
            <CampoBacklog
              coluna={coluna}
              value={linha.campos[chave]}
              onChange={(digitado) => onAlterar(linha.id, chave, digitado)}
              aria-label={`${rotulo}, linha ${numero}`}
              aria-invalid={Boolean(aviso)}
            />
            {aviso && <span className={styles.erro}>{aviso}</span>}
          </td>
        );
      })}
    </tr>
  );
});

export default ColagemBacklog;
