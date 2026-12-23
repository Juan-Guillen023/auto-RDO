import { useMemo, useState } from 'react';
import BarraBacklog from './BarraBacklog';
import TabelaBacklog from './TabelaBacklog';
import TotaisBacklog from './TotaisBacklog';
import { COLUNAS_DA_VISAO_PARCIAL, COLUNA_AREA } from '../constants/backlog';
import { useFiltrosBacklog } from '../hooks/useFiltrosBacklog';
import { TIPOS } from '../utils/tiposDeColuna';
import { agruparPorArea, contarSos, somar } from '../utils/totaisBacklog';
import base from '../pages/ListaRelatorios.module.css';
import botoes from '../pages/SolicitacoesAcesso.module.css';
import styles from './VisaoParcialBacklog.module.css';

const SEM_LINHAS = [];
const nomeDaArea = (area) => area || 'Sem área';

/**
 * Só consulta: um card por área; clicar abre as linhas dela, com menos colunas.
 * @param {{ backlog: ReturnType<typeof import('../hooks/useBacklog').useBacklog> }} props
 */
function VisaoParcialBacklog({ backlog }) {
  const [areaAberta, setAreaAberta] = useState(null); // '' = linhas sem área
  const grupos = useMemo(() => agruparPorArea(backlog.linhas), [backlog.linhas]);

  if (areaAberta === null) {
    return (
      <div className={styles.cartoes}>
        {grupos.map(({ area, linhas }) => (
          <CartaoDaArea key={area} area={area} linhas={linhas} onAbrir={() => setAreaAberta(area)} />
        ))}
      </div>
    );
  }

  return (
    <LinhasDaArea
      area={areaAberta}
      linhas={grupos.find(({ area }) => area === areaAberta)?.linhas ?? SEM_LINHAS}
      onVoltar={() => setAreaAberta(null)}
    />
  );
}

function LinhasDaArea({ area, linhas, onVoltar }) {
  const filtro = useFiltrosBacklog(linhas, COLUNAS_DA_VISAO_PARCIAL);
  return (
    <>
      <div className={styles.topoDaArea}>
        <button type="button" className={botoes.btnSecundario} onClick={onVoltar}>← Áreas</button>
        <h2 className={styles.titulo}>{nomeDaArea(area)}</h2>
      </div>
      <TotaisBacklog linhas={filtro.visiveis} />
      <BarraBacklog filtro={filtro} />
      <TabelaBacklog colunas={COLUNAS_DA_VISAO_PARCIAL} filtro={filtro} />
      {filtro.visiveis.length === 0 && (
        <p className={base.vazio}>{filtro.filtrando ? 'Nenhuma linha com esses filtros.' : 'Nenhuma linha nesta área.'}</p>
      )}
    </>
  );
}

function CartaoDaArea({ area, linhas, onAbrir }) {
  const detalhes = [
    ['Linhas', TIPOS.numero.formatar(linhas.length)],
    ['SOs', TIPOS.numero.formatar(contarSos(linhas))],
    ['Diárias', TIPOS.numero.formatar(somar(linhas, (linha) => linha.diarias))],
  ];
  return (
    <button type="button" className={`${styles.cartao} ${styles[COLUNA_AREA.tons[area] ?? 'cinza']}`} onClick={onAbrir}>
      <span className={styles.nome}>{nomeDaArea(area)}</span>
      <span className={styles.valor}>US$ {TIPOS.moeda.formatar(somar(linhas, (linha) => linha.valor_usd))}</span>
      <span className={styles.detalhes}>
        {detalhes.map(([rotulo, valor]) => (
          <span key={rotulo}><strong>{valor}</strong> {rotulo}</span>
        ))}
      </span>
    </button>
  );
}

export default VisaoParcialBacklog;
