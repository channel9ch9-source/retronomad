import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {createEbayCallBudget,EBAY_BUDGET_SCHEMA} from "../backend/ebay-call-budget.js";
function fixture(){
 const sqlite=new DatabaseSync(":memory:");
 sqlite.exec(EBAY_BUDGET_SCHEMA);
 const db={prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...params){return {first:async()=>stmt.get(...params),run:async()=>stmt.run(...params)};}};}};
 let time=Date.parse("2026-12-06T23:59:00Z");
 return {sqlite,db,now:()=>new Date(time),advance:ms=>time+=ms};
}
test("atomic reservations cannot exceed either lane across concurrent requests",async()=>{
 const f=fixture();
 try{
  const budget=createEbayCallBudget(f.db,{interactiveLimit:3,monitorLimit:2,now:f.now});
  const reserved=await Promise.all(Array.from({length:12},()=>budget.reserve("interactive")));
  assert.equal(reserved.filter(Boolean).length,3);
  assert.equal(await budget.reserve("monitor"),true);
  assert.equal(await budget.reserve("monitor"),true);
  assert.equal(await budget.reserve("monitor"),false);
  assert.equal(await budget.reserve("unexpected"),false);
  assert.equal(f.sqlite.prepare("SELECT SUM(used) AS n FROM ebay_api_budget").get().n,5);
 }finally{f.sqlite.close();}
});
test("budget does not reset at midnight or within a rolling 24 hours",async()=>{
 const f=fixture();
 try{
  const budget=createEbayCallBudget(f.db,{interactiveLimit:1,monitorLimit:0,now:f.now});
  assert.equal(await budget.reserve("interactive"),true);
  f.advance(120000);assert.equal(await budget.reserve("interactive"),false);
  f.advance(24*3600000-120000);assert.equal(await budget.reserve("interactive"),false);
  f.advance(3600000);assert.equal(await budget.reserve("interactive"),true);
  assert.equal(await budget.reserve("monitor"),false);
  f.advance(8*86400000);assert.equal(await budget.prune(),true);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM ebay_api_budget").get().n,0);
 }finally{f.sqlite.close();}
});
test("invalid configuration and database failures fail closed",async()=>{
 assert.throws(()=>createEbayCallBudget({prepare(){}},{interactiveLimit:4000,monitorLimit:1}),/budget_limit_exceeded/);
 const budget=createEbayCallBudget({prepare(){throw Error("offline");}});
 assert.equal(await budget.reserve("interactive"),false);
 assert.equal(await budget.prune(),false);
});

test("the owner allowance is read-only, separate from monitoring, and expires in hourly buckets",async()=>{
 const f=fixture();
 try{
  const budget=createEbayCallBudget(f.db,{interactiveLimit:2,monitorLimit:1,now:f.now});
  assert.equal(await budget.reserve("monitor"),true);
  assert.deepEqual(await budget.snapshot("interactive"),{remaining:2,limit:2,fullAt:null});
  assert.equal(await budget.reserve("interactive"),true);
  assert.deepEqual(await budget.snapshot("interactive"),{remaining:1,limit:2,fullAt:"2026-12-08T00:00:00.000Z"});
  f.advance(120000);
  assert.equal(await budget.reserve("interactive"),true);
  assert.deepEqual(await budget.snapshot("interactive"),{remaining:0,limit:2,fullAt:"2026-12-08T01:00:00.000Z"});
  assert.equal(await budget.reserve("interactive"),false);
  f.advance(24*3600000);
  assert.deepEqual(await budget.snapshot("interactive"),{remaining:1,limit:2,fullAt:"2026-12-08T01:00:00.000Z"});
  f.advance(3600000);
  assert.deepEqual(await budget.snapshot("interactive"),{remaining:2,limit:2,fullAt:null});
  assert.equal(await budget.snapshot("invalid"),null);
  assert.equal(f.sqlite.prepare("SELECT SUM(used) AS n FROM ebay_api_budget").get().n,3);
 }finally{f.sqlite.close();}
});
test("an unreadable or corrupt counter never reports full capacity",async()=>{
 for(const row of [null,{}, {used:-1,latest:null},{used:10,latest:null},{used:1,latest:99999999},{used:0,latest:2}]){
  const db={prepare:()=>({bind:()=>({first:async()=>row})})};
  assert.equal(await createEbayCallBudget(db).snapshot("interactive"),null);
 }
 assert.equal(await createEbayCallBudget({prepare(){throw Error("private");}}).snapshot("interactive"),null);
});
