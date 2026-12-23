"""Imita as paradas do bot.py real, sem abrir navegador nem site nenhum."""
print("2026 INFO    2 job(s) pendente(s): 1, 2")
input("Confira se você está logado no Site Safety. Aperte ENTER para começar... ")
for job in (1, 2):
    print(f"2026 INFO    === Job {job} ===")
    print(f"2026 INFO    Job {job} pronta para assinar.")
    if job == 1:  # como quando há mais jobs do que abas permitidas
        input("PAUSA FINAL: revise, assine e envie as 1 aba(s) abertas (1). Depois aperte ENTER para fechá-las... ")
input("PAUSA FINAL: revise, assine e envie as 1 aba(s) abertas (2). Depois aperte ENTER para fechá-las... ")
input("Aperte ENTER para fechar...")
