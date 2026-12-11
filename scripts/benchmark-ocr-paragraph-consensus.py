#!/usr/bin/env python3
"""Research only: compare conservative paragraph recovery with calibrated lines.
No real seller photos, production inference or printed OCR output.
"""
import importlib.util
import json
import tempfile
from pathlib import Path
spec=importlib.util.spec_from_file_location("calibration",Path(__file__).with_name("benchmark-ocr-confidence-calibration.py"))
cal=importlib.util.module_from_spec(spec)
spec.loader.exec_module(cal)
seg=cal.seg
# New wording, including adjacent mixed languages, names and unsupported text.
FRESH=[
 ("en",["Follow the river until you reach the ruined castle.","Search the rooms for hidden keys and escape before sunrise."],{"en"}),
 ("de",["Folge dem Fluss bis zur verlassenen Festung.","Suche nach den versteckten Schlüsseln und entkomme vor Sonnenaufgang."],{"de"}),
 ("fr",["Suivez la rivière jusqu'au château abandonné.","Cherchez les clés cachées avant le lever du soleil."],{"fr"}),
 ("es",["Sigue el río hasta llegar al castillo abandonado.","Busca las llaves ocultas y escapa antes del amanecer."],{"es"}),
 ("it",["Segui il fiume fino al castello abbandonato.","Cerca le chiavi nascoste e fuggi prima dell'alba."],{"it"}),
 ("nl",["Volg de rivier naar het verlaten kasteel.","Zoek de verborgen sleutels en ontsnap voor zonsopgang."],{"nl"}),
 ("mixed",["Explore the deserted castle and find the hidden keys.","Finde den geheimen Ausgang vor Sonnenaufgang."],{"en","de"}),
 ("mixed2",["Cherchez les clés cachées dans le château.","Cerca il passaggio segreto prima dell'alba."],{"fr","it"}),
 ("names",["Sonic Mario Madrid London Paris Roma"],set()),
 ("short",["Save game"],set()),
 ("other",["Segue o rio até ao castelo abandonado.","Procura as chaves escondidas antes do nascer do sol."],set()),
 ("title",[],set())
]
def recover(tsv,detect):
    baseline=seg.segmented(tsv,detect)
    lines=seg.line_candidates(tsv)
    result=set(baseline)
    # Only recover a new observation from a single OCR paragraph with
    # aligned consecutive lines. No combining across separate blocks.
    groups={}
    for key,text,box in lines:groups.setdefault(key[:2],[]).append((text,box))
    for items in groups.values():
        if not 2<=len(items)<=5:continue
        if any(b[1]-a[3]>2*max(1,a[3]-a[1],b[3]-b[1]) or min(a[2],b[2])<=max(a[0],b[0])
               for (_,a),(_,b) in zip(items,items[1:])):continue
        observations={code for text,_ in items if (code:=detect(text))}
        if len(observations)>1:continue
        joined=" ".join(text for text,_ in items)
        code=detect(joined)
        # No contradiction with confident independent lines. Require longer
        # natural-language text and an independent moderate-margin check.
        if len(joined)<65 or not code or observations-{code}:continue
        if cal.detector("moderate")(joined)!=code:continue
        result.add(code)
    return result
def main():
    rows=[]
    with tempfile.TemporaryDirectory(prefix="grailraven-ocr-paragraph-") as tmp:
        path=Path(tmp)/"fixture.png"
        for corpus,cases in [("reused_diagnostic",cal.HOLDOUT),("new_holdout",FRESH)]:
            for key,lines,expected in cases:
                for mode in seg.benchmark.MODES:
                    cal.score.cache_clear()
                    seg.benchmark.degrade(seg.render_new(lines),mode).save(path)
                    tsv=seg.ocr(path,"eng+deu+fra+spa+ita+nld","tsv")
                    detect=cal.detector("exploratory")
                    base=seg.segmented(tsv,detect)
                    candidate=recover(tsv,detect)
                    assert base<=candidate
                    rows.append({"corpus":corpus,"fixture":key,"mode":mode,"positive":bool(expected),
                                 "baseline":cal.result(base,expected),"paragraph":cal.result(candidate,expected)})
    def stats(subset):
        return {name:{"images":len(subset),**{k:sum(r[name][k] for r in subset) for k in ("exact","unexpected","missed","abstained","other")}} for name in ("baseline","paragraph")}
    print(json.dumps({"scope":"SYNTHETIC_RESEARCH_ONLY","corpora":{c:{"all":stats([r for r in rows if r["corpus"]==c]),
       "positive":stats([r for r in rows if r["corpus"]==c and r["positive"]]),"negative":stats([r for r in rows if r["corpus"]==c and not r["positive"]]),
       "byMode":{m:stats([r for r in rows if r["corpus"]==c and r["mode"]==m]) for m in seg.benchmark.MODES}} for c in ("reused_diagnostic","new_holdout")},"results":rows},indent=2))
    assert len(rows)==(len(cal.HOLDOUT)+len(FRESH))*len(seg.benchmark.MODES)
if __name__=="__main__":main()
