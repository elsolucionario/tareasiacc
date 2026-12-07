"""Referencias: capturas de WhatsApp de alumnos satisfechos (sección "Alumnos satisfechos").

1. Guarda las capturas originales en referencias/capturas/. Esa carpeta NO se publica
   (está en .gitignore) porque tiene nombres y números de los alumnos.
2. Ejecuta:  npm run referencias
   - cada captura nueva se agrega a content/referencias.json como borrador
     ("borrador": true = todavía no se publica);
   - se genera la imagen (máx. 720 px de ancho) con los números de teléfono y
     correos tapados automáticamente (OCR), las zonas de "ocultar" tapadas, la marca
     de agua diagonal de El Solucionario y el crédito tareasiacc.com. Los borradores quedan en referencias/revisar/ (no se
     publican); las publicadas, en public/assets/referencias/.
3. Abre la imagen de referencias/revisar/ y revisa que no se vea ningún nombre, número ni foto.
   Si falta tapar algo, agrégalo en "ocultar" y vuelve a ejecutar. Completa
   "institution", "course" y "caption" (opcional: una frase textual del alumno)
   y borra "borrador": true. Vuelve a ejecutar npm run referencias para publicarla.

"ocultar": rectángulos [x0, y0, x1, y1] en porcentaje del ancho y alto de la
captura (0 a 100). En las capturas de pantalla completa se tapa por defecto la
barra superior del chat (nombre y foto del contacto): [0, 0, 100, 11].
"enfoque" (opcional): 0 a 100, qué parte de la captura se ve en la miniatura
(0 = arriba, 50 = centro, 100 = abajo). En capturas horizontales, [x, y] en %:
[0, 50] muestra el lado izquierdo (los mensajes del alumno).

Uso (requiere Pillow; Tesseract opcional):  python scripts/referencias.py
"""
import json
import math
import re
import sys
import tempfile
from datetime import date
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageStat

import ocr

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "referencias" / "capturas"
OUT_DIR = ROOT / "public" / "assets" / "referencias"
REVIEW_DIR = ROOT / "referencias" / "revisar"
DATA = ROOT / "content" / "referencias.json"
EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
MAX_WIDTH = 720
HEADER_BOX = [0, 0, 100, 11]
OWN_NUMBER = "984926335"
CREDIT = "tareasiacc.com"
NAVY = (11, 31, 75)
# Marca de agua diagonal: mismos textos y opacidades que la de los PDF (scripts/remarcar_pdfs.py).
WATERMARK = "EL SOLUCIONARIO"
WATERMARK_SUB = "Tareas semanales · WhatsApp +56 9 8492 6335"
WATERMARK_SPAN = 0.7  # largo del texto principal respecto de la diagonal de la captura
MAIN_OPACITY, SUB_OPACITY = 0.22, 0.40
NUMERIC = re.compile(r"[+(]?[\d()\-.]*\d[\d()\-.]*")
EMAIL_LIKE = re.compile(r"@|(gmail|hotmail|outlook|yahoo|icloud|live)\b|\w\.(com|cl|net|org|edu|es)\b", re.I)
OWN_SITE = re.compile(r"tareasiacc|solucionario", re.I)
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


def hide(image: Image.Image, box: tuple[int, int, int, int]) -> None:
    """Tapa una zona con un pixelado fuerte (no se puede volver a leer)."""
    x0, y0, x1, y1 = (max(0, box[0]), max(0, box[1]), min(image.width, box[2]), min(image.height, box[3]))
    if x1 - x0 < 2 or y1 - y0 < 2:
        return
    region = image.crop((x0, y0, x1, y1))
    block = max(14, min(region.width, region.height) // 2)
    small = region.resize((max(1, region.width // block), max(1, region.height // block)), Image.Resampling.BILINEAR)
    region = small.resize(region.size, Image.Resampling.NEAREST).filter(ImageFilter.GaussianBlur(block / 3))
    image.paste(region, (x0, y0))


def personal_data(image: Image.Image) -> list[tuple[int, int, int, int]]:
    """Números de teléfono y correos que se leen en la captura (con OCR)."""
    if not ocr.available():
        return []
    gray = image.convert("L")
    if ImageStat.Stat(gray).mean[0] < 110:  # modo oscuro: el OCR lee mejor texto oscuro sobre fondo claro
        gray = ImageOps.invert(gray)
    with tempfile.TemporaryDirectory() as tmp:
        shot = Path(tmp) / "captura.png"
        gray.save(shot)
        words = ocr.boxes(shot)
    found = []
    # Correos: el OCR suele perder la "@" y separar usuario y dominio, así que se tapa el dominio y la palabra de su izquierda.
    for w in words:
        if not EMAIL_LIKE.search(w["text"]) or OWN_SITE.search(w["text"]):
            continue
        found.append(w)
        current = w
        for _ in range(3):  # usuario y "@" pegados a la izquierda (sin espacio)
            cy = current["top"] + current["height"] / 2
            left = [o for o in words if o["left"] < current["left"] and abs(o["top"] + o["height"] / 2 - cy) < current["height"] * 0.6
                    and current["left"] - (o["left"] + o["width"]) < current["height"] * 0.25]
            if not left:
                break
            found.extend(left)
            current = min(left, key=lambda o: o["left"])
    runs: list[list[dict]] = []
    for w in sorted((w for w in words if NUMERIC.fullmatch(w["text"])), key=lambda w: w["left"]):
        cy = w["top"] + w["height"] / 2
        for run in runs:
            last = run[-1]
            height = max(last["height"], w["height"])
            gap = w["left"] - (last["left"] + last["width"])
            if abs(cy - (last["top"] + last["height"] / 2)) < height * 0.6 and -2 <= gap < height * 1.6:
                run.append(w)
                break
        else:
            runs.append([w])
    for run in runs:
        digits = "".join(re.sub(r"\D", "", w["text"]) for w in run)
        if len(digits) >= 8 and OWN_NUMBER not in digits:
            found.append({
                "left": min(w["left"] for w in run), "top": min(w["top"] for w in run),
                "width": max(w["left"] + w["width"] for w in run) - min(w["left"] for w in run),
                "height": max(w["top"] + w["height"] for w in run) - min(w["top"] for w in run),
            })
    pad = 8
    return [(w["left"] - pad, w["top"] - pad, w["left"] + w["width"] + pad, w["top"] + w["height"] + pad) for w in found]


def add_watermark(image: Image.Image) -> Image.Image:
    """Marca de agua diagonal de El Solucionario (mismo estilo y opacidad que la de los PDF). Cruza el
    centro de la captura siguiendo su diagonal, así no se puede recortar sin perder la conversación."""
    width, height = image.size
    diagonal = math.hypot(width, height)
    main_font = font(max(18, round(100 * WATERMARK_SPAN * diagonal / font(100).getlength(WATERMARK))))
    sub_font = font(max(10, round(main_font.size * 0.3)))
    mx0, my0, mx1, my1 = main_font.getbbox(WATERMARK)
    sx0, sy0, sx1, sy1 = sub_font.getbbox(WATERMARK_SUB)
    gap = round((my1 - my0) * 0.4)
    layer = Image.new("RGBA", (max(mx1 - mx0, sx1 - sx0) + 4, (my1 - my0) + gap + (sy1 - sy0) + 4), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    draw.text(((layer.width - (mx1 - mx0)) / 2 - mx0, 2 - my0), WATERMARK, font=main_font, fill=(*NAVY, round(255 * MAIN_OPACITY)))
    draw.text(((layer.width - (sx1 - sx0)) / 2 - sx0, 2 + (my1 - my0) + gap - sy0), WATERMARK_SUB, font=sub_font,
              fill=(*NAVY, round(255 * SUB_OPACITY)))
    layer = layer.rotate(math.degrees(math.atan2(height, width)), resample=Image.Resampling.BICUBIC, expand=True)
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    overlay.paste(layer, ((width - layer.width) // 2, (height - layer.height) // 2))
    return Image.alpha_composite(image.convert("RGBA"), overlay).convert("RGB")


def add_credit(image: Image.Image) -> Image.Image:
    out = image.copy()
    draw = ImageDraw.Draw(out, "RGBA")
    size = max(12, round(out.width * 0.026))
    typeface = font(size)
    width = typeface.getlength(CREDIT)
    pad = round(size * 0.45)
    x1, y1 = out.width - 8, out.height - 8
    x0, y0 = x1 - width - pad * 2, y1 - size - pad * 1.6
    draw.rounded_rectangle((x0, y0, x1, y1), radius=pad, fill=(255, 255, 255, 210))
    draw.text((x0 + pad, y0 + pad * 0.6), CREDIT, font=typeface, fill=(*NAVY, 200))
    return out


def main() -> int:
    SOURCE.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    REVIEW_DIR.mkdir(parents=True, exist_ok=True)
    entries = json.loads(DATA.read_text(encoding="utf-8")) if DATA.exists() else []
    known = {e.get("source") for e in entries}
    numbers = [int(m.group(1)) for e in entries if (m := re.search(r"(\d+)$", e.get("id", "")))]
    next_id = max(numbers, default=0) + 1

    for file in sorted(SOURCE.iterdir()):
        if file.suffix.lower() not in EXTENSIONS or file.name in known:
            continue
        with Image.open(file) as probe:
            probe = ImageOps.exif_transpose(probe)
            tall = probe.height / probe.width > 1.7
        entries.append({
            "id": f"referencia-{next_id:03d}", "source": file.name, "image": "", "width": 0, "height": 0,
            "institution": "", "course": "", "caption": "", "date": date.today().isoformat(),
            "ocultar": [HEADER_BOX] if tall else [], "borrador": True,
        })
        print(f"Nueva captura: {file.name} -> referencia-{next_id:03d} (borrador)")
        next_id += 1

    if not ocr.available():
        print("Aviso: Tesseract no está instalado; los números de teléfono no se taparán solos. Revisa cada captura.")
    for entry in entries:
        source = SOURCE / entry.get("source", "")
        draft = bool(entry.get("borrador"))
        public = OUT_DIR / f"{entry['id']}.webp"
        output = REVIEW_DIR / f"{entry['id']}.webp" if draft else public
        if draft:
            public.unlink(missing_ok=True)  # un borrador nunca queda en la carpeta pública
            entry.update(image="", width=0, height=0)
        if not entry.get("source") or not source.is_file():
            if not public.exists():
                print(f"Falta la captura original de {entry['id']} ({entry.get('source')}) en referencias/capturas/")
            continue
        with Image.open(source) as opened:
            image = ImageOps.exif_transpose(opened).convert("RGB")
        boxes = [
            (round(x0 * image.width / 100), round(y0 * image.height / 100), round(x1 * image.width / 100), round(y1 * image.height / 100))
            for x0, y0, x1, y1 in entry.get("ocultar", [])
        ]
        # Trabajos realizados (documentos, no chats): sin tapado automático, el OCR confunde cifras con teléfonos.
        automatic = [] if entry.get("tipo") == "trabajo" else personal_data(image)
        for box in boxes + automatic:
            hide(image, box)
        max_width = int(entry.get("ancho") or MAX_WIDTH)  # "ancho": más resolución para trabajos realizados
        if image.width > max_width:
            image = image.resize((max_width, round(image.height * max_width / image.width)), Image.Resampling.LANCZOS)
        image = add_credit(add_watermark(image))
        image.save(output, "WEBP", quality=82, method=6)
        if draft:
            entry.update(width=image.width, height=image.height)
        else:
            (REVIEW_DIR / f"{entry['id']}.webp").unlink(missing_ok=True)
            entry.update(image=f"/assets/referencias/{entry['id']}.webp", width=image.width, height=image.height)
        print(f"{entry['id']}: {len(boxes)} zona(s) de 'ocultar' y {len(automatic)} dato(s) personal(es) tapados automáticamente"
              f"{' · BORRADOR: revisa referencias/revisar/' + entry['id'] + '.webp' if draft else ' · publicada'}")

    DATA.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    drafts = [e["id"] for e in entries if e.get("borrador")]
    print(f"{len(entries)} referencia(s) en content/referencias.json, {len(entries) - len(drafts)} publicada(s).")
    if drafts:
        print("Revisa estas imágenes en referencias/revisar/ y borra \"borrador\": true para publicarlas: " + ", ".join(drafts))
    return 0


if __name__ == "__main__":
    sys.exit(main())
