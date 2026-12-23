"""Monta as peças e sobe o agente. Uso, na pasta do bot: python -m agente"""
import sys
from functools import partial
from pathlib import Path

from .autorizacao import AdminPeloSupabase, ComCache
from .configuracao import ConfiguracaoInvalida, ler_configuracao
from .execucao import Execucao
from .planilha import listar_jobs
from .processo import abrir_bot, encerrar_arvore
from .servidor import criar_rotas, criar_servidor


def main():
    pasta_bot = Path.cwd()
    try:
        cfg = ler_configuracao(pasta_bot)
    except ConfiguracaoInvalida as erro:
        sys.exit(str(erro))

    execucao = Execucao(abrir=partial(abrir_bot, pasta_bot), encerrar=encerrar_arvore)
    rotas = criar_rotas(execucao, partial(listar_jobs, pasta_bot / "jobs.xlsx"))
    verificador = ComCache(AdminPeloSupabase(cfg.supabase_url, cfg.supabase_chave_publica))
    try:
        servidor = criar_servidor(cfg.porta, rotas, verificador, cfg.origens)
    except OSError:
        sys.exit(f"A porta {cfg.porta} já está em uso. O safetyApp já está aberto em outra janela?")

    print("safetyApp pronto. Abra a aba safetyApp no Auto RDO.")
    print("Mantenha esta janela aberta enquanto usa o bot. Feche-a para encerrar.")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
