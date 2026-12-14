// Local review only. Keep single-copy observations out of the approved variant index.
import {createReleaseReferenceIndex} from "../../backend/release-reference-index.js";

export function createPackagingReview(document, observations, resolveGame) {
  const index = createReleaseReferenceIndex(document, {resolveGame});
  if (!index.size) throw Error("Empty packaging reference set");
  const targets = new Map(document.variants.map(v => [v.catalogueId, v]));
  const key = code => code.padStart(14, "0");
  for (const row of observations) {
    const {catalogueId, platform, title, gtin, citation} = row;
    const game = resolveGame({catalogueId, platform, game: title});
    if (game?.id !== catalogueId || game.platform !== platform || game.title !== title ||
        typeof citation !== "string" || !citation.trim() || typeof gtin !== "string" ||
        !/^(?:[0-9]{8}|[0-9]{12,13})$/.test(gtin)) throw Error("Invalid packaging observation");
    // The common index validates GTIN checksums even when it has no entry for the game.
    index.lookup({catalogueId, platform, identifiers: [{kind:"GTIN", scope:"PACKAGING", value:gtin}]});
  }

  return function review(value) {
    if (typeof value !== "string" || !/^(?:[0-9]{8}|[0-9]{12,13})$/.test(value))
      throw Error("Expected one packaging barcode");
    const identifiers = [{kind:"GTIN", scope:"PACKAGING", value}];
    const seen = observations.filter(row => key(row.gtin) === key(value));
    for (const {catalogueId, platform} of targets.values()) {
      const result = index.lookup({catalogueId, platform, identifiers});
      if (["UNKNOWN","IDENTITY_CONFLICT"].includes(result.status)) continue;
      if (seen.length || result.status !== "PACKAGING_REFERENCE") return {status:"AMBIGUOUS"};
      const {id, title, market, identifiers:codes} = document.variants.find(v => v.id === result.variantIds[0]);
      const identifier = codes.find(i => i.kind === "GTIN" && key(i.value) === key(value));
      const citations = document.sources.filter(s => identifier.sourceIds.includes(s.id)).map(s => s.citation);
      return {status:"PACKAGING_CANDIDATE", reference:{id, catalogueId, title, platform, market,
        edition:result.packagingEdition, citations}};
    }
    if (seen.length > 1) return {status:"AMBIGUOUS"};
    if (!seen.length) return {status:"NO_PILOT_REFERENCE"};
    const [{id, catalogueId, title, platform, market, citation}] = seen;
    return {status:"OBSERVED_PACKAGING_ONLY", observation:{id, catalogueId, title, platform, market,
      citations:[citation]}};
  };
}
