#!/usr/bin/env python3
"""Measure the existing OCR candidate recognizer on original synthetic layouts.
No marketplace photos, real game artwork, network, training or live integration.
One batch Tesseract invocation; only aggregate metrics and fixture IDs printed.
Synthetic renderings are not validation against real photographs.
"""
import importlib.util
import json
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

spec = importlib.util.spec_from_file_location("baseline", Path(__file__).with_name("benchmark-synthetic-packaging-ocr.py"))
baseline = importlib.util.module_from_spec(spec)
spec.loader.exec_module(baseline)

# Authored variants not reused from initial smoke benchmark. "Novel" wording
# deliberately tests vocabulary dependence, not only image readability.
CASES = [
    ("en", ["One player. Memory card required.", "Instruction booklet inside."], ["en"], "SLES-99801", "back"),
    ("de", ["Ein Spieler. Speicherkarte erforderlich.", "Spielanleitung liegt bei."], ["de"], "SCES-99802", "back"),
    ("fr", ["Un joueur. Carte mémoire nécessaire.", "Sauvegardez votre aventure."], ["fr"], "SLES-99803", "manual"),
    ("multi", ["One player. Save your progress.", "Ein Spieler. Spielanleitung."], ["de", "en"], "SCES-99804", "back"),
    ("en_novel", ["Explore the city after midnight.", "Choose your vehicle and race against time."], ["en"], "SLES-99805", "back"),
    ("de_novel", ["Erkunde die Stadt nach Mitternacht.", "Wähle dein Fahrzeug und fahre zum Ziel."], ["de"], "SCES-99806", "back"),
    ("fr_novel", ["Explorez la ville après minuit.", "Choisissez votre véhicule et gagnez la course."], ["fr"], "SLES-99807", "manual"),
    ("title_only", [], [], "SCES-99808", "front"),
    ("other_lang", ["Explora la ciudad por la noche.", "Elige tu vehículo y gana la carrera."], [], "SLES-99809", "back"),
    ("borrowed_word", ["Memory card"], [], "SCES-99810", "front"),
]
MODES = ("clean", "angled", "low_resolution", "glare", "heavy_blur")
def render(case):
    key, lines, expected, serial, layout = case
    w, h = 1300, 1000
    img = Image.new("RGB", (w, h), "#d9dce0")
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((55, 40, 1240, 950), 20, fill="#111922", outline="#6c747d", width=8)
    d.rectangle((88, 72, 1210, 915), fill="#f4f0e6")
    d.rectangle((88, 72, 1210, 200), fill="#263c50")
    d.text((125, 100), "NIGHTFALL EXPRESS", font=ImageFont.truetype("DejaVuSans-Bold.ttf", 54), fill="white")
    d.text((125, 222), "FICTIONAL TEST PACKAGING", font=ImageFont.truetype("DejaVuSans.ttf", 24), fill="#3b4952")
    # Original geometric artwork, not a game cover or photograph.
    if layout != "manual":
        d.rectangle((130, 290, 530, 680), fill="#445a72")
        for j in range(7):
            d.polygon([(135+j*55, 665), (160+j*55, 360+j*9), (185+j*55, 665)], fill="#8a9fb4")
        tx, ty = 575, 320
        bodyfont = ImageFont.truetype("DejaVuSans.ttf", 30)
    else:
        d.line((650, 275, 650, 710), fill="#d1c9b9", width=3)
        tx, ty = 140, 340
        bodyfont = ImageFont.truetype("DejaVuSans.ttf", 34)
    # Wrap body to keep it in the material panel.
    width = 590 if layout != "manual" else 1000
    for line in lines:
        words = line.split()
        current = ""
        for word in words:
            attempt = (current + " " + word).strip()
            if current and d.textlength(attempt, font=bodyfont) > width:
                d.text((tx, ty), current, font=bodyfont, fill="#111922")
                ty += 48
                current = word
            else:
                current = attempt
        if current:
            d.text((tx, ty), current, font=bodyfont, fill="#111922")
            ty += 64
    d.rectangle((125, 750, 1175, 860), fill="#e1dfd7", outline="#7b7b7b", width=2)
    d.text((155, 780), "PAL   " + serial, font=ImageFont.truetype("DejaVuSans-Bold.ttf", 40), fill="#111922")
    return img

def degrade(img, mode):
    if mode == "clean":
        return img
    if mode == "angled":
        return img.transform(img.size, Image.Transform.PERSPECTIVE,
            (1.04, .06, -35, -.055, 1.02, 35, .00005, -.00007),
            resample=Image.Resampling.BICUBIC, fillcolor="#b1b4b8").rotate(3, resample=Image.Resampling.BICUBIC, fillcolor="#b1b4b8")
    if mode == "low_resolution":
        return img.resize((510, 392), Image.Resampling.BILINEAR).resize(img.size, Image.Resampling.BICUBIC).filter(ImageFilter.GaussianBlur(.8))
    if mode == "glare":
        layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        d.polygon([(650, 0), (880, 0), (1150, 1000), (920, 1000)], fill=(255, 255, 255, 115))
        return Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB")
    if mode == "heavy_blur":
        return img.resize((180, 138), Image.Resampling.BILINEAR).resize(img.size, Image.Resampling.BICUBIC).filter(ImageFilter.GaussianBlur(5))
    raise ValueError(mode)

def main():
    with tempfile.TemporaryDirectory(prefix="grailraven-ocr-degraded-") as tmp:
        folder = Path(tmp)
        labels = []
        paths = []
        for case in CASES:
            for mode in MODES:
                key, _, expected, serial, _ = case
                path = folder / (key + "-" + mode + ".png")
                degrade(render(case), mode).save(path)
                paths.append(path)
                labels.append((key, mode, expected, serial))
        listing = folder / "images.txt"
        listing.write_text("\n".join(map(str, paths)) + "\n")
        run = subprocess.run(["tesseract", str(listing), "stdout", "-l", "eng", "--psm", "11"],
            check=True, capture_output=True, text=True, timeout=180)
        pages = run.stdout.split("\f")
        if len(pages) == len(labels) + 1 and not pages[-1].strip():
            pages.pop()
        if len(pages) != len(labels):
            raise RuntimeError("OCR batch returned unexpected page count")
        results = []
        for (key, mode, expected, serial), page in zip(labels, pages):
            obs = baseline.observations(page)
            observed = set(obs["languageCandidates"])
            wanted = set(expected)
            results.append({"fixture": key, "mode": mode, "exactLanguage": observed == wanted,
                            "unexpectedLanguage": bool(observed - wanted), "missedLanguage": bool(wanted - observed),
                            "abstained": not observed, "serialRecovered": serial in obs["serialCandidates"],
                            "palRecovered": obs["palText"], "expectedSupportedLanguage": bool(wanted)})
        def metrics(rows):
            return {"images": len(rows), **{key: sum(r[key] for r in rows) for key in
                ("exactLanguage", "unexpectedLanguage", "missedLanguage", "abstained", "serialRecovered", "palRecovered")}}
        report = {"all": metrics(results), "byMode": {m: metrics([r for r in results if r["mode"] == m]) for m in MODES},
            "novelWording": metrics([r for r in results if "_novel" in r["fixture"]]),
            "negativeControls": metrics([r for r in results if not r["expectedSupportedLanguage"]]),
            "results": results, "scope": "SYNTHETIC_BASELINE_ONLY"}
        print(json.dumps(report, indent=2))
        # Regression on test harness integrity only; don't hide accuracy failures.
        assert len(results) == len(CASES) * len(MODES)
        assert all(r["mode"] in MODES for r in results)

if __name__ == "__main__":
    main()
