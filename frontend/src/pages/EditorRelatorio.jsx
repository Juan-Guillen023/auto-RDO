import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import ComIcone from '../components/ComIcone';
import FormularioRelatorio from './FormularioRelatorio';
import { useUsuario } from '../contexts/UsuarioContext';
import { numeroDoRelatorio } from '../utils/numeroRelatorio';
import styles from './EditorRelatorio.module.css';

/**
 * Devolve o relatório com o número preenchido. Se a lista não puder ser lida, o
 * relatório abre assim mesmo e o técnico digita o número.
 */
async function comNumero(relatorio, repositorio) {
  if (relatorio.campos?.numero) return relatorio;
  try {
    const numero = numeroDoRelatorio(await repositorio.listar(), relatorio);
    return { ...relatorio, campos: { ...relatorio.campos, numero } };
  } catch (err) {
    console.error('Erro ao numerar relatório:', err);
    return relatorio;
  }
}

/**
 * Carrega o relatório e só então monta o formulário — assim o formulário
 * nasce com os dados certos e nunca lida com "ainda carregando".
 *
 * Deve ser renderizado com `key={id}`: trocar de relatório recria o componente
 * do zero, em vez de reaproveitar o estado do anterior.
 *
 * @param {{
 *   repositorio: import('../repositories/RelatorioRepository').RelatorioRepository,
 *   pdfRepository: import('../repositories/SupabasePdfRepository').SupabasePdfRepository | null,
 *   id: string,
 *   novo: boolean,
 *   onSalvo: () => void,
 *   onVoltar: () => void,
 * }} props
 */
function EditorRelatorio({ repositorio, pdfRepository, id, novo, onSalvo, onVoltar }) {
  const { id: usuarioId } = useUsuario();
  const [carga, setCarga] = useState({ estado: 'carregando' });
  // `novo` vira false no primeiro salvamento, mas o formulário já montado continua valendo
  const [nasceuNovo] = useState(novo);

  useEffect(() => {
    // Se o usuário sair antes de a resposta chegar, ela é ignorada
    let cancelado = false;
    const origem = nasceuNovo
      ? Promise.resolve({ id, userId: usuarioId, status: 'em_andamento' })
      : repositorio.abrir(id);
    origem.then((relatorio) => comNumero(relatorio, repositorio)).then(
      (relatorio) => !cancelado && setCarga({ estado: 'pronto', relatorio }),
      (err) => {
        console.error('Erro ao abrir relatório:', err);
        if (!cancelado) setCarga({ estado: 'erro' });
      }
    );
    return () => { cancelado = true; };
  }, [repositorio, id, nasceuNovo, usuarioId]);

  if (carga.estado === 'carregando') {
    return <p className={styles.estado}>Abrindo relatório...</p>;
  }

  if (carga.estado === 'erro') {
    return (
      <div className={styles.estado} role="alert">
        <p>Não foi possível abrir este relatório. Verifique sua conexão e se sua conta tem acesso a ele.</p>
        <button type="button" className={styles.btnVoltar} onClick={onVoltar}>
          <ComIcone icone={ArrowLeft}>Voltar para Meus relatórios</ComIcone>
        </button>
      </div>
    );
  }

  return (
    <FormularioRelatorio
      relatorio={carga.relatorio}
      repositorio={repositorio}
      pdfRepository={pdfRepository}
      onSalvo={onSalvo}
      onVoltar={onVoltar}
    />
  );
}

export default EditorRelatorio;
