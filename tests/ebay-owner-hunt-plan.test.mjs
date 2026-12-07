import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFile} from "node:fs/promises";
import {HUNT_REVIEW_SCHEMA,createReviewNoticeStore} from "../backend/hunt-review-notice-store.js";
import {loadOwnerHuntPlan} from "../backend/ebay-owner-hunt-plan.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
const base=await readFile(new URL("../backend/migrations/0001_initial.sql",import.meta.url),"utf8");
const migration=await readFile(new URL("../backend/migrations/0091_hunt_review_consent.sql",import.meta.url),"utf8");
const time="2026-12-07T18:00:00.000Z",now=new Date(time);
const target={catalogueId:"ps1:fixture",game:"Example Game",platform:"PS1",releasePreference:"uk-preferred",editionPreference:"original",completeness:"cib",condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true};
const identityResolver=createCatalogueIdentityResolver([{id:target.catalogueId,title:target.game,platform:"PS1",coverage:"BASE_ONLY"}]);
test("migration matches consent schema and owner plan excludes legacy, paused, stale, deleted, future and other-account hunts",async()=>{
 const sqlite=new DatabaseSync(":memory:");
 try{
  sqlite.exec(base);sqlite.exec(migration);
  assert.equal(migration.slice(migration.indexOf("CREATE TABLE")).trim(),HUNT_REVIEW_SCHEMA.trim());
  for(const id of ["owner","other"])sqlite.prepare("INSERT INTO users(id,email_norm,email_display,created_at) VALUES(?,?,?,?)").run(id,id+"@example.com",id+"@example.com",time);
  const db={prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...params){return {first:async()=>stmt.get(...params),all:async()=>({results:stmt.all(...params)}),run:async()=>stmt.run(...params)};}};}};
  const store=createReviewNoticeStore(db,{now:()=>now});
  for(const [id,owner,consent] of [["a","owner",true],["b","owner",true],["legacy","owner",false],["paused","owner",true],["stale","owner",true],["deleted","owner",true],["future","owner",true],["other-hunt","other",true]]){
   sqlite.prepare("INSERT INTO saved_hunts(id,owner_id,label,target_json,status,alert_requested,created_at,client_updated_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").run(id,owner,"Example",JSON.stringify(target),"ACTIVE",1,time,time,time);
   if(consent)assert.equal((await store.setConsent({huntId:id,ownerId:owner,revision:time,optedIn:true})).optedIn,true);
  }
  sqlite.exec("UPDATE saved_hunts SET status='PAUSED' WHERE id='paused'; UPDATE saved_hunts SET client_updated_at='changed' WHERE id='stale'; UPDATE saved_hunts SET deleted_at='deleted' WHERE id='deleted'; UPDATE saved_hunts SET next_check_at='2026-12-08T00:00:00.000Z' WHERE id='future';");
  const result=await loadOwnerHuntPlan(db,"owner",{identityResolver,now});
  assert.equal(result.moreDue,false);
  assert.equal(result.plan.groups.length,1);
  assert.deepEqual(result.plan.groups[0].hunts.map(h=>h.huntId),["a","b"]);
  const manual=await loadOwnerHuntPlan(db,"owner",{identityResolver,now,manual:true});
  assert.deepEqual(manual.plan.groups[0].hunts.map(h=>h.huntId),["a","b","future"]);
  const bounded=await loadOwnerHuntPlan(db,"owner",{identityResolver,now,limit:1});
  assert.equal(bounded.moreDue,true);
  assert.equal(bounded.plan.groups[0].hunts.length,1);
  await store.setConsent({huntId:"a",ownerId:"owner",optedIn:false});
  assert.deepEqual((await loadOwnerHuntPlan(db,"owner",{identityResolver,now})).plan.groups[0].hunts.map(h=>h.huntId),["b"]);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").get().n,0);
 }finally{sqlite.close();}
});
