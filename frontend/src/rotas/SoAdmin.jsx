import { Outlet, useOutletContext } from 'react-router';
import PaginaNaoEncontrada from '../pages/PaginaNaoEncontrada';

/**
 * Só abre as telas de administração para o admin. Quem não é vê a mesma página
 * de um endereço que não existe. A proteção dos dados é do banco (RLS).
 */
function SoAdmin() {
  const perfil = useOutletContext();
  return perfil.admin ? <Outlet context={perfil} /> : <PaginaNaoEncontrada />;
}

export default SoAdmin;
