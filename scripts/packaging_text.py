"""Shared confidence and layout checks for local OCR observations."""
import csv
import io
import re
from collections import defaultdict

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

def segmented(tsv, detect_language):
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


def detect_language(text, detector):
    """Conservative language candidates for review, including unsupported languages."""
    if not eligible(text):
        return None
    values = detector.compute_language_confidence_values(text)
    if not values:
        return None
    best = values[0]
    second = values[1].value if len(values) > 1 else 0
    if best.value < .85 or best.value - second < .25:
        return None
    return best.language.iso_code_639_1.name.lower()
