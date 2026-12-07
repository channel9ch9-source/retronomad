import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFile} from "node:fs/promises";
import {HUNT_SCHEDULE_SCHEMA,createHuntScheduleStore} from "../backend/hunt-review-schedule-store.js";
import {createReviewNoticeStore} from "../backend/hunt-review-notice-store.js";
const migrations=await Promise.all(["0001_initial.sql","0091_hunt_review_consent.sql","0092_hunt_review_schedule.sql"].map(p=>readFile(new URL("../backend/migrations/"+p,import.meta.url),"utf8")));
const stamp="2026-12-07T20:00:00.000Z";
async function fixture(){
 const sqlite=new DatabaseSync(":memory:");sqlite.exec(migrations.join("\n"));
 const db={prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...args){return {first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>stmt.run(...args)};}};}};
 let time=Date.parse(stamp),seq=0;const now=()=>new Date(time);
 const store=createHuntScheduleStore(db,{now,newLeaseId:()=>"lease-"+(++seq)});
 const consent=createReviewNoticeStore(db,{now});
 for(const owner of ["owner","other"])sqlite.prepare("INSERT INTO users(id,email_norm,email_display,created_at) VALUES(?,?,?,?)").run(owner,owner+"@example.com",owner+"@example.com",stamp);
 for(const [id,owner,opted] of [["a","owner",true],["b","owner",true],["legacy","owner",false],["paused","owner",true],["stale","owner",true],["deleted","owner",true],["other-hunt","other",true]]){
  sqlite.prepare("INSERT INTO saved_hunts(id,owner_id,label,target_json,status,alert_requested,created_at,client_updated_at,updated_at,next_check_at) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id,owner,"Fixture","{}","ACTIVE",1,stamp,stamp,stamp,"2099-01-01T00:00:00.000Z");
  if(opted)await consent.setConsent({huntId:id,ownerId:owner,revision:stamp,optedIn:true});
 }
 sqlite.exec("UPDATE saved_hunts SET status='PAUSED' WHERE id='paused'; UPDATE saved_hunts SET client_updated_at='changed' WHERE id='stale'; UPDATE saved_hunts SET deleted_at='deleted' WHERE id='deleted';");
 return {sqlite,store,consent,advance:ms=>time+=ms};
}
test("schedule migration is first-party and ignores legacy timestamps; simultaneous claims cannot lease the same hunt",async()=>{
 assert.equal(migrations[2].slice(migrations[2].indexOf("CREATE TABLE")).trim(),HUNT_SCHEDULE_SCHEMA.trim());
 const f=await fixture();
 try{
  const batches=await Promise.all([f.store.claimDue("owner"),f.store.claimDue("owner")]);
  assert.deepEqual(batches.flatMap(x=>x.hunts.map(h=>h.huntId)).sort(),["a","b"]);
  assert.equal(batches.filter(x=>x.hunts.length===0).length,1);
  assert.deepEqual((await f.store.claimDue("other")).hunts.map(h=>h.huntId),["other-hunt"]);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM monitor_runs").get().n,0);
 }finally{f.sqlite.close();}
});
test("completion advances independent due time, expired leases recover, stale completion cannot overwrite new lease",async()=>{
 const f=await fixture();
 try{
  const first=await f.store.claimDue("owner",{limit:1});
  assert.equal(first.hunts[0].huntId,"a");
  const args={ownerId:"owner",huntId:"a",revision:stamp,leaseId:first.leaseId};
  assert.equal(await f.store.complete({...args,leaseId:"wrong"}),false);
  assert.equal(await f.store.complete(args),true);
  const second=await f.store.claimDue("owner",{limit:1});assert.equal(second.hunts[0].huntId,"b");
  f.advance(5*60000+1);
  const recovered=await f.store.claimDue("owner");assert.deepEqual(recovered.hunts.map(h=>h.huntId),["b"]);
  assert.equal(await f.store.complete({ownerId:"owner",huntId:"b",revision:stamp,leaseId:second.leaseId}),false);
  assert.equal(await f.store.complete({ownerId:"owner",huntId:"b",revision:stamp,leaseId:recovered.leaseId}),true);
  f.advance(55*60000);
  assert.deepEqual((await f.store.claimDue("owner")).hunts.map(h=>h.huntId),["a"]);
 }finally{f.sqlite.close();}
});
test("withdrawal, edited revision, pause and deletion prevent stale completion",async()=>{
 const f=await fixture();
 try{
  const first=await f.store.claimDue("owner");
  const args=id=>({ownerId:"owner",huntId:id,revision:stamp,leaseId:first.leaseId});
  await f.consent.setConsent({huntId:"a",ownerId:"owner",optedIn:false});
  assert.equal(await f.store.complete(args("a")),false);
  f.sqlite.exec("UPDATE saved_hunts SET client_updated_at='new' WHERE id='b'");
  assert.equal(await f.store.complete(args("b")),false);
  await f.consent.setConsent({huntId:"b",ownerId:"owner",revision:"new",optedIn:true});
  const next=await f.store.claimDue("owner");assert.deepEqual(next.hunts,[{huntId:"b",revision:"new"}]);
  f.sqlite.exec("DELETE FROM saved_hunts WHERE id='b'");
  assert.equal(await f.store.complete({ownerId:"owner",huntId:"b",revision:"new",leaseId:next.leaseId}),false);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE hunt_id='b'").get().n,0);
 }finally{f.sqlite.close();}
});

test("lease-bound target reads reject foreign owners, wrong leases, expiry and consent re-opt-in",async()=>{
 const f=await fixture();
 try{
  const first=await f.store.claimDue("owner");
  const args={ownerId:"owner",huntId:"a",revision:stamp,leaseId:first.leaseId};
  assert.deepEqual(await f.store.loadClaimedHunt(args),{id:"a",target:{},status:"ACTIVE",alertRequested:true,nextCheckAt:null});
  assert.equal(await f.store.loadClaimedHunt({...args,ownerId:"other"}),null);
  assert.equal(await f.store.loadClaimedHunt({...args,leaseId:"wrong"}),null);
  await f.consent.setConsent({huntId:"a",ownerId:"owner",optedIn:false});
  assert.equal(await f.store.loadClaimedHunt(args),null);
  await f.consent.setConsent({huntId:"a",ownerId:"owner",revision:stamp,optedIn:true});
  assert.equal(await f.store.loadClaimedHunt(args),null);
  assert.equal(await f.store.complete(args),false);
  const next=await f.store.claimDue("owner");
  assert.deepEqual(next.hunts,[{huntId:"a",revision:stamp}]);
  const current={...args,leaseId:next.leaseId};
  assert.ok(await f.store.loadClaimedHunt(current));
  f.sqlite.exec("UPDATE saved_hunts SET status='PAUSED' WHERE id='a'");
  assert.equal(await f.store.loadClaimedHunt(current),null);
  f.advance(5*60000+1);
  assert.equal(await f.store.loadClaimedHunt({...args,huntId:"b"}),null);
  f.sqlite.exec("DELETE FROM users WHERE id='owner'");
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM hunt_review_schedule WHERE owner_id='owner'").get().n,0);
 }finally{f.sqlite.close();}
});

test("unchanged consent saves preserve leases and completed due times; deletion invalidates",async()=>{
 const f=await fixture();
 try{
  const first=await f.store.claimDue("owner");
  const args={ownerId:"owner",huntId:"a",revision:stamp,leaseId:first.leaseId};
  await f.consent.setConsent({huntId:"a",ownerId:"owner",revision:stamp,optedIn:true});
  assert.ok(await f.store.loadClaimedHunt(args));
  assert.equal(await f.store.complete(args),true);
  await f.consent.setConsent({huntId:"a",ownerId:"owner",revision:stamp,optedIn:true});
  assert.equal((await f.store.claimDue("owner")).hunts.length,0);
  f.sqlite.exec("DELETE FROM hunt_review_consent WHERE hunt_id='b'");
  await f.consent.setConsent({huntId:"b",ownerId:"owner",revision:stamp,optedIn:true});
  assert.equal(await f.store.loadClaimedHunt({...args,huntId:"b"}),null);
  assert.deepEqual((await f.store.claimDue("owner")).hunts,[{huntId:"b",revision:stamp}]);
 }finally{f.sqlite.close();}
});
