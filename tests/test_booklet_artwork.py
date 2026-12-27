"""Original geometric fixtures only. Never use seller photos."""
from pathlib import Path
import random
import sys
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from compare_booklet_artwork import compare

FIXTURE = "original-test-fixture"


def pattern(seed):
    rng = random.Random(seed)
    image = Image.new("L", (480, 640), 240)
    draw = ImageDraw.Draw(image)
    for _ in range(220):
        x, y = rng.randrange(450), rng.randrange(610)
        draw.ellipse((x, y, x+rng.randrange(8, 34), y+rng.randrange(8, 34)), fill=rng.randrange(180))
    return image


class BookletArtwork(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.ref, self.scene = [Path(tmp.name)/name for name in ("ref.png", "scene.png")]
        self.art = pattern(33)
        self.art.save(self.ref)

    def test_shifted_rotated_print_is_only_a_clue(self):
        scene = Image.new("L", (1050, 860), 40)
        scene.paste(self.art.resize((408, 544)).rotate(10, expand=True), (100, 105))
        scene.save(self.scene)
        self.assertEqual(compare(self.ref, self.scene, FIXTURE), {
            "artworkOverlap": True, "status": "REVIEW_ONLY", "manualPresence": "UNCONFIRMED",
            "completeness": "UNCONFIRMED", "copyVerified": False, "notificationEligible": False})

    def test_small_upside_down_print_in_wider_view(self):
        scene = Image.new("L", (1050, 860), 40)
        scene.paste(self.art.resize((240, 320)).rotate(180), (620, 130))
        scene.save(self.scene)
        result = compare(self.ref, self.scene, FIXTURE)
        self.assertTrue(result["artworkOverlap"])
        self.assertEqual(result["manualPresence"], "UNCONFIRMED")
        self.assertFalse(result["notificationEligible"])

    def test_blank_unrelated_and_local_patch(self):
        patch_only = pattern(55)
        patch_only.paste(self.art.crop((100, 100, 245, 255)), (110, 110))
        for other in (Image.new("L", self.art.size), pattern(7), patch_only):
            other.save(self.scene)
            self.assertFalse(compare(self.ref, self.scene, FIXTURE)["artworkOverlap"])

    def test_permission_and_duplicates(self):
        self.art.save(self.scene)
        with patch.object(Image, "open") as decoder, self.assertRaises(ValueError):
            compare(self.ref, self.scene, "marketplace")
        decoder.assert_not_called()
        for path in (self.scene, self.ref):
            with self.assertRaises(ValueError):
                compare(self.ref, path, FIXTURE)


if __name__ == "__main__":
    unittest.main()
