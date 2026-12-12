import test from "node:test";
import assert from "node:assert/strict";
import {estimate} from "../scripts/collector-capacity.mjs";
test("search path includes the original call even when expansion repeats it",()=>{
 const one={activePct:100,searches:1,paidPct:0,extraPages:0,manual:0};
 assert.equal(estimate(1,{...one,expandedPct:0}).total,1);
 assert.equal(estimate(1,{...one,expandedPct:100,manual:1}).total,10);
 assert.equal(estimate(1,{...one,expandedPct:100,manual:1,extraPages:4}).total,14);
});
test("model keeps monitor and search lanes separate and includes boundary rounds",()=>{
 const r=estimate(1000);
 assert.deepEqual([r.dailyUsers,r.paid,r.groups,r.interactive,r.monitor,r.total],[150,50,80,1125,2400,3525]);
 assert.equal(r.searchFits,true);assert.equal(r.monitorFits,false);
 assert.equal(r.monitorWindow,2500);assert.equal(estimate(1000,{checks:1}).monitorWindow,200);
 assert.equal(estimate(1000,{hunts:0}).monitor,0);
 assert.equal(estimate(1000,{uniquePct:0}).groups,1);
 assert.equal(estimate(1000,{uniquePct:100}).groups,100);
});
test("separate gross revenue, assumed costs and break-even at a fixed audience",()=>{
 const r=estimate(1000);
 assert.equal(r.gross,199.5);assert.equal(r.breakEvenPaid,27);
 assert.equal(r.balance.toFixed(2),"85.51");
 assert.equal(estimate(100,{price:0}).breakEvenPaid,null);
 for(const p of [{paidPct:101},{manual:NaN},{fixed:-1},{checks:5},{hunts:1.5},{extraPages:6},{typo:1}])assert.throws(()=>estimate(100,p));
});
