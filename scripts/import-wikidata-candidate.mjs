// Isolated Wikidata candidate importer. Never reads or writes the production catalogue.
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CATALOGUE_SCHEMA_VERSION, normalizeCatalogueTitle, validateCatalogue, buildCatalogueSearchIndex, findCatalogueMatches } from "../shared/catalogue-core.js";

export const platforms = Object.freeze({ PS1:"Q10677", PS2:"Q10680", Dreamcast:"Q184198" });
const endpoint = "https://query.wikidata.org/sparql";
const headers = { Accept:"application/sparql-results+json", "User-Agent":"GrailRaven-Catalogue-Research/0.2 (https://grailraven.com; contact@grailraven.com)" };
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const qidFrom = value => /^https?:\/\/www\.wikidata\.org\/entity\/(Q[1-9]\d*)$/.exec(value || "")?.[1];
const clean = value => typeof value === "string" ? value.trim().replace(/\s+/g," ") : "";
const datePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export function makeQuery(platform) {
  if (!Object.hasOwn(platforms,platform)) throw new Error("Unsupported platform");
  return [
    "SELECT DISTINCT ?game ?label WHERE {",
    "  ?game wdt:P400 wd:" + platforms[platform] + "; wdt:P31 wd:Q7889; rdfs:label ?label.",
    '  FILTER(LANG(?label) = "en" || (LANG(?label) = "mul" && NOT EXISTS { ?game rdfs:label ?english. FILTER(LANG(?english) = "en") }))',
    "}"
  ].join("\n");
}

// Restrict enrichment to small, explicit sets of already selected game entities.
export function makeEnrichmentQuery(qids) {
  if (!Array.isArray(qids) || !qids.length || qids.length > 250 || qids.some(q=>!/^Q[1-9]\d*$/.test(q)))
    throw new Error("Invalid enrichment QID batch");
  return [
    "SELECT DISTINCT ?game ?alias ?date WHERE {",
    "  VALUES ?game { " + qids.map(q=>"wd:"+q).join(" ") + " }",
    '  { ?game skos:altLabel ?alias. FILTER(LANG(?alias) IN ("en", "mul")) } UNION',
    "  { ?game wdt:P577 ?date. }",
    "}"
  ].join("\n");
}

export function joinEnrichment(base, metadata, requested) {
  const labels = new Map();
  for (const row of base) {
    const qid = qidFrom(row?.game?.value);
    if (!qid || !clean(row?.label?.value) || !["en","mul"].includes(row.label["xml:lang"])) throw new Error("Invalid base binding");
    if (!labels.has(qid)) labels.set(qid,[]);
    labels.get(qid).push(row.label);
  }
  const allowed = new Set(requested);
  const out = [];
  for (const row of metadata) {
    const qid = qidFrom(row?.game?.value);
    if (!allowed.has(qid) || !labels.has(qid) || (!row.alias && !row.date)) throw new Error("Unexpected enrichment binding");
    for (const label of labels.get(qid)) out.push({...row,label});
  }
  return out;
}

async function queryBindings(query, stage) {
  const url = new URL(endpoint);
  url.searchParams.set("query",query);
  url.searchParams.set("format","json");
  console.log("Requesting "+stage);
  try {
    const response = await fetch(url,{headers,signal:AbortSignal.timeout(65000)});
    if (!response.ok) throw new Error("HTTP "+response.status);
    const data = await response.json();
    if (!Array.isArray(data?.results?.bindings)) throw new Error("Invalid SPARQL response");
    return data.results.bindings;
  } catch(error) {
    throw new Error(stage+": "+error.message+(error.cause?.code?" ("+error.cause.code+")":"")+"; stopping rather than retrying public service");
  }
}

export function buildCandidate(byPlatform, retrievedAt) {
  const games = [], review = [], counts = {};
  for (const platform of Object.keys(platforms)) {
    const rows = byPlatform[platform];
    if (!Array.isArray(rows) || !rows.length) throw new Error("Missing or empty bindings for " + platform);
    const groups = new Map();
    for (const row of rows) {
      const qid = qidFrom(row?.game?.value);
      const label = clean(row?.label?.value);
      if (!qid || !label || !["en","mul"].includes(row.label["xml:lang"])) throw new Error("Unexpected game or English label/default multilingual label in " + platform);
      if (!groups.has(qid)) groups.set(qid,{labels:new Set(),languages:new Set(),aliases:new Set(),dates:new Set()});
      const group = groups.get(qid);
      group.labels.add(label);
      group.languages.add(row.label["xml:lang"]);
      if (row.alias) {
        if (!["en","mul"].includes(row.alias["xml:lang"]) || !clean(row.alias.value)) throw new Error("Unexpected alias");
        group.aliases.add(clean(row.alias.value));
      }
      if (row.date && datePattern.test(row.date.value)) group.dates.add(row.date.value);
    }
    counts[platform] = { rows:rows.length, uniqueGamePlatformPairs:groups.size, accepted:0, held:0, suppressedAliases:0 };
    const candidates = [];
    for (const [qid,group] of [...groups].sort(([a],[b])=>compare(a,b))) {
      const labels = [...group.labels].sort(compare);
      const title = labels[0];
      if (labels.length !== 1 || !normalizeCatalogueTitle(title)) {
        review.push({platform,qid,labels,reason:labels.length !== 1 ? "CONFLICTING_LABELS" : "UNSEARCHABLE_LABEL"});
        counts[platform].held++;
        continue;
      }
      const id = platform.toLowerCase() + ":wd-" + qid.toLowerCase();
      const seen = new Set([normalizeCatalogueTitle(title)]);
      const aliases = [...group.aliases].sort(compare).filter(alias=>{
        const key = normalizeCatalogueTitle(alias);
        if (!key || seen.has(key)) return false;
        seen.add(key); return true;
      });
      candidates.push({id,title,platform,aliases,releaseYear:null,developer:null,publisher:null,genres:[],artwork:null,
        externalRefs:{wikidata:qid},
        provenance:[{source:"WIKIDATA",sourceRef:qid,sourceUrl:"https://www.wikidata.org/wiki/"+qid,license:"CC0",retrievedAt,
          fields:["title","platform","aliases"],labelLanguages:[...group.languages].sort(compare),gameLevelPublicationDates:[...group.dates].sort(compare)}],
        releaseIntelligence:{coverage:"BASE_ONLY"}});
    }
    const owners = new Map(), titleOwners = new Map();
    for (const game of candidates) {
      const title = normalizeCatalogueTitle(game.title);
      if (!titleOwners.has(title)) titleOwners.set(title,new Set());
      titleOwners.get(title).add(game.id);
      for (const name of [game.title,...game.aliases]) {
        const key = normalizeCatalogueTitle(name);
        if (!owners.has(key)) owners.set(key,new Set());
        owners.get(key).add(game.id);
      }
    }
    for (const [title,ids] of titleOwners) if (ids.size > 1) review.push({platform,normalizedTitle:title,ids:[...ids],reason:"SAME_TITLE_REVIEW"});
    for (const game of candidates) {
      game.aliases = game.aliases.filter(alias=>{
        const ids = owners.get(normalizeCatalogueTitle(alias));
        if (ids.size === 1) return true;
        review.push({platform,id:game.id,alias,conflictingIds:[...ids],reason:"AMBIGUOUS_ALIAS_SUPPRESSED"});
        counts[platform].suppressedAliases++; return false;
      });
      games.push(game);
      counts[platform].accepted++;
    }
    if (!counts[platform].accepted) throw new Error("No accepted games for " + platform);
  }
  const document = {schemaVersion:CATALOGUE_SCHEMA_VERSION,source:"WIKIDATA_CANDIDATE",retrievedAt,games};
  const validation = validateCatalogue(document);
  if (!validation.ok) throw new Error(validation.errors.join("\n"));
  const index = buildCatalogueSearchIndex(document);
  if (index.length !== games.length) throw new Error("Index count mismatch");
  const report = {retrievedAt,counts,total:games.length,indexBytes:Buffer.byteLength(JSON.stringify(index)),review};
  return {document,index,report};
}

// Small purposive smoke set: not representative recall or physical-release validation.
export const smokeTargets = [
  ["PS1","Final Fantasy VII"],["PS1","Silent Hill"],["PS1","Vagrant Story"],
  ["PS2","Shadow Hearts: Covenant"],["PS2","Medal of Honor: Rising Sun"],["PS2","Metal Gear Solid 3: Snake Eater"],
  ["Dreamcast","Shenmue"],["Dreamcast","Shenmue II"],["Dreamcast","Jet Set Radio"]
];
export function smokeSearch(index) {
  return smokeTargets.map(([platform,title])=>{
    const matches = findCatalogueMatches(index,title,platform);
    const exact = matches.filter(g=>[g.title,...g.aliases].some(n=>normalizeCatalogueTitle(n)===normalizeCatalogueTitle(title)));
    return {platform,title,status:exact.length===1 && matches[0]?.id===exact[0].id?"FOUND":exact.length>1?"AMBIGUOUS":"MISSING_OR_RANKED_LOWER",matches:matches.slice(0,5).map(g=>({id:g.id,title:g.title}))};
  });
}

async function main() {
  const byPlatform = {};
  const baseline = {PS1:2245,PS2:2919,Dreamcast:478};
  const pause = () => new Promise(resolve=>setTimeout(resolve,750));
  for (const platform of Object.keys(platforms)) {
    const base = await queryBindings(makeQuery(platform),platform+" base titles");
    const qids = [...new Set(base.map(row=>qidFrom(row?.game?.value)))].sort(compare);
    if (qids.some(q=>!q) || qids.length < baseline[platform]*0.9) throw new Error("Invalid or unexpectedly low base coverage for "+platform);
    console.log(platform+" base entities: "+qids.length);
    const rows = [...base];
    for (let offset=0; offset<qids.length; offset+=250) {
      const batch = qids.slice(offset,offset+250);
      await pause();
      const metadata = await queryBindings(makeEnrichmentQuery(batch),platform+" metadata batch "+(Math.floor(offset/250)+1)+"/"+Math.ceil(qids.length/250));
      rows.push(...joinEnrichment(base,metadata,batch));
      console.log(platform+" metadata rows: "+metadata.length);
    }
    byPlatform[platform] = rows;
    await pause();
  }
  const {document,index,report} = buildCandidate(byPlatform,new Date().toISOString());
  report.smokeSearch = smokeSearch(index);
  // Detect material loss against the previously measured named-game counts, not exact equality.
  for (const platform of Object.keys(platforms)) {
    if (report.counts[platform].uniqueGamePlatformPairs < baseline[platform]*0.9) throw new Error("Unexpectedly low coverage for "+platform);
  }
  // Always use a fresh OS temporary directory, never a repository/production path.
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),"grailraven-wikidata-"));
  for (const [name,value] of Object.entries({"candidate.json":document,"search-index.json":index,"report.json":report}))
    await fs.writeFile(path.join(dir,name),JSON.stringify(value,null,2)+"\n",{flag:"wx"});
  console.log(JSON.stringify({...report,review:undefined,reviewCount:report.review.length},null,2));
  console.log("Candidate files: "+dir);
  if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT,"candidate_dir="+dir+"\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main().catch(error=>{console.error(error.message);process.exitCode=1;});
}
