// Local compatibility check for PR #11's candidate.json. No provider lookups.
import {buildCatalogueSearchIndex,normalizeCatalogueTitle} from "../shared/catalogue-core.js";

export const searchAssets = new Set([
  "search.html", "ui-v2.css", "production-v2.css", "marketplace-source.js",
  "palscout-classifier.js", "search-matcher.js", "search-pipeline.js",
  "listing-handoff.js", "marketplace-us-public.js", "marketplace-ebay-preview.js",
  "saved-hunts.js", "account-sync.js", "shared/catalogue-search-core.js",
  "shared/catalogue-core.js", "shared/palscout-core.js", "shared/search-matcher-core.js"
]);

export function independentIndex(document) {
  if (document?.source !== "WIKIDATA_CANDIDATE" || !Array.isArray(document.games) ||
      !document.games.length) throw Error("Expected a nonempty Wikidata candidate");
  const ids = new Set();
  for (const game of document.games) {
    const qid = game.externalRefs?.wikidata;
    const source = game.provenance?.[0];
    if (typeof qid !== "string" || !/^Q[1-9]\d*$/.test(qid) ||
        Object.keys(game.externalRefs).length !== 1 ||
        !["PS1","PS2","Dreamcast"].includes(game.platform) ||
        game.id !== game.platform.toLowerCase()+":wd-"+qid.toLowerCase() || ids.has(game.id) ||
        !Array.isArray(game.provenance) || game.provenance.length !== 1 ||
        source?.source !== "WIKIDATA" || source.sourceRef !== qid || source.license !== "CC0" ||
        source.sourceUrl !== "https://www.wikidata.org/wiki/"+qid ||
        game.releaseIntelligence?.coverage !== "BASE_ONLY" ||
        game.releaseYear !== null || game.artwork !== null ||
        !Array.isArray(game.aliases) || [game.title,...game.aliases].some(v=>typeof v!=="string" || !v.trim()))
      throw Error("Unexpected candidate identity, provenance or coverage");
    ids.add(game.id);
  }
  const index = buildCatalogueSearchIndex(document);
  // Never turn a game-level date into a platform release year. These hints
  // distinguish catalogue records only and are never sent to the provider.
  const dates = new Map(document.games.map(game => [game.id,game.provenance[0].gameLevelPublicationDates]));
  const groups = new Map();
  for (const game of index) {
    const key = game.platform+"|"+normalizeCatalogueTitle(game.title);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(game);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (const game of group) {
      const values = dates.get(game.id);
      const year = Array.isArray(values) && values.filter(v=>typeof v==="string" && /^\d{4}-/.test(v)).sort()[0]?.slice(0,4);
      const qid = game.id.split(":wd-")[1].toUpperCase();
      const alias = game.aliases.find(name=>name.length<=36 && !group.some(other=>
        other!==game && other.aliases.some(value=>normalizeCatalogueTitle(value)===normalizeCatalogueTitle(name))));
      game.recordHint = [year && "Game year "+year, alias, qid].filter(Boolean).join(" · ");
    }
  }
  return index;
}

// Hand-entered trial examples. These are local IDs, never Wikidata claims.
export const sampleGames = [
  {id:"sample:ps1:ff7",platform:"PS1",title:"Final Fantasy VII",aliases:["FFVII","FF7"]},
  {id:"sample:ps2:mgs2",platform:"PS2",title:"Metal Gear Solid 2: Sons of Liberty",aliases:["MGS2"]},
  {id:"sample:dreamcast:shenmue",platform:"Dreamcast",title:"Shenmue",aliases:[]}
].map(game=>({...game,releaseYear:null,coverage:"BASE_ONLY"}));
