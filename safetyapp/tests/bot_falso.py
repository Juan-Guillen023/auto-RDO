"""Imita as paradas do bot.py real, sem abrir navegador nem site nenhum."""
print("2026 INFO    2 job(s) pendente(s): 1, 2")
input("Confira se você está logado no Site Safety. Aperte ENTER para começar... ")
for job in (1, 2):
    print(f"2026 INFO    === Job {job} ===")
    input("   PAUSA em 'Assinatura': revise, assine e envie no navegador. "
          "Depois aperte ENTER para ir para a próxima job... ")
    print(f"2026 INFO    Job {job} concluída.")
input("Aperte ENTER para fechar...")
