"""Labeled storyboard + asset close-ups from rendered stills (review/v3_*.png) -> Desktop delivery folder."""
import json, glob, re, textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = Path.home() / "Desktop/Founder Aura Keymatic"
P = json.loads((ROOT / "artifacts/shots_v3.json").read_text())
F = lambda s, n: ImageFont.truetype(str(Path.home() / "Library/Fonts" / s), n)
fb, fr, fs = F("Inter-Bold.ttf", 26), F("Inter-Regular.ttf", 21), F("Inter-SemiBold.ttf", 40)
tt = lambda f: float(re.findall(r"v3_(\d+\.\d+)", f)[0])
files = sorted(glob.glob(str(ROOT / "review/v3_*.png")), key=tt)
near = lambda t: min(files, key=lambda f: abs(tt(f) - t))
NAMES = {"traj:IMG_0525": "pés andando", "traj:IMG_0527": "semáforo", "traj:IMG_0601": "estação Higienópolis",
         "C0108": "você entrando c/ mochila", "C0107": "tirando o notebook da mochila", "C0110": "abrindo o Mac",
         "C0113": "teclado close", "C0123": "digitando", "C0131": "código", "C0128": "OLHO 1 · lateral",
         "C0130": "OLHO 2 · frontal (clímax)", "C0118": "landing Keymatic", "C0134": "dashboard", "C0133": "mapa do Brasil",
         "C0119": "logo na tela", "C0120": "rack focus no logo", "C0124": "mãos no código", "C0111": "você de frente no Mac",
         "C0121": "landing close", "C0122": "scroll da landing", "black": "film burn", "anim_logo": "morph do logo + slogan"}
ALIAS = {"IMG_7688_crop": "pitch (só você)", "063ADA31-2B04-4BE2-8E83-67F556B13937": "janela do avião",
         "D312053B-FE68-4FC8-AD3F-618C2096CF31": "setup antigo", "IMG_7472": "montando o PC", "IMG_7550": "protoboard",
         "IMG_3184": "pôr do sol do avião", "IMG_3503": "Porto", "IMG_0526": "prédios"}
ACTS = [(0, 7.55, "ATO 1 · CHEGADA (som ambiente, sem narração)", (110, 110, 120)),
        (7.55, 27.09, "ATO 2 · OS 0,01% → TRAJETÓRIA (cortes acelerando)", (52, 45, 223)),
        (27.09, 30.05, "BUILD-UP · 0,3 s → 0,15 s + shutter", (247, 197, 11)),
        (30.05, 34.75, "ESTOPIM · olho frontal, música para, silêncio", (220, 60, 50)),
        (34.75, 38.9, 'DROP · "Só o resultado."', (232, 110, 44)),
        (38.9, 45.1, "FINAL · logo + slogan", (240, 240, 240))]


def shot_at(t): return next(s for s in P["shots"] if s["t"][0] <= t < s["t"][1])


def voice_at(t):
    for v in P["voice"]:
        if v["at"] - 0.1 <= t <= v["at"] + v["src"][1] - v["src"][0] + 0.3: return v["line"]
    for ti in P["titles"]:
        if ti["t"][0] <= t <= ti["t"][1]: return f'título: "{ti["text"]}"'
    return "— (sem voz)"


def desc(s):
    n = NAMES.get(s["src"])
    if not n:
        k = s["src"].split(":", 1)[1]
        n = ("ídolo: " if s["src"].startswith("idol") else "trajetória: ") + ALIAS.get(k, k)
    return f"{n} · {s['fx']} · {s['t'][1] - s['t'][0]:.2f}s"


def main():
    cw, ch, cols, tiles = 300, 278, 6, []
    for f in files:
        t = tt(f); im = Image.open(f).crop((0, 540, 1080, 1540)).resize((cw, ch))
        s, a = shot_at(t), next(x for x in ACTS if x[0] <= t < x[1])
        tile = Image.new("RGB", (cw, ch + 150), (18, 18, 20)); tile.paste(im, (0, 0))
        d = ImageDraw.Draw(tile); d.rectangle((0, ch, cw, ch + 8), fill=a[3]); d.text((10, ch + 14), f"{t:05.2f}s", font=fb, fill=(255, 255, 255))
        y = ch + 46
        for ln in textwrap.wrap(desc(s), 30)[:2]: d.text((10, y), ln, font=fr, fill=(190, 190, 195)); y += 24
        for ln in textwrap.wrap("voz: " + voice_at(t), 30)[:3]: d.text((10, y), ln, font=fr, fill=(232, 170, 120)); y += 24
        tiles.append(tile)
    rows = (len(tiles) + cols - 1) // cols
    sb = Image.new("RGB", (cols * cw + (cols + 1) * 12, 100 + len(ACTS) * 34 + 30 + rows * (ch + 162) + 12), (8, 8, 10))
    d = ImageDraw.Draw(sb); d.text((24, 26), "Founder Aura v3 — storyboard (frames reais da renderização)", font=fs, fill=(255, 255, 255)); y = 100
    for a in ACTS:
        d.rectangle((24, y + 6, 54, y + 26), fill=a[3]); d.text((66, y), f"{a[0]:05.2f}–{min(a[1], 45):05.2f}s   {a[2]}", font=fb, fill=(220, 220, 225)); y += 34
    y += 30
    for i, tl in enumerate(tiles):
        r, c = divmod(i, cols); sb.paste(tl, (12 + c * (cw + 12), y + r * (ch + 162)))
    sb.save(OUT / "storyboard v3.png")
    items = [("Título Noir Cut (abertura)", 2.2, (0, 656, 1080, 1264)), ("Contador 0,01% — papel recortado cobalto", 9.9, (0, 656, 1080, 1264)),
             ("Legenda Clideo (lugar fixo, dentro da imagem)", 15.4, (0, 656, 1080, 1264)), ("Cartão final: logo + slogan (sem serifa)", 42.5, (0, 600, 1080, 1320))]
    ims = [(n, Image.open(near(t)).crop(b)) for n, t, b in items]
    A = Image.new("RGB", (1128, sum(i.height + 70 for _, i in ims) + 90), (8, 8, 10)); d = ImageDraw.Draw(A)
    d.text((24, 24), "Assets novos — close", font=fs, fill=(255, 255, 255)); y = 90
    for n, im in ims: d.text((24, y), n, font=fb, fill=(232, 170, 120)); A.paste(im, (24, y + 40)); y += im.height + 70
    A.save(OUT / "assets v3.png")
    print(OUT / "storyboard v3.png", OUT / "assets v3.png")


if __name__ == "__main__":
    main()
