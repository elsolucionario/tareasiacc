"""Extrae las figuras de cada PDF (planos, diagramas, tablas en imagen, gráficos)
y las publica como imágenes propias para que Google Imágenes las indexe.

Para cada public/assets/documents/<slug>/documento.pdf:
  - guarda figura-<página>-<n>.jpg (máx. 1200 px, con el crédito tareasiacc.com
    en una esquina),
  - toma como pie de foto el texto que está junto a la figura en el PDF
    ("Figura 1: ...", la pregunta que la menciona, etc.),
  - lee con OCR las palabras dentro de la figura (rótulos de un plano, nombres
    de una tabla) si Tesseract está instalado,
  - escribe todo en content/figuras.json, que usa la web para mostrar la sección
    "Figuras e imágenes del documento", el sitemap de imágenes y los datos
    estructurados.

Se omiten fondos de portada, logos, encabezados y cualquier imagen que se repite
en más de un documento.

Uso (requiere PyMuPDF y Pillow; Tesseract opcional):  python scripts/figuras.py
"""
import hashlib
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import pymupdf as fitz
from PIL import Image, ImageDraw, ImageFont

import ocr

ROOT = Path(__file__).resolve().parent.parent
DOCS_DIR = ROOT / "public" / "assets" / "documents"
OUTPUT = ROOT / "content" / "figuras.json"
MAX_WIDTH = 1200
MIN_PIXELS = (220, 140)       # tamaño mínimo de la imagen original
MIN_POINTS = (110, 70)        # tamaño mínimo dibujada en la página (pt)
MAX_PAGE_SHARE = 0.6          # más grande que esto = fondo o portada
MAX_ASPECT = 6                # más alargada que esto = franja o encabezado
CREDIT = "tareasiacc.com"
NAVY = (11, 31, 75)
CAPTION_HINT = re.compile(r"^(figura|fig\.|imagen|tabla|gr[aá]fico|plano|diagrama|esquema|fuente)\b", re.I)
BRAND_LINE = re.compile(r"tareasiacc\.com|solucionario|LINDEY|\+5[16] 9[0-9 ]{9,}", re.I)
FONT_CANDIDATES = [
    "C:/Windows/Fonts/segoeuib.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def font(size: int) -> ImageFont.FreeTypeFont:
    for candidate in FONT_CANDIDATES:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default(size)


def candidates(pdf: fitz.Document) -> list[dict]:
    """Imágenes del PDF con tamaño de figura (sin fondos, logos ni franjas)."""
    found, seen = [], set()
    for page_no, page in enumerate(pdf, start=1):
        area = page.rect.width * page.rect.height
        for info in page.get_images(full=True):
            xref, smask, width, height = info[0], info[1], info[2], info[3]
            if xref in seen:
                continue
            rects = page.get_image_rects(xref)
            if not rects:
                continue
            rect = rects[0]
            if width < MIN_PIXELS[0] or height < MIN_PIXELS[1]:
                continue
            if rect.width < MIN_POINTS[0] or rect.height < MIN_POINTS[1]:
                continue
            if rect.width * rect.height > MAX_PAGE_SHARE * area:
                continue
            if max(rect.width / rect.height, rect.height / rect.width) > MAX_ASPECT:
                continue
            if page_no == 1 and rect.y0 < page.rect.height * 0.35:  # logos y encabezados de la primera página
                continue
            raw = pdf.xref_stream_raw(xref) or b""
            found.append({
                "page": page_no, "xref": xref, "smask": smask, "rect": rect,
                "hash": hashlib.md5(raw).hexdigest(),
            })
            seen.add(xref)
    return found


def to_image(pdf: fitz.Document, xref: int, smask: int) -> Image.Image:
    pix = fitz.Pixmap(pdf, xref)
    if smask and not pix.alpha:
        try:
            pix = fitz.Pixmap(pix, fitz.Pixmap(pdf, smask))
        except Exception:  # máscara incompatible: se usa la imagen sin transparencia
            pass
    if pix.colorspace and pix.colorspace.n > 3:
        pix = fitz.Pixmap(fitz.csRGB, pix)
    mode = "RGBA" if pix.alpha else ("L" if pix.n == 1 else "RGB")
    image = Image.frombytes(mode, (pix.width, pix.height), pix.samples)
    if mode == "RGBA":
        canvas = Image.new("RGB", image.size, (255, 255, 255))
        canvas.paste(image, mask=image.split()[3])
        image = canvas
    return image.convert("RGB")


def add_credit(image: Image.Image) -> Image.Image:
    """Crédito pequeño y discreto en la esquina inferior derecha."""
    out = image.copy()
    draw = ImageDraw.Draw(out, "RGBA")
    size = max(11, round(out.width * 0.018))
    typeface = font(size)
    w = typeface.getlength(CREDIT)
    pad = round(size * 0.45)
    x1, y1 = out.width - 6, out.height - 6
    x0, y0 = x1 - w - pad * 2, y1 - size - pad * 1.6
    draw.rounded_rectangle((x0, y0, x1, y1), radius=pad, fill=(255, 255, 255, 200))
    draw.text((x0 + pad, y0 + pad * 0.6), CREDIT, font=typeface, fill=(*NAVY, 190))
    return out


def clean(text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    return text if not BRAND_LINE.search(text) else ""


def caption_for(page: fitz.Page, rect: fitz.Rect) -> str:
    """Texto junto a la figura: primero un pie tipo "Figura 1", si no el párrafo de arriba."""
    near = []
    for x0, y0, x1, y1, text, _, kind in page.get_text("blocks"):
        if kind != 0:
            continue
        text = clean(text)
        if len(text) < 4:
            continue
        overlap = min(x1, rect.x1) - max(x0, rect.x0)
        if overlap < -20:
            continue
        if y0 >= rect.y1 - 2:
            gap = y0 - rect.y1
            where = "below"
        elif y1 <= rect.y0 + 2:
            gap = rect.y0 - y1
            where = "above"
        else:
            continue
        if gap <= 70:
            near.append((gap, where, text))
    if not near:
        return ""
    hinted = sorted((n for n in near if CAPTION_HINT.match(n[2])), key=lambda n: n[0])
    if hinted:
        text = hinted[0][2]
    else:
        above = sorted((n for n in near if n[1] == "above"), key=lambda n: n[0])
        text = (above or sorted(near, key=lambda n: n[0]))[0][2]
    if len(text) > 170:
        text = text[:170].rsplit(" ", 1)[0] + "…"
    return text


def ocr_words(image: Image.Image, scratch: Path) -> str:
    if not ocr.available():
        return ""
    # Las figuras pequeñas se agrandan para que el OCR lea mejor los rótulos.
    work = image if image.width >= 1400 else image.resize((1400, round(image.height * 1400 / image.width)), Image.LANCZOS)
    work.save(scratch, "PNG")
    try:
        found = ocr.words(scratch)
    finally:
        scratch.unlink(missing_ok=True)
    unique, seen = [], set()
    for word in found:
        key = word.lower().strip(".,;:()[]")
        if len(key) < 3 or key in seen:
            continue
        seen.add(key)
        unique.append(word.strip(".,;:"))
    return " ".join(unique[:45]) if len(unique) >= 3 else ""


def main() -> int:
    pdfs = sorted(p / "documento.pdf" for p in DOCS_DIR.iterdir() if (p / "documento.pdf").exists())
    # 1) Candidatas de todos los PDF, para descartar lo que se repite entre documentos (logos, encabezados).
    per_doc, docs_with_hash = {}, defaultdict(set)
    for pdf_path in pdfs:
        with fitz.open(pdf_path) as pdf:
            found = candidates(pdf)
        per_doc[pdf_path.parent.name] = found
        for item in found:
            docs_with_hash[item["hash"]].add(pdf_path.parent.name)

    # 2) Guardar las figuras propias de cada documento.
    result = {}
    for pdf_path in pdfs:
        slug = pdf_path.parent.name
        folder = pdf_path.parent
        for old in folder.glob("figura-*.jpg"):
            old.unlink()
        figures = []
        with fitz.open(pdf_path) as pdf:
            counters = defaultdict(int)
            for item in per_doc[slug]:
                if len(docs_with_hash[item["hash"]]) > 1:
                    continue
                try:
                    image = to_image(pdf, item["xref"], item["smask"])
                except Exception as error:
                    print(f"  ! {slug} p{item['page']}: {error}")
                    continue
                extrema = image.convert("L").getextrema()
                if extrema[1] - extrema[0] < 40:  # imagen casi vacía o de un solo color
                    continue
                if image.width > MAX_WIDTH:
                    image = image.resize((MAX_WIDTH, round(image.height * MAX_WIDTH / image.width)), Image.LANCZOS)
                counters[item["page"]] += 1
                name = f"figura-{item['page']}-{counters[item['page']]}.jpg"
                words = ocr_words(image, folder / f".ocr-{name}.png")
                add_credit(image).save(folder / name, "JPEG", quality=85, optimize=True, progressive=True)
                figures.append({
                    "src": f"/assets/documents/{slug}/{name}",
                    "page": item["page"],
                    "width": image.width,
                    "height": image.height,
                    "caption": caption_for(pdf[item["page"] - 1], item["rect"]),
                    "ocr": words,
                })
        if figures:
            result[slug] = figures
        print(f"- {slug}: {len(figures)} figuras")
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    total = sum(len(v) for v in result.values())
    print(f"Listo: {total} figuras en {len(result)} documentos. OCR: {'sí' if ocr.available() else 'no (instala Tesseract)'}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
