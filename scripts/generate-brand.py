#!/usr/bin/env python3
"""
Gera o logo do ProntoMed (SVG) e todos os PNGs usados pelo app a partir de uma única definição.

Uso:  python3 scripts/generate-brand.py      (requer o Inkscape no PATH)

Conceito: uma folha de prontuário com a dobra no canto e uma linha de ECG,
sobre um quadrado arredondado em degradê azul → verde-azulado.
"""
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
BRAND = ROOT / "assets" / "brand"
IMAGES = ROOT / "assets" / "images"

BLUE = "#1E88E5"
TEAL = "#12B3A8"
INK = "#1565C0"  # linha de ECG
SOFT = "#B9D6F3"  # linhas de texto da folha
FOLD = "#D3E5F8"

GRADIENT = f"""
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="{BLUE}"/>
    <stop offset="1" stop-color="{TEAL}"/>
  </linearGradient>"""

DOC = "M35 19 H58 L71 32 V75 A6 6 0 0 1 65 81 H35 A6 6 0 0 1 29 75 V25 A6 6 0 0 1 35 19 Z"
FOLD_PATH = "M58 19 V27 A5 5 0 0 0 63 32 H71 Z"
ECG = "34,53 42,53 45.5,45 50,62 54.5,39 58,53 66,53"
LINES = [(35, 28.5, 14), (35, 68, 22)]


def mark(scale: float = 1.0) -> str:
    """Folha colorida, centrada em (50,50) num viewBox 100×100."""
    lines = "".join(
        f'<rect x="{x}" y="{y}" width="{w}" height="3.6" rx="1.8" fill="{SOFT}"/>' for x, y, w in LINES
    )
    return f"""
  <g transform="translate(50 50) scale({scale}) translate(-50 -50)">
    <path d="{DOC}" fill="#FFFFFF"/>
    <path d="{FOLD_PATH}" fill="{FOLD}"/>
    {lines}
    <polyline points="{ECG}" fill="none" stroke="{INK}" stroke-width="3.6"
              stroke-linecap="round" stroke-linejoin="round"/>
  </g>"""


def mono_mark(scale: float) -> str:
    """Silhueta de uma cor (ícone temático do Android 13+): detalhes recortados da folha."""
    lines = "".join(
        f'<rect x="{x}" y="{y}" width="{w}" height="3.6" rx="1.8" fill="#000"/>' for x, y, w in LINES
    )
    return f"""
  <mask id="cut">
    <rect width="100" height="100" fill="#FFF"/>
    <path d="M58 19 V27 A5 5 0 0 0 63 32 H71" fill="none" stroke="#000" stroke-width="2.4"/>
    {lines}
    <polyline points="{ECG}" fill="none" stroke="#000" stroke-width="3.6"
              stroke-linecap="round" stroke-linejoin="round"/>
  </mask>
  <g transform="translate(50 50) scale({scale}) translate(-50 -50)">
    <path d="{DOC}" fill="#FFFFFF" mask="url(#cut)"/>
  </g>"""


def svg(body: str, defs: str = "") -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        f"<defs>{defs}</defs>{body}</svg>\n"
    )


TILE = '<rect width="100" height="100" rx="22" fill="url(#bg)"/>'
FULL = '<rect width="100" height="100" fill="url(#bg)"/>'

# Ícone adaptativo: a área segura é um círculo de 66/108 do lado; a folha é reduzida para caber.
ADAPTIVE_SCALE = 0.72

VARIANTS = {
    # nome do svg: (conteúdo, [(png de saída, tamanho)])
    "logo.svg": (svg(TILE + mark(0.92), GRADIENT), [
        (IMAGES / "logo.png", 96),
        (IMAGES / "logo@2x.png", 192),
        (IMAGES / "logo@3x.png", 288),
        (IMAGES / "favicon.png", 48),
    ]),
    "icon.svg": (svg(FULL + mark(0.9), GRADIENT), [(IMAGES / "icon.png", 1024)]),
    "android-foreground.svg": (svg(mark(ADAPTIVE_SCALE)), [(IMAGES / "android-icon-foreground.png", 512)]),
    "android-background.svg": (svg(FULL, GRADIENT), [(IMAGES / "android-icon-background.png", 512)]),
    "android-monochrome.svg": (svg(mono_mark(ADAPTIVE_SCALE)), [(IMAGES / "android-icon-monochrome.png", 432)]),
    "splash.svg": (svg(mark(1.25)), [(IMAGES / "splash-icon.png", 512)]),
}


def main():
    BRAND.mkdir(parents=True, exist_ok=True)
    for name, (content, outputs) in VARIANTS.items():
        source = BRAND / name
        source.write_text(content)
        for out, size in outputs:
            subprocess.run(
                ["inkscape", str(source), "--export-type=png", f"--export-filename={out}",
                 "-w", str(size), "-h", str(size)],
                check=True, capture_output=True,
            )
            print(f"{out.relative_to(ROOT)} ({size}px)")


if __name__ == "__main__":
    main()
