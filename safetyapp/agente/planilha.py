"""O jobs.xlsx visto pelo app: lê e altera as abas Jobs e Padroes.

O bot continua lendo a mesma planilha; quem usa o app não precisa abri-la.
"""
import os
from contextlib import contextmanager
from datetime import date, datetime
from io import BytesIO
from pathlib import Path

from openpyxl import load_workbook

COLUNA_JOB = "Job"
CONTROLE = {"Status": "status", "Mensagem": "mensagem", "Processado em": "processadoEm"}
MAX_TEXTO = 300


class PlanilhaIndisponivel(Exception):
    """Não deu para ler ou gravar o arquivo."""


class DadosInvalidos(Exception):
    """O formulário veio com um valor que não dá para gravar."""


class LinhaMudou(Exception):
    """A linha não é mais a que a pessoa estava vendo na tela."""


# ------------------------------------------------------- tipos de campo
class CampoTexto:
    tipo = "texto"

    @staticmethod
    def para_tela(valor):
        return "" if valor is None else str(valor).strip()

    @staticmethod
    def gravar(celula, texto):
        celula.value = texto or None
        if texto:
            celula.data_type = "s"  # senão "=algo" viraria fórmula


class CampoData:
    tipo = "data"

    @staticmethod
    def para_tela(valor):
        if isinstance(valor, (datetime, date)):
            return valor.strftime("%Y-%m-%d")
        try:  # digitada como texto no Excel
            return datetime.strptime(str(valor or "").strip(), "%d/%m/%Y").strftime("%Y-%m-%d")
        except ValueError:
            return ""

    @staticmethod
    def gravar(celula, texto):
        try:
            celula.value = datetime.strptime(texto, "%Y-%m-%d") if texto else None
        except ValueError as erro:
            raise DadosInvalidos(f"Data inválida: {texto}") from erro
        celula.number_format = "dd/mm/yyyy"


class PlanilhaDeJobs:
    def __init__(self, arquivo: Path):
        self._arquivo = arquivo

    # --------------------------------------------------------- consultas
    def ler(self):
        livro = self._abrir()
        aba = livro["Jobs"]
        colunas = _colunas(aba)
        campos = _campos(livro, colunas)
        jobs = []
        for linha in range(2, aba.max_row + 1):
            valor = {nome: aba.cell(linha, coluna).value for nome, coluna in colunas.items()}
            if not valor[COLUNA_JOB]:
                continue
            jobs.append({
                "linha": linha,
                "valores": {nome: campo.para_tela(valor[nome]) for nome, campo in campos.items()},
                **{chave: CampoTexto.para_tela(valor.get(nome)) for nome, chave in CONTROLE.items()},
            })
        return {
            "campos": [{"nome": nome, "tipo": campo.tipo} for nome, campo in campos.items()],
            "jobs": jobs,
            "padroes": [{"nome": str(chave.value).strip(), "valor": CampoTexto.para_tela(valor.value)}
                        for chave, valor in _linhas_de_padroes(livro)],
        }

    # -------------------------------------------------------- alterações
    def adicionar_job(self, valores):
        with self._alterar() as livro:
            aba = livro["Jobs"]
            coluna_job = _colunas(aba)[COLUNA_JOB]
            ultima = max((n for n in range(1, aba.max_row + 1) if aba.cell(n, coluna_job).value), default=1)
            _gravar_job(livro, ultima + 1, valores)

    def editar_job(self, linha, job, valores):
        """Também devolve a job para Pendente, para o bot preenchê-la de novo."""
        with self._alterar() as livro:
            _conferir_linha(livro["Jobs"], linha, job)
            _gravar_job(livro, linha, valores)

    def excluir_job(self, linha, job):
        with self._alterar() as livro:
            _conferir_linha(livro["Jobs"], linha, job)
            livro["Jobs"].delete_rows(linha)

    def salvar_padroes(self, valores):
        textos = _textos(valores)
        with self._alterar() as livro:
            celulas = {str(chave.value).strip(): valor for chave, valor in _linhas_de_padroes(livro)}
            _recusar_desconhecidos(textos, celulas)
            for nome, texto in textos.items():
                CampoTexto.gravar(celulas[nome], texto)

    # ----------------------------------------------------------- arquivo
    def _abrir(self):
        try:
            # Copia para a memória: não segura o arquivo enquanto o bot tenta gravar
            livro = load_workbook(BytesIO(self._arquivo.read_bytes()))
        except PermissionError as erro:
            raise PlanilhaIndisponivel("Não consegui ler o jobs.xlsx. Ele está aberto no Excel?") from erro
        except Exception as erro:  # inexistente, corrompido ou no meio de uma gravação do bot
            raise PlanilhaIndisponivel(f"Não consegui ler o jobs.xlsx: {erro}") from erro
        for nome in ("Jobs", "Padroes", "Mapa"):
            if nome not in livro.sheetnames:
                raise PlanilhaIndisponivel(f"O jobs.xlsx não tem a aba {nome}.")
        if COLUNA_JOB not in _colunas(livro["Jobs"]):
            raise PlanilhaIndisponivel("A aba Jobs não tem a coluna Job.")
        return livro

    @contextmanager
    def _alterar(self):
        livro = self._abrir()
        yield livro
        # Grava ao lado e troca: uma queda no meio não corrompe a planilha
        temporario = self._arquivo.with_name(self._arquivo.name + ".tmp")
        try:
            livro.save(temporario)
            os.replace(temporario, self._arquivo)
        except OSError as erro:
            temporario.unlink(missing_ok=True)
            raise PlanilhaIndisponivel(
                "Não consegui gravar. Se o jobs.xlsx estiver aberto no Excel, feche-o e tente de novo.") from erro


# ------------------------------------------------------------- auxiliares
def _colunas(aba):
    return {str(c.value).strip(): c.column for c in aba[1] if c.value}


def _campos(livro, colunas):
    """Campos do formulário = Job + as colunas que o Mapa usa. O Mapa também
    diz quais são datas. Assim, mudar o que o bot preenche muda o formulário."""
    passos = livro["Mapa"].iter_rows(values_only=True)
    cabecalho = [str(c or "").strip() for c in next(passos, ())]
    tipos = {COLUNA_JOB: CampoTexto}
    for passo in passos:
        valor = {nome: str(v or "").strip() for nome, v in zip(cabecalho, passo)}
        if valor.get("Origem", "").lower() != "job":
            continue
        chave = valor.get("Chave")
        if valor.get("Tipo", "").lower() == "data":
            tipos[chave] = CampoData
        else:
            tipos.setdefault(chave, CampoTexto)
    return {nome: tipos[nome] for nome in colunas if nome in tipos and nome not in CONTROLE}


def _linhas_de_padroes(livro):
    aba = livro["Padroes"]
    return [(aba.cell(n, 1), aba.cell(n, 2)) for n in range(2, aba.max_row + 1) if aba.cell(n, 1).value]


def _textos(valores):
    if not isinstance(valores, dict):
        raise DadosInvalidos("Formulário inválido.")
    for nome, texto in valores.items():
        if not isinstance(texto, str) or len(texto) > MAX_TEXTO or not texto.isprintable():
            raise DadosInvalidos(f"Valor inválido em {nome}.")
    return {nome: texto.strip() for nome, texto in valores.items()}


def _recusar_desconhecidos(textos, conhecidos):
    for nome in textos:
        if nome not in conhecidos:
            raise DadosInvalidos(f"A planilha não tem o campo {nome}.")


def _gravar_job(livro, linha, valores):
    textos = _textos(valores)
    aba = livro["Jobs"]
    colunas = _colunas(aba)
    campos = _campos(livro, colunas)
    _recusar_desconhecidos(textos, campos)
    if not textos.get(COLUNA_JOB):
        raise DadosInvalidos("Informe o número da job.")
    for nome, texto in textos.items():
        campos[nome].gravar(aba.cell(linha, colunas[nome]), texto)
    for nome, valor in {"Status": "Pendente", "Mensagem": None, "Processado em": None}.items():
        if nome in colunas:
            aba.cell(linha, colunas[nome]).value = valor


def _conferir_linha(aba, linha, job):
    existe = isinstance(linha, int) and 2 <= linha <= aba.max_row
    if not existe or not job or CampoTexto.para_tela(aba.cell(linha, _colunas(aba)[COLUNA_JOB]).value) != job:
        raise LinhaMudou("Essa job mudou na planilha. Confira a lista e tente de novo.")
