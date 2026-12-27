"""Exercise the preview reader with original, in-memory fixtures."""
import base64
import io
import json
from pathlib import Path
import sys
import unittest

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from search_photo_reader import batch, printed_marks


class SearchPhotos(unittest.TestCase):
    def test_licensed_buffer_and_corrupt_gallery_gap(self):
        image = Image.new("L", (900, 500), 255)
        draw = ImageDraw.Draw(image)
        for i, text in enumerate(["Instruction Manual", "Disc 2", "SLES-99991", "Private example"]):
            draw.text((50, 40 + 100*i), text, 0, ImageFont.truetype("DejaVuSansMono.ttf", 44))
        raw = io.BytesIO()
        image.save(raw, format="PNG")
        data = base64.b64encode(raw.getvalue()).decode()
        job = dict(source="licensed-api-images", references={}, photos=["invalid", data])
        with self.assertRaises(ValueError):
            list(batch(job))
        bad, result = list(batch(dict(job, imageAnalysisRightsConfirmed=True)))
        self.assertIsNone(bad)
        self.assertTrue(result["manualHeading"])
        self.assertEqual(result["discLabelNumbers"], [2])
        self.assertEqual(result["serials"], ["SLES-99991"])
        self.assertEqual(result["completeness"], "UNCONFIRMED")
        self.assertNotIn("Private", json.dumps(result))

    def test_full_line_print_only(self):
        tsv = "level\tpage_num\tblock_num\tpar_num\tline_num\tconf\ttext\n"
        for i, line in enumerate(["Not Platinum", "PAL", "NTSC", "Greatest Hits"]):
            for word in line.split():
                tsv += f"5\t1\t1\t1\t{i}\t{40 if word in ('Not', 'NTSC') else 95}\t{word}\n"
        self.assertEqual(printed_marks(tsv), ["GREATEST HITS", "PAL"])


if __name__ == "__main__":
    unittest.main()
