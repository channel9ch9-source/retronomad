#!/usr/bin/env python3
"""Offline OCR smoke benchmark: self-authored fictional packaging only.
Requires local Pillow and Tesseract (eng). Never reads marketplace images,
never contacts a network service, never writes an image to the repository.
This is a small fixture test, not a general language classifier or proof of
physical-copy identity. No outputs are connected to the live matching engine.
"""
import json
import re
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

# Candidate observations only. Require two distinct language clues; an
# English title, isolated "PAL", serial or one borrowed word is insufficient.
CLUES = {
    "en": ["one player", "memory card", "save your", "instruction booklet"],
    "de": ["ein spieler", "speicherkarte", "speichere", "spielanleitung"],
    "fr": ["un joueur", "carte memoire", "sauvegardez", "manuel d utilisation"],
}
FIXTURES = [
    ("english", ["MOONLIT CIRCUIT", "One player. Save your progress.", "Memory card required.", "PAL   SCES-99991"], ["en"], "SCES-99991", False),
    ("german", ["MOONLIT CIRCUIT", "Ein Spieler. Speichere deinen Fortschritt.", "Speicherkarte erforderlich.", "PAL   SCES-99992"], ["de"], "SCES-99992", False),
    ("french", ["MOONLIT CIRCUIT", "Un joueur. Sauvegardez votre partie.", "Carte memoire requise.", "PAL   SCES-99993"], ["fr"], "SCES-99993", False),
    ("multilingual", ["MOONLIT CIRCUIT", "One player. Memory card required.", "Ein Spieler. Speicherkarte erforderlich.", "PAL   SCES-99994"], ["de", "en"], "SCES-99994", False),
    ("title_only", ["MOONLIT CIRCUIT", "PAL   SCES-99995"], [], "SCES-99995", False),
    ("blurred", ["MOONLIT CIRCUIT", "One player. Save your progress.", "Memory card required.", "PAL   SCES-99996"], None, None, True),
]

def observations(text):
    n = re.sub(r"[^a-z0-9]+", " ", text.lower())
    langs = sorted(k for k, clues in CLUES.items() if sum(c in n for c in clues) >= 2)
    serials = sorted(set(re.findall(r"\b(?:SCES|SLES)-\d{5}\b", text.upper())))
    return {"languageCandidates": langs, "serialCandidates": serials,
            "palText": bool(re.search(r"\bPAL\b", text, re.I)),
            "status": "OBSERVATION_ONLY"}

def main():
    with tempfile.TemporaryDirectory(prefix="grailraven-ocr-") as tmp:
        folder = Path(tmp)
        font = ImageFont.truetype("DejaVuSans.ttf", 42)
        paths = []
        for key, lines, _, _, blur in FIXTURES:
            img = Image.new("RGB", (1300, 620), "white")
            draw = ImageDraw.Draw(img)
            draw.rectangle((20, 20, 1280, 600), outline="black", width=4)
            for i, line in enumerate(lines):
                draw.text((60, 70 + i * 92), line, font=font, fill="black")
            if blur:
                img = img.resize((160, 76)).resize((1300, 620)).filter(ImageFilter.GaussianBlur(7))
            path = folder / (key + ".png")
            img.save(path)
            paths.append(path)
        listing = folder / "images.txt"
        listing.write_text("\n".join(map(str, paths)) + "\n")
        # One local invocation, all original fixture images; no raw OCR saved.
        run = subprocess.run(["tesseract", str(listing), "stdout", "-l", "eng", "--psm", "6"],
                             check=True, capture_output=True, text=True, timeout=60)
        pages = run.stdout.split("\f")
        if len(pages) == len(FIXTURES) + 1 and not pages[-1].strip():
            pages.pop()
        assert len(pages) == len(FIXTURES), (len(pages), len(FIXTURES))
        results = []
        for (key, _, expected, serial, _), page in zip(FIXTURES, pages):
            obs = observations(page)
            scored = expected is not None
            passed = (obs["languageCandidates"] == expected and serial in obs["serialCandidates"] and obs["palText"]) if scored else None
            results.append({"fixture": key, "scored": scored, "passed": passed, **obs})
        print(json.dumps(results, indent=2))
        assert all(r["passed"] for r in results if r["scored"])

if __name__ == "__main__":
    main()
