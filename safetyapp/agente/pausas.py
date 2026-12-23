"""Reconhece quando o bot parou num input() e o que fazer com cada parada.

O bot.py não sabe que está sendo controlado: ele imprime a pergunta e espera
ENTER. Para tratar uma parada nova, acrescente um TipoDePausa à lista.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class TipoDePausa:
    nome: str
    trecho: str               # texto que identifica a pergunta
    automatica: bool = False  # True = o agente responde sozinho


TIPOS_DE_PAUSA = (
    TipoDePausa("assinatura_final", "PAUSA FINAL"),
    TipoDePausa("assinatura", "revise, assine e envie"),
    TipoDePausa("login", "Confira se você está logado"),
    TipoDePausa("excel_aberto", "está aberto no Excel"),
    TipoDePausa("fim", "ENTER para fechar", automatica=True),
)
GENERICA = TipoDePausa("generica", "")


def reconhecer_pausa(texto: str):
    """Recebe a última linha, ainda sem quebra. Devolve o tipo, ou None se o
    bot só está no meio de uma linha comum."""
    if "ENTER" not in texto or not texto.rstrip().endswith("..."):
        return None
    return next((t for t in TIPOS_DE_PAUSA if t.trecho in texto), GENERICA)
