"""Quem pode comandar o bot: só administradores do Auto RDO.

`VerificadorDeAdmin` é a estratégia; o servidor não sabe qual está em uso.
Esconder a aba no site não protege nada: quem decide é este módulo.
"""
import hashlib
import json
import ssl
import time
import urllib.error
import urllib.request
from typing import Protocol


class VerificacaoIndisponivel(Exception):
    """Não deu para perguntar (rede, Supabase fora do ar). Não é um "não"."""


class VerificadorDeAdmin(Protocol):
    def eh_admin(self, token: str) -> bool: ...


def _contexto_tls():
    # O Python 3.13 passou a recusar CAs corporativas (inspeção TLS) que não
    # seguem a RFC 5280 à risca. A validação do certificado continua ligada.
    contexto = ssl.create_default_context()
    contexto.verify_flags &= ~ssl.VERIFY_X509_STRICT
    return contexto


class AdminPeloSupabase:
    """Pergunta ao banco, com o token de quem chamou, se a conta é de admin."""

    def __init__(self, url: str, chave_publica: str, abrir=None):
        self._endereco = f"{url}/rest/v1/rpc/meu_perfil"
        self._chave = chave_publica
        self._abrir = abrir or self._abrir_https

    @staticmethod
    def _abrir_https(pedido):
        return urllib.request.urlopen(pedido, timeout=10, context=_contexto_tls())

    def eh_admin(self, token: str) -> bool:
        pedido = urllib.request.Request(self._endereco, data=b"{}", method="POST", headers={
            "apikey": self._chave,
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        })
        try:
            with self._abrir(pedido) as resposta:
                perfil = json.load(resposta)
        except urllib.error.HTTPError as erro:
            if erro.code in (401, 403):
                return False
            raise VerificacaoIndisponivel(str(erro)) from erro
        except (OSError, ValueError) as erro:
            raise VerificacaoIndisponivel(str(erro)) from erro
        return perfil.get("admin") is True and perfil.get("acesso") == "liberado"


class ComCache:
    """Decora outro verificador: a tela consulta o agente a cada segundo, e
    não faz sentido ir ao Supabase em todas. Só o "sim" é guardado."""

    def __init__(self, verificador: VerificadorDeAdmin, validade_s=60, relogio=time.monotonic):
        self._verificador = verificador
        self._validade = validade_s
        self._relogio = relogio
        self._aprovados = {}  # hash do token -> quando expira

    def eh_admin(self, token: str) -> bool:
        agora = self._relogio()
        chave = hashlib.sha256(token.encode()).digest()
        if self._aprovados.get(chave, 0) > agora:
            return True
        aprovado = self._verificador.eh_admin(token)
        self._aprovados = {c: fim for c, fim in self._aprovados.items() if fim > agora}
        if aprovado:
            self._aprovados[chave] = agora + self._validade
        return aprovado
