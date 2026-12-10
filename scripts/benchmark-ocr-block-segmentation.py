#!/usr/bin/env python3
"""Offline controlled comparison of OCR language packs and confidence-gated text windows.
Original fictional renderings only; never reads seller photos or sends text externally.
"""
import csv
import importlib.util
import io
import json
import re
import subprocess
import tempfile
import time
from collections import defaultdict
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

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

def line_candidates(tsv):
    """Use OCR's layout coordinates, not fixture geometry or expected labels."""
    rows=csv.DictReader(io.StringIO(tsv),delimiter="\t",quoting=csv.QUOTE_NONE)
    groups=defaultdict(list)
    for row in rows:
        if row.get("level")!="5":continue
        try:
            word=(row.get("text") or "").strip()
            conf=float(row["conf"])
            if not word:continue
            key=tuple(int(row[k]) for k in ("block_num","par_num","line_num"))
            box=tuple(int(row[k]) for k in ("left","top","width","height"))
            groups[key].append((word,conf,box))
        except (ValueError,KeyError,TypeError):
            continue
    lines=[]
    for key,items in groups.items():
        # Withhold the entire line if too much of it is uncertain. Do not
        # silently remove negative text or manufacture words from low conf.
        if sum(x[1]>=45 for x in items)/len(items)<.8:continue
        avg=sum(x[1] for x in items)/len(items)
        if avg<72:continue
        text=" ".join(x[0] for x in items)
        tokens=re.findall(r"[^\W\d_]+",text,re.UNICODE)
        if len(tokens)<2 or sum(map(len,tokens))<10:continue
        letters=[c for c in text if c.isalpha()]
        if not letters or sum(c.isupper() for c in letters)/len(letters)>.65:continue
        if all(w[0].isupper() for w in tokens):continue
        if re.search(r"\b(?:SCES|SLES|SLUS|SCUS)\s*[- ]?\s*\d{5}\b",text,re.I):continue
        l=min(x[2][0] for x in items);t=min(x[2][1] for x in items)
        r=max(x[2][0]+x[2][2] for x in items);b=max(x[2][1]+x[2][3] for x in items)
        lines.append((key,text,(l,t,r,b)))
    return sorted(lines,key=lambda x:(x[0][0],x[2][1],x[2][0]))

def eligible(text):
    words=re.findall(r"[^\W\d_]+",text,re.UNICODE)
    return len(words)>=3 and sum(map(len,words))>=18

def detect(text):
    if not eligible(text):return None
    vals=previous.detector.compute_language_confidence_values(text)
    if not vals:return None
    best=vals[0];second=vals[1].value if len(vals)>1 else 0
    if best.value<.85 or best.value-second<.25:return None
    return best.language.iso_code_639_1.name.lower()

def segmented(tsv, detect_language=detect):
    lines=line_candidates(tsv)
    observations=set()
    individual=[detect_language(x[1]) for x in lines]
    for code in individual:
        if code:observations.add(code)
    # Join adjacent, geometrically aligned wrapped lines only in the same OCR
    # block. Never join two lines with incompatible confident languages.
    for i,(a,txt,box) in enumerate(lines[:-1]):
        k,txt2,box2=lines[i+1]
        if a[0]!=k[0]:continue
        if individual[i] and individual[i+1] and individual[i]!=individual[i+1]:continue
        if individual[i] and individual[i+1]:continue
        height=max(1,box[3]-box[1],box2[3]-box2[1])
        overlap=min(box[2],box2[2])-max(box[0],box2[0])
        if box2[1]-box[3]>2*height or box2[1]<box[1] or overlap<=0:continue
        code=detect_language(txt+" "+txt2)
        if code and all(x in (None,code) for x in individual[i:i+2]):observations.add(code)
    return observations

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
