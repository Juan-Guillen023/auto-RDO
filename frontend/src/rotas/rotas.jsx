import App from '../App';
import ErroInesperado from '../pages/ErroInesperado';
import PaginaNaoEncontrada from '../pages/PaginaNaoEncontrada';
import AreaPrincipal from './AreaPrincipal';
import SoAdmin from './SoAdmin';
import { CAMINHOS } from './caminhos';
import { Inicio, Relatorio, TelaBacklog, TelaSafetyApp, TelaSolicitacoes } from './telas';

/** Telas do app por endereço. Tela nova = entrada nova aqui. */
export const rotas = [
  {
    element: <App />,
    errorElement: <ErroInesperado />,
    children: [
      {
        element: <AreaPrincipal />,
        children: [
          { path: CAMINHOS.inicio, element: <Inicio /> },
          { path: CAMINHOS.relatorio(':id'), element: <Relatorio /> },
        ],
      },
      {
        element: <SoAdmin />,
        children: [
          { path: CAMINHOS.backlog, element: <TelaBacklog /> },
          { path: CAMINHOS.solicitacoes, element: <TelaSolicitacoes /> },
          { path: CAMINHOS.safetyApp, element: <TelaSafetyApp /> },
        ],
      },
      { path: '*', element: <PaginaNaoEncontrada /> },
    ],
  },
];
