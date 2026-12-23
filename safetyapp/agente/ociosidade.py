"""Desliga o agente quando ninguém está usando: ele roda sem janela, então
não há onde a pessoa fechá-lo."""
import threading
import time


class Ociosidade:
    def __init__(self, limite_s=30 * 60, relogio=time.monotonic):
        self._limite = limite_s
        self._relogio = relogio
        self._ultimo_uso = relogio()

    def registrar_uso(self):
        self._ultimo_uso = self._relogio()

    def expirou(self):
        return self._relogio() - self._ultimo_uso > self._limite

    def vigiar(self, ocupado, desligar, intervalo_s=60):
        """`ocupado()` verdadeiro (bot rodando) adia o desligamento."""
        def laco():
            while True:
                time.sleep(intervalo_s)
                if ocupado():
                    self.registrar_uso()
                elif self.expirou():
                    return desligar()
        threading.Thread(target=laco, daemon=True).start()
