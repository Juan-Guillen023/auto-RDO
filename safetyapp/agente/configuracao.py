"""Leitura do safetyapp.json, que fica na pasta do bot."""
import json
from dataclasses import dataclass
from pathlib import Path

ARQUIVO = "safetyapp.json"
PORTA_PADRAO = 3718  # a versão offline do RDO já usa a 3717


class ConfiguracaoInvalida(Exception):
    pass


@dataclass(frozen=True)
class Configuracao:
    pasta_bot: Path
    supabase_url: str
    supabase_chave_publica: str
    origens: frozenset
    porta: int = PORTA_PADRAO


def ler_configuracao(pasta_bot: Path) -> Configuracao:
    """Falha na subida, e não no primeiro clique, se faltar alguma coisa."""
    arquivo = pasta_bot / ARQUIVO
    try:
        dados = json.loads(arquivo.read_text(encoding="utf-8-sig"))
        return Configuracao(
            pasta_bot=pasta_bot,
            supabase_url=dados["supabase_url"].rstrip("/"),
            supabase_chave_publica=dados["supabase_chave_publica"],
            origens=frozenset(o.rstrip("/") for o in dados["origens"]),
            porta=int(dados.get("porta", PORTA_PADRAO)),
        )
    except FileNotFoundError as erro:
        raise ConfiguracaoInvalida(f"Não encontrei {arquivo}. Copie o safetyapp.exemplo.json.") from erro
    except KeyError as erro:
        raise ConfiguracaoInvalida(f"Falta {erro} no {ARQUIVO}.") from erro
    except (ValueError, TypeError, AttributeError) as erro:
        raise ConfiguracaoInvalida(f"O {ARQUIVO} tem um valor inválido: {erro}") from erro
