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

Tests use original generated images with fictional text and rendered barcode numbers, including both pilot GTINs. One real copy has been checked offline. Population accuracy is unknown. Before any product use, establish the rights for the specific source and measure misleading observations, abstentions and review effort on real permitted photos. Keep seller claims, observations and reference facts separate.

## Sideways print and optional packaging review

For a spine or rotated back cover, choose a clockwise correction after EXIF orientation with `--rotate 90`, `180` or `270`. Omit the flag for upright print. This runs OCR once on the chosen orientation.

With Node.js 22 or 24 installed, add `--compare-psxpal` to compare a single decoded packaging barcode locally. For example, for an owned and permitted photo needing a clockwise quarter turn, run

```sh
/tmp/grailraven-photo/bin/python -B scripts/extract_packaging_evidence.py --source own-photo-rights-confirmed --scope packaging --rotate 90 --compare-psxpal /path/to/own-photo.jpg
```

Only the barcode goes to the local Node helper via stdin. It checks the existing two PSX PAL Database Final Fantasy VII Platinum records using the catalogue and release index. A leading zero can distinguish EAN and UPC representations of the same identifier. The output keeps the decoded digits and the cited reference separate.

* `PACKAGING_CANDIDATE` identifies a catalogue association for manual review. Check the printed number, artwork and any overlaid stickers. A barcode can be shared outside this small pilot or belong to a replacement case. It cannot verify the copy, edition inside, printed language, discs or completeness.
* `NO_PILOT_REFERENCE` means the code is outside these two records. It does not rule out the release.
* `NO_BARCODE`, `OUT_OF_SCOPE` and `AMBIGUOUS` withhold references for missing evidence, other materials and unresolved identifiers. Serial and language candidates never select a record.

## Reviewing a PlayStation spine

Use `--scope packaging --spine` with the printed code upright. A high-confidence standalone PlayStation prefix at the beginning of an OCR line triggers `spineSerialReviewNeeded`. Inspect the prefix and number visually. A false flag means no such cue was detected and cannot rule out a printed code. Existing literal hyphen rules still apply to serial candidates. Never join unconnected lines automatically.

In a five-photo check of one owned PS2 copy, the number beneath the prefix was misread with over 93% OCR confidence. Nearby numbers and similar-looking digits make this unsafe even when the prefix is clear. The back-cover barcode and English text were detected. The disc serial was missed. These results describe one case only. A bonus DVD advertised on a sleeve needs separate evidence of its presence.

## Expanded local packaging comparison

Use `--compare-offline` with Node 22 or 24 to check the wider set. The original `--compare-psxpal` option still checks only the two pilot records. Choose one option per run. Both require one unambiguous packaging barcode. The local helper receives only those digits.

```sh
/tmp/grailraven-photo/bin/python -B scripts/extract_packaging_evidence.py --source own-photo-rights-confirmed --scope packaging --compare-offline /path/to/own-photo.jpg
```

* `PACKAGING_CANDIDATE` provides a cited documentary association. The offline snapshot contains 22 proposed PS1 variants across 19 titles, including both pilot records. The publisher's edition describes the reference.
* `OBSERVED_PACKAGING_ONLY` identifies a title, platform and PAL marking observed on one photographed PS2 case. This is a separate local evidence tier. It supplies no edition, disc serial, language or contents. The original back cover reproduced the association in a same-copy check. Independent corroboration is pending.
* Overlapping records return `AMBIGUOUS`. `NO_PILOT_REFERENCE` means no association in the selected set. A miss carries no evidence against the game.

The offline snapshot is the unmodified output of the [reviewed PAL proposal](PSXPAL_PILOT_SOURCE_REVIEW_2026-12-11.md). PSX PAL Database (2026), PAL PlayStation release variants, version 2026.12, [source](https://www.psxpaldb.com/dataset/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes include selection, catalogue reconciliation and generic PAL labelling. Each row retains its source URL. Reproduce the packet and multi-market proposal with the pinned CSV and commands in [pilot validation](.github/workflows/validate-psxpal-pilot.yml), then compare the generated file byte for byte with `scripts/offline/psxpal-reviewed-pal.json`. Review changes before replacing the snapshot or its regression digest. Neither local file authorises a live import.

## Independent PS1 packaging research

Use only permitted local photos as above. This opt-in path needs the [PSX PAL Database](https://www.psxpaldb.com/dataset/) 2026.12 CSV and the [independent Wikidata trial](INDEPENDENT_COLLECTOR_TRIAL.md) candidate JSON outside the checkout. It reads neither the incumbent game catalogue nor the pilot. The existing reviewed and single-copy modes are unchanged.

```sh
node scripts/lookup-independent-packaging.mjs /path/to/psxpal_variants.csv /path/to/candidate.json --counts
printf '%s' 0711719694328 | node scripts/lookup-independent-packaging.mjs /path/to/psxpal_variants.csv /path/to/candidate.json
python3 -B scripts/extract_packaging_evidence.py --source own-photo-rights-confirmed --scope packaging --compare-research /path/to/psxpal_variants.csv /path/to/candidate.json /path/to/own-photo.jpg
```

The image reader passes one checksum-valid UPC-A or EAN-13 on stdin. UPC-A regains the leading zero for comparison. Disc or manual images, multiple codes and EAN-8 cannot identify a candidate here. The Node helper checks the pinned CSV digest, validates independent record provenance, reconciles two name joins, requires a literal canonical title and checks every supplied title against the catalogue resolver. Shared identifiers, uncertain rows and the [documented holds](PSXPAL_PILOT_SOURCE_REVIEW_2026-12-11.md) stay out.

* `RESEARCH_ONLY_NOT_APPROVED` supplies a candidate game and the publisher's edition label for human investigation. Use the returned record number and source link to review it.
* `WITHHELD` means the code exists but fails a check. `NO_SOURCE_RECORD` means it was absent from this source. Neither result rules out a genuine copy.

A source row cannot establish the actual disc, authenticity, language, country, contents or exact pressing. No approval or identity migration follows from this lookup. Both joins use the same publisher. Apply the [approval protocol](PSXPAL_REFERENCE_APPROVAL_PROTOCOL.md) before considering any runtime integration.

Credit for the packaging facts goes to [PSX PAL Database (2026), PAL PlayStation release variants, version 2026.12](https://doi.org/10.5281/zenodo.24718381), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The lookup filters the records, checks identifiers, links titles to Wikidata and returns selected fields. The licence excludes imagery. Wikidata structured data is [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing).

## Printed clues in contents photos

For an owned, permitted open-case photo, use the existing local setup and optionally supply a known title or subtitle line.

```sh
/tmp/grailraven-photo/bin/python -B scripts/extract_packaging_evidence.py --source own-photo-rights-confirmed --scope contents --title-line "Island Adventures" /path/to/own-photo.jpg
```

The reader checks for isolated English manual headings, numbered Disc labels (1–9), Bonus DVD and an optional whole title line. It ignores case and normalises spacing. All words on a line must reach 85 OCR confidence. This threshold is a screening choice and has no calibrated accuracy. OCR can split an advert or negative phrase across lines. Even a clear label can be printed on a replacement or unrelated item. Numbers are distinct printed labels, never a disc count. No identifiers are attributed to mixed contents. A false flag only means the reader did not pick up that print.

Five permitted photos of one PS2 copy yielded one subtitle hit on the booklet and no manual heading, numbered disc or isolated bonus DVD label. The title line was supplied in advance. The manual and completeness remained unconfirmed. A useful next test would compare a booklet in the clips, the same case without it, and a promotional insert, using owned photos and human judgements. This tests whether visual evidence beyond text can distinguish the objects.

The [eBay API License Agreement](https://developer.ebay.com/develop/api-license-agreement) section 9 item 10 restricts using eBay content to train algorithms or conduct machine learning. No permission for marketplace analysis is assumed. Seek written clarification for transient OCR, object recognition, derived observations and permitted display before any such integration. Do not supply eBay images to this tool.

## Comparing artwork without reading text

For two different permitted local photos only, use a tightly framed booklet reference and a separate open-case view. Both must qualify under the same declaration. Use the existing Linux x86-64 Python 3.12 environment.

```sh
/tmp/grailraven-photo/bin/pip install --no-deps --only-binary=:all: --require-hashes -r scripts/requirements-artwork.txt
/tmp/grailraven-photo/bin/python -B scripts/compare_booklet_artwork.py --source own-photo-rights-confirmed /path/to/reference.jpg /path/to/open-case.jpg
```

The optional tool checks whether distinctive points on the printed artwork appear in a consistent arrangement across both photos. It uses SIFT descriptors, mutual nearest-neighbour filtering and a geometric consistency check. It discards features after the comparison. No network, catalogue writes or integration with search. The thresholds are experimental. Artwork can be repeated on the sleeve, an advert or a reproduction. A negative result could reflect glare, angle or occlusion. Neither result determines manual presence.

The original geometric fixture retained overlap after rotation, resizing and translation. Blank, unrelated and small shared-patch fixtures did not. The permitted booklet photo compared against four other views of the same PS2 copy produced no overlap flags. This first check preceded the follow-up below. These are checks of behaviour, with no estimate of real-world detection accuracy.

### Seven additional owned photos of the same PS2 copy

We inspected the photos visually before comparison. The scenes included two near-duplicate views with the components beside the case. Each row counts images, excluding a reference when it comes from this batch. No seller photos were used.

| Reference | Visible | ORB hits | SIFT hits | Absent from view | SIFT flags when absent |
| --- | ---: | ---: | ---: | ---: | ---: |
| New standalone booklet | 4 | 1 | 4 | 2 | 0 |
| Earlier booklet | 5 | 2 | 5 | 2 | 0 |
| Earlier disc label (exploratory) | 4 | 0 | 2 | 3 | 0 |

The new 1600 px bound and SIFT descriptors with Euclidean distance replaced the 1400 px ORB/Hamming pass together. The mutual match, geometry and area thresholds stayed unchanged. These results are development checks on one game, with overlapping views and no independent validation set. Reference availability and processing cost remain open issues. The disc label matched in the two case views and was missed in both loose views. The tool has no way to establish whether a component comes with a sale. Keep all observations review-only.

## Photo evidence in the local search preview

The private Node preview can run the photo reader before returning candidates to the existing search page. The hosted Worker has no Python runtime or photo processing binding. A deployment of the static page alone will not enable this feature. Keep photos and manifests outside the checkout and public assets.

With the photo and artwork dependencies installed as above, put the virtual environment first on PATH. Create a local JSON file for permitted images. Use real local paths and the exact game and platform in the sample catalogue. The following listing is fictional.

```json
{
  "source": "own-photo-rights-confirmed",
  "game": "Metal Gear Solid 2: Sons of Liberty",
  "platform": "PS2",
  "references": {
    "booklet": "/private/reference-booklet.jpg",
    "disc": "/private/reference-disc.jpg"
  },
  "offers": [
    {
      "title": "Metal Gear Solid 2: Sons of Liberty PS2 UK PAL Original Release",
      "itemPrice": 30,
      "photos": ["/private/open-case.jpg"]
    }
  ]
}
```

```sh
PATH="/tmp/grailraven-photo/bin:$PATH" node scripts/preview-ebay-search.mjs --sample --photos /private/manifest.json
```

Open http://127.0.0.1:8790/search?game=sample:ps2:mgs2 after processing. Choose Complete in Box and search once. Compare **Use text order** and **Use photo clues** without reloading. The switch changes review order only. Possible conflicts remain flagged in both orders. **Booklet + disc clues** selects reviews with both reference artworks and unknown seller contents. Open the photo note or compare two copies to inspect individual clues. Prices, titles and grouping come from the fictional offers. No images are served by the sample endpoint.

The sample accepts up to 20 offers and 24 images in total. The process holds the observations for the local preview session. Stop it when done. Use a different shot for the reference and the scene. Only use original test fixtures or photos you own and have permission to analyse.

The reader combines local Tesseract OCR, language detection, checksum-validated barcode decoding and SIFT artwork comparison. Disc checks can retry within up to two circular regions using the same artwork thresholds. Circles alone never qualify. Unscoped print and artwork are review clues. Identifiers can belong to other items in the picture. One observed package is weaker evidence than a reviewed release reference. No automatic upgrade to likely, verified, complete or alert eligible. Absence of a clue never proves a component is missing.

The separate licensed-source adapter in the local Node preview requires confirmed image analysis rights. That declaration cannot establish permission. It uses only normalised image URLs on approved hosts from the search or detail response. It has a four-image limit per response, a 4 MiB limit per image, no redirects, a bounded local process and a text fallback. It does not request extra item details. No seller data or pixels are sent to a third-party model. Do not use seller photos without applicable rights. The adapter has been tested with simulated responses only. This is one configured title per process, with no general reference-art catalogue. Processing latency and incomplete gallery coverage preclude a readiness claim.

### Development check on one PS2 game

Seven new owner views were attached individually to fictional offers with the same title. A further offer grouped the earlier package views. Prior booklet and disc photos supplied the references. In the seven views, booklet artwork was flagged in the five visible cases and neither other view. Disc artwork was flagged in all four visible views, including the two loose views missed previously, and none of the other three. These checks reused development photos and included two very similar loose layouts. The older packaging group yielded the printed barcode and English language clue. A reliable serial was not recovered.

In the deliberately arranged text tie the first three initially showed an empty case, disc only and booklet only. Photo ordering put the three views showing both first. All eight reviews stayed reviews. This tests the ordering mechanic only. It cannot measure marketplace precision, additional inventory, authenticity, or complete contents including the bonus DVD.

## Live owner vision

For deployment status see [the current handoff](CURRENT_HANDOFF_2026-12-06.md). This section supersedes the historical six-image limit below. Authenticated private searches with photo checks enabled can inspect up to 50 signed views per response. One view per eligible listing takes priority, followed by complementary views if capacity permits. Explicit detail requests can inspect up to eight. Vision and barcode checks run on all readable views. OCR and optional artwork checks run on six views in batches over eight, otherwise on all. Within a PS1 or PS2 OCR check, a lone high-confidence serial prefix can trigger one tightly cropped read immediately below it. Require one high-confidence five-digit word. A possible serial is a review clue only.

After allocating the first view per copy, reserve complementary views first for the bounded single-gap checks and then for contents-only reviews. For these contents reviews, prefer an alternate followed by the main photo when both are available. An alternate may show only the back of the box. The reader abstains on ambiguous case interiors. With bundles excluded, **Check titles** collects possible groups without conflicting photo evidence. It lets the owner distinguish repeated packaging for a single game from multiple titles. The warning alone cannot exclude a copy or promote it.

**View checked photos** opens a temporary preview with each frame’s checks and clues. Alternate views are labelled. Open original uses the external seller image link. A failed original does not prevent viewing a locally generated preview. Previews are browser-generated JPEGs, up to 1024 px on the long edge and 256 KiB per view. Object URLs are limited to 24 MiB per active search. An unavailable preview does not suppress the checks. URLs are revoked on replacement or removal of the copy, opt-out, loss of access, search replacement, expiry or page exit. Results expire after five minutes. Disabling checks removes previews and stops the batch. Existing textual observations remain until the results clear. Public visitors never trigger analysis.

OpenCLIP scores each photo against eight sets of text prompts. When a case or disc is plausible, OpenCV proposes up to two circular areas for a second visual check. Score margins are heuristics. A circle, ambiguous score or case interior cannot prove a disc or missing contents. The Possible contents view collects booklet and disc suggestions. Visual hints can prioritise reviews. Stronger conflicting print or barcode evidence can still require review. Use text order on the same result set to compare without another query.

The fixed encoder and text vectors come from TIDY revision eb4aed45656909b72992c51f3f11ac663759b2e7 (OpenCLIP LAION-2B). The build checks the 88.5 MB quantized encoder digest and splits it for the hosting file limit. Browser inference uses ONNX Runtime Web with a single WASM thread. Initial model and runtime transfer is about 100 MB plus supporting readers. On a slow device partial checks are possible. No photo or OCR result is sent to the model host. To rebuild prompt vectors, run `python3 scripts/generate-clip-prompts.py /path/to/tidy/app/src/main/res/raw` with numpy and onnxruntime 1.22.1. To build offline use GR_VISION_MODEL pointing to the pinned visual_quant.onnx after installing dependencies.

Without reference files, the browser flagged possible discs in five owner views including both loose layouts, a booklet in one standalone view, front and back covers, and a possible interior in the empty case. It missed the manual in mixed views. These are development observations from one copy. They cannot establish precision, recall or marketplace uplift.

## Owner browser reader

This separate integration runs in the authenticated private search. Automatic photo checks default on and can be switched off before searching. A successful search supplies session-bound grants for up to six photos across non-excluded results, prioritising review copies. When available, alternative views supplied by search are tried first. The count measures distinct URLs from each listing’s main photo, which may still show the same artwork. A separately requested detail view can supply up to eight images. No gallery lookup is triggered automatically. A grant is valid for at most five minutes. The owner-only proxy checks origin, session, signature, HTTPS image host, media type and size. It follows no redirects and requests no caching. Image requests consume bandwidth and Worker requests separately from the Browse quota.

The browser runs ZXing for product barcodes and a fixed Tesseract English reader for print. Serial, market, edition, manual, disc and language clues depend on legibility. The owner can select close-up booklet and disc references before searching. OpenCV then checks local feature alignment, including up to two circular crops for disc artwork. A circle alone is insufficient. No general object recognition or automatic reference collection is provided. No training, external inference service or photo database is used. Owner reference files stay in the tab.

Compare Photo clues and Use text order on the same search. Conflicts still require review in either order. Clues may raise review priority or move a likely match to review. They cannot verify a release, prove completeness, trigger an alert or create a likely match. No readable clue does not imply an absent item. The owner accepted uncertainty about eBay processing terms for this private trial. This is not evidence of permission from eBay.
