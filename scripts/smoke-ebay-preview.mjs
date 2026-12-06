// CI-only fixture server smoke; no secrets or network to eBay.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {readFile} from "node:fs/promises";
const root="http://127.0.0.1:8789";
const child=spawn(process.execPath,["scripts/preview-ebay-search.mjs"],{stdio:["ignore","pipe","pipe"]});
let started=false,output="";
child.stdout.on("data",v=>{output+=v;started=output.includes("private FIXTURE preview");});
child.stderr.on("data",v=>{output+=v;});
try{
 for(let i=0;i<100&&!started&&child.exitCode===null;i++)await delay(100);
 assert.ok(started,"fixture preview did not start");
 const health=await (await fetch(root+"/health")).json();assert.equal(health.fixture,true);assert.ok(health.catalogueRecords>5000);
 const config=await (await fetch(root+"/runtime-config.js")).text();assert.ok(config.includes("ebayPreviewEnabled:true"));
 const production=await readFile("dist/public/runtime-config.js","utf8");assert.ok(!production.includes("ebayPreviewEnabled:true"));
 const page=await (await fetch(root+"/search")).text();assert.ok(page.includes("marketplace-ebay-preview.js"));
 const module=await (await fetch(root+"/marketplace-ebay-preview.js")).text();assert.ok(module.includes("Likely match"));
 const document=JSON.parse(await readFile("catalogue/base-catalogue.json","utf8"));
 const game=document.games.find(g=>g.title==="Final Fantasy VII"&&g.platform==="PS1");assert.ok(game);
 const params=new URLSearchParams({catalogueId:game.id,game:game.title,platform:game.platform,releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib",condition:"any",englishRequired:"false",excludeBundles:"true",excludePromo:"true"});
 const url=root+"/api/marketplace/ebay/uk?"+params;
 assert.equal((await fetch(url)).status,403);
 const result=await fetch(url,{headers:{"x-grailraven-preview":"1"}});
 assert.equal(result.status,200);
 const data=await result.json();assert.equal(data.candidates.length,3);assert.ok(data.candidates.some(r=>r.tier==="EXCLUDED"));
 assert.ok(data.candidates.every(r=>!r.url&&!r.imageUrl));assert.equal(data.nextOffset,20);
 await delay(1100);
 const more=await fetch(url+"&offset=20",{headers:{"x-grailraven-preview":"1"}});assert.equal(more.status,200);
 const extra=await more.json();assert.equal(extra.nextOffset,null);assert.equal(extra.candidates.length,2);assert.ok(extra.candidates.some(r=>r.itemId===data.candidates[0].itemId)||extra.candidates.some(r=>data.candidates.some(a=>a.itemId===r.itemId)));
 await delay(1100);
 const detailUrl=root+"/api/marketplace/ebay/uk/item?"+params+"&itemId="+encodeURIComponent(data.candidates[0].itemId);
 assert.equal((await fetch(detailUrl)).status,403);
 const detail=await fetch(detailUrl,{headers:{"x-grailraven-preview":"1"}});assert.equal(detail.status,200);
 const fresh=await detail.json();assert.equal(fresh.candidate.itemId,data.candidates[0].itemId);assert.ok(fresh.candidate.description.includes("Synthetic"));assert.equal(fresh.candidate.gallery.length,0);
 assert.equal((await fetch(root+"/api/hunts/sync")).status,404);
 console.log("Private fixture preview: static page, runtime gate, search response and request isolation passed.");
}finally{child.kill();}
