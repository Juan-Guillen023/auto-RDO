"""Monta as peças e sobe o agente.

No dia a dia quem abre é o safetyapp.pyw, sem janela. Para ver as mensagens
num terminal, na pasta do bot: .venv\\Scripts\\python -m agente
"""
import logging
import sys
from functools import partial
from pathlib import Path

from .autorizacao import AdminPeloSupabase, ComCache
from .configuracao import ConfiguracaoInvalida, ler_configuracao
from .execucao import Execucao
from .ociosidade import Ociosidade
from .planilha import PlanilhaDeJobs
from .processo import abrir_bot, encerrar_arvore
from .servidor import criar_rotas, criar_servidor

log = logging.getLogger("agente")


def configurar_log(pasta_bot):
    pasta = pasta_bot / "logs"
    pasta.mkdir(exist_ok=True)
    destinos = [logging.FileHandler(pasta / "safetyapp.log", encoding="utf-8")]
    if sys.stdout is not None:  # None quando roda sem janela
        destinos.append(logging.StreamHandler(sys.stdout))
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)-7s %(message)s", handlers=destinos)


def subir(pasta_bot):
    cfg = ler_configuracao(pasta_bot)
    execucao = Execucao(abrir=partial(abrir_bot, pasta_bot), encerrar=encerrar_arvore)
    rotas = criar_rotas(execucao, PlanilhaDeJobs(pasta_bot / "jobs.xlsx"))
    verificador = ComCache(AdminPeloSupabase(cfg.supabase_url, cfg.supabase_chave_publica))
    ociosidade = Ociosidade()
    try:
        servidor = criar_servidor(cfg.porta, rotas, verificador, cfg.origens, ociosidade.registrar_uso)
    except OSError as erro:
        log.warning("A porta %s já está em uso; o safetyApp já deve estar ligado. (%s)", cfg.porta, erro)
        return
    ociosidade.vigiar(ocupado=execucao.rodando, desligar=servidor.shutdown)
    log.info("safetyApp ligado na porta %s.", cfg.porta)
    with servidor:
        servidor.serve_forever()
    log.info("safetyApp desligado por falta de uso.")


def main():
    pasta_bot = Path(__file__).resolve().parent.parent
    configurar_log(pasta_bot)
    try:
        subir(pasta_bot)
    except ConfiguracaoInvalida as erro:
        log.error("%s", erro)
        sys.exit(1)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
