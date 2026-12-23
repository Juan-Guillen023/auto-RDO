import http.client
import io
import json
import shutil
import tempfile
import threading
import time
import unittest
import urllib.error
from functools import partial
from pathlib import Path

from openpyxl import Workbook

from agente.autorizacao import AdminPeloSupabase, ComCache, VerificacaoIndisponivel
from agente.configuracao import ConfiguracaoInvalida, ler_configuracao
from agente.execucao import AcaoInvalida, Execucao
from agente.pausas import reconhecer_pausa
from agente.planilha import PlanilhaIndisponivel, listar_jobs
from agente.processo import abrir_bot, encerrar_arvore
from agente.servidor import criar_rotas, criar_servidor

ORIGEM = "https://rdo.exemplo"


def esperar(condicao, limite=10):
    fim = time.monotonic() + limite
    while time.monotonic() < fim:
        if condicao():
            return
        time.sleep(0.02)
    raise AssertionError("tempo esgotado")


class ComPastaDoBot(unittest.TestCase):
    def setUp(self):
        self.pasta = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.pasta, ignore_errors=True)
        shutil.copy(Path(__file__).with_name("bot_falso.py"), self.pasta / "bot.py")
        self.execucao = Execucao(partial(abrir_bot, self.pasta), encerrar_arvore)
        self.addCleanup(self._encerrar)

    def _encerrar(self):
        try:
            self.execucao.parar()
        except AcaoInvalida:
            return
        self.esperar_estado("interrompido")
        esperar(lambda: self.execucao._processo is None)

    def esperar_estado(self, estado):
        esperar(lambda: self.execucao.situacao()["estado"] == estado)

    def esperar_pausa(self, tipo, depois_de=0):
        def chegou():
            pausa = self.execucao.situacao()["pausa"]
            return pausa and pausa["tipo"] == tipo and pausa["numero"] > depois_de
        esperar(chegou)
        return self.execucao.situacao()["pausa"]["numero"]


class TesteExecucao(ComPastaDoBot):
    def test_do_inicio_ao_fim(self):
        self.execucao.iniciar()
        n = self.esperar_pausa("login")
        self.execucao.continuar(n)
        for _ in range(2):
            n = self.esperar_pausa("assinatura", n)
            self.execucao.continuar(n)
        self.esperar_estado("concluido")  # o "ENTER para fechar" é respondido sozinho
        self.assertIn("2026 INFO    Job 2 concluída.", self.execucao.situacao()["linhas"])

    def test_clique_repetido_nao_confirma_a_job_seguinte(self):
        self.execucao.iniciar()
        self.execucao.continuar(self.esperar_pausa("login"))
        primeira = self.esperar_pausa("assinatura")
        self.execucao.continuar(primeira)
        segunda = self.esperar_pausa("assinatura", primeira)
        with self.assertRaises(AcaoInvalida):
            self.execucao.continuar(primeira)
        self.assertEqual(self.execucao.situacao()["pausa"]["numero"], segunda)

    def test_uma_execucao_por_vez_e_parar_libera_outra(self):
        self.execucao.iniciar()
        with self.assertRaises(AcaoInvalida):
            self.execucao.iniciar()
        self.esperar_pausa("login")
        self.execucao.parar()
        esperar(lambda: self.execucao._processo is None)
        self.assertEqual(self.execucao.situacao()["estado"], "interrompido")
        self.execucao.iniciar()
        self.esperar_pausa("login")

    def test_bot_que_quebra_vira_falha(self):
        (self.pasta / "bot.py").write_text("raise SystemExit(1)")
        self.execucao.iniciar()
        self.esperar_estado("falhou")

    def test_situacao_devolve_so_as_linhas_novas(self):
        self.execucao.iniciar()
        self.esperar_pausa("login")
        total = self.execucao.situacao()["total"]
        self.assertEqual(self.execucao.situacao(total)["linhas"], [])
        self.assertEqual(len(self.execucao.situacao(total - 1)["linhas"]), 1)


class TestePausas(unittest.TestCase):
    def test_linha_comum_ou_incompleta_nao_e_pausa(self):
        self.assertIsNone(reconhecer_pausa("INFO botao 'Search'"))
        self.assertIsNone(reconhecer_pausa("Aperte ENTER para come"))

    def test_pergunta_desconhecida_vira_generica(self):
        self.assertEqual(reconhecer_pausa("ENTER para clicar em 'Save'... ").nome, "generica")


class TesteAutorizacao(unittest.TestCase):
    def verificar(self, resposta):
        def abrir(_pedido):
            if isinstance(resposta, Exception):
                raise resposta
            return io.BytesIO(json.dumps(resposta).encode())
        return AdminPeloSupabase("https://x", "k", abrir).eh_admin("t")

    def test_so_admin_liberado_passa(self):
        self.assertTrue(self.verificar({"admin": True, "acesso": "liberado"}))
        self.assertFalse(self.verificar({"admin": False, "acesso": "liberado"}))
        self.assertFalse(self.verificar({"admin": True, "acesso": "recusado"}))
        self.assertFalse(self.verificar(urllib.error.HTTPError("", 401, "", {}, None)))

    def test_sem_rede_nao_e_um_nao(self):
        with self.assertRaises(VerificacaoIndisponivel):
            self.verificar(urllib.error.URLError("rede"))

    def test_cache_guarda_o_sim_ate_expirar_e_nunca_o_nao(self):
        agora, chamadas = [0], []

        class Falso:
            def eh_admin(self, token):
                chamadas.append(token)
                return token == "adm"

        cache = ComCache(Falso(), validade_s=60, relogio=lambda: agora[0])
        cache.eh_admin("adm"), cache.eh_admin("adm")
        cache.eh_admin("outro"), cache.eh_admin("outro")
        self.assertEqual(chamadas, ["adm", "outro", "outro"])
        agora[0] = 61
        cache.eh_admin("adm")
        self.assertEqual(chamadas[-1], "adm")


class TestePlanilha(ComPastaDoBot):
    def test_lista_so_as_colunas_da_tela(self):
        livro = Workbook()
        livro.active.title = "Jobs"
        livro.active.append(["Job", "Email_Cliente", "Status", "Mensagem", "Processado em"])
        livro.active.append([989261, "c@x.com", "Pendente", None, None])
        livro.active.append([None, None, None, None, None])
        livro.save(self.pasta / "jobs.xlsx")
        self.assertEqual(listar_jobs(self.pasta / "jobs.xlsx"),
                         [{"job": "989261", "status": "Pendente", "mensagem": "", "processadoEm": ""}])

    def test_planilha_ausente(self):
        with self.assertRaises(PlanilhaIndisponivel):
            listar_jobs(self.pasta / "nada.xlsx")


class TesteConfiguracao(ComPastaDoBot):
    def test_falta_de_arquivo_ou_campo_explica_o_problema(self):
        with self.assertRaisesRegex(ConfiguracaoInvalida, "Não encontrei"):
            ler_configuracao(self.pasta)
        (self.pasta / "safetyapp.json").write_text("{}")
        with self.assertRaisesRegex(ConfiguracaoInvalida, "supabase_url"):
            ler_configuracao(self.pasta)


class TesteServidor(ComPastaDoBot):
    def setUp(self):
        super().setUp()

        class Falso:
            def eh_admin(self, token):
                if token == "sem-rede":
                    raise VerificacaoIndisponivel("rede")
                return token == "adm"

        self.servidor = criar_servidor(0, criar_rotas(self.execucao, lambda: []), Falso(), {ORIGEM})
        threading.Thread(target=self.servidor.serve_forever, daemon=True).start()
        self.addCleanup(self.servidor.server_close)
        self.addCleanup(self.servidor.shutdown)

    def pedir(self, metodo, caminho, corpo=None, **cabecalhos):
        conexao = http.client.HTTPConnection("127.0.0.1", self.servidor.server_port, timeout=5)
        self.addCleanup(conexao.close)
        padrao = {"Origin": ORIGEM, "Authorization": "Bearer adm"}
        conexao.request(metodo, caminho, corpo, {**padrao, **cabecalhos})
        resposta = conexao.getresponse()
        return resposta.status, resposta.read(), resposta.headers

    def test_recusa_quem_nao_pode(self):
        self.assertEqual(self.pedir("POST", "/iniciar", Authorization="")[0], 401)
        self.assertEqual(self.pedir("POST", "/iniciar", Authorization="Bearer tecnico")[0], 403)
        self.assertEqual(self.pedir("POST", "/iniciar", Authorization="Bearer sem-rede")[0], 503)
        self.assertEqual(self.pedir("POST", "/iniciar", Origin="https://outro")[0], 403)
        self.assertEqual(self.pedir("POST", "/iniciar", Host="malicioso.com")[0], 403)
        self.assertEqual(self.execucao.situacao()["estado"], "parado")

    def test_admin_inicia_continua_e_para(self):
        self.assertEqual(self.pedir("POST", "/iniciar")[0], 200)
        self.assertEqual(self.pedir("POST", "/iniciar")[0], 409)
        n = self.esperar_pausa("login")
        self.assertEqual(self.pedir("POST", "/continuar", json.dumps({"pausa": n}))[0], 200)
        self.assertEqual(self.pedir("POST", "/parar")[0], 200)
        self.assertEqual(json.loads(self.pedir("GET", "/situacao")[1])["estado"], "interrompido")

    def test_pedidos_malformados(self):
        self.assertEqual(self.pedir("POST", "/continuar", "[1]")[0], 400)
        self.assertEqual(self.pedir("GET", "/situacao?desde=x")[0], 400)
        self.assertEqual(self.pedir("GET", "/nada")[0], 404)

    def test_preflight_so_para_a_origem_certa(self):
        status, _, cabecalhos = self.pedir("OPTIONS", "/iniciar")
        self.assertEqual((status, cabecalhos["Access-Control-Allow-Origin"]), (204, ORIGEM))
        self.assertEqual(self.pedir("OPTIONS", "/iniciar", Origin="https://outro")[0], 403)


if __name__ == "__main__":
    unittest.main()
