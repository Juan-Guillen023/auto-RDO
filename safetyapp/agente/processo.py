"""Como abrir o bot e como encerrá-lo junto com o Chrome que ele abriu."""
import os
import signal
import subprocess
import sys
from pathlib import Path


def _encerrar_windows(processo):
    subprocess.run(["taskkill", "/PID", str(processo.pid), "/T", "/F"],
                   capture_output=True, check=False)


def _encerrar_posix(processo):
    try:
        os.killpg(processo.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass  # terminou sozinho entre o clique e aqui


encerrar_arvore = _encerrar_windows if os.name == "nt" else _encerrar_posix


def abrir_bot(pasta_bot: Path):
    return subprocess.Popen(
        [sys.executable, "-u", "bot.py"],
        cwd=pasta_bot,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        env={**os.environ, "PYTHONIOENCODING": "utf-8"},
        start_new_session=os.name != "nt",
    )
