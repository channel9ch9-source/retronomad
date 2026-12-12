// Documentary review of PSX PAL Database v2026.12, CC BY 4.0.
// https://www.psxpaldb.com/dataset/ — transformed PS1 catalogue associations.
// Reviewed 2026-12-11 against the pinned CSV and the older GrailRaven table.
// No physical inspection, separate live page check, or activation authority.
import {RELEASE_EVIDENCE} from "../shared/release-evidence-data.js";
const manifest="f1cf0cc8c3ac9c5ef8b8274ac5da8bffe0ba29b6f0215423787551b7351972aa";
// The digest also binds the source URL, edition, market and identifiers.
// These are specific decisions. Never accept future rows by similarity.
const reviewed=[
  [286, "ps1:final-fantasy-vii", "0711719694328", "e8df5df9cba2315746db582e063efbee4cfedd1911b8454e472c624f576cf3d3"],
  [335, "ps1:klonoa-door-to-phantomile", "0711719722120", "9c2f6c5690cd7037af3819814fa176bd3cf9166e79f728a30408d9db2e4b044e"],
  [653, "ps1:r-type-delta", "0711719783022", "d055e24afa5e62cddd0541f3672d37c76250fa3608f9ea0603bbca2129c51f3a"],
  [1242, "ps1:final-fantasy-vi", "0711719339120", "f4d51ced68da0b99e4d127eb44c538db32e2874374bb3d0fa404effbdf9b8551"],
  [1247, "ps1:final-fantasy-anthology", "0711719358121", "ef58a0a88d5b442420e837b5b27bc6ec27b3a26894416f10e5b41cfcad54c973"],
  [1546, "ps1:resident-evil", "5028587080296", "b59b4e2b5236e66d06243cd3a96c8998d0832bd429e78285f3ac5b0b103bffec"],
  [2378, "ps1:resident-evil-2", "5028587081194", "a562a3ecb0e6409af1305e0e998c9ffb7048b0258373388b3056efce414101ab"],
  [3555, "ps1:fear-effect", "5032921006972", "9f5bb4dffb88cace20f4e4bf2ed131c3e92488b67f26a695d272962ed619d658"],
  [3609, "ps1:dino-crisis", "5028587082504", "ca7be7201fee1fdb46199cb1256167bd2d8ea6561e31b466c78b2995eefd0ed1"],
  [3876, "ps1:suikoden-ii", "4988602685749", "cf1451a01db203a1b5d2fa8fe37d2568462383291fab428b46c817dce57f00b8"],
  [4039, "ps1:parasite-eve-ii", "4036636200503", "0df179426a8669a60ac194260b1d7d09c51f4d77bf49c6d8d30ca1996af72c92"],
  [4245, "ps1:vagrant-story", "4036636200459", "b433cf83aaa95b1f2bf22b67ed8b0f6b217c9dc7333c473aaf08b090aab655aa"],
  [4441, "ps1:koudelka", "3546430010006", "d7cc52162c4a65a5023d16e28f471e417d9b5b43688e1ec3656d67e9863399db"],
  [4663, "ps1:final-fantasy-ix", "4036636200558", "5a35601e36e4718647824da11e7e6b16e0687b92459e7296c05cf0284c300a78"],
  [4951, "ps1:dino-crisis-2", "5028587083617", "d3bb6c98ee9f4a8dcd96008c6c67b61baaa03eace454e167cb275597bb991c45"],
  // 12 December 2026. Exact alternate titles, with the short source names pinned.
  [2830, "ps1:rival-schools-united-by-fate", "5028587082092", "640c86ecd813eb7c280b536866aaa71bc4f608ce853e07b0c118d5ebc3c33ad1", "Rival Schools"],
  [3884, "ps1:tenchu-2-birth-of-the-stealth-assassins", "5030917010996", "3cbceed809e22430ee7919f272904b237180fae5553d07515a9c3073d828ad2f", "Tenchu 2"],
  [3993, "ps1:resident-evil-3-nemesis", "5032921009263", "8bbf2dc67cbc5ea0e54de5ac51b3d782161691a9d9205ba5dd6ab31fc445726a", "Resident Evil 3"]
];

export function reviewedUKRows(packet){
  if(packet.manifestHash!==manifest)throw Error("Re-review required for changed PSX PAL manifest");
  return reviewed.map(([id,game,gtin,digest,shortTitle])=>{
    const matches=packet.rows.filter(r=>r.sourceRecord===id);
    const r=matches[0];
    if(matches.length!==1||r.digest!==digest||r.catalogueId!==game||r.gtin!==gtin||
       (shortTitle ? r.sourceTitle!==shortTitle||r.sourceAltTitle!==r.title : r.title!==r.sourceTitle)||r.edition!=="Original"||r.countries?.length!==1||r.countries[0]!=="UK"){
      throw Error("Changed UK review row "+id);
    }
    checkLegacy(r,"UK_EXACT");
    return {sourceRecord:id,catalogueId:game,sourceUrl:r.sourceUrl,digest,reviewedAt:shortTitle?"2026-12-12":"2026-12-11",
      evidenceNote:(shortTitle?"Pinned CSV alternate title":"Pinned CSV")+" and legacy PS1 barcode entry agree on title, Original edition and UK label. Sources may overlap. No separate page or physical inspection. Generic PAL and packaging GTIN only."};
  });
}

// Separate, explicit multi-market review. Never apply UK_EXACT or infer
// language from a country list. Keep the 18 UK-only decisions independent.
export function reviewedMultiMarketRows(packet){
  if(packet.manifestHash!==manifest)throw Error("Re-review required for changed PSX PAL manifest");
  const decisions=[
    [2043,"ps1:tomb-raider-ii","5032921002837","582dfabd005a6a049f28b712e6c43a443756f81d61c4658ebeb25164fb2c133b",["Netherlands","Spain","UK"],"PAL_SHARED"],
    [4244,"ps1:vagrant-story","4036636200480","d540ec0e715069d1474d81b77618a9ec400262db84c73cc80ecc2f8f4ce5ab2c",["Italy","Spain"],"NON_UK_EXACT"]
  ];
  return decisions.map(([id,game,gtin,digest,countries,market])=>{
    const matches=packet.rows.filter(r=>r.sourceRecord===id);
    const r=matches[0];
    if(matches.length!==1||r.digest!==digest||r.catalogueId!==game||r.gtin!==gtin||
       r.title!==r.sourceTitle||r.edition!=="Original"||JSON.stringify(r.countries)!==JSON.stringify(countries)){
      throw Error("Changed multi-market review row "+id);
    }
    checkLegacy(r,market);
    return {sourceRecord:id,catalogueId:game,sourceUrl:r.sourceUrl,digest,reviewedAt:"2026-12-12",
      evidenceNote:"Pinned multi-market CSV and legacy PS1 barcode agree on title and Original edition. Sources may overlap. Generic PAL and packaging GTIN only. No separate page or physical inspection."};
  });
}

function checkLegacy(r,market){
    const {gtin}=r;
    const old=RELEASE_EVIDENCE.filter(e=>e[3]==="barcode"&&e[4].padStart(14,"0")===gtin.padStart(14,"0"));
    if(old.length!==1||old[0][0]!==r.title||old[0][1]!=="PS1"||old[0][2]!=="original"||
       old[0][5]!==market||old[0][6]!=="verified_v2"){
      throw Error("Legacy evidence missing, ambiguous or conflicting for "+r.sourceRecord);
    }
}
