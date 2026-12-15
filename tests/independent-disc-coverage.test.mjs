import test from "node:test";
import assert from "node:assert/strict";
import {discCoverage} from "../scripts/independent-disc-coverage.mjs";

const game={id:"ps2:a",platform:"PS2",title:"Night Circuit 2",aliases:["Race Day"]};
const other={...game,id:"ps2:b",title:"Sky Rally",aliases:[]};
const row={name:"Night Circuit 2 (Europe) (En,Fr)",region:"Europe",serial:"SLES-12345"};
const audit=(rows,games=[game,other])=>discCoverage("PS2",rows,{games});

test("aggregate coverage does not treat multiple discs as separate games or disclose records",()=>{
 const report=discCoverage("Dreamcast",[1,2].map(n=>({...row,serial:"MK-12345-50",
  name:row.name+" (Disc "+n+")"})),{games:[{...game,platform:"Dreamcast",id:"dreamcast:a"}]});
 assert.equal(report.multipleDiscLabels,1);
 assert.equal(report.distinctGames,1);
 assert.equal(report.consistentSerialGroups,1);
 assert.equal(report.approvedRows,0);
 assert.doesNotMatch(JSON.stringify(report),/Night Circuit|MK-12345|dreamcast:a/);
});

test("competing, unknown, demo and foreign rows block their entire serial group",()=>{
 for(const patch of [{name:"Unknown (Europe)"},{name:"Sky Rally (Europe)"},{name:row.name+" (Demo)"},
  {name:"Night Circuit 2 (USA)",region:"USA"},{name:row.name+" (Bonus)"},{serial:"sles-12345"}]){
  const report=audit([row,{...row,...patch}]);
  assert.equal(report.withheldSerialGroups,1);
  assert.equal(report.distinctGames,0);
 }
});

test("do not guess serial suffixes, edition qualifiers, names or numeral collisions",()=>{
 assert.equal(audit([row,row,{...row,serial:"SCES-12345"}]).distinctGames,1);
 assert.equal(audit([row],[game,{...other,title:"Night Circuit II"}]).distinctGames,0);
 for(const patch of [{name:"Race Day (Europe)"},{name:row.name+" (Platinum)"},{serial:"SLES-12345/P"},
  {serial:"SLES-123456"},{serial:null},{name:"Night Circuit 2 (Europe) (Special Edition)"}]){
  assert.equal(audit([{...row,...patch}]).distinctGames,0);
 }
});
