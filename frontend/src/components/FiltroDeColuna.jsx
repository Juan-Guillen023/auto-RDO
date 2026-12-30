import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import ComIcone from './ComIcone';
import { contem } from '../utils/filtrosBacklog';
import botoes from '../pages/SolicitacoesAcesso.module.css';
import base from '../pages/ListaRelatorios.module.css';
import styles from './FiltroDeColuna.module.css';

const LARGURA = 290;
const ALTURA_MAXIMA = 440;
const MARGEM = 8;

const ORDENS = [
  { direcao: 'asc', rotulo: 'Crescente', icone: ArrowUp },
  { direcao: 'desc', rotulo: 'Decrescente', icone: ArrowDown },
];

/**
 * Menu de uma coluna, como o do Excel: ordenar, buscar e marcar os valores.
 * @param {{
 *   coluna: import('../constants/backlog').Coluna,
 *   opcoes: { texto: string, quantidade: number }[],
 *   aceitos: Set<string> | undefined,
 *   ordem: import('../utils/filtrosBacklog').Ordem,
 *   ancora: DOMRect,
 *   onOrdenar: (ordem: import('../utils/filtrosBacklog').Ordem) => void,
 *   onFiltrar: (aceitos: Set<string> | null) => void,
 *   onFechar: () => void,
 * }} props
 */
function FiltroDeColuna({ coluna, opcoes, aceitos, ordem, ancora, onOrdenar, onFiltrar, onFechar }) {
  const todos = opcoes.map(({ texto }) => texto);
  const iniciais = () => new Set(aceitos ? todos.filter((texto) => aceitos.has(texto)) : todos);

  const [marcados, setMarcados] = useState(iniciais);
  const [busca, setBusca] = useState('');
  const menu = useRef(null);
  useFecharAoSair(menu, onFechar);

  const encontradas = opcoes.filter(({ texto }) => contem(texto, busca));
  const todasMarcadas = encontradas.length > 0 && encontradas.every(({ texto }) => marcados.has(texto));

  // Buscar já marca só o que foi encontrado; apagar a busca volta ao que estava
  const handleBusca = (texto) => {
    setBusca(texto);
    setMarcados(texto.trim() ? new Set(todos.filter((opcao) => contem(opcao, texto))) : iniciais());
  };

  const handleMarcar = (texto) => setMarcados((atuais) => {
    const novos = new Set(atuais);
    if (!novos.delete(texto)) novos.add(texto);
    return novos;
  });

  const handleAplicar = (e) => {
    e.preventDefault();
    onFiltrar(marcados.size === todos.length ? null : marcados);
    onFechar();
  };

  const handleOrdenar = (direcao) => {
    const jaEstaAssim = ordem?.chave === coluna.chave && ordem.direcao === direcao;
    onOrdenar(jaEstaAssim ? null : { chave: coluna.chave, direcao });
    onFechar();
  };

  // Coluna perto do fim da janela: o menu sobe o necessário para caber inteiro
  const topo = Math.max(MARGEM, Math.min(ancora.bottom + 4, window.innerHeight - ALTURA_MAXIMA - MARGEM));
  const posicao = {
    top: topo,
    left: Math.max(MARGEM, Math.min(ancora.left, window.innerWidth - LARGURA - MARGEM)),
    width: LARGURA,
    maxHeight: Math.min(ALTURA_MAXIMA, window.innerHeight - topo - MARGEM),
  };

  return (
    <form ref={menu} className={styles.menu} style={posicao} aria-label={`Filtro de ${coluna.rotulo}`} onSubmit={handleAplicar}>
      <div className={styles.ordem}>
        {ORDENS.map(({ direcao, rotulo, icone }) => (
          <button
            key={direcao}
            type="button"
            className={botoes.btnSecundario}
            aria-pressed={ordem?.chave === coluna.chave && ordem.direcao === direcao}
            onClick={() => handleOrdenar(direcao)}
          >
            <ComIcone icone={icone}>{rotulo}</ComIcone>
          </button>
        ))}
      </div>

      <input
        type="search"
        className={styles.busca}
        placeholder="Buscar nesta coluna"
        aria-label={`Buscar em ${coluna.rotulo}`}
        value={busca}
        onChange={(e) => handleBusca(e.target.value)}
        autoFocus
      />

      <div className={styles.opcoes}>
        {encontradas.length === 0 && <p className={base.subtitulo}>Nada encontrado.</p>}
        {encontradas.length > 0 && (
          <label className={styles.opcao}>
            <input
              type="checkbox"
              checked={todasMarcadas}
              onChange={() => setMarcados(new Set(todasMarcadas ? [] : encontradas.map(({ texto }) => texto)))}
            />
            <strong>Selecionar tudo</strong>
          </label>
        )}
        {encontradas.map(({ texto, quantidade }) => (
          <label key={texto} className={styles.opcao}>
            <input type="checkbox" checked={marcados.has(texto)} onChange={() => handleMarcar(texto)} />
            <span className={styles.texto} title={texto}>{texto || '(vazio)'}</span>
            <span className={styles.quantidade}>{quantidade}</span>
          </label>
        ))}
      </div>

      <div className={styles.rodape}>
        <button type="submit" className={botoes.btnAprovar} disabled={marcados.size === 0}>Aplicar</button>
        {aceitos && (
          <button type="button" className={botoes.btnSecundario} onClick={() => { onFiltrar(null); onFechar(); }}>
            Limpar filtro
          </button>
        )}
      </div>
    </form>
  );
}

/** Fecha com Esc, clique fora ou ao rolar a página, que deixaria o menu longe da coluna. */
function useFecharAoSair(elemento, onFechar) {
  useEffect(() => {
    const aoClicar = (e) => { if (!elemento.current?.contains(e.target)) onFechar(); };
    const aoTeclar = (e) => { if (e.key === 'Escape') onFechar(); };
    document.addEventListener('pointerdown', aoClicar);
    document.addEventListener('keydown', aoTeclar);
    window.addEventListener('scroll', onFechar);
    return () => {
      document.removeEventListener('pointerdown', aoClicar);
      document.removeEventListener('keydown', aoTeclar);
      window.removeEventListener('scroll', onFechar);
    };
  }, [elemento, onFechar]);
}

export default FiltroDeColuna;
