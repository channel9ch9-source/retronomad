// Read-only MVP research: no imports, credentials, image retrieval or deploy.
const platforms = { PS1: "Q10677", PS2: "Q10680", Dreamcast: "Q184198" };
const endpoint = "https://query.wikidata.org/sparql";
const headers = {
  Accept: "application/sparql-results+json",
  "User-Agent": "GrailRaven-Catalogue-Research/0.1 (https://grailraven.com; contact@grailraven.com)"
};
function query(qid) {
  return `SELECT (COUNT(DISTINCT ?game) AS ?items)
    (COUNT(DISTINCT ?videoGame) AS ?directGames)
    (COUNT(DISTINCT ?namedGame) AS ?namedGames)
    (COUNT(DISTINCT ?datedGame) AS ?datedGames)
    (COUNT(DISTINCT ?publishedGame) AS ?publishedGames)
    WHERE {
      ?game wdt:P400 wd:${qid}.
      OPTIONAL {
        ?game wdt:P31 wd:Q7889.
        BIND(?game AS ?videoGame)
        OPTIONAL {
          ?game rdfs:label ?label.
          FILTER(LANG(?label) = "en")
          BIND(?game AS ?namedGame)
        }
        OPTIONAL { ?game wdt:P577 ?date. BIND(?game AS ?datedGame) }
        OPTIONAL { ?game wdt:P123 ?publisher. BIND(?game AS ?publishedGame) }
      }
    }`;
}
const fields = ["items", "directGames", "namedGames", "datedGames", "publishedGames"];
const rows = [];
for (const [platform, qid] of Object.entries(platforms)) {
  const url = new URL(endpoint);
  url.searchParams.set("query", query(qid));
  url.searchParams.set("format", "json");
  try {
    const response = await fetch(url, {headers, signal: AbortSignal.timeout(65000)});
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    const result = data?.results?.bindings;
    if (!Array.isArray(result) || result.length !== 1) throw new Error("Unexpected SPARQL response");
    const counts = Object.fromEntries(fields.map(key => {
      const raw = result[0]?.[key]?.value;
      if (typeof raw !== "string" || !/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)))
        throw new Error("Invalid aggregate " + key);
      return [key, Number(raw)];
    }));
    if (counts.directGames > counts.items ||
        ["namedGames","datedGames","publishedGames"].some(k=>counts[k]>counts.directGames))
      throw new Error("Inconsistent counts");
    rows.push({platform, ...counts});
    console.log(JSON.stringify({platform, ...counts}));
  } catch (error) {
    console.error(platform + ": benchmark unavailable (" + error.message + ")");
    process.exitCode = 1;
    break; // Do not repeatedly retry an overloaded or unavailable public service.
  }
}
if (rows.length === Object.keys(platforms).length) {
  console.log(JSON.stringify({status:"completed",retrievedAt:new Date().toISOString(),rows}));
  console.log("Direct-game counts are conservative candidates only. They omit games classified only under subclasses or compilations. Dates and publishers may refer to other platforms; physical release, UK region, artwork rights and live inventory remain unvalidated.");
}
