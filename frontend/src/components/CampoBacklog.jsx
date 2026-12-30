const idDasSugestoes = (coluna) => `backlog-sugestoes-${coluna.chave}`;

/** Um campo para cada `campo` da estratégia de tipo (utils/tiposDeColuna). */
const DESENHAR = {
  texto: (coluna, props) => (
    <input
      type="text"
      autoComplete="off"
      inputMode={coluna.tipo.numerico ? 'decimal' : undefined}
      list={coluna.sugerir ? idDasSugestoes(coluna) : undefined}
      {...props}
    />
  ),
  textoLongo: (_coluna, props) => <textarea rows={4} {...props} />,
  data: (_coluna, props) => <input type="date" {...props} />,
  opcoes: (coluna, props) => {
    // Um valor antigo que saiu da lista não pode sumir ao abrir a célula
    const foraDaLista = props.value && !coluna.opcoes.includes(props.value);
    return (
      <select {...props}>
        <option value="">(vazio)</option>
        {foraDaLista && <option>{props.value}</option>}
        {coluna.opcoes.map((opcao) => <option key={opcao}>{opcao}</option>)}
      </select>
    );
  },
};

/**
 * Campo de edição de uma coluna, usado na célula e no formulário de nova linha.
 * As demais props (id, className, onKeyDown...) vão direto para o campo.
 * @param {{
 *   coluna: import('../constants/backlog').Coluna,
 *   value: string,
 *   onChange: (digitado: string) => void,
 * }} props
 */
function CampoBacklog({ coluna, onChange, ...props }) {
  return DESENHAR[coluna.tipo.campo](coluna, { ...props, onChange: (e) => onChange(e.target.value) });
}

/**
 * O que já foi usado nas colunas com `sugerir`, para os campos oferecerem ao digitar.
 * @param {{
 *   colunas: import('../constants/backlog').Coluna[],
 *   linhas: import('../constants/backlog').LinhaBacklog[],
 * }} props
 */
export function SugestoesBacklog({ colunas, linhas }) {
  return colunas.filter((coluna) => coluna.sugerir).map((coluna) => {
    const usados = new Set(linhas.map((linha) => linha[coluna.chave]).filter(Boolean));
    return (
      <datalist key={coluna.chave} id={idDasSugestoes(coluna)}>
        {[...usados].sort(coluna.tipo.comparar).map((valor) => <option key={valor} value={valor} />)}
      </datalist>
    );
  });
}

export default CampoBacklog;
