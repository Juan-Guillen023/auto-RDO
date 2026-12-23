"""API HTTP do agente, acessível só deste computador."""
import json
import logging
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

from .autorizacao import VerificacaoIndisponivel
from .execucao import AcaoInvalida
from .planilha import DadosInvalidos, LinhaMudou, PlanilhaIndisponivel

log = logging.getLogger("agente")

HOST = "127.0.0.1"  # nunca 0.0.0.0: ninguém na rede pode comandar o bot
MAX_CORPO = 10_000


class PedidoInvalido(Exception):
    pass


STATUS_POR_ERRO = {
    PedidoInvalido: 400,
    DadosInvalidos: 400,
    AcaoInvalida: 409,
    LinhaMudou: 409,
    PlanilhaIndisponivel: 503,
}


def criar_rotas(execucao, planilha):
    """(método, caminho) -> função(parametros, corpo) que devolve o JSON."""

    def situacao(parametros, _corpo):
        try:
            desde = int(parametros.get("desde", ["0"])[0])
        except ValueError as erro:
            raise PedidoInvalido("'desde' precisa ser um número.") from erro
        return execucao.situacao(desde)

    def comando(acao):
        def executar(_parametros, corpo):
            acao(corpo)
            return {"ok": True}
        return executar

    def alteracao(acao):
        return comando(lambda corpo: execucao.com_bot_parado(lambda: acao(corpo)))

    return {
        ("GET", "/situacao"): situacao,
        ("GET", "/planilha"): lambda _parametros, _corpo: planilha.ler(),
        ("POST", "/jobs/adicionar"): alteracao(lambda c: planilha.adicionar_job(c.get("valores"))),
        ("POST", "/jobs/editar"): alteracao(
            lambda c: planilha.editar_job(c.get("linha"), c.get("job"), c.get("valores"))),
        ("POST", "/jobs/excluir"): alteracao(lambda c: planilha.excluir_job(c.get("linha"), c.get("job"))),
        ("POST", "/padroes"): alteracao(lambda c: planilha.salvar_padroes(c.get("valores"))),
        ("POST", "/iniciar"): comando(lambda _corpo: execucao.iniciar()),
        ("POST", "/continuar"): comando(lambda corpo: execucao.continuar(corpo.get("pausa"))),
        ("POST", "/parar"): comando(lambda _corpo: execucao.parar()),
    }


class ServidorLocal(ThreadingHTTPServer):
    daemon_threads = True
    # No Windows, SO_REUSEADDR deixaria dois agentes na mesma porta
    allow_reuse_address = os.name != "nt"


def criar_servidor(porta, rotas, verificador, origens, ao_usar=lambda: None):
    """`ao_usar` é chamado a cada pedido aceito de um admin."""

    class Tratador(BaseHTTPRequestHandler):
        def do_OPTIONS(self):
            if not self._origem_permitida():
                return self._responder(403, {"error": "Origem não permitida."})
            self.send_response(204)
            self._cabecalhos_cors()
            self.send_header("Access-Control-Allow-Methods", "GET, POST")
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.end_headers()

        def do_GET(self):
            self._atender("GET")

        def do_POST(self):
            self._atender("POST")

        def _atender(self, metodo):
            endereco = urlsplit(self.path)
            try:
                recusa = self._motivo_de_recusa()
                if recusa:
                    return self._responder(*recusa)
                ao_usar()
                rota = rotas.get((metodo, endereco.path))
                if rota is None:
                    return self._responder(404, {"error": "Rota inexistente."})
                corpo = self._ler_corpo() if metodo == "POST" else {}
                self._responder(200, rota(parse_qs(endereco.query), corpo))
            except tuple(STATUS_POR_ERRO) as erro:
                self._responder(STATUS_POR_ERRO[type(erro)], {"error": str(erro)})
            except Exception:
                log.exception("Erro em %s %s", metodo, endereco.path)
                self._responder(500, {"error": "Erro interno do agente."})

        def _motivo_de_recusa(self):
            # O Host barra DNS rebinding; a origem barra outros sites
            if (self.headers.get("Host") or "").rsplit(":", 1)[0] not in ("127.0.0.1", "localhost"):
                return 403, {"error": "Acesso permitido apenas a partir deste computador."}
            if not self._origem_permitida():
                return 403, {"error": "Origem não permitida."}
            esquema, _, token = (self.headers.get("Authorization") or "").partition(" ")
            if esquema != "Bearer" or not token:
                return 401, {"error": "Não autenticado."}
            try:
                if not verificador.eh_admin(token):
                    return 403, {"error": "Apenas administradores podem usar o safetyApp."}
            except VerificacaoIndisponivel as erro:
                log.warning("Não consegui verificar o acesso no Supabase: %s", erro)
                return 503, {"error": "O programa local não conseguiu verificar seu acesso. Confira a internet."}
            return None

        def _origem_permitida(self):
            return self.headers.get("Origin") in origens

        def _ler_corpo(self):
            try:
                tamanho = int(self.headers.get("Content-Length") or 0)
                if not 0 <= tamanho <= MAX_CORPO:
                    raise ValueError("tamanho")
                corpo = json.loads(self.rfile.read(tamanho) or b"{}")
            except ValueError as erro:
                raise PedidoInvalido("Requisição inválida.") from erro
            if not isinstance(corpo, dict):
                raise PedidoInvalido("Requisição inválida.")
            return corpo

        def _cabecalhos_cors(self):
            if self._origem_permitida():
                self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Vary", "Origin")

        def _responder(self, status, dados):
            conteudo = json.dumps(dados, ensure_ascii=False).encode()
            self.send_response(status)
            self._cabecalhos_cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(conteudo)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(conteudo)

        def log_message(self, *_args):
            pass  # a tela consulta a cada segundo; o log só atrapalharia

    return ServidorLocal((HOST, porta), Tratador)
