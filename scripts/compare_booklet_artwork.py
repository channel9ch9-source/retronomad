"""Compare two permitted local images. Shared artwork cannot identify an object."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from extract_packaging_evidence import permitted_image, SOURCES


def artwork_overlap(reference, scene):
    # Match distinct features in both directions. Repeated logos, lettering
    # and a shared background can otherwise overwhelm a small booklet.
    detector = cv2.ORB_create(nfeatures=2000)
    points, descriptors = [], []
    for image in (reference, scene):
        image.thumbnail((1400, 1400))
        keys, data = detector.detectAndCompute(np.asarray(image), None)
        if data is None or len(keys) < 20:
            return False
        points.append(np.float32([k.pt for k in keys]))
        descriptors.append(data)
    matcher = cv2.BFMatcher(cv2.NORM_HAMMING)

    def distinct(a, b):
        return {x.queryIdx: x.trainIdx for x, y in matcher.knnMatch(a, b, k=2)
                if x.distance < 0.72 * y.distance}

    reverse = distinct(descriptors[1], descriptors[0])
    matches = [(i, j) for i, j in distinct(*descriptors).items() if reverse.get(j) == i]
    if len(matches) < 20:
        return False
    i, j = zip(*matches)
    src, dst = points[0][list(i)], points[1][list(j)]
    matrix, mask = cv2.findHomography(src, dst, cv2.RANSAC, 4.0)
    if matrix is None or mask is None:
        return False
    keep = mask.ravel().astype(bool)
    if keep.sum() < 20 or keep.mean() < 0.65:
        return False
    # A small patch (the same title, logo or case clip) is insufficient.
    for pts, image, fraction in [(src, reference, 0.20), (dst, scene, 0.03)]:
        if cv2.contourArea(cv2.convexHull(pts[keep])) < fraction * image.width * image.height:
            return False
    return True


def compare(reference, scene, source):
    if source not in SOURCES or not isinstance(reference, Path) or not isinstance(scene, Path):
        raise ValueError("Two permitted local photos required")
    if reference.samefile(scene):
        raise ValueError("Use a separate reference photo")
    first, second = (permitted_image(path, source) for path in (reference, scene))
    if first.size == second.size and np.array_equal(np.asarray(first), np.asarray(second)):
        raise ValueError("Duplicate photo")
    return {"status": "REVIEW_ONLY", "artworkOverlap": artwork_overlap(first, second),
            "manualPresence": "UNCONFIRMED", "completeness": "UNCONFIRMED",
            "copyVerified": False, "notificationEligible": False}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--source", required=True, choices=SOURCES,
                        help="Must cover both photos. No marketplace images.")
    parser.add_argument("reference", type=Path, help="Tightly framed booklet artwork")
    parser.add_argument("scene", type=Path, help="Independent open case photo")
    args = parser.parse_args()
    try:
        print(json.dumps(compare(args.reference, args.scene, args.source)))
    except (OSError, ValueError, Image.DecompressionBombError, cv2.error):
        parser.exit(1, "Unable to compare. Check permissions and use two distinct local photos.\n")
