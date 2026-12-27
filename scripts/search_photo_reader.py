"""Bounded local inference. Input comes from the preview server, never the browser."""
import base64
import csv
import io
import json
from pathlib import Path
import sys
import cv2
import numpy as np
import zxingcpp

from compare_booklet_artwork import aligned, features
from extract_packaging_evidence import (MAX_BYTES, SOURCES, contents_clues, decode_pixels,
    language_candidates, permitted_image, read_print, serials, spine_review_needed, valid_gtin)


def printed_marks(tsv):
    lines = {}
    for row in csv.DictReader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE):
        if row["level"] == "5":
            key = tuple(row[k] for k in ("page_num", "block_num", "par_num", "line_num"))
            lines.setdefault(key, []).append(row["text"].upper() if 90 <= float(row["conf"]) <= 100 else "?")
    # Printed words can describe an advert or a different object.
    return sorted({" ".join(words) for words in lines.values()} &
                  {"PAL", "NTSC", "NTSC-J", "NTSC-U", "PLATINUM", "GREATEST HITS", "ESSENTIALS"})


def disc_regions(image):
    # A tray also looks circular. Require distributed reference artwork
    # inside a proposed region before reporting anything about the disc.
    small = image.copy()
    small.thumbnail((840, 840))
    gray = cv2.medianBlur(np.asarray(small), 5)
    circles = cv2.HoughCircles(gray, cv2.HOUGH_GRADIENT, 1.2, 100, param1=90, param2=60,
                               minRadius=60, maxRadius=245)
    if circles is None:
        return
    for x, y, r in circles[0, :2]:
        if r <= x <= small.width - r and r <= y <= small.height - r:
            scale = image.width / small.width
            box = tuple(round(v * scale) for v in (x-r, y-r, x+r, y+r))
            yield image.crop(box)


def analyse(image, references):
    result = {"artwork": [], "barcodes": [], "serials": [], "languages": [], "marks": []}
    scene = features(image.copy()) if references else None
    for kind, ref in references.items():
        if aligned(ref, scene) or (kind == "disc" and any(
                aligned(ref, features(crop)) for crop in disc_regions(image))):
            result["artwork"].append(kind)
    formats = zxingcpp.EAN13 | zxingcpp.UPCA | zxingcpp.EAN8
    result["barcodes"] = sorted({code.text for code in zxingcpp.read_barcodes(image, formats=formats)
                                 if code.valid and valid_gtin(code.text)})[:4]
    if not result["barcodes"]:
        image.thumbnail((1600, 1600))
    tsv = read_print(image)
    result.update(serials=serials(tsv)[:4], languages=language_candidates(tsv),
                  marks=printed_marks(tsv), spine=spine_review_needed(tsv), **contents_clues(tsv))
    return result


def batch(job):
    source = job["source"]
    remote = source == "licensed-api-images"
    if remote and job.get("imageAnalysisRightsConfirmed") is not True:
        raise ValueError("Missing image permission")
    if source not in SOURCES and not remote:
        raise ValueError("Unknown source")
    if not 1 <= len(job["photos"]) <= 24 or set(job["references"]) - {"booklet", "disc"}:
        raise ValueError("Invalid photo batch")
    refs = {k: permitted_image(Path(p), SOURCES[0] if remote else source)
            for k, p in job["references"].items()}
    if len(refs) == 2 and refs["booklet"].tobytes() == refs["disc"].tobytes():
        raise ValueError("Duplicate references")
    descriptors = {k: features(v.copy()) for k, v in refs.items()}
    for photo in job["photos"]:
        try:
            if remote:
                pixels = base64.b64decode(photo, validate=True)
                if not 0 < len(pixels) <= MAX_BYTES:
                    raise ValueError("Oversize")
                image = decode_pixels(io.BytesIO(pixels))
            else:
                image = permitted_image(Path(photo), source)
            if any(image.size == ref.size and image.tobytes() == ref.tobytes() for ref in refs.values()):
                raise ValueError("Reference reused")
            yield analyse(image, descriptors)
        except Exception:
            # One corrupt image must not remove the listing or affect other photos.
            yield None


if __name__ == "__main__":
    cv2.setNumThreads(2)
    print(json.dumps(list(batch(json.load(sys.stdin)))))
