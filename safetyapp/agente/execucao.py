"""Uma execução do bot por vez: iniciar, acompanhar, continuar e parar."""
import codecs
import threading
from collections import deque

from .pausas import reconhecer_pausa

MAX_LINHAS = 2000


class AcaoInvalida(Exception):
    """O pedido não combina com o estado atual (ex.: iniciar duas vezes)."""


class Execucao:
    """Recebe `abrir` e `encerrar` prontos, para ser testada sem o bot real."""

    def __init__(self, abrir, encerrar):
        self._abrir = abrir
        self._encerrar = encerrar
        self._trava = threading.RLock()
        self._processo = None
        self._estado = "parado"
        self._pausa = None
        self._numero = 0        # qual execução é esta; a tela sabe quando recomeçar o log
        self._numero_pausa = 0  # nunca volta a zero: identifica cada parada
        self._linhas = deque(maxlen=MAX_LINHAS)
        self._total_linhas = 0

    # ------------------------------------------------------------- comandos
    def iniciar(self):
        with self._trava:
            if self._processo is not None:
                raise AcaoInvalida("O bot já está rodando.")
            self._linhas.clear()
            self._total_linhas = 0
            self._pausa = None
            self._processo = self._abrir()
            self._numero += 1
            self._estado = "executando"
            threading.Thread(target=self._acompanhar, args=(self._processo,), daemon=True).start()

    def continuar(self, numero_pausa):
        """Exige o número da parada que a pessoa viu: um clique repetido não
        pode confirmar a assinatura da job seguinte."""
        with self._trava:
            if self._pausa is None or self._pausa["numero"] != numero_pausa:
                raise AcaoInvalida("O bot não está mais nessa pausa.")
            self._pausa = None
            self._estado = "executando"
            self._enviar_enter(self._processo)

    def parar(self):
        with self._trava:
            if self._processo is None:
                raise AcaoInvalida("O bot não está rodando.")
            self._estado = "interrompido"
            self._pausa = None
            self._encerrar(self._processo)

    def rodando(self):
        with self._trava:
            return self._processo is not None

    def com_bot_parado(self, acao):
        """Executa `acao` garantindo que o bot não comece no meio dela. O bot
        carrega a planilha ao iniciar e a regrava a cada job: uma alteração
        feita enquanto ele roda seria perdida."""
        with self._trava:
            if self._processo is not None:
                raise AcaoInvalida("Espere o bot terminar para alterar as jobs.")
            return acao()

    def situacao(self, desde=0):
        """Estado atual e as linhas de log a partir da de número `desde`."""
        with self._trava:
            primeira = self._total_linhas - len(self._linhas)
            return {
                "execucao": self._numero,
                "estado": self._estado,
                "pausa": self._pausa,
                "linhas": list(self._linhas)[max(0, desde - primeira):],
                "total": self._total_linhas,
            }

    # --------------------------------------------------- leitura do processo
    def _acompanhar(self, processo):
        decodificar = codecs.getincrementaldecoder("utf-8")(errors="replace").decode
        resto = ""
        with processo:  # fecha os canais e espera o fim
            while pedaco := processo.stdout.read1(4096):
                *completas, resto = (resto + decodificar(pedaco)).split("\n")
                with self._trava:
                    for linha in completas:
                        self._registrar(linha)
                    tipo = reconhecer_pausa(resto)
                    if tipo:
                        self._registrar(resto)
                        self._pausar(processo, tipo, resto.strip())
                        resto = ""
        with self._trava:
            self._registrar(resto)
            self._pausa = None
            self._processo = None
            if self._estado != "interrompido":
                self._estado = "concluido" if processo.returncode == 0 else "falhou"

    def _registrar(self, linha):
        linha = linha.rstrip()
        if linha:
            self._linhas.append(linha)
            self._total_linhas += 1

    def _pausar(self, processo, tipo, texto):
        if self._estado == "interrompido":
            return
        if tipo.automatica:
            self._enviar_enter(processo)
            return
        self._numero_pausa += 1
        self._pausa = {"numero": self._numero_pausa, "tipo": tipo.nome, "texto": texto}
        self._estado = "aguardando"

    @staticmethod
    def _enviar_enter(processo):
        try:
            processo.stdin.write(b"\n")
            processo.stdin.flush()
        except OSError:
            pass  # o bot fechou nesse instante; _acompanhar registra o fim
