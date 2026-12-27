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
PS_PREFIX = re.compile(r"S(?:CES|LES|LUS|CUS|LPS|LPM|CPS|CPM)")
SERIAL = re.compile(
    r"(?:" + PS_PREFIX.pattern + r"-[0-9]{5}"
    r"|MK-[0-9]{5}-[0-9]{2}|T-[0-9]{4,5}D-[0-9]{2})"
)
SOURCES = ("own-photo-rights-confirmed", "original-test-fixture")
SCOPES = ("packaging", "disc", "manual", "contents")
MAX_BYTES = 12 * 1024 * 1024
MAX_PIXELS = 16_000_000


def valid_gtin(code):
    return (len(code) in (8, 12, 13) and code.isascii() and code.isdigit()
            and len(set(code)) > 1
            and sum(int(digit) * (3 if i % 2 else 1)
                    for i, digit in enumerate(reversed(code))) % 10 == 0)


def serials(tsv):
    observed = set()
    previous = None
    for row in csv.DictReader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE):
        prior, previous = previous, None
        if row.get("level") != "5":
            continue
        try:
            confidence = float(row["conf"])
        except (TypeError, ValueError, KeyError):
            continue
        text = (row.get("text") or "").upper()
        if not 80 <= confidence <= 100:
            continue
        if SERIAL.fullmatch(text):
            observed.add(text)
            continue
        # Tesseract can split a printed hyphenated ID into adjacent
        # words. Require the literal hyphen, line identity and proximity.
        try:
            line = tuple(int(row[k]) for k in ("page_num", "block_num", "par_num", "line_num"))
            word, left, width, height = (int(row[k]) for k in ("word_num", "left", "width", "height"))
        except (TypeError, ValueError, KeyError):
            continue
        if min(*line, word, width, height) < 1 or left < 0:
            continue
        if prior:
            prefix, location, index, edge, size = prior
            if (location == line and word == index + 1 and 0 <= left - edge <= min(size, height)
                    and (prefix.endswith("-") or text.startswith("-"))
                    and SERIAL.fullmatch(prefix + text)):
                observed.add(prefix + text)
        previous = (text, line, word, left + width, height)
    return sorted(observed)


def spine_review_needed(tsv):
    # Sparse OCR may split the two lines into separate blocks with noise
    # between them. Even a confident five-digit reading can be incorrect.
    for row in csv.DictReader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE):
        if row.get("level") != "5" or row.get("word_num") != "1":
            continue
        try:
            if not 90 <= float(row["conf"]) <= 100:
                continue
        except (TypeError, ValueError, KeyError):
            continue
        if PS_PREFIX.fullmatch(row.get("text") or ""):
            return True
    return False


def language_candidates(tsv):
    # Load the broad detector only for packaging. Use the conservative
    # baseline and abstain on short, uncertain or unsupported text.
    from lingua import LanguageDetectorBuilder
    detector = LanguageDetectorBuilder.from_all_languages().build()

    return sorted(segmented(tsv, lambda line: detect_language(line, detector))
                  & {"en", "fr", "de", "it", "es", "nl"})


def compare_pilot(observation, *, offline=False, research=None):
    if offline and research is not None:
        raise ValueError("Select one comparison mode")
    if observation["scope"] != "packaging":
        return {"status": "OUT_OF_SCOPE"}
    codes = observation["packagingBarcodeCandidates"]
    if observation["multipleIdentifiers"] or len(codes) > 1:
        return {"status": "AMBIGUOUS"}
    if not codes or not valid_gtin(codes[0]):
        return {"status": "NO_BARCODE"}
    helper = Path(__file__).resolve().with_name("lookup-photo-packaging.mjs")
    command = ["node", str(helper)]
    if research is not None:
        if len(codes[0]) == 8:
            return {"status": "UNSUPPORTED_FORMAT"}
        command = ["node", str(helper.with_name("lookup-independent-packaging.mjs")),
                   str(research[0]), str(research[1])]
    elif offline:
        command.append("--offline")
    return json.loads(subprocess.run(
        command, input=codes[0], text=True,
        capture_output=True, check=True, timeout=15
    ).stdout)


def contents_clues(tsv, title_line=None):
    """Report literal, isolated print only. OCR can split prose into headings."""
    lines = {}
    for row in csv.DictReader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE):
        if row.get("level") != "5":
            continue
        key = tuple(row.get(k) for k in ("page_num", "block_num", "par_num", "line_num"))
        if not all(key):
            continue
        words = lines.setdefault(key, [])
        try:
            confidence = float(row["conf"])
        except (TypeError, ValueError, KeyError):
            confidence = 0
        # Keep a veto for weak words. Dropping a faint "NO" could turn
        # "NO INSTRUCTION MANUAL" into an apparent booklet heading.
        words.append(row.get("text") if 85 <= confidence <= 100 else None)
    headings = {" ".join(words).casefold() for words in lines.values() if all(words)}
    numbers = set()
    for text in headings:
        match = re.fullmatch(r"disc ([1-9])(?: of ([1-9]))?", text)
        if match and (not match[2] or match[1] <= match[2]):
            numbers.add(int(match[1]))
    return {
        "manualHeading": bool(headings & {"instruction manual", "instruction booklet",
                                          "game manual", "user manual"}),
        "discLabelNumbers": sorted(numbers),
        "bonusDvdLabel": "bonus dvd" in headings,
        **({"titleLineSeen": title_line.casefold() in headings} if title_line else {}),
        "manualPresence": "UNCONFIRMED",
        "completeness": "UNCONFIRMED",
    }


def permitted_image(path, source):
    if source not in SOURCES:
        raise ValueError("Explicit permission required")
    if not isinstance(path, Path) or path.is_symlink() or not path.is_file():
        raise ValueError("Expected one local photo")
    if not 0 < path.stat().st_size <= MAX_BYTES:
        raise ValueError("Photo exceeds limits")
    return decode_pixels(path)


def decode_pixels(path):
    with Image.open(path, formats=["JPEG", "PNG"]) as original:
        # Pillow may omit n_frames for single-frame JPEGs.
        if original.width * original.height > MAX_PIXELS or getattr(original, "n_frames", 1) != 1:
            raise ValueError("Photo exceeds limits")
        image = ImageOps.exif_transpose(original).convert("L")
    # Send only pixel data to local Tesseract. Never pass an input filename
    # to OCR (Tesseract also accepts files containing lists of paths).
    image.thumbnail((3200, 3200))
    image.info.clear()
    return image


def read_print(image):
    pixels = io.BytesIO()
    image.save(pixels, format="PNG")
    return subprocess.run(
        ["tesseract", "stdin", "stdout", "-l", "eng", "--psm", "11", "tsv"],
        input=pixels.getvalue(), capture_output=True, check=True, timeout=25,
        env={**os.environ, "OMP_THREAD_LIMIT": "1"}
    ).stdout.decode("utf-8")


def extract(path, source, scope, *, rotate=0, spine=False, title_line=None):
    if title_line is not None:
        if scope != "contents" or not isinstance(title_line, str) or not 1 <= len(title_line) <= 120 or not title_line.strip():
            raise ValueError("Expected a short title line for contents scope")
        title_line = " ".join(title_line.split())
    if spine and scope != "packaging":
        raise ValueError("Spine layout requires packaging scope")
    if rotate not in (0, 90, 180, 270):
        raise ValueError("Expected clockwise quarter turns")
    if source not in SOURCES or scope not in SCOPES:
        raise ValueError("Explicit permission and photo scope required")
    image = permitted_image(path, source)
    if rotate:
        image = image.rotate(-rotate, expand=True)
    image.info.clear()
    gtins = set()
    if scope == "packaging":
        for code in zxingcpp.read_barcodes(image, formats=zxingcpp.EAN13 | zxingcpp.UPCA | zxingcpp.EAN8):
            if code.valid and valid_gtin(code.text):
                gtins.add(code.text)
    tsv = read_print(image)
    # Mixed objects cannot safely supply scoped packaging or disc IDs.
    ids = [] if scope == "contents" else serials(tsv)
    return {
        **({"printedClues": contents_clues(tsv, title_line)} if scope == "contents" else {}),
        **({"spineSerialReviewNeeded": spine_review_needed(tsv)} if spine else {}),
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
    parser.add_argument("--title-line", help="Optional exact title or subtitle line for contents photos only")
    parser.add_argument("--spine", action="store_true",
                        help="Flag standalone PlayStation prefixes for visual review on a packaging spine")
    parser.add_argument("--rotate", type=int, choices=(0, 90, 180, 270), default=0,
                        help="Clockwise degrees after EXIF correction, for sideways print")
    comparison = parser.add_mutually_exclusive_group()
    comparison.add_argument("--compare-research", nargs=2, type=Path, metavar=("PSXPAL_CSV", "WIKIDATA_JSON"),
                            help="Check unapproved PS1 packaging candidates locally (requires Node)")
    comparison.add_argument("--compare-offline", action="store_true",
                            help="Check reviewed PAL packaging and single-copy observations locally (requires Node)")
    comparison.add_argument("--compare-psxpal", action="store_true",
                        help="Compare a single packaging barcode with local pilot references (requires Node)")
    parser.add_argument("photo", type=Path)
    args = parser.parse_args()
    if args.spine and args.scope != "packaging":
        parser.error("--spine requires --scope packaging")
    try:
        result = extract(args.photo, args.source, args.scope, rotate=args.rotate, spine=args.spine, title_line=args.title_line)
        if args.rotate:
            result["clockwiseDegreesAfterExif"] = args.rotate
        if args.compare_psxpal:
            result["psxpalPilot"] = compare_pilot(result)
        if args.compare_research:
            result["researchComparison"] = compare_pilot(result, research=args.compare_research)
        if args.compare_offline:
            result["offlineComparison"] = compare_pilot(result, offline=True)
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError, Image.DecompressionBombError):
        parser.exit(1, "Unable to inspect the local image safely. Check the file and local OCR installation.\n")
    print(json.dumps(result))


if __name__ == "__main__":
    main()
