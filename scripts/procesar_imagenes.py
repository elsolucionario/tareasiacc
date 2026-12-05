"""Prepara los exámenes y tareas en imagen para la web.

Para cada carpeta public/assets/imagenes/<slug>/ que tenga un archivo
original.jpg, original.jpeg, original.png u original.webp:
  - genera imagen.webp (máx. 1400 px de ancho) con la marca de agua de
    El Solucionario y una franja inferior con el WhatsApp,
  - genera portada.jpg (540 x 699) para las tarjetas y el carrusel,
  - crea o actualiza su ficha en content/documents.json ("format": "imagen").

El archivo original no se publica en la web. Si la ficha es nueva queda como
borrador: completa título, descripción, institución, ramo, tipo ("Tarea",
"Examen", "Evaluación sumativa"...) y quita "borrador": true.
El texto del ejercicio se lee con OCR (Tesseract) y se guarda en
content/textos/<slug>.txt para que Google lo indexe. Revísalo y corrígelo si
hace falta; si el archivo ya existe no se sobrescribe.

Uso (requiere Pillow):  python scripts/procesar_imagenes.py
"""
import datetime as dt
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

import ocr

ROOT = Path(__file__).resolve().parent.parent
IMAGES_DIR = ROOT / "public" / "assets" / "imagenes"
INVENTORY = ROOT / "content" / "documents.json"
TEXT_DIR = ROOT / "content" / "textos"
MAX_WIDTH = 1400
COVER_SIZE = (540, 699)
MAIN = "EL SOLUCIONARIO"
SUB = "Tareas semanales · WhatsApp +56 9 8492 6335"
BAR_LEFT = "EL SOLUCIONARIO · tareasiacc.com"
BAR_RIGHT = "WhatsApp +56 9 8492 6335"
NAVY = (11, 31, 75)
GREEN = (74, 222, 128)
MAIN_ALPHA = round(255 * 0.22)
SUB_ALPHA = round(255 * 0.40)
FONT_CANDIDATES = [
    "C:/Windows/Fonts/segoeuib.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
]


def font(size: int) -> ImageFont.FreeTypeFont:
    for candidate in FONT_CANDIDATES:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default(size)


def text_width(text: str, typeface: ImageFont.FreeTypeFont) -> float:
    return typeface.getlength(text)


def watermark(image: Image.Image) -> Image.Image:
    """Marca diagonal (como en los PDF) + franja inferior con el contacto."""
    base = image.convert("RGBA")
    w, h = base.size
    diagonal = math.hypot(w, h)
    angle = math.degrees(math.atan2(h, w))
    main_font = font(max(12, round(0.5 * diagonal / text_width(MAIN, font(100)) * 100)))
    sub_font = font(max(10, round(main_font.size * 0.3)))
    main_w, sub_w = text_width(MAIN, main_font), text_width(SUB, sub_font)
    layer_w = round(max(main_w, sub_w) + 40)
    layer_h = round(main_font.size * 1.25 + sub_font.size * 1.9 + 40)
    layer = Image.new("RGBA", (layer_w, layer_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    draw.text(((layer_w - main_w) / 2, 10), MAIN, font=main_font, fill=(*NAVY, MAIN_ALPHA))
    draw.text(((layer_w - sub_w) / 2, 10 + main_font.size * 1.25), SUB, font=sub_font, fill=(*NAVY, SUB_ALPHA))
    layer = layer.rotate(angle, expand=True, resample=Image.BICUBIC)
    base.alpha_composite(layer, ((w - layer.width) // 2, (h - layer.height) // 2))

    bar_h = max(30, round(w * 0.04))
    bar_font = font(round(bar_h * 0.42))
    out = Image.new("RGB", (w, h + bar_h), NAVY)
    out.paste(base.convert("RGB"), (0, 0))
    draw = ImageDraw.Draw(out)
    pad = round(bar_h * 0.5)
    y = h + (bar_h - bar_font.size) / 2 - bar_font.size * 0.08
    draw.text((pad, y), BAR_LEFT, font=bar_font, fill=(255, 255, 255))
    draw.text((w - pad - text_width(BAR_RIGHT, bar_font), y), BAR_RIGHT, font=bar_font, fill=GREEN)
    return out


def make_cover(image: Image.Image, target: Path) -> None:
    """Portada vertical: la imagen centrada sobre un fondo claro, sin recortar el contenido."""
    cw, ch = COVER_SIZE
    canvas = Image.new("RGB", COVER_SIZE, (244, 246, 250))
    fitted = ImageOps.contain(image, (cw - 24, ch - 24), Image.LANCZOS)
    canvas.paste(fitted, ((cw - fitted.width) // 2, (ch - fitted.height) // 2))
    canvas.save(target, "JPEG", quality=82, optimize=True, progressive=True)


def find_original(folder: Path) -> Path | None:
    for ext in ("jpg", "jpeg", "png", "webp"):
        for candidate in (folder / f"original.{ext}", folder / f"original.{ext.upper()}"):
            if candidate.exists():
                return candidate
    return None


def main() -> int:
    if not IMAGES_DIR.exists():
        print(f"No existe {IMAGES_DIR.relative_to(ROOT)}: crea una carpeta por imagen con su original.jpg dentro.")
        return 0
    inventory = json.loads(INVENTORY.read_text(encoding="utf-8"))
    by_slug = {doc["slug"]: doc for doc in inventory}
    pending, total = [], 0
    for folder in sorted(p for p in IMAGES_DIR.iterdir() if p.is_dir()):
        original = find_original(folder)
        if original is None:
            continue
        slug = folder.name
        target = folder / "imagen.webp"
        cover = folder / "portada.jpg"
        if not target.exists() or target.stat().st_mtime < original.stat().st_mtime:
            with Image.open(original) as source:
                source = ImageOps.exif_transpose(source).convert("RGB")
                if source.width > MAX_WIDTH:
                    source = source.resize((MAX_WIDTH, round(source.height * MAX_WIDTH / source.width)), Image.LANCZOS)
                marked = watermark(source)
            marked.save(target, "WEBP", quality=84, method=6)
            make_cover(marked, cover)
            print(f"  + {target.relative_to(ROOT)}")
        text_file = TEXT_DIR / f"{slug}.txt"
        if not text_file.exists() and ocr.available():
            found = ocr.text(original)
            if found:
                TEXT_DIR.mkdir(parents=True, exist_ok=True)
                text_file.write_text(found + "\n", encoding="utf-8", newline="\n")
                print(f"  + {text_file.relative_to(ROOT)} (OCR: revísalo)")
        with Image.open(target) as final:
            size = list(final.size)
        base = f"/assets/imagenes/{slug}"
        doc = by_slug.get(slug)
        if doc is None:
            doc = {
                "slug": slug,
                "borrador": True,
                "title": slug.replace("-", " ").capitalize(),
                "description": "",
                "tags": [],
                "institution": "iacc",
                "course": "",
                "type": "Tarea",
                "week": None,
                "date": dt.date.today().isoformat(),
            }
            inventory.append(doc)
            by_slug[slug] = doc
            pending.append(slug)
        doc["format"] = "imagen"
        doc["pages"] = 1
        doc["pageSize"] = size
        doc["cover"] = f"{base}/portada.jpg"
        doc["images"] = [f"{base}/imagen.webp"]
        doc.pop("pdf", None)
        total += 1
    INVENTORY.write_text(json.dumps(inventory, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"Listo: {total} imágenes procesadas.")
    if pending:
        print("Completa los datos (título, descripción, institución, ramo, tipo) y quita \"borrador\" en:")
        for slug in pending:
            print(f"  · {slug}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
