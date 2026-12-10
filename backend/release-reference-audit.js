// Audit the legacy table without inventing language, SKU links or provenance.
export function auditLegacyReleaseEvidence(rows){
 if(!Array.isArray(rows)||rows.some(r=>!Array.isArray(r)||r.length!==7||r.some(v=>typeof v!=="string"||!v)))throw Error("invalid_legacy_release_rows");
 const counts={total:rows.length,byKind:{},byPlatform:{},uniqueGamePlatform:0,duplicateIdentifierGroups:0,conflictingMarketGroups:0,packagingLanguageExplicit:0,manualLanguageExplicit:0,requiredGameDiscsExplicit:0};
 const groups=new Map(),games=new Set();
 for(const [game,platform,edition,kind,value,market] of rows){
  games.add(platform+"|"+game);counts.byKind[kind]=(counts.byKind[kind]||0)+1;counts.byPlatform[platform]=(counts.byPlatform[platform]||0)+1;
  const key=platform+"|"+kind+"|"+value.toUpperCase().replace(/[^A-Z0-9]/g,"");
  const group=groups.get(key)||[];group.push({game,edition,market});groups.set(key,group);
 }
 counts.uniqueGamePlatform=games.size;
 for(const group of groups.values()){if(group.length>1)counts.duplicateIdentifierGroups++;if(new Set(group.map(x=>x.market)).size>1)counts.conflictingMarketGroups++;}
 return counts;
}
