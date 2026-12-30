// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Backlog from './Backlog';

const LINHAS = [
  { id: 1, indice: '100/1.1', so: '100', cliente: 'ACME', valor_usd: 1000, diarias: 2, qtd_tecnicos: 1, mob: 1, status: 'Agendar' },
  { id: 2, indice: '200/1.1', so: '200', cliente: 'Beta', valor_usd: 500, diarias: 1, qtd_tecnicos: 1, mob: 0, status: 'Executado', docs_url: 'https://docs.exemplo/1' },
  { id: 3, indice: '300/1.1', so: '300', cliente: 'Gama', valor_usd: 250, status: 'Agendar', docs_url: 'javascript:alert(1)' },
];

let raiz;
let tela;
let repositorio;
let colunasRepository;

beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  Element.prototype.scrollIntoView = vi.fn(); // o jsdom não tem
  repositorio = {
    listar: vi.fn().mockResolvedValue(LINHAS),
    adicionar: vi.fn(async (linhas) => linhas.map((linha, i) => ({ id: 4 + i, ...linha }))),
    alterar: vi.fn().mockResolvedValue(undefined),
    excluir: vi.fn(async (ids) => ids),
  };
  colunasRepository = {
    listarOcultas: vi.fn().mockResolvedValue(['fy']),
    ocultar: vi.fn().mockResolvedValue(undefined),
    restaurar: vi.fn().mockResolvedValue(undefined),
  };
  tela = document.createElement('div');
  document.body.append(tela);
  await abrirBacklog();
  await clicar(botao('Completo')); // a maioria dos testes é da visão que edita
});

const abrirBacklog = () => act(async () => {
  raiz = createRoot(tela);
  raiz.render(<Backlog repositorio={repositorio} colunasRepository={colunasRepository} onVoltar={() => {}} />);
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  tela.remove();
  vi.restoreAllMocks();
});

const botao = (texto) => [...tela.querySelectorAll('button')].find((b) => b.textContent === texto);
const rotulado = (rotulo) => tela.querySelector(`[aria-label="${rotulo}"]`);
const clicar = (elemento) => act(async () => elemento.click());
const indices = () => [...tela.querySelectorAll('tbody tr')].map((tr) => tr.cells[1].textContent);
const total = (rotulo) => [...tela.querySelectorAll('dt')].find((dt) => dt.textContent === rotulo).nextSibling.textContent;

/** Célula pelo rótulo da coluna, que é também a posição dela na linha. */
const celula = (linha, coluna) => {
  const posicao = [...tela.querySelectorAll('th')].findIndex((th) => th.textContent.startsWith(coluna));
  return tela.querySelectorAll('tbody tr')[linha].cells[posicao];
};
const digitar = (campo, valor) => act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), 'value').set.call(campo, valor);
  campo.dispatchEvent(new Event(campo.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
});
const teclar = (campo, key) => act(async () => {
  campo.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
});
const editar = async (linha, coluna, valor) => {
  await clicar(celula(linha, coluna));
  const campo = celula(linha, coluna).querySelector('input, select, textarea');
  await digitar(campo, valor);
  await teclar(campo, 'Enter');
};

test('abre na visão parcial, e a chave leva para a completa', async () => {
  await act(async () => raiz.unmount());
  await abrirBacklog();
  expect(botao('Parcial').getAttribute('aria-pressed')).toBe('true');
  expect(tela.querySelector('table')).toBeNull();

  await clicar(botao('Completo'));
  expect(indices()).toHaveLength(3);
});

test('mostra as linhas e os totais', () => {
  expect(indices()).toEqual(['100/1.1', '200/1.1', '300/1.1']);
  expect(total('Valor')).toBe('US$ 1.750,00');
  expect(total('Horas')).toBe('40');
});

test('só endereço http vira link', () => {
  expect([...tela.querySelectorAll('td a')].map((a) => a.getAttribute('href'))).toEqual(['https://docs.exemplo/1']);
});

test('editar uma célula grava só ela e recalcula as horas', async () => {
  await editar(0, 'Diárias', '5');
  expect(repositorio.alterar).toHaveBeenCalledExactlyOnceWith(1, { diarias: 5 });
  expect(celula(0, 'Horas totais').textContent).toBe('56');
});

test('Esc desiste, e sair sem mudar não grava', async () => {
  await clicar(celula(0, 'Cliente'));
  await digitar(celula(0, 'Cliente').querySelector('input'), 'Outro');
  await teclar(celula(0, 'Cliente').querySelector('input'), 'Escape');
  expect(celula(0, 'Cliente').textContent).toBe('ACME');

  await clicar(celula(0, 'Cliente'));
  await teclar(celula(0, 'Cliente').querySelector('input'), 'Enter');
  expect(repositorio.alterar).not.toHaveBeenCalled();
});

test('valor inválido não é gravado e o campo continua aberto', async () => {
  await editar(0, 'Diárias', 'cinco');
  expect(celula(0, 'Diárias').querySelector('[role="alert"]').textContent).toContain('Digite um número');
  expect(repositorio.alterar).not.toHaveBeenCalled();

  await teclar(celula(0, 'Diárias').querySelector('input'), 'Escape');
  await editar(0, 'Cliente', '');
  expect(tela.textContent).toContain('Cliente não pode ficar vazio.');
});

test('se o banco recusar, o valor anterior volta', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  repositorio.alterar.mockRejectedValue(new Error('RLS'));
  await editar(0, 'Status', 'Executado');
  expect(celula(0, 'Status').textContent).toBe('Agendar');
  expect(tela.querySelector('[role="alert"]').textContent).toContain('SO 100');
});

test('filtra por uma coluna e limpa', async () => {
  await clicar(rotulado('Filtrar Cliente'));
  await digitar(rotulado('Buscar em Cliente'), 'bet');
  await clicar(botao('Aplicar'));
  expect(indices()).toEqual(['200/1.1']);
  expect(total('Linhas')).toBe('1');
  expect(rotulado('Filtrar Cliente (filtro ativo)')).not.toBeNull();

  await clicar(botao('Limpar filtros'));
  expect(indices()).toHaveLength(3);
});

test('ordena pela coluna', async () => {
  await clicar(rotulado('Filtrar Valor (US$)'));
  await clicar(botao('Crescente'));
  expect(indices()).toEqual(['300/1.1', '200/1.1', '100/1.1']);
});

test('remove as selecionadas depois de confirmar', async () => {
  const confirmar = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  await clicar(rotulado('Selecionar 100/1.1'));
  await clicar(rotulado('Selecionar 300/1.1'));
  await clicar(botao('Remover 2 linhas'));
  expect(repositorio.excluir).not.toHaveBeenCalled();

  await clicar(botao('Remover 2 linhas'));
  expect(confirmar).toHaveBeenCalledTimes(2);
  expect(repositorio.excluir).toHaveBeenCalledWith([1, 3]);
  expect(indices()).toEqual(['200/1.1']);
});

test('linha selecionada que o filtro escondeu não é removida', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await clicar(rotulado('Selecionar todas as linhas visíveis'));
  await digitar(rotulado('Buscar em todas as colunas'), 'gama');
  await clicar(botao('Remover 1 linha'));
  expect(repositorio.excluir).toHaveBeenCalledWith([3]);
});

test('adiciona uma linha, exigindo SO e cliente', async () => {
  const campo = (rotulo) => {
    const label = [...tela.querySelectorAll('form label')].find((l) => l.textContent === rotulo);
    return document.getElementById(label.htmlFor);
  };
  await clicar(botao('+ Nova linha'));
  await digitar(campo('SO *'), '400');
  await clicar(botao('Adicionar linha'));
  expect(tela.textContent).toContain('Cliente não pode ficar vazio.');
  expect(repositorio.adicionar).not.toHaveBeenCalled();

  await digitar(campo('Cliente *'), 'Delta');
  await digitar(campo('Valor (US$)'), '1.500,50');
  await clicar(botao('Adicionar linha'));
  expect(repositorio.adicionar.mock.calls[0][0]).toMatchObject([{
    so: '400', cliente: 'Delta', valor_usd: 1500.5, status: 'Agendar', cidade: null,
  }]);
  expect(indices()).toHaveLength(4);
  expect(tela.textContent).toContain('Linha da SO 400 adicionada.');
});

const colar = async (texto) => {
  const evento = new Event('paste', { bubbles: true, cancelable: true });
  evento.clipboardData = { getData: () => texto };
  await act(async () => rotulado('Área de colagem').dispatchEvent(evento));
};
const COLADAS = [
  '400/1.1\t400\tDelta\tSANTOS\tSOUZA, ANA\t $ 9.017,49 \t28/07/2025\t555:1\t4500',
  '100/1.1\t100\tACME\tGUARUJA\tSOUZA, ANA\t#N/D\t03/09/2026\t556:1\t4501',
].join('\r\n');

test('cola várias linhas, completa à mão e grava todas juntas', async () => {
  await clicar(botao('+ Nova linha'));
  await clicar(botao('Colar da planilha'));
  await colar(COLADAS);
  expect(tela.textContent).toContain('1 linha tem um Index que já está no backlog');
  expect(tela.textContent).toContain('Veio "#N/D" da planilha.');

  await digitar(rotulado('Valor (US$), linha 2'), '10');
  expect(tela.textContent).not.toContain('Veio "#N/D"');
  await digitar(rotulado('Área, linha 1'), 'NÍVEL');
  await digitar(rotulado('Diárias, linha 1'), '3');
  await clicar(botao('Adicionar 2 linhas'));

  expect(repositorio.adicionar).toHaveBeenCalledExactlyOnceWith([
    expect.objectContaining({
      indice: '400/1.1', so: '400', cliente: 'Delta', cidade: 'SANTOS', vendedor: 'SOUZA, ANA', valor_usd: 9017.49,
      po_recebido_em: '2025-07-28', proposta: '555:1', po_contrato: '4500', area: 'NÍVEL', diarias: 3, status: 'Agendar',
    }),
    expect.objectContaining({ so: '100', valor_usd: 10, area: null, status: 'Agendar' }),
  ]);
  expect(tela.textContent).toContain('2 linhas adicionadas.');
  expect(indices()).toHaveLength(5);
});

test('colagem: não grava com campo inválido, e colar de novo acrescenta', async () => {
  await clicar(botao('+ Nova linha'));
  await clicar(botao('Colar da planilha'));
  await colar('INDEX\tSO\n900/1.1\t900');
  await clicar(botao('Adicionar 1 linha'));
  expect(tela.textContent).toContain('Cliente não pode ficar vazio.');
  expect(repositorio.adicionar).not.toHaveBeenCalled();

  await digitar(rotulado('Cliente, linha 1'), 'Épsilon');
  await colar(COLADAS);
  expect(rotulado('Cliente, linha 1').value).toBe('Épsilon');
  await clicar(rotulado('Remover a linha 3'));
  await clicar(botao('Adicionar 2 linhas'));
  expect(repositorio.adicionar.mock.calls[0][0].map(({ so }) => so)).toEqual(['900', '400']);
});

test('se o banco recusar, as linhas coladas continuam na tela', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  repositorio.adicionar.mockRejectedValue(new Error('RLS'));
  await clicar(botao('+ Nova linha'));
  await clicar(botao('Colar da planilha'));
  await colar(COLADAS);
  await clicar(botao('Adicionar 2 linhas'));
  expect(tela.textContent).toContain('Não foi possível adicionar as linhas.');
  expect(rotulado('SO, linha 1').value).toBe('400');
});

const textosDoCabecalho = () => (
  [...tela.querySelectorAll('th')].map((th) => th.querySelector('span')?.textContent.trim()).filter(Boolean)
);
const cartao = (nome) => [...tela.querySelectorAll('button')].find((b) => b.textContent.startsWith(nome));
const primeiraColuna = () => [...tela.querySelectorAll('tbody tr')].map((tr) => tr.cells[0].textContent);

test('exclui uma coluna, com o filtro dela, e traz de volta', async () => {
  expect(textosDoCabecalho()).not.toContain('FY');
  await clicar(rotulado('Filtrar Status'));
  await digitar(rotulado('Buscar em Status'), 'executado');
  await clicar(botao('Aplicar'));

  await clicar(botao('Editar colunas'));
  expect(rotulado('Excluir a coluna SO')).toBeNull();
  await clicar(rotulado('Excluir a coluna Status'));
  expect(colunasRepository.ocultar).toHaveBeenCalledWith('status');
  expect(textosDoCabecalho()).not.toContain('Status');
  expect(indices()).toHaveLength(3);

  await clicar(rotulado('Trazer de volta Status'));
  await clicar(rotulado('Trazer de volta FY'));
  await clicar(botao('Concluir edição'));
  expect(colunasRepository.restaurar.mock.calls).toEqual([['status'], ['fy']]);
  expect(textosDoCabecalho()).toEqual(expect.arrayContaining(['Status', 'FY']));
  expect(indices()).toHaveLength(3);
});

test('excluir a coluna que ordena a lista volta à ordem original', async () => {
  await clicar(rotulado('Filtrar Valor (US$)'));
  await clicar(botao('Crescente'));
  await clicar(botao('Editar colunas'));
  await clicar(rotulado('Excluir a coluna Valor (US$)'));
  expect(indices()).toEqual(['100/1.1', '200/1.1', '300/1.1']);
});

test('se o banco recusar, a coluna volta e a tela avisa', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  colunasRepository.ocultar.mockRejectedValue(new Error('RLS'));
  await clicar(botao('Editar colunas'));
  await clicar(rotulado('Excluir a coluna Q'));
  expect(textosDoCabecalho()).toContain('Q');
  expect(tela.querySelector('[role="alert"]').textContent).toContain('Não foi possível alterar as colunas');
});

test('visão parcial: um card por área abre as linhas dela, só com as colunas pedidas', async () => {
  await editar(0, 'Área', 'NÍVEL');
  await clicar(botao('Parcial'));
  expect(tela.querySelector('table')).toBeNull();

  expect(cartao('Sem área').textContent).toContain('2 SOs');
  await clicar(cartao('NÍVEL'));
  expect(textosDoCabecalho()).toEqual([
    'SO', 'Área', 'Cliente', 'Sales Person', 'Valor (US$)', 'Descrição', 'PO / Contrato', 'Diárias', 'Qtd. técnicos',
    'Status', 'Link dos docs',
  ]);
  expect(primeiraColuna()).toEqual(['100']);
});

test('visão parcial: várias áreas abertas, cada uma com a tabela e os filtros dela', async () => {
  await editar(0, 'Área', 'NÍVEL');
  await clicar(botao('Parcial'));
  await clicar(cartao('NÍVEL'));
  await clicar(cartao('Sem área'));
  const secoes = () => [...tela.querySelectorAll('section')].map((s) => s.getAttribute('aria-label'));
  expect(secoes()).toEqual(['NÍVEL', 'Sem área']);
  expect(cartao('NÍVEL').getAttribute('aria-pressed')).toBe('true');

  const semArea = tela.querySelector('section[aria-label="Sem área"]');
  await digitar(semArea.querySelector('input[type="search"]'), 'gama');
  expect(primeiraColuna()).toEqual(['100', '300']);

  await clicar(cartao('NÍVEL')); // clicar de novo no card fecha a área
  expect(secoes()).toEqual(['Sem área']);
  await clicar(botao('Fechar'));
  expect(secoes()).toEqual([]);

  await clicar(botao('Completo'));
  expect(indices()).toHaveLength(3);
});

test('a visão parcial não deixa alterar nada', async () => {
  await clicar(botao('Parcial'));
  await clicar(cartao('Sem área'));

  await clicar(tela.querySelector('tbody td'));
  expect(tela.querySelector('tbody input, tbody textarea, tbody select')).toBeNull();
  expect(tela.querySelector('input[type="checkbox"]')).toBeNull();
  expect(botao('+ Nova linha')).toBeUndefined();
  expect(botao('Editar colunas')).toBeUndefined();
});

test('a visão parcial junta as linhas da mesma SO e destaca o que diverge', async () => {
  await editar(1, 'SO', '100');
  await clicar(botao('Parcial'));
  await clicar(cartao('Sem área'));
  expect(primeiraColuna()).toEqual(['100', '300']);
  expect(celula(0, 'Valor').textContent).toBe('1.500,00');
  expect(celula(0, 'Diárias').textContent).toBe('2');
  expect(celula(0, 'Diárias').title).toContain('2 | 1');
  expect(celula(0, 'Qtd. técnicos').title).toBe('1');
});
