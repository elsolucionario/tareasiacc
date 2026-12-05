"""Sustituye la marca de agua de Biblioteca Lindey (+51) por la de El Solucionario (+56).
Si un PDF no trae ninguna marca (por ejemplo, el enunciado original de IACC), le pone la de
El Solucionario con el mismo estilo. Los PDF que ya tienen la marca nueva no se tocan.

La marca antigua está en una capa propia de cada página (un flujo de contenido
que solo contiene el texto "LINDEY", el número peruano y el pie de página). Este
script vacía esa capa, dibuja la nueva marca con los mismos estilos y cambia el
enlace de WhatsApp del pie al número de Chile. El contenido original del
documento no se modifica.

Antes de cambiar un PDF guarda una copia en referencias/pdf-originales/<slug>.pdf.
Después, ejecutar:  python scripts/procesar_pdfs.py  (regenera páginas y texto).

Uso:  python scripts/remarcar_pdfs.py
"""
import json
import math
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import quote

import pymupdf as fitz

ROOT = Path(__file__).resolve().parent.parent
DOCS_DIR = ROOT / "public" / "assets" / "documents"
BACKUP_DIR = ROOT / "referencias" / "pdf-originales"
INVENTORY = ROOT / "content" / "documents.json"

MAIN = "EL SOLUCIONARIO"
SUB = "Tareas semanales · WhatsApp +56 9 8492 6335"
# Opacidad de la marca diagonal (la original de Lindey era 0.09 y 0.16).
MAIN_OPACITY = "0.22"
SUB_OPACITY = "0.40"
FOOTER = "Tareas IACC · tareasiacc.com · PIDE TU APOYO: WhatsApp +56 9 8492 6335"
WHATSAPP = "56984926335"
OLD_MARKERS = (b"(LINDEY)", b"970 302 148")


def pdf_string(text: str) -> str:
    raw = text.encode("cp1252")
    out = []
    for byte in raw:
        ch = chr(byte)
        if ch in "()\\":
            out.append("\\" + ch)
        elif byte < 32 or byte > 126:
            out.append(f"\\{byte:03o}")
        else:
            out.append(ch)
    return "(" + "".join(out) + ")"


def build_stream(old: bytes, width: float, height: float) -> bytes:
    gs = re.findall(rb"/([\w-]+) gs", old)
    fonts = re.findall(rb"/([\w-]+) [\d.]+ Tf", old)
    angle_match = re.search(rb"([\d.]+) ([\d.]+) -[\d.]+ [\d.]+ [\d.]+ [\d.]+ Tm", old)
    if len(gs) < 3 or len(fonts) < 3:
        raise ValueError("Capa de marca de agua con formato inesperado")
    gs_main, gs_sub, gs_foot = (g.decode() for g in gs[:3])
    bold, regular = fonts[0].decode(), fonts[2].decode()
    c, s = (float(angle_match.group(1)), float(angle_match.group(2))) if angle_match else (math.cos(math.radians(52.3)), math.sin(math.radians(52.3)))
    cx, cy = width / 2, height / 2
    diagonal = math.hypot(width, height)

    main_size = 0.5 * diagonal / (fitz.get_text_length(MAIN, fontname="hebo", fontsize=1))
    main_w = fitz.get_text_length(MAIN, fontname="hebo", fontsize=main_size)
    sub_size = main_size * 0.3
    sub_w = fitz.get_text_length(SUB, fontname="hebo", fontsize=sub_size)
    foot_size = 6.8
    foot_w = fitz.get_text_length(FOOTER, fontname="helv", fontsize=foot_size)

    def origin(text_w: float, offset: float) -> tuple[float, float]:
        # u = dirección del texto; n = perpendicular hacia "arriba" del texto.
        return (cx - text_w / 2 * c + offset * s, cy - text_w / 2 * s - offset * c)

    mx, my = origin(main_w, 0.05 * main_size)
    sx, sy = origin(sub_w, 0.05 * main_size + sub_size * 1.9)
    fx = (width - foot_w) / 2
    lines = [
        "q", "1 0 0 1 0 0 cm", f"0 0 {width:.2f} {height:.2f} re", "W", "n",
        "q", f"/{gs_main} gs", "0.043 0.114 0.29 rg",
        "BT", f"/{bold} {main_size:.2f} Tf", f"{c:.5f} {s:.5f} {-s:.5f} {c:.5f} {mx:.2f} {my:.2f} Tm", f"{pdf_string(MAIN)} Tj", "ET",
        f"/{gs_sub} gs",
        "BT", f"/{bold} {sub_size:.2f} Tf", f"{c:.5f} {s:.5f} {-s:.5f} {c:.5f} {sx:.2f} {sy:.2f} Tm", f"{pdf_string(SUB)} Tj", "ET",
        "Q",
        "q", f"/{gs_foot} gs", "0.102 0.392 0.659 rg",
        "BT", f"/{regular} {foot_size} Tf", f"{fx:.2f} 9 Td", f"{pdf_string(FOOTER)} Tj", "ET",
        "Q", "Q",
    ]
    return ("\n".join(lines) + "\n").encode("latin-1"), fx, foot_w, (gs_main, gs_sub)


def set_opacity(pdf: fitz.Document, page, names: tuple[str, str]) -> None:
    for name, value in zip(names, (MAIN_OPACITY, SUB_OPACITY)):
        kind, ref = pdf.xref_get_key(page.xref, f"Resources/ExtGState/{name}")
        if kind == "xref":
            xref = int(ref.split()[0])
            pdf.xref_set_key(xref, "ca", value)
            pdf.xref_set_key(xref, "CA", value)


def remark(pdf_path: Path, title: str) -> int:
    changed = 0
    with fitz.open(pdf_path) as pdf:
        for page in pdf:
            width, height = page.mediabox.width, page.mediabox.height
            for xref in page.get_contents():
                stream = pdf.xref_stream(xref)
                if not all(marker in stream for marker in OLD_MARKERS):
                    continue
                new_stream, fx, foot_w, gs_names = build_stream(stream, width, height)
                pdf.update_stream(xref, new_stream)
                set_opacity(pdf, page, gs_names)
                changed += 1
                message = f"Hola, vi el PDF «{title}» en tareasiacc.com y quiero apoyo."
                for link in page.get_links():
                    if "51970302148" in link.get("uri", ""):
                        old_rect = link["from"]
                        page.delete_link(link)
                        page.insert_link({
                            "kind": fitz.LINK_URI,
                            "from": fitz.Rect(fx, old_rect.y0, fx + foot_w, old_rect.y1),
                            "uri": f"https://wa.me/{WHATSAPP}?text={quote(message)}",
                        })
        if changed:
            temp = pdf_path.with_suffix(".tmp.pdf")
            pdf.save(temp, garbage=3, deflate=True)
    if changed:
        temp.replace(pdf_path)
    return changed


def has_mark(pdf: fitz.Document) -> bool:
    """El PDF ya trae una marca: la de El Solucionario o la antigua de Lindey."""
    for page in pdf:
        if MAIN in page.get_text():
            return True
        if any(all(marker in pdf.xref_stream(x) for marker in OLD_MARKERS) for x in page.get_contents()):
            return True
    return False


def stamp(pdf_path: Path, title: str) -> int:
    """PDF sin ninguna marca (por ejemplo, el enunciado original de IACC): dibuja encima la marca de
    El Solucionario con el mismo estilo que los demás (diagonal, opacidad y pie con enlace a WhatsApp).
    El contenido original no se modifica; la marca queda en una capa nueva sobre cada página."""
    changed = 0
    with fitz.open(pdf_path) as pdf:
        if has_mark(pdf):
            return 0
        angle = 52.3
        c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
        navy, blue = (0.043, 0.114, 0.29), (0.102, 0.392, 0.659)
        message = f"Hola, vi el PDF «{title}» en tareasiacc.com y quiero apoyo."
        for page in pdf:
            if page.rotation:
                print(f"  Aviso: página {page.number + 1} girada; se deja sin marca")
                continue
            width, height = page.rect.width, page.rect.height
            cx, cy = width / 2, height / 2
            main_size = 0.5 * math.hypot(width, height) / fitz.get_text_length(MAIN, fontname="hebo", fontsize=1)
            sub_size = main_size * 0.3

            def origin(text_w: float, offset: float) -> fitz.Point:
                # Centrado en la página, girado 52,3° hacia arriba; offset aleja el texto hacia abajo del centro.
                return fitz.Point(cx - text_w / 2 * c + offset * s, cy + text_w / 2 * s + offset * c)

            for text, size, offset, opacity in (
                (MAIN, main_size, 0.05 * main_size, float(MAIN_OPACITY)),
                (SUB, sub_size, 0.05 * main_size + sub_size * 1.9, float(SUB_OPACITY)),
            ):
                point = origin(fitz.get_text_length(text, fontname="hebo", fontsize=size), offset)
                page.insert_text(point, text, fontsize=size, fontname="hebo", color=navy,
                                 fill_opacity=opacity, morph=(point, fitz.Matrix(angle)))
            foot_w = fitz.get_text_length(FOOTER, fontname="helv", fontsize=6.8)
            fx = (width - foot_w) / 2
            page.insert_text(fitz.Point(fx, height - 9), FOOTER, fontsize=6.8, fontname="helv", color=blue)
            page.insert_link({"kind": fitz.LINK_URI, "from": fitz.Rect(fx, height - 16.8, fx + foot_w, height - 6),
                              "uri": f"https://wa.me/{WHATSAPP}?text={quote(message)}"})
            changed += 1
        if changed:
            temp = pdf_path.with_suffix(".tmp.pdf")
            pdf.save(temp, garbage=3, deflate=True)
    if changed:
        temp.replace(pdf_path)
    return changed


def main() -> int:
    titles = {d["slug"]: d["title"] for d in json.loads(INVENTORY.read_text(encoding="utf-8"))}
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    total = 0
    for folder in sorted(p for p in DOCS_DIR.iterdir() if p.is_dir()):
        pdf_path = folder / "documento.pdf"
        if not pdf_path.exists():
            continue
        backup = BACKUP_DIR / f"{folder.name}.pdf"
        if not backup.exists():
            shutil.copy2(pdf_path, backup)
        title = titles.get(folder.name, folder.name)
        changed = remark(pdf_path, title) or stamp(pdf_path, title)
        if changed:
            for image in [*folder.glob("pagina-*.jpg"), *folder.glob("mini-*.jpg"), folder / "portada.jpg"]:
                image.unlink(missing_ok=True)
            print(f"- {folder.name}: {changed} páginas con la nueva marca")
            total += 1
    print(f"Listo: {total} PDF actualizados. Ahora ejecuta: python scripts/procesar_pdfs.py")
    return 0


if __name__ == "__main__":
    sys.exit(main())
