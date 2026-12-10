#!/usr/bin/env python3
"""Offline confidence calibration; development and novel holdout are separate.
Only original synthetic packaging. No seller material or raw OCR text output.
"""
import importlib.util
import json
import tempfile
import time
from pathlib import Path
from functools import lru_cache

spec=importlib.util.spec_from_file_location("segmentation",Path(__file__).with_name("benchmark-ocr-block-segmentation.py"))
seg=importlib.util.module_from_spec(spec)
spec.loader.exec_module(seg)
# Fixed before any run. Never choose a threshold using holdout results.
POLICIES={"baseline":(.85,.25),"moderate":(.70,.20),"margin":(.70,.35),"strict":(.90,.35),"exploratory":(.55,.15)}
HOLDOUT=[
 ("fresh_en",["Guide the rescue crew through the mountain pass.","Gather supplies before the next storm arrives."],{"en"}),
 ("fresh_de",["Führe deine Mannschaft durch das verschneite Gebirge.","Sammle Vorräte und schütze die Bewohner vor dem Sturm."],{"de"}),
 ("fresh_fr",["Dirigez votre équipe à travers les montagnes enneigées.","Rassemblez des provisions avant la prochaine tempête."],{"fr"}),
 ("fresh_es",["Conduce a tu equipo por las montañas nevadas.","Reúne provisiones antes de que llegue la tormenta."],{"es"}),
 ("fresh_it",["Guida la squadra attraverso le montagne innevate.","Raccogli le provviste prima della prossima tempesta."],{"it"}),
 ("fresh_nl",["Leid je ploeg door het besneeuwde berggebied.","Verzamel voorraden voordat de volgende storm begint."],{"nl"}),
 ("fresh_mix",["Restore power to the abandoned lighthouse.","Réparez le moteur avant la tombée de la nuit."],{"en","fr"}),
 ("fresh_mix2",["Verteidige das Dorf vor den angreifenden Feinden.","Proteggi il villaggio dagli invasori durante la notte."],{"de","it"}),
 ("fresh_names",["Lara Mario Paris Amsterdam Roma"],set()),
 ("fresh_short",["Save data"],set()),
 ("fresh_pt",["Explore as montanhas cobertas de neve e encontre abrigo.","Recolha os mantimentos antes da chegada da tempestade."],set()),
 ("fresh_sv",["Led laget genom de snötäckta bergen.","Samla förnödenheter innan nästa storm kommer."],set()),
 ("fresh_title",[],set())
]
@lru_cache(maxsize=2048)
def score(text):
    if not seg.eligible(text):return None
    vals=seg.previous.detector.compute_language_confidence_values(text)
    if not vals:return None
    best=vals[0]
    return best.language.iso_code_639_1.name.lower(),best.value,best.value-(vals[1].value if len(vals)>1 else 0)
def detector(policy):
    threshold,margin=POLICIES[policy]
    def detect(text):
        value=score(text)
        return value[0] if value and value[1]>=threshold and value[2]>=margin else None
    return detect
def result(observed,expected):
    supported=observed & seg.SUPPORTED
    return {"exact":supported==expected,"unexpected":bool(supported-expected),"missed":bool(expected-supported),"abstained":not supported,"other":bool(observed-seg.SUPPORTED)}
def run(cases,path):
    rows=[]
    for key,lines,expected in cases:
        for mode in ["clean_text",*seg.benchmark.MODES]:
            score.cache_clear()
            if mode!="clean_text":
                seg.benchmark.degrade(seg.render_new(lines),mode).save(path)
                tsv=seg.ocr(path,"eng+deu+fra+spa+ita+nld","tsv")
            policy_results={}
            for name in POLICIES:
                detect=detector(name)
                if mode=="clean_text":
                    observed={code for line in lines if (code:=detect(line))}
                else:
                    observed=seg.segmented(tsv,detect)
                policy_results[name]=result(observed,expected)
            rows.append({"fixture":key,"mode":mode,"positive":bool(expected),"policies":policy_results})
    return rows
def metrics(rows,name):
    return {"images":len(rows),**{k:sum(r["policies"][name][k] for r in rows) for k in ("exact","unexpected","missed","abstained","other")}}
def summarize(rows):
    return {name:{"all":metrics(rows,name),"positive":metrics([r for r in rows if r["positive"]],name),
                  "negative":metrics([r for r in rows if not r["positive"]],name)} for name in POLICIES}
def main():
    start=time.monotonic()
    with tempfile.TemporaryDirectory(prefix="grailraven-ocr-calibration-") as tmp:
        path=Path(tmp)/"fixture.png"
        dev=run(seg.NEW,path)
        dev_images=[r for r in dev if r["mode"]!="clean_text"]
        dev_metrics=summarize(dev_images)
        admissible=[n for n in POLICIES if dev_metrics[n]["all"]["unexpected"]==0]
        # Maximize exact positive cases subject to zero observed unexpected
        # supported-language labels; more conservative threshold breaks ties.
        selected=max(admissible,key=lambda n:(dev_metrics[n]["positive"]["exact"],*POLICIES[n])) if admissible else None
        holdout=run(HOLDOUT,path)
    images=[r for r in holdout if r["mode"]!="clean_text"]
    clean=[r for r in holdout if r["mode"]=="clean_text"]
    # Holdout cannot change the development-selected policy. Report all
    # candidates transparently, but never promote a policy on this exercise.
    report={"scope":"SYNTHETIC_RESEARCH_ONLY","policies":POLICIES,"selectedOnDevelopment":selected,
      "development":dev_metrics,"holdout":summarize(images),"holdoutCleanText":summarize(clean),
      "holdoutByMode":{m:summarize([r for r in images if r["mode"]==m]) for m in seg.benchmark.MODES},
      "seconds":round(time.monotonic()-start,2)}
    if selected:
        report["selectedHoldout"]=metrics(images,selected)
        report["selectedHoldoutPositive"]=metrics([r for r in images if r["positive"]],selected)
    assert len(dev)==len(seg.NEW)*(1+len(seg.benchmark.MODES))
    assert len(holdout)==len(HOLDOUT)*(1+len(seg.benchmark.MODES))
    print(json.dumps(report,indent=2))
if __name__=="__main__":main()
