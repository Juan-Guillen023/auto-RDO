import { useEffect, useRef, useState } from 'react';
import CampoBacklog from './CampoBacklog';
import { interpretarCelula, textoDaCelula, valorDaCelula } from '../constants/backlog';
import { ValorInvalidoError } from '../utils/tiposDeColuna';
import styles from './TabelaBacklog.module.css';

/**
 * Célula do backlog. Sem `onAlterar` é só leitura; com ele, clique (ou Enter) edita; Enter ou sair do campo grava; Esc desiste.
 * @param {{
 *   coluna: import('../constants/backlog').Coluna,
 *   linha: import('../constants/backlog').LinhaBacklog,
 *   onAlterar?: (linha: object, chave: string, valor: string | number | null) => void,
 * }} props
 */
function CelulaBacklog({ coluna, linha, onAlterar }) {
  const [editando, setEditando] = useState(false);
  const celula = useRef(null);
  const classes = [coluna.tipo.numerico && styles.numero, coluna.calcular && styles.calculada];

  if (coluna.calcular) {
    return <td className={juntar(classes)} title="Calculado automaticamente">{textoDaCelula(coluna, linha)}</td>;
  }
  if (!onAlterar) {
    const divergentes = linha.divergencias?.[coluna.chave];
    return (
      <td
        className={juntar([...classes, divergentes && styles.divergente])}
        title={divergentes ? descreverDivergencia(coluna, divergentes) : textoDaCelula(coluna, linha) || undefined}
      >
        <Conteudo coluna={coluna} linha={linha} />
      </td>
    );
  }

  const fechar = ({ devolverFoco }) => {
    setEditando(false);
    if (devolverFoco) celula.current?.focus();
  };

  if (editando) {
    return (
      <td ref={celula} tabIndex={-1} className={juntar([...classes, styles.editando])}>
        <Editor coluna={coluna} linha={linha} onAlterar={onAlterar} onFechar={fechar} />
      </td>
    );
  }

  const handleKeyDown = (e) => {
    // Enter num link dentro da célula abre o link
    if (e.key !== 'Enter' || e.target !== e.currentTarget) return;
    e.preventDefault();
    setEditando(true);
  };

  return (
    <td
      ref={celula}
      tabIndex={0}
      className={juntar([...classes, styles.editavel])}
      title={textoDaCelula(coluna, linha) || undefined}
      onClick={() => setEditando(true)}
      onKeyDown={handleKeyDown}
    >
      <Conteudo coluna={coluna} linha={linha} />
    </td>
  );
}

const descreverDivergencia = (coluna, valores) => (
  `As linhas desta SO têm valores diferentes: ${valores.map(coluna.tipo.formatar).join(' | ')}`
);

const juntar = (classes) => classes.filter(Boolean).join(' ');

/** Uma apresentação para cada `exibicao` da estratégia de tipo (utils/tiposDeColuna). */
const EXIBICOES = {
  etiqueta: (texto, coluna) => <span className={`${styles.etiqueta} ${styles[coluna.tons?.[texto] ?? 'cinza']}`}>{texto}</span>,
  // Só http(s): um "javascript:" digitado na célula não pode virar link
  link: (texto) => (/^https?:\/\//i.test(texto) ? <BotaoDoLink endereco={texto} /> : texto),
};

function Conteudo({ coluna, linha }) {
  const texto = textoDaCelula(coluna, linha);
  const exibir = EXIBICOES[coluna.tipo.exibicao];
  return texto && exibir ? exibir(texto, coluna) : texto;
}

function BotaoDoLink({ endereco }) {
  return (
    <a
      className={styles.botaoLink}
      href={endereco}
      target="_blank"
      rel="noopener noreferrer"
      title="Abrir o documento em outra aba"
      onClick={(e) => e.stopPropagation()}
    >
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
        <path d="M4 1.75h5L12.5 5.2v9H4zM9 1.75V5.2h3.5M6.2 8.3h4.1M6.2 10.9h4.1" />
      </svg>
      Abrir doc
    </a>
  );
}

function Editor({ coluna, linha, onAlterar, onFechar }) {
  const [inicial] = useState(() => coluna.tipo.paraCampo(valorDaCelula(coluna, linha)));
  const [digitado, setDigitado] = useState(inicial);
  const [erro, setErro] = useState(null);
  const caixa = useRef(null);
  const encerrado = useRef(false); // fechar o campo também dispara o blur dele

  useEffect(() => {
    const campo = caixa.current.querySelector('input, textarea, select');
    campo.focus();
    campo.select?.();
  }, []);

  const encerrar = (devolverFoco) => {
    encerrado.current = true;
    onFechar({ devolverFoco });
  };

  const gravar = (devolverFoco) => {
    if (encerrado.current) return;
    if (digitado === inicial) {
      encerrar(devolverFoco);
      return;
    }
    try {
      const valor = interpretarCelula(coluna, digitado);
      encerrar(devolverFoco);
      onAlterar(linha, coluna.chave, valor);
    } catch (err) {
      if (!(err instanceof ValorInvalidoError)) throw err;
      setErro(err.message);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') encerrar(true);
    // Shift+Enter quebra a linha nos textos longos
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      gravar(true);
    }
  };

  return (
    <div ref={caixa}>
      <CampoBacklog
        coluna={coluna}
        value={digitado}
        onChange={setDigitado}
        onBlur={() => gravar(false)}
        onKeyDown={handleKeyDown}
        aria-label={coluna.rotulo}
        aria-invalid={Boolean(erro)}
      />
      {erro && <span className={styles.erroDaCelula} role="alert">{erro}</span>}
    </div>
  );
}

export default CelulaBacklog;
