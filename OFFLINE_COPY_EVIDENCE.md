# Checking a permitted image locally

Use one original test image or a photo you took and have permission to analyse. The source option is an operator declaration. The tool cannot establish ownership. Do not supply marketplace images, downloads, screenshots, catalogue art or third-party photos. Permission for eBay image analysis is unresolved. Keep private files outside the checkout.

This is a local reviewer tool. It takes no URLs, makes no provider calls, writes no image or OCR text and prints only candidate observations and scope. It has no Worker, seller matching, storage, model training or alert integration. Multiple identifiers need manual resolution. Empty results mean insufficient evidence.

## Reproduce on Linux x86-64

Use CPython 3.12 with system Pillow, Tesseract with English trained data, and DejaVu Sans and Sans Mono for the tests. The pinned wheels match Ubuntu 24.04 CI. In a shell at repository root with the OS dependencies installed, run

```sh
python3 -m venv --system-site-packages /tmp/grailraven-photo
/tmp/grailraven-photo/bin/pip install --no-deps --only-binary=:all: --require-hashes -r scripts/requirements-photo-evidence.txt
/tmp/grailraven-photo/bin/python -B tests/test_photo_evidence.py
/tmp/grailraven-photo/bin/python -B scripts/extract_packaging_evidence.py --source own-photo-rights-confirmed --scope packaging /path/to/own-photo.jpg
```

Use `--source original-test-fixture` only with original fixtures. The input must be a local single-frame PNG or JPEG up to 12 MiB and 16 megapixels. The reader normalises orientation and uses a maximum side of 3,200 pixels. A small barcode or unclear print can be missed.

* `packaging` permits checksum-checked EAN-8, EAN-13 and UPC-A from barcode pixels. Digits found in prose or QR codes do not count.
* All three scopes (`packaging`, `manual`, `disc`) can return printed serial candidates. Only certain PlayStation and Dreamcast forms qualify. Each OCR word needs confidence of at least 80. A serial can span two consecutive words only at a literal hyphen on the same line, separated by at most the smaller word height. The reader never substitutes similar characters. A packaging serial does not establish the disc inside.
* Only `packaging` returns printed-language candidates. Tesseract’s English recogniser can miss accented text. Lingua scores the text against its broad language set before restricting output to EN, FR, DE, ES, IT and NL. The conservative thresholds are 0.85 confidence and 0.25 margin with layout and line-quality checks. A language observation cannot establish game or manual language, region, or whether all text is readable in that language.

Tests use fictional material only. There is no measured accuracy on real photographs. Before any product use, establish the rights for the specific source and measure misleading observations, abstentions and review effort on real permitted photos. Keep seller claims, observations and reference facts separate.
