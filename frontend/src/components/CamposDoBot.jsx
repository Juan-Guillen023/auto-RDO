import { useId, useState } from 'react';
import { descreverCampo } from '../constants/safetyApp';
import botoes from '../pages/SolicitacoesAcesso.module.css';
import styles from './JobsDoBot.module.css';

/**
 * Formulário montado a partir dos campos que a planilha do bot tem.
 * @param {{
 *   campos: { nome: string, tipo?: 'texto' | 'data' }[],
 *   iniciais: Record<string, string>,
 *   rotuloSalvar: string,
 *   enviando: boolean,
 *   onSalvar: (valores: Record<string, string>) => void,
 *   onCancelar?: () => void,
 * }} props
 */
function CamposDoBot({ campos, iniciais, rotuloSalvar, enviando, onSalvar, onCancelar }) {
  const prefixo = useId();
  const [valores, setValores] = useState(() => (
    Object.fromEntries(campos.map(({ nome }) => [nome, iniciais[nome] ?? '']))
  ));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSalvar(valores);
  };

  return (
    <form className={styles.formulario} onSubmit={handleSubmit}>
      <div className={styles.grade}>
        {campos.map((campo) => {
          const { rotulo, obrigatorio, tipoInput } = descreverCampo(campo);
          const id = `${prefixo}-${campo.nome}`;
          return (
            <div key={campo.nome} className={styles.campo}>
              <label htmlFor={id}>{rotulo}{obrigatorio && ' *'}</label>
              <input
                id={id}
                type={tipoInput}
                required={obrigatorio}
                maxLength={tipoInput === 'date' ? undefined : 300}
                autoComplete="off"
                value={valores[campo.nome]}
                onChange={(e) => setValores((atuais) => ({ ...atuais, [campo.nome]: e.target.value }))}
              />
            </div>
          );
        })}
      </div>
      <div className={botoes.acoes}>
        <button type="submit" className={botoes.btnAprovar} disabled={enviando}>
          {enviando ? 'Salvando...' : rotuloSalvar}
        </button>
        {onCancelar && (
          <button type="button" className={botoes.btnSecundario} onClick={onCancelar} disabled={enviando}>Cancelar</button>
        )}
      </div>
    </form>
  );
}

export default CamposDoBot;
