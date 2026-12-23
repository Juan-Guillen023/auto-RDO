# safetyApp: agente local do bot de Site Safety

A aba **safetyApp** do Auto RDO (só para administradores) comanda o bot que está
no PC de quem usa. O bot não roda no Render porque abre um Chrome visível, usa o
login da Emerson salvo no PC e para na Assinatura para revisão humana.

```
aba safetyApp (navegador) → agente em 127.0.0.1:3718 → bot.py → Chrome
```

## Instalar

1. Copie `agente/` e `iniciar_safetyapp.bat` para a pasta do bot (a do `bot.py`,
   já instalada com o `instalar.bat`).
2. Copie `safetyapp.exemplo.json` para lá como `safetyapp.json` e preencha com o
   mesmo Supabase do frontend (a chave **pública**, nunca a `service_role`).
3. Dê dois cliques em `iniciar_safetyapp.bat` e deixe a janela aberta.
4. Abra a aba safetyApp. Na primeira vez o navegador pede acesso a este
   dispositivo/rede local: permita.

## Segurança

- Escuta só em `127.0.0.1` e só aceita as origens do `safetyapp.json`.
- Todo pedido leva o token do Auto RDO, e o agente confirma no Supabase
  (`meu_perfil()`, migração 009) que a conta é de administrador.

## Estrutura

| Arquivo | Responsabilidade |
| --- | --- |
| `autorizacao.py` | Estratégia que decide quem é admin, e o cache em volta dela |
| `pausas.py` | Tipos de parada do bot; para tratar uma nova, acrescente à lista |
| `execucao.py` | Iniciar, continuar e parar, uma execução por vez |
| `processo.py` | Abrir e encerrar o processo (Windows ou Linux) |
| `planilha.py` | Leitura da aba Jobs |
| `servidor.py` | Rotas HTTP |

Testes, nesta pasta: `python -m unittest discover -s tests -t .` (precisa de `openpyxl`).
