#!/usr/bin/env python3
"""Offline controlled comparison of OCR language packs and confidence-gated text windows.
Original fictional renderings only; never reads seller photos or sends text externally.
"""
import importlib.util
import json
import subprocess
import tempfile
import time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

from packaging_text import line_candidates, eligible, segmented as segment_lines, detect_language

spec = importlib.util.spec_from_file_location("previous", Path(__file__).with_name("benchmark-general-packaging-language.py"))
previous = importlib.util.module_from_spec(spec)
spec.loader.exec_module(previous)
benchmark = previous.benchmark
SUPPORTED = {"en", "de", "fr", "es", "it", "nl"}
# New text, different layout and no English fixture-only metadata label.
# Each tuple: id, printed text blocks, exact expected supported-language set.
NEW = [
 ("new_en", ["Navigate the flooded tunnels and find a safe route home.", "Unlock new equipment as you explore the island."], {"en"}),
 ("new_de", ["Überquere die zerstörten Brücken und finde den Weg nach Hause.", "Entdecke neue Ausrüstung auf der verlassenen Insel."], {"de"}),
 ("new_fr", ["Traversez les ponts détruits et retrouvez le chemin de la maison.", "Découvrez de nouveaux équipements sur cette île abandonnée."], {"fr"}),
 ("new_es", ["Cruza los puentes destruidos y encuentra el camino de regreso.", "Descubre nuevas herramientas en la isla abandonada."], {"es"}),
 ("new_it", ["Attraversa i ponti distrutti e ritrova la strada di casa.", "Scopri nuovi strumenti sull'isola abbandonata."], {"it"}),
 ("new_nl", ["Steek de verwoeste bruggen over en vind de weg naar huis.", "Ontdek nieuwe uitrusting op het verlaten eiland."], {"nl"}),
 ("new_mixed", ["Find your way through the abandoned railway station.", "Entdecke den geheimen Eingang unter dem Bahnhof."], {"en","de"}),
 ("new_mixed2", ["Découvrez les secrets de la vieille gare.", "Encuentra la entrada secreta bajo la estación."], {"fr","es"}),
 ("new_title", [], set()),
 ("new_names", ["Mario Sonic Paris London Berlin"], set()),
 ("new_short", ["Memory card"], set()),
 ("new_other", ["Utforska den övergivna ön och hitta vägen tillbaka.", "Samla verktyg och upptäck nya hemligheter."], set()),
]
def render_new(lines):
    img=Image.new("RGB",(1300,1000),"#c3c5c5")
    d=ImageDraw.Draw(img)
    d.rounded_rectangle((60,45,1240,955),20,fill="#252729")
    d.rectangle((90,85,1210,920),fill="#e9e2ce")
    d.rectangle((120,115,1180,230),fill="#2e4550")
    d.text((150,140),"ORBIT 17",font=ImageFont.truetype("DejaVuSans-Bold.ttf",54),fill="white")
    font=ImageFont.truetype("DejaVuSans.ttf",34)
    for index,line in enumerate(lines):
        x,y=155,290+index*205
        d.rectangle((140,y-15,1160,y+165),outline="#a9a395",width=2)
        current=""
        for word in line.split():
            attempt=(current+" "+word).strip()
            if current and d.textlength(attempt,font=font)>950:
                d.text((x,y),current,font=font,fill="#202529");y+=47;current=word
            else:
                current=attempt
        if current:d.text((x,y),current,font=font,fill="#202529")
    d.text((155,810),"PAL   SCES-99830",font=ImageFont.truetype("DejaVuSans-Bold.ttf",38),fill="#222222")
    return img

def detect(text):
    return detect_language(text, previous.detector)

def segmented(tsv, detect_language=detect):
    return segment_lines(tsv, detect_language)

def ocr(path,lang,format=None):
    cmd=["tesseract",str(path),"stdout","-l",lang,"--psm","11"]
    if format:cmd.append(format)
    return subprocess.run(cmd,check=True,capture_output=True,text=True,timeout=30).stdout

def main():
    start=time.monotonic()
    results=[]
    with tempfile.TemporaryDirectory(prefix="grailraven-ocr-segment-") as tmp:
        folder=Path(tmp)
        for key,lines,expected in NEW:
            for mode in benchmark.MODES:
                path=folder/"fixture.png"
                benchmark.degrade(render_new(lines),mode).save(path)
                # Compare the old English OCR+line model with two new variants.
                old=previous.general_languages(ocr(path,"eng"))
                eng=segmented(ocr(path,"eng","tsv"))
                multi=segmented(ocr(path,"eng+deu+fra+spa+ita+nld","tsv"))
                result={"fixture":key,"mode":mode,"positive":bool(expected)}
                for name,observed in (("old",old),("segmentedEnglish",eng),("segmentedMulti",multi)):
                    supported=observed & SUPPORTED
                    result.update({name+"Exact":supported==expected,
                                   name+"Unexpected":bool(supported-expected),
                                   name+"Missed":bool(expected-supported),
                                   name+"Abstained":not supported,
                                   name+"Other":bool(observed-SUPPORTED)})
                results.append(result)
    fields=[k for k,v in results[0].items() if isinstance(v,bool) and k!="positive"]
    def metrics(rows):return {"images":len(rows),**{k:sum(r[k] for r in rows) for k in fields}}
    print(json.dumps({"all":metrics(results),"positive":metrics([r for r in results if r["positive"]]),
      "negative":metrics([r for r in results if not r["positive"]]),
      "byMode":{m:metrics([r for r in results if r["mode"]==m]) for m in benchmark.MODES},
      "seconds":round(time.monotonic()-start,2),"results":results,"scope":"SYNTHETIC_ONLY"},indent=2))
    assert len(results)==len(NEW)*len(benchmark.MODES)

if __name__=="__main__":main()
