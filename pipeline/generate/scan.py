"""Turn a clean PDF into one that looks scanned: images only, with no text layer."""

import io
import random

import pypdfium2 as pdfium
from PIL import Image, ImageEnhance, ImageFilter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

LEVELS = {
    # dpi, max tilt in degrees, blur, contrast, brightness, noise, JPEG quality
    "light": (125, 0.6, 0.3, 0.92, 1.0, 0.04, 45),
    "heavy": (105, 2.4, 0.7, 0.58, 1.1, 0.10, 32),
}


def degrade(pdf: bytes, level: str, seed: str) -> bytes:
    dpi, tilt, blur, contrast, bright, noise, quality = LEVELS[level]
    rng = random.Random(f"scan-{seed}")
    source, out = pdfium.PdfDocument(pdf), io.BytesIO()
    canvas = Canvas(out, invariant=1)
    canvas.setTitle("Document")
    for page in source:
        img = page.render(scale=dpi / 72).to_pil().convert("L")
        img = img.rotate(rng.uniform(-tilt, tilt), resample=Image.BICUBIC, fillcolor=246)
        img = img.filter(ImageFilter.GaussianBlur(blur))
        img = ImageEnhance.Contrast(img).enhance(contrast)
        img = ImageEnhance.Brightness(img).enhance(bright)
        grain = Image.frombytes("L", img.size, rng.randbytes(img.width * img.height))
        img = Image.blend(img, grain, noise)
        jpg = io.BytesIO()
        img.save(jpg, "JPEG", quality=quality)
        jpg.seek(0)
        w, h = page.get_size()
        canvas.setPageSize((w, h))
        canvas.drawImage(ImageReader(jpg), 0, 0, w, h)
        canvas.showPage()
    canvas.save()
    return out.getvalue()
