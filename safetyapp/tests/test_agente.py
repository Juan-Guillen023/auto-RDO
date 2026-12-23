import http.client
import io
import json
import logging
import shutil
import tempfile
import threading
import time
import unittest
import urllib.error
from datetime import datetime
from functools import partial
from pathlib import Path

from openpyxl import Workbook, load_workbook

from agente.autorizacao import AdminPeloSupabase, ComCache, VerificacaoIndisponivel
from agente.configuracao import ConfiguracaoInvalida, ler_configuracao
from agente.execucao import AcaoInvalida, Execucao
from agente.pausas import reconhecer_pausa
from agente.instalar import comando_para_ligar
from agente.ociosidade import Ociosidade
from agente.planilha import DadosInvalidos, LinhaMudou, PlanilhaDeJobs, PlanilhaIndisponivel
from agente.processo import abrir_bot, encerrar_arvore
from agente.servidor import criar_rotas, criar_servidor

ORIGEM = "https://rdo.exemplo"
logging.getLogger("agente").addHandler(logging.NullHandler())


def criar_planilha(arquivo):
    livro = Workbook()
    jobs = livro.active
    jobs.title = "Jobs"
    jobs.append(["Job", "Tecnico", "Data", "Status", "Mensagem", "Processado em", "Conta"])  # Conta: fora do Mapa
    jobs.append(["1", "elvis", datetime(2026, 11, 28), "Erro", "não achei", "27/11/2026 12:28", "157"])
    jobs.append(["2", "ana", "29/11/2026", "Preenchido", None, None])
    padroes = livro.create_sheet("Padroes")
    padroes.append(["Chave", "Valor"])
    padroes.append(["contato", "Fulano"])
    mapa = livro.create_sheet("Mapa")
    mapa.append(["Ordem", "Etapa", "Rotulo", "Tipo", "Origem", "Chave", "Seletor"])
    mapa.append([10, "x", "Data", "data", "job", "Data", None])
    mapa.append([20, "x", "Tecnico", "texto", "job", "Tecnico", None])
    mapa.append([30, "x", "Pais", "lista", "fixo", "Brazil", "#emr-country"])
    livro.save(arquivo)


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
            n = self.esperar_pausa("assinatura_final", n)
            self.execucao.continuar(n)
        self.esperar_estado("concluido")  # o "ENTER para fechar" é respondido sozinho
        self.assertIn("2026 INFO    Job 2 pronta para assinar.", self.execucao.situacao()["linhas"])

    def test_clique_repetido_nao_confirma_o_lote_seguinte(self):
        self.execucao.iniciar()
        self.execucao.continuar(self.esperar_pausa("login"))
        primeira = self.esperar_pausa("assinatura_final")
        self.execucao.continuar(primeira)
        segunda = self.esperar_pausa("assinatura_final", primeira)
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

    def test_bot_antigo_que_pausa_a_cada_job_continua_funcionando(self):
        texto = "   PAUSA em 'Assinatura': revise, assine e envie no navegador. Depois aperte ENTER... "
        self.assertEqual(reconhecer_pausa(texto).nome, "assinatura")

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


class TestePlanilha(unittest.TestCase):
    def setUp(self):
        pasta = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, pasta, ignore_errors=True)
        self.arquivo = pasta / "jobs.xlsx"
        criar_planilha(self.arquivo)
        self.planilha = PlanilhaDeJobs(self.arquivo)

    def test_le_campos_jobs_e_padroes(self):
        dados = self.planilha.ler()
        self.assertEqual(dados["campos"], [{"nome": "Job", "tipo": "texto"}, {"nome": "Tecnico", "tipo": "texto"},
                                           {"nome": "Data", "tipo": "data"}])
        self.assertEqual(dados["jobs"][0], {
            "linha": 2, "valores": {"Job": "1", "Tecnico": "elvis", "Data": "2026-11-28"},
            "status": "Erro", "mensagem": "não achei", "processadoEm": "27/11/2026 12:28"})
        self.assertEqual(dados["jobs"][1]["valores"]["Data"], "2026-11-29")  # data digitada como texto
        self.assertEqual(dados["padroes"], [{"nome": "contato", "valor": "Fulano"}])

    def test_job_nova_entra_pendente_no_formato_que_o_bot_le(self):
        self.planilha.adicionar_job({"Job": " 3 ", "Tecnico": "=1+1", "Data": "2026-12-23"})
        celulas = load_workbook(self.arquivo)["Jobs"][4]
        self.assertEqual([c.value for c in celulas],
                         ["3", "=1+1", datetime(2026, 12, 23), "Pendente", None, None, None])
        self.assertEqual(celulas[1].data_type, "s")  # texto, não fórmula

    def test_editar_volta_para_pendente_e_limpa_o_erro(self):
        self.planilha.editar_job(2, "1", {"Job": "10", "Tecnico": "bia", "Data": ""})
        job = self.planilha.ler()["jobs"][0]
        self.assertEqual((job["valores"], job["status"], job["mensagem"]),
                         ({"Job": "10", "Tecnico": "bia", "Data": ""}, "Pendente", ""))
        self.assertEqual(load_workbook(self.arquivo)["Jobs"]["G2"].value, "157")  # coluna sem uso fica como está

    def test_excluir_so_a_linha_que_a_pessoa_viu(self):
        self.planilha.excluir_job(2, "1")
        for linha in (2, 99, None):
            with self.assertRaises(LinhaMudou):
                self.planilha.excluir_job(linha, "1")
        self.assertEqual([j["valores"]["Job"] for j in self.planilha.ler()["jobs"]], ["2"])

    def test_dados_invalidos_nao_mexem_na_planilha(self):
        antes = self.arquivo.read_bytes()
        for valores in (None, {}, {"Job": ""}, {"Job": 1}, {"Job": "3", "Status": "x"},
                        {"Job": "3", "Data": "23/12/2026"}, {"Job": "a\x00"}):
            with self.subTest(valores), self.assertRaises(DadosInvalidos):
                self.planilha.adicionar_job(valores)
        with self.assertRaises(DadosInvalidos):
            self.planilha.salvar_padroes({"novo": "x"})
        self.assertEqual(self.arquivo.read_bytes(), antes)

    def test_salva_padroes(self):
        self.planilha.salvar_padroes({"contato": "Beltrano"})
        self.assertEqual(self.planilha.ler()["padroes"][0]["valor"], "Beltrano")

    def test_planilha_ausente(self):
        with self.assertRaises(PlanilhaIndisponivel):
            PlanilhaDeJobs(self.arquivo.with_name("nada.xlsx")).ler()


class TesteLigarEDesligar(unittest.TestCase):
    def test_comando_aguenta_espacos_na_pasta(self):
        comando = comando_para_ligar(Path("/OneDrive - Emerson/Bot"))
        self.assertRegex(comando, r'^"[^"]+pythonw\.exe" "[^"]+safetyapp\.pyw"$')

    def test_ociosidade_conta_do_ultimo_uso(self):
        agora = [0]
        ociosidade = Ociosidade(limite_s=10, relogio=lambda: agora[0])
        agora[0] = 9
        ociosidade.registrar_uso()
        agora[0] = 19
        self.assertFalse(ociosidade.expirou())
        agora[0] = 20
        self.assertTrue(ociosidade.expirou())

    def test_so_desliga_depois_que_o_bot_termina(self):
        ocupado, desligou = [True], threading.Event()
        Ociosidade(limite_s=0.05).vigiar(lambda: ocupado[0], desligou.set, intervalo_s=0.01)
        self.assertFalse(desligou.wait(0.2))
        ocupado[0] = False
        self.assertTrue(desligou.wait(2))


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

        criar_planilha(self.pasta / "jobs.xlsx")
        rotas = criar_rotas(self.execucao, PlanilhaDeJobs(self.pasta / "jobs.xlsx"))
        self.servidor = criar_servidor(0, rotas, Falso(), {ORIGEM})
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

    def test_formulario_grava_so_com_o_bot_parado(self):
        nova = json.dumps({"valores": {"Job": "3"}})
        self.assertEqual(self.pedir("POST", "/jobs/adicionar", nova)[0], 200)
        self.assertEqual(len(json.loads(self.pedir("GET", "/planilha")[1])["jobs"]), 3)
        self.assertEqual(self.pedir("POST", "/jobs/adicionar", "{}")[0], 400)
        self.assertEqual(self.pedir("POST", "/jobs/excluir", json.dumps({"linha": 2, "job": "9"}))[0], 409)
        self.pedir("POST", "/iniciar")
        self.assertEqual(self.pedir("POST", "/jobs/adicionar", nova)[0], 409)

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
