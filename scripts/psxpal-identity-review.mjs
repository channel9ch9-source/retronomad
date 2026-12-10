// Offline review suggestions only; never authoritative catalogue joins.
import { normalizeCatalogueTitle as norm } from "../shared/catalogue-core.js";
function add(map,key,id) {
  if(!key)return;
  if(!map.has(key))map.set(key,new Set());
  map.get(key).add(id);
}
export function reviewKeys(value) {
  const text=String(value||""),n=norm(text);
  const article=text.match(/^(.+?),\s*(the|a|an)(\s*:.*)?$/i);
  const moved=article?norm(article[2]+" "+article[1]+(article[3]||"")):"";
  return [...new Set([n,n.replace(/ /g,""),moved,moved.replace(/ /g,"")].filter(Boolean))];
}
const multiRelease=/bundle|double|triple|compilation|boxset|multipack|multi.pack/i;
function union(names,map,keys) {
  return new Set(names.flatMap(t=>keys(t).flatMap(k=>[...(map.get(k)||[])])));
}
const exactKeys=t=>[norm(t)].filter(Boolean);
export function reviewPsxPalIdentity(rows,catalogue) {
  const canonical=new Map(),exact=new Map(),expanded=new Map();
  for(const g of catalogue.games.filter(g=>g.platform==="PS1")) {
    add(canonical,norm(g.title),g.id);
    for(const t of [g.title,...(g.aliases||[])]) {
      add(exact,norm(t),g.id);
      for(const k of reviewKeys(t))add(expanded,k,g.id);
    }
  }
  const counts={uniqueCanonical:0,uniqueAliasOnly:0,ambiguous:0,disjointTitleAlt:0,unmatched:0,bundleExcluded:0,singleReview:0,ambiguousReview:0,stillUnmatched:0};
  const reviewed=rows.map((r,i)=>{
    const names=[r.title,r.alt_title],ids=union(names,exact,exactKeys),titleIds=union(names,canonical,exactKeys);
    const primary=union([r.title],exact,exactKeys),alt=union([r.alt_title],exact,exactKeys);
    const disjoint=primary.size>0&&alt.size>0&&![...primary].some(id=>alt.has(id));
    if(disjoint)counts.disjointTitleAlt++;
    let status,reviewCandidateIds=[];
    const multi=multiRelease.test(r.release_type||"");
    if(ids.size>1)status="ambiguous";
    else if(ids.size===1)status=titleIds.size===1?"uniqueCanonical":"uniqueAliasOnly";
    else {
      counts.unmatched++;
      if(multi)status="bundleExcluded";
      else {
        const possible=union(names,expanded,reviewKeys);
        reviewCandidateIds=[...possible].sort();
        status=possible.size===1?"singleReview":possible.size>1?"ambiguousReview":"stillUnmatched";
      }
    }
    counts[status]++;
    return {rowNumber:i+1,status,disjointTitleAlt:disjoint,multiRelease:multi,reviewCandidateIds,canPromote:false};
  });
  return {counts,reviewed};
}
