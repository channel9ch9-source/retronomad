#!/usr/bin/env python3
"""Read one explicitly permitted local photo. No network, image store or verdict."""
import argparse
import csv
import io
import json
import os
from pathlib import Path
import re
import subprocess

from PIL import Image, ImageOps
import zxingcpp

from packaging_text import segmented, detect_language

# Preserve literal digits. Do not "repair" OCR by swapping O/0 or I/1.
SERIAL = re.compile(
    r"(?:S(?:CES|LES|LUS|CUS|LPS|LPM|CPS|CPM)-[0-9]{5}"
    r"|MK-[0-9]{5}-[0-9]{2}|T-[0-9]{4,5}D-[0-9]{2})"
)
SOURCES = ("own-photo-rights-confirmed", "original-test-fixture")
SCOPES = ("packaging", "disc", "manual")
MAX_BYTES = 12 * 1024 * 1024
MAX_PIXELS = 16_000_000


def valid_gtin(code):
    return (len(code) in (8, 12, 13) and code.isascii() and code.isdigit()
            and len(set(code)) > 1
            and sum(int(digit) * (3 if i % 2 else 1)
                    for i, digit in enumerate(reversed(code))) % 10 == 0)


def serials(tsv):
    observed = set()
    for row in csv.DictReader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE):
        if row.get("level") != "5":
            continue
        try:
            confidence = float(row["conf"])
        except (TypeError, ValueError, KeyError):
            continue
        text = (row.get("text") or "").upper()
        if 80 <= confidence <= 100 and SERIAL.fullmatch(text):
            observed.add(text)
    return sorted(observed)


def language_candidates(tsv):
    # Load the broad detector only for packaging. Use the conservative
    # baseline and abstain on short, uncertain or unsupported text.
    from lingua import LanguageDetectorBuilder
    detector = LanguageDetectorBuilder.from_all_languages().build()

    return sorted(segmented(tsv, lambda line: detect_language(line, detector))
                  & {"en", "fr", "de", "it", "es", "nl"})


def extract(path, source, scope):
    if source not in SOURCES or scope not in SCOPES:
        raise ValueError("Explicit permission and photo scope required")
    if not isinstance(path, Path) or path.is_symlink() or not path.is_file():
        raise ValueError("Expected one local photo")
    if not 0 < path.stat().st_size <= MAX_BYTES:
        raise ValueError("Photo exceeds limits")
    with Image.open(path, formats=["JPEG", "PNG"]) as original:
        if original.width * original.height > MAX_PIXELS or original.n_frames != 1:
            raise ValueError("Photo exceeds limits")
        image = ImageOps.exif_transpose(original).convert("L")
    # Send only pixel data to local Tesseract. Never pass an input filename
    # to OCR (Tesseract also accepts files containing lists of paths).
    image.thumbnail((3200, 3200))
    image.info.clear()
    pixels = io.BytesIO()
    image.save(pixels, format="PNG")
    gtins = set()
    if scope == "packaging":
        for code in zxingcpp.read_barcodes(image, formats=zxingcpp.EAN13 | zxingcpp.UPCA | zxingcpp.EAN8):
            if code.valid and valid_gtin(code.text):
                gtins.add(code.text)
    tsv = subprocess.run(
        ["tesseract", "stdin", "stdout", "-l", "eng", "--psm", "11", "tsv"],
        input=pixels.getvalue(), capture_output=True, check=True, timeout=25,
        env={**os.environ, "OMP_THREAD_LIMIT": "1"}
    ).stdout.decode("utf-8")
    ids = serials(tsv)
    return {
        "scope": scope, "source": source, "status": "REVIEW_ONLY",
        "packagingBarcodeCandidates": sorted(gtins), "printedSerialCandidates": ids,
        "packagingLanguageCandidates": language_candidates(tsv) if scope == "packaging" else [],
        "multipleIdentifiers": len(gtins) > 1 or len(ids) > 1,
        "copyVerified": False, "notificationEligible": False
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--source", required=True, choices=SOURCES,
                        help="Use only your own photos with permission to process, or original test fixtures. No marketplace content.")
    parser.add_argument("--scope", required=True, choices=SCOPES)
    parser.add_argument("photo", type=Path)
    args = parser.parse_args()
    try:
        result = extract(args.photo, args.source, args.scope)
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError, Image.DecompressionBombError):
        parser.exit(1, "Unable to inspect the local image safely. Check the file and local OCR installation.\n")
    print(json.dumps(result))


if __name__ == "__main__":
    main()
