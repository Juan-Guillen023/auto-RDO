import { useId, useState } from 'react';
import CampoBacklog from './CampoBacklog';
import { interpretarCelula } from '../constants/backlog';
import { ValorInvalidoError } from '../utils/tiposDeColuna';
import botoes from '../pages/SolicitacoesAcesso.module.css';
import formulario from './JobsDoBot.module.css';
import styles from './NovaLinhaBacklog.module.css';

/**
 * Converte todos os campos, juntando os erros por coluna.
 * @returns {{ valores: Record<string, string | number | null>, erros: Record<string, string> }}
 */
function interpretarFormulario(colunas, digitados) {
  const valores = {};
  const erros = {};
  for (const coluna of colunas) {
    try {
      valores[coluna.chave] = interpretarCelula(coluna, digitados[coluna.chave]);
    } catch (err) {
      if (!(err instanceof ValorInvalidoError)) throw err;
      erros[coluna.chave] = err.message;
    }
  }
  return { valores, erros };
}

/**
 * Formulário de nova linha, montado a partir das colunas editáveis. As ocultas
 * não aparecem, mas são gravadas com o valor padrão delas.
 * @param {{
 *   colunas: import('../constants/backlog').Coluna[],
 *   ocultas: import('../constants/backlog').Coluna[],
 *   enviando: boolean,
 *   onAdicionar: (valores: Record<string, string | number | null>) => void,
 *   onCancelar: () => void,
 * }} props
 */
function NovaLinhaBacklog({ colunas, ocultas, enviando, onAdicionar, onCancelar }) {
  const prefixo = useId();
  const [digitados, setDigitados] = useState(() => (
    Object.fromEntries(colunas.map(({ chave, padrao }) => [chave, padrao ?? '']))
  ));
  const [erros, setErros] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault();
    const resultado = interpretarFormulario(colunas, digitados);
    setErros(resultado.erros);
    if (Object.keys(resultado.erros).length === 0) onAdicionar(resultado.valores);
  };

  return (
    <form className={formulario.cartao} onSubmit={handleSubmit} aria-label="Nova linha" noValidate>
      <h2 className={formulario.titulo}>Nova linha</h2>
      <div className={styles.grade}>
        {colunas.filter((coluna) => !ocultas.includes(coluna)).map((coluna) => {
          const { chave, rotulo, obrigatoria } = coluna;
          const id = `${prefixo}-${chave}`;
          return (
            <div key={chave} className={styles.campo}>
              <label htmlFor={id}>{rotulo}{obrigatoria && ' *'}</label>
              <CampoBacklog
                id={id}
                coluna={coluna}
                value={digitados[chave]}
                onChange={(valor) => setDigitados((atuais) => ({ ...atuais, [chave]: valor }))}
                aria-invalid={Boolean(erros[chave])}
              />
              {erros[chave] && <span className={styles.erro} role="alert">{erros[chave]}</span>}
            </div>
          );
        })}
      </div>
      <div className={botoes.acoes}>
        <button type="submit" className={botoes.btnAprovar} disabled={enviando}>
          {enviando ? 'Salvando...' : 'Adicionar linha'}
        </button>
        <button type="button" className={botoes.btnSecundario} onClick={onCancelar} disabled={enviando}>Cancelar</button>
      </div>
    </form>
  );
}

export default NovaLinhaBacklog;
