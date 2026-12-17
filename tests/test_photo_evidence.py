"""Offline observations on original fixtures, including rendered pilot barcodes."""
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

    def test_contents_reads_print_without_claiming_physical_objects(self):
        image = Image.new("L", (1100, 700), 255)
        draw = ImageDraw.Draw(image)
        for i, text in enumerate(["Island Adventures", "Instruction Manual", "Disc 2 of 3",
                                  "Disc 1", "Bonus DVD", "SLES-99991"]):
            draw.text((65, 35 + 100 * i), text, 0, ImageFont.truetype("DejaVuSans.ttf", 42))
        image.save(self.path)
        result = reader.extract(self.path, FIXTURE, "contents", title_line="ISLAND Adventures")
        self.assertEqual(result["printedClues"], {
            "titleLineSeen": True, "manualHeading": True, "discLabelNumbers": [1, 2],
            "bonusDvdLabel": True, "manualPresence": "UNCONFIRMED", "completeness": "UNCONFIRMED"})
        self.assertEqual(reader.compare_pilot(result), {"status": "OUT_OF_SCOPE"})
        self.assertFalse(result["copyVerified"] or result["notificationEligible"])
        for private in ("Island", "SLES", "private-name"):
            self.assertNotIn(private, json.dumps(result))

    def test_contents_abstains_on_adverts_negation_and_split_lines(self):
        tsv = "level\tpage_num\tblock_num\tpar_num\tline_num\tconf\ttext\n"
        for i, line in enumerate(["No Instruction Manual", "Includes Bonus DVD", "Disc 4 of 3",
                                  "Instruction", "Booklet", "Official Strategy Guide", "Disc 1 missing",
                                  "Disc 2", "Disc 2", "Disc I", "Island Adventures"]):
            for word in line.split():
                conf = 40 if word == "No" else 95
                tsv += f"5\t1\t{i}\t1\t1\t{conf}\t{word}\n"
        result = reader.contents_clues(tsv, "Island")
        self.assertFalse(result["titleLineSeen"] or result["manualHeading"] or result["bonusDvdLabel"])
        self.assertEqual(result["discLabelNumbers"], [2])
        self.assertEqual(reader.contents_clues("")["manualPresence"], "UNCONFIRMED")
        with patch.object(Image, "open") as decoder:
            for source, scope in [("marketplace", "contents"), (FIXTURE, "disc")]:
                with self.assertRaises(ValueError):
                    reader.extract(self.path, source, scope, title_line="Island")
            decoder.assert_not_called()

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
            self.assertEqual(result["printedSerialCandidates"], [] if scope == "contents" else ["SLES-99991"])
            self.assertFalse(result["multipleIdentifiers"])
            self.assertFalse(result["notificationEligible"] or result["copyVerified"])
            self.assertEqual(result["status"], "REVIEW_ONLY")
            self.assertNotIn("castle", json.dumps(result))
            self.assertNotIn(self.path.name, json.dumps(result))

    def test_jpeg_and_multiframe_guard(self):
        Image.new("RGB", (480, 300), "white").save(self.path, format="JPEG")
        result = reader.extract(self.path, FIXTURE, "disc")
        self.assertEqual(result["status"], "REVIEW_ONLY")
        self.assertFalse(result["printedSerialCandidates"])
        first = Image.new("RGB", (480, 300), "white")
        first.save(self.path, format="PNG", save_all=True,
                   append_images=[Image.new("RGB", first.size, "black")])
        with self.assertRaises(ValueError):
            reader.extract(self.path, FIXTURE, "disc")

    def test_stacked_spine_layout_requires_declared_packaging(self):
        image = Image.new("L", (500, 700), 255)
        draw = ImageDraw.Draw(image)
        for i, text in enumerate(("SLES", "98765")):
            draw.text((250, 420 + i * 45), text, 0, ImageFont.truetype("DejaVuSans.ttf", 38), anchor="mt")
        image.save(self.path)
        self.assertFalse(reader.extract(self.path, FIXTURE, "packaging")["printedSerialCandidates"])
        result = reader.extract(self.path, FIXTURE, "packaging", spine=True)
        self.assertTrue(result["spineSerialReviewNeeded"])
        self.assertFalse(result["printedSerialCandidates"])
        self.assertNotIn("98765", json.dumps(result))
        self.assertFalse(result["copyVerified"] or result["notificationEligible"])
        self.assertEqual(reader.compare_pilot(result), {"status": "NO_BARCODE"})
        for scope in ("disc", "manual"):
            with self.assertRaises(ValueError):
                reader.extract(self.path, FIXTURE, scope, spine=True)

    def test_confident_digits_below_prefix_still_require_visual_review(self):
        header = "level word_num conf text"
        prefix = "5 1 96 SLES"
        digits = "5 1 93 98765"

        def read(word):
            return "\n".join((header, word, digits)).replace(" ", "\t")

        self.assertTrue(reader.spine_review_needed(read(prefix)))
        self.assertEqual(reader.serials(read(prefix)), [])
        for word in ("5 1 89 SLES", "5 1 98 CODE", "5 1 98 SLES-98765", "5 1 nan SLES",
                     "5 2 98 SLES", "4 1 95 SLES", "5 1 error SLES"):
            self.assertFalse(reader.spine_review_needed(read(word)))

    def test_sideways_spine_serial(self):
        image = Image.new("L", (900, 160), 255)
        ImageDraw.Draw(image).text((70, 50), "SLES-99991", 0, ImageFont.truetype("DejaVuSansMono.ttf", 36))
        image.transpose(Image.Transpose.ROTATE_90).save(self.path)
        result = reader.extract(self.path, FIXTURE, "packaging", rotate=90)
        self.assertEqual(result["printedSerialCandidates"], ["SLES-99991"])
        self.assertEqual(reader.compare_pilot(result), {"status": "NO_BARCODE"})

    def test_rendered_pilot_barcodes_are_packaging_candidates_only(self):
        for fmt, digits, row in [(zxingcpp.UPCA, "711719737025", "292"),
                                 (zxingcpp.EAN13, "0711719737124", "329")]:
            image = Image.new("L", (1000, 400), 255)
            image.paste(barcode(fmt, digits), (110, 100))
            image.save(self.path)
            result = reader.extract(self.path, FIXTURE, "packaging")
            review = reader.compare_pilot(result)
            self.assertEqual(review["status"], "PACKAGING_CANDIDATE")
            reference = review["reference"]
            self.assertEqual(reference["id"], "psxpal-2026-12-row-" + row)
            self.assertEqual(reference["edition"], "Platinum")
            self.assertIn("creativecommons.org", reference["citations"][0])
            self.assertNotIn("language", reference)
            self.assertFalse(result["copyVerified"] or result["notificationEligible"])
            for scope in ("disc", "manual"):
                self.assertEqual(reader.compare_pilot(dict(result, scope=scope)), {"status": "OUT_OF_SCOPE"})
            self.assertEqual(reader.compare_pilot(dict(result, multipleIdentifiers=True)), {"status": "AMBIGUOUS"})

    def test_offline_comparison_keeps_observations_and_pilot_separate(self):
        image = Image.new("L", (1000, 400), 255)
        image.paste(barcode(zxingcpp.EAN13, "4012927021163"), (110, 100))
        image.save(self.path)
        observation = reader.extract(self.path, FIXTURE, "packaging")
        self.assertEqual(reader.compare_pilot(observation), {"status": "NO_PILOT_REFERENCE"})
        result = reader.compare_pilot(observation, offline=True)
        self.assertEqual(result["status"], "OBSERVED_PACKAGING_ONLY")
        self.assertNotIn("edition", result["observation"])
        self.assertFalse(observation["copyVerified"] or observation["notificationEligible"])
        for scope in ("disc", "manual"):
            self.assertEqual(reader.compare_pilot(dict(observation, scope=scope), offline=True),
                             {"status": "OUT_OF_SCOPE"})
        self.assertEqual(reader.compare_pilot(dict(observation, multipleIdentifiers=True), offline=True),
                         {"status": "AMBIGUOUS"})

    def test_research_requires_one_packaging_code_and_keeps_local_paths_out_of_stdin(self):
        research = ("source.csv", "candidate.json")
        data = dict(scope="packaging", packagingBarcodeCandidates=["711719694328"], multipleIdentifiers=False)
        with patch.object(reader.subprocess, "run") as run:
            for changes, status in [
                (dict(scope="disc"), "OUT_OF_SCOPE"),
                (dict(multipleIdentifiers=True), "AMBIGUOUS"),
                (dict(packagingBarcodeCandidates=["96385074"]), "UNSUPPORTED_FORMAT"),
                (dict(packagingBarcodeCandidates=[]), "NO_BARCODE")
            ]:
                self.assertEqual(reader.compare_pilot(dict(data, **changes), research=research)["status"], status)
            run.assert_not_called()
            run.return_value.stdout = '{"status":"WITHHELD"}'
            self.assertEqual(reader.compare_pilot(data, research=research), {"status": "WITHHELD"})
            self.assertEqual(run.call_args.kwargs["input"], "711719694328")
            self.assertEqual(run.call_args.args[0][-2:], list(research))
            with self.assertRaises(ValueError):
                reader.compare_pilot(data, offline=True, research=research)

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
        self.assertEqual(reader.compare_pilot(result), {"status": "AMBIGUOUS"})
        self.assertEqual(reader.compare_pilot(dict(result, multipleIdentifiers=False,
                         packagingBarcodeCandidates=["2000000000015"])), {"status": "NO_PILOT_REFERENCE"})
        self.assertEqual(result["packagingBarcodeCandidates"], ["2000000000015", "2000000000022"])


if __name__ == "__main__":
    unittest.main()
