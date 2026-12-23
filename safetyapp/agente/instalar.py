"""Ensina o Windows a ligar o agente quando o app abre safetyapp://ligar.

Roda uma vez por PC (instalar_safetyapp.bat). Só mexe no registro do próprio
usuário, sem precisar de administrador. O endereço clicado não é repassado ao
programa, então um site qualquer não consegue mandar nada por ele.
"""
import sys
from pathlib import Path

CHAVE = r"Software\Classes\safetyapp"


def comando_para_ligar(pasta_bot: Path) -> str:
    # pythonw = sem janela preta
    return f'"{pasta_bot / ".venv" / "Scripts" / "pythonw.exe"}" "{pasta_bot / "safetyapp.pyw"}"'


def registrar(comando: str):
    import winreg  # só existe no Windows

    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, CHAVE) as chave:
        winreg.SetValueEx(chave, None, 0, winreg.REG_SZ, "URL:safetyApp")
        winreg.SetValueEx(chave, "URL Protocol", 0, winreg.REG_SZ, "")
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, CHAVE + r"\shell\open\command") as chave:
        winreg.SetValueEx(chave, None, 0, winreg.REG_SZ, comando)


if __name__ == "__main__":
    if sys.platform != "win32":
        sys.exit("A instalação só funciona no Windows.")
    registrar(comando_para_ligar(Path(__file__).resolve().parent.parent))
    print("Pronto! Agora use o botao Ligar o bot, na aba safetyApp do Auto RDO.")
