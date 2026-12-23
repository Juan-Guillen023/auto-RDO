# safetyApp: agente local do bot de Site Safety

A aba **safetyApp** do Auto RDO (só para administradores) comanda o bot que está
no PC de quem usa. O bot não roda no Render porque abre um Chrome visível, usa o
login da Emerson salvo no PC e deixa os formulários na Assinatura para revisão humana.

```
aba safetyApp (navegador) → agente em 127.0.0.1:3718 → bot.py → Chrome
```

## Instalar (uma vez por PC)

1. Copie `agente/`, `safetyapp.pyw` e `instalar_safetyapp.bat` para a pasta do bot
   (a do `bot.py`, já instalada com o `instalar.bat`).
2. Copie `safetyapp.exemplo.json` para lá como `safetyapp.json` e preencha com o
   mesmo Supabase do frontend (a chave **pública**, nunca a `service_role`).
3. Dê dois cliques em `instalar_safetyapp.bat`. Ele registra o endereço
   `safetyapp://` no Windows, só para o seu usuário. Se a pasta mudar de lugar,
   rode de novo.

## Usar

O bot preenche as jobs uma a uma, cada uma na sua aba do Chrome, e deixa todas
abertas na Assinatura para você revisar, assinar e enviar no final. São até 10
abas por vez (`MAX_ABAS_PRONTAS` no `config.py` do bot).

Tudo pela aba safetyApp: **Ligar o bot**, cadastrar as jobs e **Rodar bot**. O
agente roda sem janela e se desliga sozinho após 30 minutos sem uso. As jobs
continuam no `jobs.xlsx`, que o app lê e grava; ele não precisa ser aberto.

Deu problema? Veja `logs/safetyapp.log` na pasta do bot, ou rode
`.venv\Scripts\python -m agente` lá para ver as mensagens na tela. Depois de
atualizar os arquivos do agente, encerre o que estiver ligado.

## Segurança

- Escuta só em `127.0.0.1` e só aceita as origens do `safetyapp.json`.
- Todo pedido leva o token do Auto RDO, e o agente confirma no Supabase
  (`meu_perfil()`, migração 009) que a conta é de administrador.
- `safetyapp://` só liga o agente: nada do endereço é repassado a ele.

## Estrutura

| Arquivo | Responsabilidade |
| --- | --- |
| `autorizacao.py` | Estratégia que decide quem é admin, e o cache em volta dela |
| `pausas.py` | Tipos de parada do bot; para tratar uma nova, acrescente à lista |
| `execucao.py` | Iniciar, continuar e parar, uma execução por vez |
| `processo.py` | Abrir e encerrar o processo (Windows ou Linux) |
| `planilha.py` | Ler e alterar as abas Jobs e Padroes; cada tipo de campo é uma classe |
| `ociosidade.py` | Desligar o agente sem uso |
| `instalar.py` | Registrar o `safetyapp://` no Windows |
| `servidor.py` | Rotas HTTP |

Testes, nesta pasta: `python -m unittest discover -s tests -t .` (precisa de `openpyxl`).
