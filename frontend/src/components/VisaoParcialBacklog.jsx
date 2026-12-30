import { useMemo, useState } from 'react';
import BarraBacklog from './BarraBacklog';
import TabelaBacklog from './TabelaBacklog';
import { COLUNAS_DA_VISAO_PARCIAL, COLUNA_AREA } from '../constants/backlog';
import { useFiltrosBacklog } from '../hooks/useFiltrosBacklog';
import { consolidarPorSo } from '../utils/consolidarPorSo';
import { TIPOS } from '../utils/tiposDeColuna';
import { agruparPorArea, somar } from '../utils/totaisBacklog';
import base from '../pages/ListaRelatorios.module.css';
import botoes from '../pages/SolicitacoesAcesso.module.css';
import styles from './VisaoParcialBacklog.module.css';

const nomeDaArea = (area) => area || 'Sem área';
const tomDaArea = (area) => styles[COLUNA_AREA.tons[area] ?? 'cinza'];

/**
 * Só consulta: um card por área. Cada card selecionado abre, abaixo, uma
 * tabela própria com uma linha por SO da área e menos colunas.
 * @param {{ backlog: ReturnType<typeof import('../hooks/useBacklog').useBacklog> }} props
 */
function VisaoParcialBacklog({ backlog }) {
  const [abertas, setAbertas] = useState(() => new Set()); // '' = linhas sem área
  const grupos = useMemo(() => (
    agruparPorArea(backlog.linhas)
      .map(({ area, linhas }) => ({ area, linhas: consolidarPorSo(linhas, COLUNAS_DA_VISAO_PARCIAL) }))
  ), [backlog.linhas]);

  const alternar = (area) => setAbertas((atuais) => {
    const novas = new Set(atuais);
    if (!novas.delete(area)) novas.add(area);
    return novas;
  });

  return (
    <>
      <div className={styles.cartoes} role="group" aria-label="Áreas">
        {grupos.map(({ area, linhas }) => (
          <CartaoDaArea
            key={area}
            area={area}
            linhas={linhas}
            aberta={abertas.has(area)}
            onAlternar={() => alternar(area)}
          />
        ))}
      </div>
      {grupos.filter(({ area }) => abertas.has(area)).map(({ area, linhas }) => (
        <LinhasDaArea key={area} area={area} linhas={linhas} onFechar={() => alternar(area)} />
      ))}
    </>
  );
}

/** Totais de um conjunto de SOs, no card e no título da tabela. */
function Resumo({ linhas }) {
  const totais = [
    ['SOs', linhas.length],
    ['Diárias', somar(linhas, (linha) => linha.diarias)],
  ];
  return (
    <>
      <span className={styles.valor}>US$ {TIPOS.moeda.formatar(somar(linhas, (linha) => linha.valor_usd))}</span>
      <span className={styles.detalhes}>
        {totais.map(([rotulo, valor]) => (
          <span key={rotulo}><strong>{TIPOS.numero.formatar(valor)}</strong> {rotulo}</span>
        ))}
      </span>
    </>
  );
}

function CartaoDaArea({ area, linhas, aberta, onAlternar }) {
  return (
    <button type="button" className={`${styles.cartao} ${tomDaArea(area)}`} aria-pressed={aberta} onClick={onAlternar}>
      <span className={styles.nome}>{nomeDaArea(area)}</span>
      <Resumo linhas={linhas} />
    </button>
  );
}

function LinhasDaArea({ area, linhas, onFechar }) {
  const filtro = useFiltrosBacklog(linhas, COLUNAS_DA_VISAO_PARCIAL);
  const nome = nomeDaArea(area);
  return (
    <section className={`${styles.secao} ${tomDaArea(area)}`} aria-label={nome}>
      <div className={styles.topo}>
        <h2 className={styles.titulo}>{nome}</h2>
        {/* Acompanha os filtros da tabela; o card mostra sempre a área inteira */}
        <Resumo linhas={filtro.visiveis} />
        <button type="button" className={`${botoes.btnSecundario} ${styles.fechar}`} onClick={onFechar}>Fechar</button>
      </div>
      <BarraBacklog filtro={filtro} />
      <TabelaBacklog colunas={COLUNAS_DA_VISAO_PARCIAL} filtro={filtro} />
      {filtro.visiveis.length === 0 && (
        <p className={base.vazio}>{filtro.filtrando ? 'Nenhuma SO com esses filtros.' : 'Nenhuma SO nesta área.'}</p>
      )}
    </section>
  );
}

export default VisaoParcialBacklog;
