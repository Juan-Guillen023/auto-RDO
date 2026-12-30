import { useCallback, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router';
import Backlog from '../pages/Backlog';
import ConsultaRelatorios from '../pages/ConsultaRelatorios';
import EditorRelatorio from '../pages/EditorRelatorio';
import ListaRelatorios from '../pages/ListaRelatorios';
import SafetyApp from '../pages/SafetyApp';
import SolicitacoesAcesso from '../pages/SolicitacoesAcesso';
import {
  backlogRepository, colunasBacklogRepository, relatorioRepository, pdfRepository, rdoAssinadoRepository,
} from '../repositories';
import * as solicitacoesService from '../services/solicitacoesService';
import { safetyAppService } from '../services/safetyAppService';
import { CAMINHOS, ehNovo } from './caminhos';

/**
 * Liga cada endereço à sua tela.
 *
 * É neste arquivo que o repositório é INJETADO nas telas: elas o recebem por
 * props e nunca importam uma implementação concreta, o que permite testá-las
 * com um repositório falso.
 */

/** O que cada perfil vê no mesmo endereço. Perfil novo = entrada nova aqui. */
const TELAS_DO_PERFIL = {
  tecnico: { Inicio: ListaDoTecnico, Relatorio: EditorDoTecnico },
  visualizador: { Inicio: Consulta, Relatorio: ConsultaDeUm },
};

function useTelasDoPerfil() {
  const { visualizador } = useOutletContext();
  return TELAS_DO_PERFIL[visualizador ? 'visualizador' : 'tecnico'];
}

export function Inicio() {
  const { Inicio: Tela } = useTelasDoPerfil();
  return <Tela />;
}

export function Relatorio() {
  const { Relatorio: Tela } = useTelasDoPerfil();
  return <Tela />;
}

function useVoltarAoInicio() {
  const navigate = useNavigate();
  return useCallback(() => navigate(CAMINHOS.inicio), [navigate]);
}

function ListaDoTecnico() {
  return (
    <ListaRelatorios
      repositorio={relatorioRepository}
      pdfRepository={pdfRepository}
      rdoAssinadoRepository={rdoAssinadoRepository}
    />
  );
}

/**
 * O id de um relatório novo nasce no navegador, e o relatório só vai para o
 * banco no primeiro salvamento. Até lá o endereço é o de "novo"; depois passa a
 * ser o do relatório, sem recriar o formulário (a `key` continua a mesma).
 */
function EditorDoTecnico() {
  const { id: idDaUrl } = useParams();
  const [idCriadoAqui] = useState(() => crypto.randomUUID());
  const navigate = useNavigate();
  const voltar = useVoltarAoInicio();

  const semEndereco = ehNovo(idDaUrl);
  const novo = semEndereco || idDaUrl === idCriadoAqui;
  const id = novo ? idCriadoAqui : idDaUrl;

  const handleSalvo = useCallback(() => {
    if (semEndereco) navigate(CAMINHOS.relatorio(idCriadoAqui), { replace: true });
  }, [semEndereco, idCriadoAqui, navigate]);

  return (
    <EditorRelatorio
      key={id}
      repositorio={relatorioRepository}
      pdfRepository={pdfRepository}
      id={id}
      novo={novo}
      onSalvo={handleSalvo}
      onVoltar={voltar}
    />
  );
}

function Consulta({ apenasId }) {
  return (
    <ConsultaRelatorios
      repositorio={relatorioRepository}
      pdfRepository={pdfRepository}
      rdoAssinadoRepository={rdoAssinadoRepository}
      apenasId={apenasId}
    />
  );
}

/** Link de um relatório aberto por quem só consulta: a lista mostra só ele. */
function ConsultaDeUm() {
  const { id } = useParams();
  return <Consulta apenasId={id} />;
}

export function TelaBacklog() {
  return (
    <Backlog repositorio={backlogRepository} colunasRepository={colunasBacklogRepository} onVoltar={useVoltarAoInicio()} />
  );
}

export function TelaSolicitacoes() {
  return <SolicitacoesAcesso servico={solicitacoesService} onVoltar={useVoltarAoInicio()} />;
}

export function TelaSafetyApp() {
  return <SafetyApp servico={safetyAppService} onVoltar={useVoltarAoInicio()} />;
}
