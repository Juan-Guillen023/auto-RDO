"""Lê a aba Jobs do jobs.xlsx só para mostrar na tela. Nunca grava."""
from io import BytesIO
from pathlib import Path

from openpyxl import load_workbook

COLUNAS = {"Job": "job", "Status": "status", "Mensagem": "mensagem", "Processado em": "processadoEm"}


class PlanilhaIndisponivel(Exception):
    pass


def _texto(valor):
    return "" if valor is None else str(valor).strip()


def listar_jobs(arquivo: Path):
    try:
        # Copia para a memória: não segura o arquivo enquanto o bot tenta gravar
        planilha = load_workbook(BytesIO(arquivo.read_bytes()), read_only=True, data_only=True)
    except PermissionError as erro:
        raise PlanilhaIndisponivel("Não consegui ler o jobs.xlsx. Ele está aberto no Excel?") from erro
    except Exception as erro:  # inexistente, corrompido ou no meio de uma gravação do bot
        raise PlanilhaIndisponivel(f"Não consegui ler o jobs.xlsx: {erro}") from erro
    try:
        if "Jobs" not in planilha.sheetnames:
            raise PlanilhaIndisponivel("O jobs.xlsx não tem a aba Jobs.")
        linhas = planilha["Jobs"].iter_rows(values_only=True)
        cabecalho = [_texto(c) for c in next(linhas, ())]
        jobs = []
        for linha in linhas:
            valores = dict(zip(cabecalho, linha))
            if valores.get("Job"):
                jobs.append({campo: _texto(valores.get(coluna)) for coluna, campo in COLUNAS.items()})
        return jobs
    finally:
        planilha.close()
