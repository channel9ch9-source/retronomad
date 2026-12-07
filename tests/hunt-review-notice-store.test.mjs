import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFile} from "node:fs/promises";
import {HUNT_REVIEW_SCHEMA,createReviewNoticeStore} from "../backend/hunt-review-notice-store.js";
const base=await readFile(new URL("../backend/migrations/0001_initial.sql",import.meta.url),"utf8");
function fixture(){
 const sqlite=new DatabaseSync(":memory:");sqlite.exec(base);sqlite.exec(HUNT_REVIEW_SCHEMA);
 const t="2026-12-06T20:00:00Z";
 sqlite.prepare("INSERT INTO users(id,email_norm,email_display,created_at) VALUES(?,?,?,?)").run("user-1","collector@example.com","collector@example.com",t);
 for(const id of ["hunt-1","hunt-2"]){
  sqlite.prepare("INSERT INTO saved_hunts(id,owner_id,label,target_json,status,alert_requested,created_at,client_updated_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").run(id,"user-1","Example","{}","ACTIVE",1,t,t,t);
 }
 let time=Date.parse(t);
 const db={prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...params){return {first:async()=>stmt.get(...params),run:async()=>stmt.run(...params)};}};}};
 const store=createReviewNoticeStore(db,{now:()=>new Date(time)});
 return {sqlite,store,t,advance:ms=>time+=ms,consent(id){sqlite.prepare("INSERT INTO hunt_review_consent(hunt_id,owner_id,hunt_revision,opted_in,changed_at) VALUES(?,?,?,?,?)").run(id,"user-1",t,1,t);}};
}
const claim=(f,id="hunt-1",noticeId="notice-1")=>f.store.claimSend({noticeId,huntId:id,ownerId:"user-1",huntRevision:f.t});
test("legacy opt-in alone cannot send; explicit consent and ownership are required",async()=>{
 const f=fixture();
 try{
  assert.equal(await f.store.loadConsent("hunt-1","user-1"),null);assert.equal(await claim(f),false);
  f.consent("hunt-1");assert.equal((await f.store.loadConsent("hunt-1","user-1")).reviewAlertOptIn,true);
  assert.equal(await f.store.loadConsent("hunt-1","wrong-user"),null);
  f.sqlite.exec("UPDATE saved_hunts SET client_updated_at='new-revision' WHERE id='hunt-1'");
  assert.equal(await f.store.loadConsent("hunt-1","user-1"),null);assert.equal(await claim(f),false);
 }finally{f.sqlite.close();}
});
test("claim deduplicates across hunts and respects pause and deletion",async()=>{
 const f=fixture();
 try{
  f.consent("hunt-1");f.consent("hunt-2");
  const reserved=await Promise.all([claim(f),claim(f,"hunt-2","notice-2"),claim(f)]);
  assert.equal(reserved.filter(Boolean).length,1);
  f.advance(86400001);assert.equal(await claim(f),false);assert.equal(await claim(f,"hunt-2","notice-3"),true);
  f.advance(86400001);f.sqlite.exec("UPDATE saved_hunts SET status='PAUSED' WHERE id='hunt-2'");
  assert.equal(await claim(f,"hunt-2","notice-4"),false);
  f.sqlite.exec("DELETE FROM saved_hunts WHERE id='hunt-1'");
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM hunt_review_consent WHERE hunt_id='hunt-1'").get().n,0);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").get().n,2);
  f.advance(8*86400000);assert.equal(await f.store.prune(),true);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").get().n,0);
 }finally{f.sqlite.close();}
});

test("explicit consent is revision-bound and owner-only; stale opt-out still works",async()=>{
 const f=fixture();
 try{
  assert.deepEqual(await f.store.getConsentState("hunt-1","user-1"),{huntId:"hunt-1",revision:f.t,optedIn:false});
  assert.equal(await f.store.getConsentState("hunt-1","other"),null);
  assert.equal(await f.store.setConsent({huntId:"hunt-1",ownerId:"other",revision:f.t,optedIn:true}),null);
  assert.equal(await f.store.setConsent({huntId:"hunt-1",ownerId:"user-1",revision:"stale",optedIn:true}),null);
  assert.equal((await f.store.setConsent({huntId:"hunt-1",ownerId:"user-1",revision:f.t,optedIn:true})).optedIn,true);
  assert.equal((await f.store.getConsentState("hunt-1","user-1")).optedIn,true);
  f.sqlite.exec("UPDATE saved_hunts SET client_updated_at='changed',status='PAUSED' WHERE id='hunt-1'");
  assert.equal((await f.store.getConsentState("hunt-1","user-1")).optedIn,false);
  assert.equal(await f.store.setConsent({huntId:"hunt-1",ownerId:"user-1",revision:"changed",optedIn:true}),null);
  assert.equal((await f.store.setConsent({huntId:"hunt-1",ownerId:"user-1",revision:f.t,optedIn:false})).optedIn,false);
  f.sqlite.exec("UPDATE saved_hunts SET status='ACTIVE' WHERE id='hunt-1'");
  assert.equal(await f.store.loadConsent("hunt-1","user-1"),null);
  assert.equal(await claim(f),false);
 }finally{f.sqlite.close();}
});

test("deleting a hunt cannot bypass the owner cooldown; deleting an account clears its ledger",async()=>{
 const f=fixture();
 try{
  f.consent("hunt-1");f.consent("hunt-2");
  assert.equal(await claim(f),true);
  f.sqlite.exec("DELETE FROM saved_hunts WHERE id='hunt-1'");
  assert.equal(await claim(f,"hunt-2","notice-2"),false);
  f.advance(86400001);
  assert.equal(await claim(f,"hunt-2","notice-2"),true);
  f.sqlite.exec("DELETE FROM saved_hunts WHERE owner_id='user-1'; DELETE FROM users WHERE id='user-1'");
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM hunt_review_dispatch").get().n,0);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM hunt_review_consent").get().n,0);
 }finally{f.sqlite.close();}
});
