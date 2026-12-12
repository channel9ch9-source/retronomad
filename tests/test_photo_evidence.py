"""Offline observations on original, fictional print only."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image, ImageDraw, ImageFont
import zxingcpp

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import extract_packaging_evidence as reader

FIXTURE = "original-test-fixture"


def barcode(format_, digits):
    data = zxingcpp.write_barcode(format_, digits, 600, 155)
    return Image.frombytes("L", memoryview(data).shape[::-1], bytes(data))


class PhotoEvidence(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "private-name.png"

    def test_permission_and_scope_required_before_decoding(self):
        with patch.object(Image, "open") as decoder:
            for source, scope in [(None, "disc"), ("marketplace", "packaging"), (FIXTURE, None),
                                  ("seller", "manual"), (FIXTURE, "all")]:
                with self.assertRaises(ValueError):
                    reader.extract(self.path, source, scope)
            decoder.assert_not_called()

    def test_reject_urls_links_and_oversize_files(self):
        self.path.write_bytes(b"invalid")
        link = self.path.with_name("link.png")
        link.symlink_to(self.path)
        with patch.object(reader, "MAX_BYTES", 3), patch.object(Image, "open") as decoder:
            for f in ["https://example.invalid/picture", link, self.path]:
                with self.assertRaises(ValueError):
                    reader.extract(f, FIXTURE, "packaging")
            decoder.assert_not_called()
        Image.new("L", (11, 10)).save(self.path)
        with patch.object(reader, "MAX_PIXELS", 100), self.assertRaises(ValueError):
            reader.extract(self.path, FIXTURE, "manual")

    def test_serial_split_at_literal_hyphen_requires_adjacent_confident_words(self):
        header = "level conf text page_num block_num par_num line_num word_num left width height"
        first = "5 95 SLES- 1 1 1 1 1 10 60 20"
        second = "5 92 12345 1 1 1 1 2 75 55 20"

        def read(a, b):
            return reader.serials("\n".join([header, a, b]).replace(" ", "\t"))

        self.assertEqual(read(first, second), ["SLES-12345"])
        for b in [second.replace("92", "79"), second.replace("75", "200"),
                  second.replace("1 2 75", "2 2 75"), second.replace("2 75", "3 75"),
                  second.replace("12345", "1234S")]:
            self.assertEqual(read(first, b), [])
        self.assertEqual(read(first.replace("-", ""), second), [])

    def test_serial_and_checksum_rejection(self):
        self.assertTrue(reader.valid_gtin("2000000000015"))
        for code in ["2000000000016", "0000000000000", "200000000001S", "123"]:
            self.assertFalse(reader.valid_gtin(code))
        tsv = ("level\tconf\ttext\n5\t90\tSLES-1234O\n5\t92\tSLES-12345A\n"
               "5\t79\tSCES-99991\n5\t91\tMK-99999-50\n5\t85\tSLES-99991\n"
               "5\t92\tSLES-99991\n5\t91\tT-9999D-50\n")
        self.assertEqual(reader.serials(tsv), ["MK-99999-50", "SLES-99991", "T-9999D-50"])

    def test_read_single_image_in_declared_scope_only(self):
        image = Image.new("L", (1350, 800), 255)
        draw = ImageDraw.Draw(image)
        font = ImageFont.truetype("DejaVuSans.ttf", 36)
        draw.text((70, 100), "Explore the forgotten castle and rescue the lost travellers.", 0, font)
        draw.text((70, 180), "Collect the missing keys before the clock strikes midnight.", 0, font)
        draw.text((70, 340), "SLES-99991", 0, ImageFont.truetype("DejaVuSansMono.ttf", 36))
        image.paste(barcode(zxingcpp.EAN13, "2000000000015"), (110, 440))
        image.save(self.path)
        for scope in reader.SCOPES:
            result = reader.extract(self.path, FIXTURE, scope)
            box = scope == "packaging"
            self.assertEqual(result["packagingBarcodeCandidates"], ["2000000000015"] if box else [])
            self.assertEqual(result["packagingLanguageCandidates"], ["en"] if box else [])
            self.assertEqual(result["printedSerialCandidates"], ["SLES-99991"])
            self.assertFalse(result["multipleIdentifiers"])
            self.assertFalse(result["notificationEligible"] or result["copyVerified"])
            self.assertEqual(result["status"], "REVIEW_ONLY")
            self.assertNotIn("castle", json.dumps(result))
            self.assertNotIn(self.path.name, json.dumps(result))

    def test_blank_and_unrelated_codes_abstain(self):
        image = Image.new("L", (1000, 800), 255)
        for add_qr in [False, True]:
            if add_qr:
                image.paste(barcode(zxingcpp.QRCode, "2000000000015"), (100, 50))
            image.save(self.path)
            result = reader.extract(self.path, FIXTURE, "packaging")
            self.assertEqual(result["packagingBarcodeCandidates"], [])
            self.assertEqual(result["printedSerialCandidates"], [])
            self.assertEqual(result["packagingLanguageCandidates"], [])

    def test_multiple_valid_codes_are_kept_for_review(self):
        image = Image.new("L", (1000, 800), 255)
        for i, code in enumerate(["2000000000015", "2000000000022"]):
            image.paste(barcode(zxingcpp.EAN13, code), (110, 125 + 350 * i))
        image.save(self.path)
        result = reader.extract(self.path, FIXTURE, "packaging")
        self.assertTrue(result["multipleIdentifiers"])
        self.assertEqual(result["packagingBarcodeCandidates"], ["2000000000015", "2000000000022"])


if __name__ == "__main__":
    unittest.main()
