import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";

async function read(name){return fs.readFile(new URL("../"+name,import.meta.url),"utf8");}

test("production Search preserves the approved design-preview structure",async()=>{
  const html=await read("search.html");
  for(const token of [
    'class="v2-hero gr-artwork-hero"',
    'class="v2-searchrow"',
    'class="v2-platforms"',
    'class="v2-grid"',
    'class="v2-filterpanel"',
    'id="mobileFilterButton"',
    'class="v2-resultshead"',
    'class="v2-cards"'
  ]) assert.ok(html.includes(token),`Search missing approved v2 structure: ${token}`);
  assert.ok(html.includes("Find the exact copy."));
  assert.ok(html.includes("PS1")&&html.includes("PS2")&&html.includes("Dreamcast"));
});

test("all primary public app pages use the GrailRaven v2 shell",async()=>{
  for(const page of ["index.html","search.html","catalogue.html","wishlist.html","account.html","analyze.html","about.html","uk-pal-game-guide.html","privacy.html","terms.html"]){
    const html=await read(page);
    assert.ok(html.includes('href="ui-v2.css"'),`${page} missing ui-v2.css`);
    assert.ok(html.includes("v2-topbar"),`${page} missing v2 topbar`);
    assert.ok(html.includes("v2-raven"),`${page} missing raven mark`);
    assert.ok(html.includes("v2-wordmark"),`${page} missing wordmark`);
    assert.ok(html.includes("GrailRaven"),`${page} missing GrailRaven source branding`);
    assert.ok(html.includes('id="mobileNavButton"'),`${page} missing mobile menu`);
  }
});

test("functional pages retain their critical hooks after v2 migration",async()=>{
  const wishlist=await read("wishlist.html");
  for(const id of ["countTitle","syncBtn","accountBtn","exportBtn","empty","syncStatus","grid"]) assert.ok(wishlist.includes(`id="${id}"`),`wishlist missing #${id}`);
  const account=await read("account.html");
  for(const id of ["state","disabled","signin","email","sendLink","signedin","userEmail","syncBtn","logoutBtn"]) assert.ok(account.includes(`id="${id}"`),`account missing #${id}`);
  const analyze=await read("analyze.html");
  for(const id of ["listingUrl","importListing","title","platform","complete","desc","photoInput","identifier","analyse","result","verdict"]) assert.ok(analyze.includes(`id="${id}"`),`analyze missing #${id}`);
});


test("public navigation points to the dedicated Catalogue page",async()=>{
  for(const page of ["index.html","search.html","catalogue.html","wishlist.html","account.html","analyze.html","about.html","uk-pal-game-guide.html","privacy.html","terms.html"]){
    const html=await read(page);
    assert.ok(html.includes('href="catalogue.html"'),`${page} does not link to Catalogue`);
  }
});

test("Catalogue v1 uses bounded browse rendering and canonical detail routes",async()=>{
  const html=await read("catalogue.html");
  for(const id of ["catalogueQuery","platformFilters","catalogueSort","catalogueGrid","prevPage","nextPage","detailView","detailTitle","findGame","saveGame"]){
    assert.ok(html.includes(`id="${id}"`),`Catalogue missing #${id}`);
  }
  assert.ok(html.includes("const PAGE_SIZE=36"));
  assert.ok(html.includes('catalogue.html?game='));
  assert.ok(html.includes('search.html?game='));
  assert.ok(html.includes("&save=1"));
  assert.ok(html.includes("Artwork intentionally unavailable"));
  assert.ok(html.includes('import("./shared/catalogue-search-core.js")'));
});

test("Catalogue public index preserves the guarded 100-game PALScout set while allowing approved expansion",async()=>{
  const index=await read("catalogue-index.js");
  const catalogue=JSON.parse(await read("catalogue/base-catalogue.json"));
  const games=Array.isArray(catalogue)?catalogue:(catalogue.games||[]);
  const indexCount=(index.match(/"id":/g)||[]).length;
  const deep=games.filter(game=>game.releaseIntelligence?.coverage==="PALSCOUT_DEEP");
  assert.equal(indexCount,games.length);
  assert.ok(games.length>=100);
  assert.equal(deep.length,100);
});

test("Search accepts exact canonical Catalogue IDs and preserves them in hunt targets",async()=>{
  const html=await read("search.html");
  assert.ok(html.includes('params.get("game")'));
  assert.ok(html.includes("catalogueIndex.find(game=>game.id===canonicalId)"));
  assert.ok(html.includes("canonicalGame:canonical"));
  assert.ok(html.includes("catalogueId:canonical?.id||null"));
  assert.ok(html.includes('params.get("save")==="1"'));
});


test("Saved Hunts preserve canonical catalogue identity locally and in cloud normalization",async()=>{
  const saved=await read("saved-hunts.js");
  const worker=await read("backend/alerts-worker.js");
  assert.ok(saved.includes('catalogueId:String(t.catalogueId||"").trim()'));
  assert.ok(worker.includes('catalogueId: String(t.catalogueId || "").trim().slice(0, 220)'));
});


test("Catalogue and Search artwork slots stay behind the deployment flag",async()=>{
  const catalogue=await read("catalogue.html");
  const search=await read("search.html");
  const runtime=await read("runtime-config.js");
  for(const token of ["catalogueArtworkEnabled","detailArtwork","approvedArtwork","rightsStatus===\"APPROVED\""]){
    assert.ok(catalogue.includes(token),`Catalogue missing artwork gate token: ${token}`);
  }
  for(const token of ["heroArtImage","heroBackdropImage","hero-artwork.js","GrailRavenHeroArtwork.create"]){
    assert.ok(search.includes(token),`Search missing artwork hook: ${token}`);
  }
  const renderer=await read("hero-artwork.js");
  for(const token of ["catalogueArtworkEnabled!==true",'rightsStatus!=="APPROVED"','backdropAllowed===true']){
    assert.ok(renderer.includes(token),`Search renderer missing artwork gate: ${token}`);
  }
  assert.ok(runtime.includes("catalogueArtworkEnabled:false"));
});

test("committed public catalogue index contains no artwork payload while the flag is off",async()=>{
  const index=await read("catalogue-index.js");
  assert.equal(index.includes('"artwork":'),false);
});


test("Privacy reflects live account processing and short-lived abuse buckets",async()=>{
  const privacy=await read("privacy.html");
  assert.ok(privacy.includes("passwordless sign-in"));
  assert.ok(privacy.includes("cloud Saved Hunt sync"));
  assert.ok(privacy.includes("pseudonymous client bucket"));
  assert.ok(privacy.includes("raw address is not stored"));
  assert.ok(privacy.includes("contact@grailraven.com"));
  assert.equal(privacy.includes("does not currently provide user accounts"),false);
});

test("account backend includes additive sign-in abuse-rate migration",async()=>{
  const migration=await read("backend/migrations/0005_auth_rate_events.sql");
  assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS auth_rate_events"));
  assert.ok(migration.includes("client_key TEXT NOT NULL"));
  assert.ok(migration.includes("idx_auth_rate_events_client_created"));
});


test("Account page requires explicit DELETE confirmation for self-service deletion",async()=>{
  const account=await read("account.html");
  for(const id of ["openDeleteAccount","deleteAccountPanel","deleteConfirmation","confirmDeleteAccount","cancelDeleteAccount","deleteAccountMessage"]){
    assert.ok(account.includes(`id="${id}"`),`Account missing #${id}`);
  }
  assert.ok(account.includes('e.target.value!=="DELETE"'));
  assert.ok(account.includes('confirmation!=="DELETE"'));
  assert.ok(account.includes("RetroNomadAccount.deleteAccount"));
  assert.ok(account.includes("RetroNomadSavedHunts?.clearAll?.()"));
  assert.ok(account.includes('localStorage.removeItem("retronomad_device_id_v1")'));
});

test("account client exposes the deletion API and Privacy documents it",async()=>{
  const client=await read("account-sync.js");
  const privacy=await read("privacy.html");
  assert.ok(client.includes('request("/api/account/delete"'));
  assert.ok(client.includes("deleteAccount"));
  assert.ok(privacy.includes("permanently delete their account from the Account page"));
  assert.ok(privacy.includes("server sessions and cloud Saved Hunts"));
});


test("account deletion endpoint is authenticated and confirmation-gated",async()=>{
  const worker=await read("backend/alerts-worker.js");
  assert.ok(worker.includes('u.pathname === "/api/account/delete"'));
  assert.ok(worker.includes("const s = await requireSession(request, env)"));
  assert.ok(worker.includes('String(body.confirmation || "") !== "DELETE"'));
  assert.ok(worker.includes("confirmation_required"));
  assert.ok(worker.includes("DELETE FROM saved_hunts WHERE owner_id = ?"));
  assert.ok(worker.includes("DELETE FROM sessions WHERE user_id = ?"));
  assert.ok(worker.includes("DELETE FROM users WHERE id = ?"));
  assert.ok(worker.includes('response.headers.append("set-cookie", clearSessionCookie())'));
});


test("public Listing Checker keeps manual pricing but no longer exposes the retired RTC connector",async()=>{
  const analyze=await read("analyze.html");
  for(const id of ["refType","refDate","refSource","refLow","refTypical","refHigh","refCondition","refUrl","refBasis","savePricingRef","clearPricingRef","exportPricingRefs"]){
    assert.ok(analyze.includes(`id="${id}"`),`analyze missing manual pricing hook #${id}`);
  }
  assert.ok(analyze.includes("tesseract.min.js"),"Listing Checker photo OCR dependency missing");
  for(const retired of ["RetroTechCollector","rtcApiKey","RTC_KEY_SESSION","fetchRtcPricingReference","maybeAutoFetchRtc","pricingProviderMatch"]){
    assert.equal(analyze.includes(retired),false,`retired RTC connector token still public: ${retired}`);
  }
});

test("public source copy uses GrailRaven and avoids stale prototype labels",async()=>{
  const publicPages=["index.html","search.html","catalogue.html","wishlist.html","account.html","analyze.html","about.html","uk-pal-game-guide.html","privacy.html","terms.html"];
  for(const page of publicPages){
    const html=await read(page);
    const visible=html
      .split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/gi)
      .filter((_,index)=>index%2===0)
      .join("\n");
    assert.equal(visible.includes("RetroNomad"),false,`${page} still exposes legacy public branding`);
    for(const stale of ["DESIGN PREVIEW","early-stage prototype","Development-site terms","future backend","Backend required","Phase 1 search beta"]){
      assert.equal(visible.includes(stale),false,`${page} still exposes stale public copy: ${stale}`);
    }
  }
});


test("first collector acquisition guide is evidence-led and internally linked",async()=>{
  const guide=await read("uk-pal-game-guide.html");
  const home=await read("index.html");
  for(const token of [
    "How to identify a UK/PAL retro game copy.",
    "SCES-00867",
    "SLES-01514",
    "SCES-02147",
    "SLES-50382",
    "SLES-51156",
    "SLES-54218",
    "MK-51184-50",
    "UK/PAL identification FAQ",
    'href="analyze.html"',
    'href="search.html"',
    'href="catalogue.html"'
  ]) assert.ok(guide.includes(token),`guide missing acquisition/evidence token: ${token}`);
  assert.ok(home.includes('href="uk-pal-game-guide.html"'));
  for(const retired of ["RetroTechCollector","rtc_live_"]){
    assert.equal(guide.includes(retired),false,`guide should not expose retired provider: ${retired}`);
  }
});


test("new-visitor journey stays clear and production-facing",async()=>{
  const home=await read("index.html");
  const search=await read("search.html");
  const catalogue=await read("catalogue.html");
  const wishlist=await read("wishlist.html");
  const account=await read("account.html");

  assert.ok(home.includes('href="search.html">Search GrailRaven</a>'),"Homepage missing primary Search CTA");
  assert.ok(home.includes('href="analyze.html">Check a listing</a>'),"Homepage missing Listing Checker CTA");

  assert.ok(catalogue.includes("<h1>Browse the GrailRaven catalogue.</h1>"),"Catalogue hero copy drifted");
  assert.ok(catalogue.includes('.catalogue-hero h1{margin:8px 0 10px;font-family:"Cinzel"'),"Catalogue hero must use the shared serif display family");
  assert.ok(catalogue.includes('id="findGame"'),"Catalogue missing exact-game Search handoff");
  assert.ok(catalogue.includes('id="saveGame"'),"Catalogue missing Save Hunt handoff");

  assert.ok(search.includes("Collector intelligence · Exact-copy search"),"Search exposes stale/internal eyebrow copy");
  assert.equal(search.includes("UI v2 preview"),false,"Search must not expose internal preview wording");
  assert.equal(search.includes("being designed to filter"),false,"Search must not use stale prototype wording");
  assert.ok(search.includes('id="selectionSave"'),"Search missing visible Save Hunt action after game identification");

  assert.ok(wishlist.includes('href="account.html"'),"Saved Hunts missing Account path");
  assert.equal(wishlist.includes("Account sync backend is not deployed"),false,"Saved Hunts exposes stale deployment wording");

  assert.ok(account.includes("<h2>Account service unavailable</h2>"),"Account missing current service fallback");
  assert.equal(account.includes("GitHub Pages"),false,"Account exposes stale hosting copy");
  assert.equal(account.includes("Account backend not deployed yet"),false,"Account exposes stale backend copy");
});


test("Search Saved Hunt workflow preserves current filters and edits in place",async()=>{
  const search=await read("search.html");
  for(const token of [
    "function applyTargetToVisibleFilters",
    "const target=buildTarget(canonical)||prior",
    "RetroNomadSavedHunts.update(window.currentHuntId,{target})",
    'document.querySelector("#selectionSave").textContent=result.updated?"Updated ✓":"Saved ✓"',
    'document.querySelector("#selectionSave").textContent=window.currentHuntId?"Update Saved Hunt":"Save this hunt"'
  ]) assert.ok(search.includes(token),`Search missing Saved Hunt round-trip protection: ${token}`);

  assert.ok(search.includes('id="regionUs" type="checkbox">'),"US Marketplace region should now be available");
  assert.ok(search.includes('marketplace-us-public.js'),"Public US REVIEW client must load in Search");
  assert.ok(search.includes('window.GrailRavenUSMarketplace.run(t,status)'),"US search must call the server-side PriceCharting bridge");
  for(const token of [
    'id="regionJp" type="checkbox" disabled',
    'id="releaseLimited" type="checkbox" disabled',
    'id="editionCollector" type="checkbox" disabled'
  ]) assert.ok(search.includes(token),`unsupported Search filter must be visibly disabled: ${token}`);
  assert.ok(search.includes("Saved locally; account sync did not complete."));
});

test("Saved Hunts clearly separate alert preference from live alerts and sync mutations",async()=>{
  const wishlist=await read("wishlist.html");
  assert.ok(wishlist.includes("Remember that I want an alert when alerts launch"));
  assert.ok(wishlist.includes("Preference only — automatic marketplace alerts are not active yet"));
  assert.ok(wishlist.includes("async function syncLocalChanges"));
  assert.ok(wishlist.includes('await syncLocalChanges("Alert preference")'));
  assert.ok(wishlist.includes('await syncLocalChanges("Saved Hunt changes")'));
  assert.ok(wishlist.includes('a.download="grailraven-saved-hunts.json"'));
});

test("Account automatically syncs Saved Hunts after authenticated sign-in",async()=>{
  const account=await read("account.html");
  assert.ok(account.includes('q("#syncMessage").textContent="Syncing Saved Hunts…"'));
  assert.ok(account.includes("const r=await RetroNomadAccount.syncSavedHunts()"));
  assert.ok(account.includes('q("#syncMessage").textContent="Saved Hunts synced across devices ("'));
});


test("reopened Saved Hunts render canonical edit state instead of demo results",async()=>{
  const search=await read("search.html");
  for(const token of [
    "(async function restoreHunt()",
    'reason:"saved-hunt"',
    'await runSearch({',
    'document.querySelector("#selectionSave").textContent="Update Saved Hunt"',
    'Loaded from Saved Hunts. Adjust the filters, then update this hunt when ready.'
  ]) assert.ok(search.includes(token),`reopened Saved Hunt flow missing: ${token}`);
});


test("Listing Checker keeps release-level pricing evidence-gated",async()=>{
  const analyze=await read("analyze.html");

  assert.ok(analyze.includes('if(game&&!ev&&cls==="ready")'));
  assert.ok(analyze.includes("A game-title match is not release proof."));
  assert.ok(analyze.includes("Add a listing title or identifier, or scan the listing photos first."));
  assert.ok(analyze.includes("I visually confirmed English / UK packaging in the listing photos."));
  assert.ok(analyze.includes("const shownIds=[...new Set([explicitId,...candidates]"));

  assert.ok(analyze.includes("function clearPricingValueFields()"));
  assert.ok(analyze.includes("if(previousKey&&previousKey!==key)clearPricingValueFields()"));
  assert.ok(analyze.includes("Reference date cannot be in the future."));

  assert.ok(analyze.includes('<details class="pricing-input">'));
  assert.ok(analyze.includes("Optional price comparison"));
  assert.ok(analyze.includes("<h4>Price comparison</h4>"));
  assert.ok(analyze.includes("<title>Listing Checker — GrailRaven</title>"));
  assert.ok(analyze.includes("eBay links recognised · other public pages may import"));
  assert.ok(analyze.includes('a.download="grailraven-pricing-references.json"'));
  assert.equal(analyze.includes('a.download="retronomad-pricing-v1.json"'),false);
  assert.equal(analyze.includes('copy="RetroNomad cannot safely place this listing into a comparison bucket yet."'),false);
  assert.equal(analyze.includes('Analyse a listing first so RetroNomad can build the exact pricing bucket.'),false);
});


test("Listing Checker example buttons use explicit DOM lookups and run analysis",async()=>{
  const analyze=await read("analyze.html");
  for(const token of [
    'document.querySelectorAll("[data-ex]").forEach(button=>button.addEventListener("click"',
    'const titleEl=document.querySelector("#title")',
    'const platformEl=document.querySelector("#platform")',
    'const completeEl=document.querySelector("#complete")',
    'const descEl=document.querySelector("#desc")',
    'const identifierEl=document.querySelector("#identifier")',
    'const englishEl=document.querySelector("#english")',
    'updateAutoHints();',
    'analyse();'
  ]) assert.ok(analyze.includes(token),`Listing Checker example flow missing: ${token}`);
  assert.equal(analyze.includes('title.value="Final Fantasy 7 PS1 PAL UK complete black label"'),false);
});


test("Listing Checker inline runtime initializes without missing helper references",async()=>{
  const html=await read("analyze.html");
  for(const token of [
    "let photoFiles=[];",
    'let photoOcrText="";',
    "let photoOcrCandidates=[];",
    "let photoSignals=[];",
    "let galleryPhotoEvidence=[];",
    "function renderPhotoPreviews",
    "function aggregateGalleryEvidence",
    "function galleryCompletenessSignal",
    "function conditionSummary",
    "function updateGallerySummary",
    "function photoEvidenceSummary",
    "async function scanListingPhotos"
  ]) assert.ok(html.includes(token),`Listing Checker missing runtime dependency: ${token}`);

  const inlineScripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .map(m=>m[1])
    .filter(Boolean);
  assert.ok(inlineScripts.length>=1,"Listing Checker main inline script missing");

  const fakeElement=()=>({
    addEventListener(){},
    setAttribute(){},
    classList:{toggle(){return false;}},
    style:{},
    value:"",
    checked:false,
    textContent:"",
    innerHTML:""
  });
  const sandbox={
    window:{RELEASE_EVIDENCE:[]},
    document:{
      querySelector(){return fakeElement();},
      querySelectorAll(){return[];},
      createElement(){return fakeElement();},
      createTextNode(){return{};},
      body:{appendChild(){}}
    },
    localStorage:{getItem(){return null;},setItem(){},removeItem(){}},
    URL,
    Blob,
    AbortController,
    setTimeout(){return 0;},
    clearTimeout(){},
    alert(){},
    console
  };
  vm.runInNewContext(inlineScripts[0],sandbox,{timeout:1000});
});


test("Listing Checker renders the share control directly and binds it",async()=>{
  const analyze=await read("analyze.html");
  const share=await read("listing-share.js");
  for(const token of [
    'id="copyResultSummary"',
    'id="copyResultSummaryStatus"',
    'src="listing-share.js"'
  ]) assert.ok(analyze.includes(token),`Listing Checker share control missing: ${token}`);
  assert.ok(share.includes('button.addEventListener("click",onCopy)'));
  assert.ok(share.includes('if(button){'));
});
