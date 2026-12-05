"""Prepara los PDF de la biblioteca para la web.

Para cada carpeta en public/assets/documents/<slug>/ que tenga documento.pdf:
  - genera pagina-N.jpg (1000 px de ancho) si faltan,
  - genera mini-N.jpg (miniaturas para el visor),
  - genera portada.jpg si falta,
  - extrae el texto a content/textos/<slug>.txt (se publica en la ficha para SEO),
  - actualiza pages, images y pageSize en content/documents.json,
  - extrae las figuras (planos, diagramas) con scripts/figuras.py para Google Imágenes.

Si encuentra un PDF sin ficha en documents.json, crea un borrador que la web
no publica hasta que se completen sus datos y se elimine "borrador": true.

Uso (requiere PyMuPDF y Pillow):  python scripts/procesar_pdfs.py
"""
import json
import re
import sys
from pathlib import Path

import pymupdf as fitz  # PyMuPDF
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DOCS_DIR = ROOT / "public" / "assets" / "documents"
TEXT_DIR = ROOT / "content" / "textos"
INVENTORY = ROOT / "content" / "documents.json"
BRAND_DIR = ROOT / "public" / "assets" / "brand"
PAGE_WIDTH = 1000
THUMB_WIDTH = 200
COVER_SIZE = (540, 699)


def render_pages(pdf: fitz.Document, folder: Path) -> list[Path]:
    pages = []
    for index, page in enumerate(pdf, start=1):
        target = folder / f"pagina-{index}.jpg"
        if not target.exists():
            zoom = PAGE_WIDTH / page.rect.width
            pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
            image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            image.save(target, "JPEG", quality=82, optimize=True, progressive=True)
            print(f"  + {target.relative_to(ROOT)}")
        pages.append(target)
    return pages


def make_thumbs(pages: list[Path]) -> None:
    for page in pages:
        target = page.with_name(page.name.replace("pagina-", "mini-"))
        if target.exists() and target.stat().st_mtime >= page.stat().st_mtime:
            continue
        with Image.open(page) as image:
            image = image.convert("RGB")
            ratio = THUMB_WIDTH / image.width
            image.resize((THUMB_WIDTH, round(image.height * ratio)), Image.LANCZOS).save(
                target, "JPEG", quality=78, optimize=True, progressive=True
            )


def make_cover(first_page: Path, folder: Path) -> None:
    target = folder / "portada.jpg"
    if target.exists():
        return
    with Image.open(first_page) as image:
        image = image.convert("RGB")
        width, height = COVER_SIZE
        ratio = width / image.width
        resized = image.resize((width, round(image.height * ratio)), Image.LANCZOS)
        resized.crop((0, 0, width, min(height, resized.height))).save(
            target, "JPEG", quality=80, optimize=True, progressive=True
        )
    print(f"  + {target.relative_to(ROOT)}")


def clean_text(text: str) -> str:
    text = text.replace("­", "").replace("", "•").replace("", "•")
    lines = [re.sub(r"[ \t ]+", " ", line).strip() for line in text.splitlines()]
    paragraphs, current = [], []
    for line in lines:
        if not line:
            if current:
                paragraphs.append(" ".join(current))
                current = []
            continue
        # Une líneas cortadas a mitad de frase; separa viñetas y encabezados.
        starts_item = bool(re.match(r"^(•|-|–|\d+[.)]|[a-z][.)]|Pregunta\b|Caso\b|Instrucciones\b)", line))
        if current and (starts_item or current[-1].endswith((".", ":", "?", "!"))):
            paragraphs.append(" ".join(current))
            current = []
        current.append(line)
    if current:
        paragraphs.append(" ".join(current))
    paragraphs = [p for p in paragraphs if len(p) > 1 and not re.fullmatch(r"\d+|Página \d+( de \d+)?", p)]
    return "\n\n".join(paragraphs)


BRAND_LINE = re.compile(r"tareasiacc\.com|solucionariouni|LINDEY|\+5[16] 9[0-9 ]{9,}", re.I)


def page_text(page) -> str:
    """Texto horizontal de la página, sin la marca de agua diagonal ni el pie de marca."""
    blocks = []
    for block in page.get_text("dict")["blocks"]:
        if block.get("type") != 0:
            continue
        lines = []
        for line in block["lines"]:
            if abs(line["dir"][1]) > 0.05:
                continue
            text = "".join(span["text"] for span in line["spans"]).strip()
            if text and not BRAND_LINE.search(text):
                lines.append(text)
        if lines:
            blocks.append("\n".join(lines))
    return "\n\n".join(blocks)


def extract_text(pdf: fitz.Document) -> str:
    chunks = []
    for index, page in enumerate(pdf, start=1):
        body = clean_text(page_text(page))
        if body:
            chunks.append(f"## Página {index}\n\n{body}")
    return "\n\n".join(chunks).strip() + "\n"


def optimize_brand() -> None:
    for source in BRAND_DIR.glob("*.png"):
        target = source.with_suffix(".webp")
        if target.exists() and target.stat().st_mtime >= source.stat().st_mtime:
            continue
        with Image.open(source) as image:
            image = image.convert("RGB")
            if image.width > 1600:
                ratio = 1600 / image.width
                image = image.resize((1600, round(image.height * ratio)), Image.LANCZOS)
            image.save(target, "WEBP", quality=82, method=6)
        print(f"  + {target.relative_to(ROOT)}")


def main() -> int:
    inventory = json.loads(INVENTORY.read_text(encoding="utf-8"))
    by_slug = {doc["slug"]: doc for doc in inventory}
    TEXT_DIR.mkdir(parents=True, exist_ok=True)
    pending = []
    for folder in sorted(p for p in DOCS_DIR.iterdir() if p.is_dir()):
        pdf_path = folder / "documento.pdf"
        if not pdf_path.exists():
            continue
        slug = folder.name
        print(f"- {slug}")
        with fitz.open(pdf_path) as pdf:
            pages = render_pages(pdf, folder)
            text = extract_text(pdf)
        make_thumbs(pages)
        make_cover(pages[0], folder)
        (TEXT_DIR / f"{slug}.txt").write_text(text, encoding="utf-8", newline="\n")
        with Image.open(pages[0]) as first:
            size = list(first.size)
        base = f"/assets/documents/{slug}"
        doc = by_slug.get(slug)
        if doc is None:
            doc = {
                "slug": slug,
                "borrador": True,
                "title": slug.replace("-", " ").capitalize(),
                "description": "",
                "institution": "iacc",
                "course": "",
                "type": "Tarea",
                "week": None,
                "date": "",
            }
            inventory.append(doc)
            by_slug[slug] = doc
            pending.append(slug)
        doc["pages"] = len(pages)
        doc["pageSize"] = size
        doc["pdf"] = f"{base}/documento.pdf"
        doc["cover"] = f"{base}/portada.jpg"
        doc["images"] = [f"{base}/{p.name}" for p in pages]
    optimize_brand()
    import figuras  # planos y diagramas de cada PDF -> content/figuras.json
    figuras.main()
    INVENTORY.write_text(json.dumps(inventory, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"Listo: {len(inventory)} documentos procesados.")
    if pending:
        print("Completa los datos (título, descripción, institución, ramo) y quita \"borrador\" en:")
        for slug in pending:
            print(f"  · {slug}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
