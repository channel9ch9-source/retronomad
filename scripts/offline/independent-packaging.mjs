// Research only. A unique source association cannot verify a seller's copy.
import {createCatalogueIdentityResolver} from "../../backend/catalogue-identity.js";
import {reconcilePsxPal} from "../psxpal-join-reconciliation.mjs";
import {isValidEan13} from "../psxpal-staging-core.mjs";
import {SOURCE} from "../psxpal-source-audit-core.mjs";

// Documentary conflicts in PSXPAL_PILOT_SOURCE_REVIEW_2026-12-11.md.
// Record numbers only apply to the pinned 2026.12 CSV.
const holds=new Set([141,1324,2044,2045,2046]);
const withheld=new Set(["0711719698821","0711719742920"]);
const literal=value=>value.normalize("NFC").trim().toLowerCase();

export function researchIndex(rows,document,index){
 const {agreed}=reconcilePsxPal(rows,document,index);
 const resolver=createCatalogueIdentityResolver(document.games);
 const eligible=new Map(),known=new Set(),games=new Set();
 for(const row of rows)if(isValidEan13(row.ean))known.add(row.ean);
 for(const item of agreed){
  const ean=item.identifiers[0].value;
  if(holds.has(item.sourceRecord)||withheld.has(ean))continue;
  // Require literal canonical agreement as well as the two existing joins.
  // Check the raw aliases too, including series-number collisions.
  if(![item.sourceTitle,item.sourceAltTitle].some(t=>literal(t)===literal(item.title)))continue;
  const resolves=name=>resolver.resolveTarget({platform:"PS1",game:name})?.id===item.catalogueId;
  if(!resolves(item.title)||![item.sourceTitle,item.sourceAltTitle].filter(Boolean).every(resolves))continue;
  eligible.set(ean,item);
  games.add(item.catalogueId);
 }
 const counts={rows:rows.length,agreed:agreed.length,barcodes:eligible.size,games:games.size,approved:0};
 function lookup(code){
  if(typeof code!=="string"||!/^\d{12,13}$/.test(code)||!isValidEan13(code.padStart(13,"0")))
   throw Error("Expected one valid UPC-A or EAN-13");
  const ean=code.padStart(13,"0"),item=eligible.get(ean);
  if(!item)return {status:known.has(ean)?"WITHHELD":"NO_SOURCE_RECORD"};
  return {status:"RESEARCH_ONLY_NOT_APPROVED",canPromote:false,
   candidate:{catalogueId:item.catalogueId,title:item.title,platform:"PS1",scope:"PACKAGING",
    sourceEdition:item.edition,sourceRecord:item.sourceRecord,sourceUrl:item.sourceUrl},
   source:SOURCE};
 }
 return {counts,lookup};
}
