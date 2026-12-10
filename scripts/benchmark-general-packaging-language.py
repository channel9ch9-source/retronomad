#!/usr/bin/env python3
"""Research-only comparative language model evaluation on original synthetic packaging.
No marketplace images, production inference, training or externally sent text.
"""
import importlib.util
import json
import re
import subprocess
import tempfile
import time
from pathlib import Path
from lingua import LanguageDetectorBuilder, Language

spec = importlib.util.spec_from_file_location("degradation", Path(__file__).with_name("benchmark-packaging-ocr-degradation.py"))
benchmark = importlib.util.module_from_spec(spec)
spec.loader.exec_module(benchmark)
# The baseline only attempts these three languages. Score the same target
# set for the direct comparison, and report other-language detections separately.
TARGETS = {"en", "de", "fr"}
# Additional language cases authored before any run of this model.
HOLDOUT = [
    ("hold_en", ["Discover hidden paths beneath the city.", "Collect treasures and unlock new routes."], ["en"], "SCES-99811", "back"),
    ("hold_de", ["Entdecke geheime Wege unter der Stadt.", "Sammle Schätze und öffne neue Strecken."], ["de"], "SLES-99812", "back"),
    ("hold_fr", ["Découvrez les passages secrets de la ville.", "Trouvez les trésors et ouvrez de nouvelles routes."], ["fr"], "SCES-99813", "manual"),
    ("hold_multi", ["Choose your character and begin the adventure.", "Entdecke eine Welt voller Geheimnisse."], ["de", "en"], "SLES-99814", "back"),
    ("hold_italian", ["Scopri i passaggi segreti sotto la città.", "Raccogli i tesori e sblocca nuovi percorsi."], [], "SCES-99815", "back"),
    ("hold_names", ["NIGHTFALL EXPRESS", "Mario Sonic Paris London Berlin"], [], "SCES-99816", "front"),
]
# Broad comparison rather than forcing one of English/French/German. Explicitly
# include common confusers; this is not coverage for all possible languages.
detector = LanguageDetectorBuilder.from_all_languages().build()
def segments(text):
    # Conservative line-level natural-language screen. No use of fixture labels,
    # image coordinates, or specific game title; skip title-like uppercase lines
    # and identifiers. Short or low-quality text is unknown, not non-English.
    for raw in text.splitlines()[:150]:
        line = raw.strip()
        if len(line) > 350 or not line:
            continue
        words = re.findall(r"[^\W\d_]+", line, re.UNICODE)
        if len(words) < 3 or sum(map(len, words)) < 18:
            continue
        letters = [c for c in line if c.isalpha()]
        if not letters or sum(c.isupper() for c in letters) / len(letters) > 0.65:
            continue
        # Names and brief capitalized labels are weak language evidence.
        if sum(w[0].isupper() for w in words) == len(words):
            continue
        if re.search(r"\b(?:SCES|SLES|SLUS|SCUS)\s*[- ]?\s*\d{5}\b", line, re.I):
            continue
        yield " ".join(words)
def general_languages(text):
    result = set()
    for line in segments(text):
        values = detector.compute_language_confidence_values(line)
        if not values:
            continue
        best = values[0]
        second = values[1].value if len(values) > 1 else 0
        if best.value < 0.85 or best.value - second < 0.25:
            continue
        code = best.language.iso_code_639_1.name.lower()
        result.add(code)
    return result

def main():
    cases = benchmark.CASES + HOLDOUT
    with tempfile.TemporaryDirectory(prefix="grailraven-general-lid-") as tmp:
        folder = Path(tmp)
        paths, labels = [], []
        for case in cases:
            for mode in benchmark.MODES:
                key, _, expected, _, _ = case
                path = folder / (key + "-" + mode + ".png")
                benchmark.degrade(benchmark.render(case), mode).save(path)
                paths.append(path)
                labels.append((key, mode, set(expected)))
        listing = folder / "images.txt"
        listing.write_text("\n".join(map(str, paths)) + "\n")
        start = time.monotonic()
        run = subprocess.run(["tesseract", str(listing), "stdout", "-l", "eng", "--psm", "11"],
            check=True, capture_output=True, text=True, timeout=240)
        ocr_seconds = round(time.monotonic() - start, 2)
        pages = run.stdout.split("\f")
        if len(pages) == len(labels) + 1 and not pages[-1].strip():
            pages.pop()
        if len(pages) != len(labels):
            raise RuntimeError("unexpected OCR page count")
        results = []
        start = time.monotonic()
        for (key, mode, expected), page in zip(labels, pages):
            old = set(benchmark.baseline.observations(page)["languageCandidates"])
            general = general_languages(page)
            new = general & TARGETS
            results.append({"fixture": key, "mode": mode,
                "positive": bool(expected), "baselineExact": old == expected,
                "generalExact": new == expected, "baselineUnexpected": bool(old - expected),
                "generalUnexpected": bool(new - expected), "generalMissed": bool(expected - new),
                "generalAbstained": not general, "generalOtherLanguage": bool(general - TARGETS),
                "generalSupportedAbstained": not new})
        seconds = round(time.monotonic() - start, 2)
        def metrics(rows):
            return {"images": len(rows), **{k: sum(r[k] for r in rows) for k in
                ("baselineExact", "generalExact", "baselineUnexpected", "generalUnexpected", "generalMissed",
                 "generalAbstained", "generalOtherLanguage", "generalSupportedAbstained")}}
        report = {"all": metrics(results),
            "originalCorpus": metrics([r for r in results if not r["fixture"].startswith("hold_")]),
            "holdoutCorpus": metrics([r for r in results if r["fixture"].startswith("hold_")]),
            "novelWording": metrics([r for r in results if "_novel" in r["fixture"]]),
            "negativeControls": metrics([r for r in results if not r["positive"]]),
            "byMode": {m: metrics([r for r in results if r["mode"] == m]) for m in benchmark.MODES},
            "ocrSeconds": ocr_seconds, "languageSeconds": seconds, "results": results,
            "scope": "SYNTHETIC_COMPARATIVE_RESEARCH_ONLY"}
        print(json.dumps(report, indent=2))
        assert len(results) == len(cases) * len(benchmark.MODES)

if __name__ == "__main__":
    main()
