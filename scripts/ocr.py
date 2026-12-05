"""Lectura de texto en imágenes (OCR) con Tesseract, para que Google indexe ese texto.

Busca tesseract en el PATH o en C:/Program Files/Tesseract-OCR. Si no está
instalado, las funciones devuelven texto vacío y el resto del proceso sigue.
Usa español + inglés y descarta las palabras con baja confianza.
"""
import csv
import io
import re
import shutil
import subprocess
from pathlib import Path

CANDIDATES = [
    shutil.which("tesseract"),
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
]
BRAND = re.compile(r"solucionario|tareasiacc|whatsapp|lindey|^\+?5[16]$|^984926335$", re.I)


def tesseract() -> str | None:
    for candidate in CANDIDATES:
        if candidate and Path(candidate).exists():
            return candidate
    return None


def _languages(exe: str) -> str:
    try:
        out = subprocess.run([exe, "--list-langs"], capture_output=True, text=True, timeout=30).stdout
    except (OSError, subprocess.SubprocessError):
        return "eng"
    langs = [lang for lang in ("spa", "eng") if re.search(rf"^{lang}$", out, re.M)]
    return "+".join(langs) or "eng"


_EXE = tesseract()
_LANGS = _languages(_EXE) if _EXE else ""


def available() -> bool:
    return _EXE is not None


def words(image_path: Path, min_conf: int = 70, psm: int = 11) -> list[str]:
    """Palabras reconocidas con buena confianza, en orden de lectura."""
    if not _EXE:
        return []
    try:
        result = subprocess.run(
            [_EXE, str(image_path), "stdout", "-l", _LANGS, "--psm", str(psm), "tsv"],
            capture_output=True, timeout=120,
        )
    except (OSError, subprocess.SubprocessError):
        return []
    rows = csv.DictReader(io.StringIO(result.stdout.decode("utf-8", "replace")), delimiter="\t", quoting=csv.QUOTE_NONE)
    found = []
    for row in rows:
        text = (row.get("text") or "").strip()
        try:
            conf = float(row.get("conf") or -1)
        except ValueError:
            continue
        if conf < min_conf or len(text) < 2 or not re.search(r"[A-Za-zÁÉÍÓÚÑáéíóúñ]{2}", text) or BRAND.search(text):
            continue
        found.append(text)
    return found


def boxes(image_path: Path, min_conf: int = 30, psm: int = 11) -> list[dict]:
    """Palabras con su posición en píxeles (left, top, width, height). Sirve para tapar datos personales."""
    if not _EXE:
        return []
    try:
        result = subprocess.run(
            [_EXE, str(image_path), "stdout", "-l", _LANGS, "--psm", str(psm), "tsv"],
            capture_output=True, timeout=120,
        )
    except (OSError, subprocess.SubprocessError):
        return []
    rows = csv.DictReader(io.StringIO(result.stdout.decode("utf-8", "replace")), delimiter="\t", quoting=csv.QUOTE_NONE)
    found = []
    for row in rows:
        text = (row.get("text") or "").strip()
        try:
            conf = float(row.get("conf") or -1)
            box = {key: int(row[key]) for key in ("left", "top", "width", "height")}
        except (TypeError, ValueError, KeyError):
            continue
        if text and conf >= min_conf:
            found.append({"text": text, **box})
    return found


def text(image_path: Path) -> str:
    """Texto corrido de una imagen con párrafos (enunciados, capturas)."""
    if not _EXE:
        return ""
    try:
        result = subprocess.run([_EXE, str(image_path), "stdout", "-l", _LANGS, "--psm", "3"], capture_output=True, timeout=180)
    except (OSError, subprocess.SubprocessError):
        return ""
    lines = []
    for line in result.stdout.decode("utf-8", "replace").splitlines():
        line = line.strip()
        if not line or (BRAND.search(line) and len(line) < 60):
            continue
        letters = sum(ch.isalpha() for ch in line)
        if letters >= 3 and letters / max(len(line), 1) > 0.5:
            lines.append(line)
    return "\n".join(lines)
