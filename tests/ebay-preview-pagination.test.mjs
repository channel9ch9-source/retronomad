import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const source=await readFile(new URL("../marketplace-ebay-preview.js",import.meta.url),"utf8");
function harness(responses,{owner=false,requested=true,denied=false,ownerHeaders={},capabilities=[],Worker,urls=URL}={}){
 const nodes=new Map();
 class Node {
  constructor(tag="div"){this.tag=tag;this.children=[];this.events={};this.style={};this.textContent="";this.options=[{}, {}, {}];this.selectedIndex=0;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  addEventListener(name,fn){this.events[name]=fn;}
  contains(n){return this===n||this.children.some(c=>c.contains(n));}
  showModal(){this.open=true;}
  close(){this.open=false;this.events.close();}
  setAttribute(){}
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};
 const doc={getElementById:get,createElement:t=>new Node(t),addEventListener(){}};
 const calls=[],requests=[];let time=1000;
 const window={APP_CONFIG:owner?{accountSyncEnabled:true}:{ebayPreviewEnabled:true,ebayPreviewFixture:true},location:owner?new URL("https://grailraven.com/search"+(requested?"?privatePreview=1":"")):new URL("http://127.0.0.1:8789/search"),addEventListener(){}};
 const context={Worker,window,document:doc,URL:urls,URLSearchParams,AbortController,AbortSignal,Date:class extends Date{static now(){return time;}},setTimeout:()=>1,clearTimeout(){},fetch:async (url,init)=>{calls.push(url);requests.push({url,init});if(url.endsWith("/capability"))return new Response(null,{status:capabilities.shift()??(denied?404:204),headers:ownerHeaders});assert.ok(responses.length);const response=responses.shift();return response instanceof Response?response:Response.json(response);}};
 vm.runInNewContext(source,context);
 function all(n){return [n,...n.children.flatMap(all)];}
 const button=text=>all(get("liveResults")).find(n=>n.tag==="button"&&n.textContent===text);
 const titles=()=>all(get("liveResults")).filter(n=>n.tag==="h3").map(n=>n.textContent);
 return {api:window.GrailRavenEbayPreview,window,get,calls,requests,button,titles,all,advance:ms=>time+=ms};
}
const target={catalogueId:"ps1:synthetic",game:"Test game",platform:"PS1"};
const row=(itemId,title,tier,rank)=>({itemId,title,tier,rank,evidence:[],cautions:[],itemPrice:10});
test("preview loads more only on click, deduplicates and ranks across pages",async()=>{
 const a=row("v1|123456789001|0","Review first","NEEDS_REVIEW",100);
 const b=row("v1|123456789002|0","Likely later","LIKELY_MATCH",10);
 const c=row("v1|123456789003|0","Excluded","EXCLUDED",0);
 const h=harness([{candidates:[a],nextOffset:20},{candidates:[a,b,c],nextOffset:null}]);
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 assert.equal(h.calls.length,1);assert.deepEqual(h.titles(),["Review first"]);
 const button=h.button("Check more eBay listings");assert.ok(button);
 await button.events.click();
 assert.equal(h.calls.length,2);assert.match(h.calls[1],/offset=20/);
 assert.deepEqual(h.titles(),["Likely later","Review first"]);assert.equal(h.button("Check more eBay listings"),undefined);
});
test("expired search cannot request further pages even if browser timers were suspended",async()=>{
 const h=harness([{candidates:[row("v1|123456789001|0","First","LIKELY_MATCH",10)],nextOffset:20}]);
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 const button=h.button("Check more eBay listings");h.advance(300001);
 await button.events.click();
 assert.equal(h.calls.length,1);assert.equal(h.get("resultsHeading").textContent,"Results expired");assert.deepEqual(h.titles(),[]);
});

test("compact result cards keep matching evidence collapsed until inspection",async()=>{
 const entry={...row("v1|123456789001|0","Example","LIKELY_MATCH",10),evidence:["Title supports game"],cautions:["Not independently verified"]};
 const h=harness([{candidates:[entry],nextOffset:null},{candidate:{...entry,description:"Synthetic details",gallery:[]}}]);
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 const details=()=>h.all(h.get("liveResults")).find(n=>n.tag==="details");
 assert.equal(details().open,false);
 assert.ok(h.all(details()).some(n=>n.textContent==="Not independently verified"));
 assert.equal(h.calls.length,1);
 await h.button("Inspect listing details").events.click();
 assert.equal(details().open,true);
 assert.ok(h.all(h.get("liveResults")).some(n=>n.textContent==="Synthetic details"));
 assert.equal(h.calls.length,2);
});

test("hosted preview is opt-in and only sends POST after server capability confirms owner",async()=>{
 for(const options of [{owner:true,requested:false},{owner:true,denied:true}]){
  const h=harness([],options);await h.api.init();assert.equal(h.api.enabled(),false);
  await h.api.run(target,h.get("searchStatus"));
  assert.equal(h.calls.length,options.requested===false?0:1);
 }
 const entry=row("v1|123456789001|0","First","LIKELY_MATCH",10);
 const h=harness([{candidates:[entry],nextOffset:20},{candidates:[],nextOffset:null},{candidate:entry}],{owner:true});
 await h.api.init();assert.equal(h.api.enabled(),true);assert.equal(h.calls.length,1);
 await h.api.run(target,h.get("searchStatus"));
 await h.button("Check more eBay listings").events.click();
 await h.button("Inspect listing details").events.click();
 assert.deepEqual(h.calls,["/api/private/ebay/capability","/api/private/ebay/search","/api/private/ebay/search","/api/private/ebay/item"]);
 for(const {url,init} of h.requests){assert.equal(init.method,"POST");assert.equal(init.credentials,"same-origin");assert.equal(init.cache,"no-store");assert.ok(!url.includes("?"));}
 assert.equal(JSON.parse(h.requests[2].init.body).offset,"20");
 assert.equal(JSON.parse(h.requests[3].init.body).itemId,entry.itemId);
});

test("failed expansion preserves unexpired prior results and explains private quota exhaustion",async()=>{
 const entry=row("v1|123456789001|0","Existing copy","LIKELY_MATCH",10);
 const h=harness([{candidates:[entry],nextOffset:50},Response.json({error:"search_budget_exhausted"},{status:429})],{owner:true});
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 assert.ok(h.button("Find more listings"));
 await h.api.run(target,h.get("searchStatus"),{expanded:true});
 assert.deepEqual(h.titles(),["Existing copy"]);
 assert.match(h.get("searchStatus").textContent,/previous results are still available/);
 h.advance(300001);
 await h.button("Check more eBay listings").events.click();
 assert.equal(h.get("resultsHeading").textContent,"Results expired");
 assert.equal(h.calls.length,3);
});

test("private access denial clears results during expansion, pagination and inspection",async()=>{
 const entry=row("v1|123456789001|0","Owner only","LIKELY_MATCH",10);
 for(const [action,status] of [["expand",404],["more",401],["inspect",404],["expand",403]]){
  const h=harness([{candidates:[entry],nextOffset:50},Response.json({error:"not_found"},{status})],{owner:true});
  await h.api.init();await h.api.run(target,h.get("searchStatus"));
  if(action==="expand")await h.api.run(target,h.get("searchStatus"),{expanded:true});
  else await h.button(action==="more"?"Check more eBay listings":"Inspect listing details").events.click();
  assert.deepEqual(h.titles(),[]);
  assert.match(h.get("searchStatus").textContent,/Sign in/);
  h.get("sortResults").events.change();
  assert.deepEqual(h.titles(),[]);
 }
});

test("an unavailable single listing leaves the rest of the private results visible",async()=>{
 const a=row("v1|123456789001|0","Gone","LIKELY_MATCH",10);
 const b=row("v1|123456789002|0","Remaining","LIKELY_MATCH",10);
 const h=harness([{candidates:[a,b]},Response.json({error:"listing_unavailable"},{status:404})],{owner:true});
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 await h.button("Inspect listing details").events.click();
 assert.deepEqual(h.titles(),["Remaining"]);
});

test("private preview initialization preserves a restored hunt ceiling, including £100",async()=>{
 for(const [id,initial,expected] of [["hunt","£100","£100"],["hunt","£43","£43"],[null,"£100","£100"],[null,"£45","£45"]]){
  const h=harness([],{owner:true});
  h.get("maxPrice").value=initial;h.window.currentHuntId=id;
  await h.api.init();
  assert.equal(h.get("maxPrice").value,expected);
 }
});

test("query coverage is a collapsed owner-only snapshot with no new requests",async()=>{
 for(const partial of [false,true]){
  const onlyHere=partial?null:{likely:1,review:2,excluded:0};
  const discovery={planned:2,completed:partial?1:2,partial,stopReason:partial?"BUDGET":null,firstQueryUnique:4,additionalUnique:0,duplicates:partial?0:1,
   quality:{details:{attempted:0,retrieved:0,upgraded:0,removedUnavailable:0},after:{blockers:{}},queries:partial?[{returned:4,onlyHere}]:[{returned:4,onlyHere},{returned:1,onlyHere:{likely:0,review:0,excluded:0}}]}};
  const h=harness([{candidates:[],discovery}],{owner:true});
  await h.api.init();await h.api.run(target,h.get("searchStatus"),{expanded:true});
  const panel=h.all(h.get("liveResults")).find(n=>n.tag==="details");
  assert.ok(panel&&!panel.open);
  const content=h.all(panel).map(n=>n.textContent).join(" ");
  assert.match(content,/4 returned/);
  if(partial){assert.match(content,/Overlap cannot be compared/);assert.doesNotMatch(content,/Only here/);}
  else assert.match(content,/1 likely, 2 need review, 0 excluded/);
  assert.equal(h.calls.length,2);
 }
});

test("private preview shows remaining reservations and UTC refill after owner authorisation only",async()=>{
 const ownerHeaders={"x-grailraven-search-limit":"30","x-grailraven-search-remaining":"1","x-grailraven-search-full-at":"2026-12-12T20:00:00.000Z","x-grailraven-psxpal":"on"};
 const h=harness([
  Response.json({candidates:[]},{headers:{...ownerHeaders,"x-grailraven-search-remaining":"0"}}),
  Response.json({error:"not_found"},{status:404})
 ],{owner:true,ownerHeaders});
 await h.api.init();
 const info=h.get("privateSearchAllowance");
 assert.equal(h.calls.length,1);assert.equal(info.hidden,false);
 assert.match(info.textContent,/1 of 30/);assert.match(info.textContent,/12 Dec.*20:00 UTC/);assert.match(info.textContent,/pilot on/);
 await h.api.run(target,h.get("searchStatus"));
 assert.match(info.textContent,/0 of 30/);
 await h.api.run(target,h.get("searchStatus"));
 assert.equal(info.textContent,"");assert.equal(info.hidden,true);
 const denied=harness([],{owner:true,denied:true,ownerHeaders});
 await denied.api.init();
 assert.equal(denied.get("privateSearchAllowance").textContent,"");
});

test("failed private check explains sign-in and retries without spending a search",async()=>{
 const ownerHeaders={"x-grailraven-search-limit":"30","x-grailraven-search-remaining":"30","x-grailraven-psxpal":"on"};
 const h=harness([],{owner:true,capabilities:[404,204],ownerHeaders});
 h.window.RetroNomadAccount={me:async()=>({authenticated:false})};
 await h.api.init();
 const notice=h.get("privateSearchAccess");
 assert.equal(notice.hidden,false);
 assert.match(notice.children[0].textContent,/signed out/);
 assert.equal(notice.children[1].href,"/account?privatePreview=1");
 assert.equal(h.api.enabled(),false);
 await notice.children[2].events.click();
 assert.equal(h.api.enabled(),true);
 assert.equal(notice.hidden,true);
 assert.match(h.get("privateSearchAllowance").textContent,/30 of 30/);
 assert.deepEqual(h.calls,Array(2).fill("/api/private/ebay/capability"));
});

test("a signed-in account cannot override a failed owner check",async()=>{
 const h=harness([],{owner:true,denied:true});
 h.window.RetroNomadAccount={me:async()=>({authenticated:true})};
 await h.api.init();
 const notice=h.get("privateSearchAccess");
 assert.match(notice.children[0].textContent,/signed in, but/);
 await notice.children[2].events.click();
 await h.api.run(target,h.get("searchStatus"));
 assert.equal(h.api.enabled(),false);
 assert.deepEqual(h.calls,Array(2).fill("/api/private/ebay/capability"));
});
test("review cards surface an actionable caution outside the disclosure",async()=>{
 const a=row("v1|123456789001|0","Review","NEEDS_REVIEW",100);
 a.cautions=["Physical copy and seller claims are not independently verified.","Edition remains unclear."];
 const h=harness([{candidates:[a],nextOffset:null}]);
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 const visible=n=>n.tag==="details"?[]:[n.textContent,...n.children.flatMap(visible)];
 assert.ok(visible(h.get("liveResults")).includes("Why review? Edition remains unclear."));
});

test("opening an automatically checked card uses no request and refresh still replaces it",async()=>{
 const entry={...row("v1|123456789001|0","Checked copy","NEEDS_REVIEW",10),autoInspected:true,description:"First snapshot",gallery:[]};
 const fresh={...row(entry.itemId,"Updated copy","LIKELY_MATCH",15),description:"Second snapshot",gallery:[]};
 const h=harness([{candidates:[entry],discovery:{completed:1,planned:1}},{candidate:fresh}],{owner:true});
 const lines=()=>h.all(h.get("liveResults")).map(n=>n.textContent);
 await h.api.init();await h.api.run(target,h.get("searchStatus"),{expanded:true});
 assert.ok(!lines().includes(entry.description));
 await h.button("Show checked details").events.click();
 assert.ok(lines().includes(entry.description));
 await h.button("Hide checked details").events.click();
 assert.ok(!lines().includes(entry.description));
 await h.button("Show checked details").events.click();
 assert.equal(h.calls.length,2);
 await h.button("Refresh listing details").events.click();
 assert.equal(h.calls.length,3);
 assert.equal(h.calls[2],"/api/private/ebay/item");
 assert.ok(lines().includes(fresh.description));
 assert.ok(!lines().includes(entry.description));
 assert.deepEqual(h.titles(),[fresh.title]);
});

test("automatic detail display cannot extend or bypass the original expiry",async()=>{
 const entry={...row("v1|123456789001|0","Checked copy","NEEDS_REVIEW",10),autoInspected:true,description:"First snapshot"};
 const h=harness([{candidates:[entry, {...entry,itemId:"v1|123456789002|0"}]}],{owner:true});
 await h.api.init();await h.api.run(target,h.get("searchStatus"),{expanded:true});
 h.advance(299900);
 await h.button("Show checked details").events.click();
 h.advance(101);
 await h.button("Show checked details").events.click();
 assert.deepEqual(h.titles(),[]);
 assert.equal(h.calls.length,2);
});

test("compare follows the selected ID across sorting and uses only current visible evidence",async()=>{
 const a={...row("v1|123456789001|0","Original A","LIKELY_MATCH",10),itemPrice:23,postageEstimate:3,edition:"Original / not flagged"};
 const b={...row("v1|123456789002|0","Original B","NEEDS_REVIEW",8),cautions:["Check region"],postageEstimate:null};
 const hidden=row("v1|123456789003|0","Excluded copy","EXCLUDED",0);
 const h=harness([{candidates:[a,b,hidden]},{candidate:{...b,title:"Fresh B",itemPrice:9}}]);
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 const nodes=()=>h.all(h.get("liveResults"));
 const panel=()=>nodes().find(n=>n.tag==="dialog");
 const values=()=>h.all(panel()).map(n=>n.textContent);
 assert.equal(nodes().filter(n=>n.textContent==="Select to compare").length,2);
 await h.button("Select to compare").events.click();
 h.get("sortResults").selectedIndex=1;h.get("sortResults").events.change();
 assert.deepEqual(h.titles(),["Original B","Original A"]);
 await h.button("Compare with selected").events.click();
 assert.equal(panel().open,true);
 assert.deepEqual(values().filter(v=>v.startsWith("Original")),["Original A","Original B"]);
 for(const label of ["£23.00","£3.00","Unavailable","Edition unconfirmed","Check region"])assert.ok(values().includes(label));
 assert.ok(!values().includes("Excluded copy"));
 assert.equal(h.calls.length,1);
 await h.button("Close").events.click();
 assert.equal(panel().children.length,0);
 await h.button("Inspect listing details").events.click();
 await h.button("Compare with selected").events.click();
 assert.ok(values().includes("Fresh B")&&values().includes("£9.00")&&!values().includes("Original B"));
 await h.button("Close").events.click();
 await h.button("Clear selection").events.click();
 assert.equal(h.button("Compare with selected"),undefined);
 assert.equal(h.calls.length,2);
});

test("comparison drops an unavailable selection and cannot outlive search expiry",async()=>{
 const rows=[1,2,3].map(n=>row("v1|12345678900"+n+"|0","Copy "+n,"LIKELY_MATCH",10));
 const h=harness([{candidates:rows},Response.json({error:"listing_unavailable"},{status:404})]);
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 await h.button("Select to compare").events.click();
 await h.button("Inspect listing details").events.click();
 assert.deepEqual(h.titles(),["Copy 2","Copy 3"]);
 assert.equal(h.button("Compare with selected"),undefined);
 await h.button("Select to compare").events.click();
 h.advance(300001);
 await h.button("Compare with selected").events.click();
 assert.deepEqual(h.titles(),[]);
 assert.equal(h.calls.length,2);
});

test("current result filters preserve comparison, counts and expiry without another lookup",async()=>{
 const a=row("v1|123456789001|0","First","LIKELY_MATCH",10);
 const b={...row("v1|123456789002|0","Second","NEEDS_REVIEW",5),autoInspected:true};
 const c=row("v1|123456789003|0","Hidden","EXCLUDED",0);
 const h=harness([{candidates:[a,b,c]}]);
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 const click=label=>h.button(label).events.click();
 await click("Likely matches (1)");
 assert.deepEqual(h.titles(),["First"]);
 await click("Select to compare");
 await click("Needs review (1)");
 assert.deepEqual(h.titles(),["Second"]);
 await click("Compare with selected");
 assert.ok(h.all(h.get("liveResults")).find(n=>n.tag==="dialog").open);
 await click("Close");await click("Remove selection");
 await click("Details checked (1)");
 assert.deepEqual(h.titles(),["Second"]);
 await click("All copies (2)");
 assert.deepEqual(h.titles(),["First","Second"]);
 h.advance(300001);await click("Needs review (1)");
 assert.deepEqual(h.titles(),[]);
 assert.equal(h.calls.length,1);
});

test("a detail upgrade moves a copy out of the review filter without losing it",async()=>{
 const a=row("v1|123456789001|0","Review copy","NEEDS_REVIEW",10);
 const h=harness([{candidates:[a]},{candidate:{...a,tier:"LIKELY_MATCH"}}]);
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 await h.button("Needs review (1)").events.click();
 await h.button("Inspect listing details").events.click();
 assert.deepEqual(h.titles(),[]);
 await h.button("Details checked (1)").events.click();
 assert.deepEqual(h.titles(),["Review copy"]);
 assert.ok(h.button("Likely matches (1)"));
 assert.equal(h.calls.length,2);
});

test("a 503 after a reservation preserves owner access and reports an incomplete search without retrying",async()=>{
 const headers={"x-grailraven-search-remaining":"11","x-grailraven-search-limit":"30","x-grailraven-psxpal":"on"};
 const h=harness([Response.json({error:"marketplace_temporarily_unavailable"},{status:503,headers})],{owner:true});
 await h.api.init();
 await h.api.run(target,h.get("searchStatus"));
 assert.deepEqual(h.calls,["/api/private/ebay/capability","/api/private/ebay/search"]);
 assert.equal(h.api.enabled(),true);
 assert.match(h.get("privateSearchAllowance").textContent,/11 of 30/);
 assert.match(h.get("searchStatus").textContent,/temporarily unavailable \(503\).*allowance/);
 assert.doesNotMatch(h.get("searchStatus").textContent,/sign in|limit reached/i);
 assert.equal(h.get("resultsHeading").textContent,"eBay search unavailable");
 assert.deepEqual(h.titles(),[]);
});

test("owner failure messages distinguish a provider limit from local exhaustion and discard arbitrary text",async()=>{
 for(const [stage,message] of [["PROVIDER_LIMIT",/marketplace rate limit/],["PROCESSING",/could not process/],["TIMEOUT",/timed out/],["PRIVATE_VALUE",/temporarily unavailable/]]){
  const h=harness([Response.json({error:"PRIVATE_VALUE"},{status:503,headers:{"x-grailraven-search-failure":stage}})],{owner:true});
  await h.api.init();await h.api.run(target,h.get("searchStatus"));
  const text=h.get("searchStatus").textContent;
  assert.match(text,message);
  assert.doesNotMatch(text,/PRIVATE_VALUE|Private testing limit|sign in/i);
  assert.equal(h.calls.length,2);
 }
});

test("owner continues expanded results only on click, preserving detail checks and removed listings",async()=>{
 const first={...row("v1|123456789001|0","Fresh detail","NEEDS_REVIEW",10),autoInspected:true};
 const gone=row("v1|123456789002|0","Removed","LIKELY_MATCH",50);
 const later=row("v1|123456789003|0","Later","LIKELY_MATCH",20);
 const discovery={planned:2,completed:2,firstQueryUnique:2,additionalUnique:0,duplicates:0,pagesWithMore:1};
 const h=harness([{candidates:[first],discovery,nextOffset:50,unavailableIds:[gone.itemId]},
  {candidates:[{...first,title:"Older summary"},gone,later],nextOffset:null}],{owner:true});
 await h.api.init();
 await h.api.run(target,h.get("searchStatus"),{expanded:true});
 assert.equal(h.calls.length,2);
 await h.button("Check more eBay listings").events.click();
 assert.equal(h.calls.length,3);
 const params=JSON.parse(h.requests[2].init.body);
 assert.equal(params.offset,"50");
 assert.equal(params.discovery,undefined);
 assert.deepEqual(h.titles(),["Later","Fresh detail"]);
 assert.equal(h.button("Check more eBay listings"),undefined);
 assert.ok(h.all(h.get("liveResults")).some(node=>node.textContent.includes("Additional original-search pages checked: 1")));
});

test("edition review narrows current results for free and clears after a fresh exclusion",async()=>{
 const a={...row("v1|123456789001|0","Check me","NEEDS_REVIEW",5),editionOnlyReview:true};
 const b=row("v1|123456789002|0","Multiple issues","NEEDS_REVIEW",8);
 const c=row("v1|123456789003|0","Likely","LIKELY_MATCH",20);
 a.itemPrice=8;b.itemPrice=5;c.itemPrice=20;
 const h=harness([{candidates:[a,b,c]},{candidate:{...a,tier:"EXCLUDED"}}],{owner:true});
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 const count=h.calls.length;
 assert.deepEqual(h.titles(),["Likely","Check me","Multiple issues"]);
 assert.ok(h.all(h.get("liveResults")).some(n=>n.textContent.includes("Check the cover and disc")));
 h.get("sortResults").selectedIndex=1;h.get("sortResults").events.change();
 assert.deepEqual(h.titles(),["Multiple issues","Check me","Likely"]);
 h.get("sortResults").selectedIndex=0;h.get("sortResults").events.change();
 assert.ok(h.button("Needs review (2)"));assert.ok(h.button("Likely matches (1)"));
 await h.button("Check edition (1)").events.click();
 assert.deepEqual(h.titles(),["Check me"]);
 assert.equal(h.calls.length,count);
 await h.button("Inspect listing details").events.click();
 assert.deepEqual(h.titles(),["Likely","Multiple issues"]);
 assert.equal(h.button("Check edition (1)"),undefined);
});

function sampleControls(h){
 const nodes=()=>h.all(h.get("liveResults"));
 return {
  fields:nodes().filter(n=>n.tag==="input"&&n.placeholder==="Item numbers only"),
  compare:h.button("Compare this sample"),
  text:()=>nodes().map(n=>n.textContent).join(" ")
 };
}
test("manual comparison uses the full owner snapshot, including hidden exclusions, without sending or retaining sample input",async()=>{
 const results=["LIKELY_MATCH","NEEDS_REVIEW","EXCLUDED","LIKELY_MATCH","NEEDS_REVIEW"].map((tier,i)=>
  row("v1|12345678900"+i+"|0","Copy "+i,tier,10));
 results[1].editionOnlyReview=true;
 results[2].cautions=["Multi-game bundles are excluded.","Multi-game series set is excluded by the target.","Wrong platform.","PRIVATE_TEXT"];
 const h=harness([{candidates:results}],{owner:true});
 await h.api.init();await h.api.run({...target,englishRequired:true},h.get("searchStatus"));
 await h.button("Likely matches (2)").events.click();
 const {fields,compare,text}=sampleControls(h);
 fields[0].value="123456789000 123456789001,123456789002 123456789099";
 fields[1].value="123456789003";
 fields[2].value="123456789004";
 compare.events.click();
 assert.match(text(),/English packaging only on/);
 assert.match(text(),/Filters differ/);
 assert.match(text(),/Eligible \(4\) · 1 likely · 1 review · 1 excluded · 1 absent/);
 assert.match(text(),/Ineligible \(1\) · 1 likely/);
 assert.match(text(),/Unsure \(1\) · 0 likely · 1 review/);
 assert.match(text(),/1 of the eligible reviews appear under Check edition/);
 assert.match(text(),/Bundle 1 · Platform 1 · Other 1/);
 assert.doesNotMatch(text(),/123456789|Copy 2|PRIVATE_TEXT/);
 assert.ok(fields.every(field=>field.value===""));
 assert.equal(h.calls.length,2);
 assert.doesNotMatch(JSON.stringify(h.requests),/123456789/);
 fields[0].events.input();
 assert.doesNotMatch(text(),/Eligible \(4\)/);
 h.advance(300001);compare.events.click();
 assert.equal(sampleControls(h).compare,undefined);
 assert.equal(h.calls.length,2);
});
test("manual samples reject bad input and duplicate labels, separating variants and unavailable listings",async()=>{
 const candidates=["v1|123456789001|1","v1|123456789002|0","v1|123456789002|45"].map(id=>row(id,"Variation","LIKELY_MATCH",10));
 const h=harness([{candidates,unavailableIds:["v1|123456789003|0"]}],{owner:true});
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 const {fields,compare,text}=sampleControls(h);
 for(const [a,b] of [["",""],["bad",""],["123456789001","123456789001"],["123456789001 123456789001",""]]){
  fields[0].value=a;fields[1].value=b;compare.events.click();
  assert.match(text(),/No comparison made/);
  assert.ok(fields.every(field=>field.value===""));
 }
 fields[0].value="123456789001, 123456789002 123456789003";
 compare.events.click();
 assert.match(text(),/Eligible \(3\) · 0 likely · 0 review · 0 excluded · 0 absent · 1 unavailable · 2 ambiguous/);
 assert.equal(h.calls.length,2);
});
test("manual sample panel stays out of non-owner, partial and interrupted results",async()=>{
 const expanded=details=>({planned:1,completed:1,partial:false,quality:{details}});
 for(const [owner,discovery] of [[false,null],[true,{partial:true}],[true,expanded({stopReason:"BUDGET"})],[true,expanded({removedUnavailable:1})]]){
  const h=harness([{candidates:[],discovery}],{owner});
  await h.api.init();await h.api.run(target,h.get("searchStatus"));
  assert.equal(sampleControls(h).compare,undefined);
 }
});

test("completed expansion can be compared with the broad PAL settings even when no copies remain",async()=>{
 const discovery={planned:1,completed:1,partial:false,quality:{details:{attempted:0,retrieved:0,removedUnavailable:0,upgraded:0},after:{blockers:{}}}};
 const h=harness([{candidates:[],discovery}],{owner:true});
 await h.api.init();
 await h.api.run({...target,releasePreference:"pal-compatible",editionPreference:"budget-ok",completeness:"cib",condition:"any",englishRequired:false,excludePromo:true,excludeBundles:true,maxDeliveredGbp:null},h.get("searchStatus"),{expanded:true});
 const {fields,compare,text}=sampleControls(h);
 fields[0].value="123456789001";compare.events.click();
 assert.match(text(),/Broad PAL comparison filters match/);
 assert.match(text(),/0 excluded · 1 absent/);
 assert.equal(h.calls.length,2);
});

test("manual comparison is not nested in the mobile two-line description",async()=>{
 const h=harness([{candidates:[],nextOffset:50}],{owner:true});
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 const controls=h.get("liveResults").children.filter(n=>n.className==="gr-ebay-controls");
 for(const label of ["Compare this sample","Check more eBay listings"]){
  assert.ok(controls.some(n=>n.contains(h.button(label))),label);
 }
});

test("photo sorting compares the same snapshot without requests and preserves price order",async()=>{
 const photo={read:1,total:1,notes:["Possible booklet"],priority:2};
 const a={...row("a","Text","NEEDS_REVIEW",90),itemPrice:4};
 const b={...row("b","Artwork","NEEDS_REVIEW",80),photoReview:photo};
 const c=row("c","Likely","LIKELY_MATCH",60);
 const h=harness([{candidates:[a,b,c]}]);
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 assert.deepEqual(h.titles(),["Likely","Artwork","Text"]);
 h.button("Booklet + disc clues (1)").events.click();
 assert.deepEqual(h.titles(),["Artwork"]);
 h.button("All copies (3)").events.click();
 h.button("Use text order").events.click();
 assert.deepEqual(h.titles(),["Likely","Text","Artwork"]);
 h.button("Use photo clues").events.click();
 h.get("sortResults").selectedIndex=1;h.get("sortResults").events.change();
 assert.equal(h.titles()[0],"Text");
 assert.equal(h.calls.length,1);
});
test("automatic owner clues reorder reviews, demote conflicting print and spend no additional Browse calls",async()=>{
 const observations=[["Booklet artwork","Disc artwork"],["NTSC print"]];
 class Worker{
  postMessage(){this.onmessage({data:{checks:["barcode","print"],clues:observations.shift()}});}
  terminate(){}
 }
 const a=row("a","Text first","NEEDS_REVIEW",100);
 const b={...row("b","Contents clues","NEEDS_REVIEW",1),completeness:"unknown",imageUrl:"https://i.ebayimg.com/front.jpg",photoGrants:[{url:"https://i.ebayimg.com/back.jpg"}]};
 const c={...row("c","Conflict","LIKELY_MATCH",120),photoGrants:[{}]};
 const h=harness([{candidates:[a,b,c]},new Response("img"),new Response("img")],{owner:true,Worker});
 h.get("ownerPhotoCheck").checked=true;
 await h.api.init();
 await h.api.run({...target,completeness:"cib"},h.get("searchStatus"));
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(h.titles(),["Contents clues","Text first","Conflict"]);
 assert.ok(h.button("Likely matches (0)"));
 assert.ok(h.button("Photo clues (2)"));
 assert.match(h.get("ownerPhotoProgress").textContent,/1 alternate view/);
 assert.equal(h.requests[1].init.headers["x-grailraven-photos"],"1");
 assert.deepEqual(h.calls.map(u=>u.split("/").pop()),["capability","search","photo","photo"]);
 h.button("Use text order").events.click();
 assert.deepEqual(h.titles(),["Text first","Contents clues","Conflict"]);
});
test("each new live owner search runs visual checks without references or automatic tier upgrades",async()=>{
 const modes=[];
 class Worker{
  postMessage({fast}){modes.push(fast);this.onmessage({data:{checks:["vision","print","barcode"],clues:["AI: possible booklet"]}});}
  terminate(){}
 }
 const candidates=Array.from({length:9},(_,i)=>({...row("id"+i,"Candidate "+i,"NEEDS_REVIEW",10),photoGrants:[{}]}));
 const batch=()=>[{candidates},...candidates.map(()=>new Response("image"))];
 const h=harness([...batch(),...batch()],{owner:true,Worker});
 h.get("ownerPhotoCheck").checked=true;
 await h.api.init();
 for(let i=1;i<=2;i++){
  await h.api.run({...target,completeness:"cib"},h.get("searchStatus"));
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(h.button("Likely matches (0)"));
  assert.ok(h.button("Possible contents (9)"));
  assert.match(h.get("ownerPhotoProgress").textContent,/9 AI checks/);
  assert.equal(h.calls.filter(u=>u.endsWith("/search")).length,i);
  assert.equal(modes.filter(Boolean).length,3*i);
 }
});

test("instant edition comparison is reversible and preserves conflicting photo evidence",async()=>{
 class Worker{
  postMessage(){this.onmessage({data:{checks:["vision","barcode","print"],clues:["NTSC print"]}});}
  terminate(){}
 }
 const rows=["a","b"].map(id=>({...row(id,id,"NEEDS_REVIEW",5),editionOnlyReview:true,
  photoGrants:id==="b"?[{}]:[],anyEdition:{tier:"LIKELY_MATCH",rank:10,evidence:[],cautions:[]}}));
 const h=harness([{candidates:rows},new Response("img")],{owner:true,Worker});
 h.get("ownerPhotoCheck").checked=true;
 await h.api.init();
 await h.api.run({...target,editionPreference:"budget-ok"},h.get("searchStatus"));
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(h.button("Likely matches (0)"));
 assert.equal(h.api.switchRelease("any"),true);
 assert.ok(h.button("Likely matches (1)"));
 assert.ok(h.button("Needs review (1)"));
 assert.equal(h.api.switchRelease("budget-ok"),true);
 assert.ok(h.button("Likely matches (0)"));
 assert.ok(h.button("Check edition (1)"));
 assert.equal(h.api.switchRelease("original"),false);
 assert.equal(h.calls.length,3);
 h.advance(300001);
 assert.equal(h.api.switchRelease("any"),false);
});

test("owner photos resolve only scoped gaps with same-frame print and visual support",async()=>{
 const identity=["Requested title print","Requested platform print"];
 const cover=[...identity,"AI: possible front cover","PAL print"];
 const manual=[...identity,"Manual heading","AI: possible booklet"];
 const art=["Booklet artwork","AI: possible booklet"];
 const cases=[
  ["manual",art],["pal",cover],["manual",manual],["platinum",[...cover,"PLATINUM print"]],
  ["manual",["Booklet artwork"]],["manual",art],["pal",cover.slice(1)],["manual",manual.slice(0,-1)],["platinum",cover],
  ["manual",[...manual,"AI: possible multi-game group"]],["pal",[...cover,"NTSC print"]],
  [undefined,cover],["manual",manual.slice(0,2),manual.slice(2)],["pal",cover,["NTSC-J print"]]
 ];
 for(const [i,[photoGap,...frames]] of cases.entries()){
  class Worker{
   postMessage({game,platform}){
    assert.equal(game,target.game);assert.equal(platform,target.platform);
    this.onmessage({data:{checks:["vision","print","barcode",...(i===5?[]:["artwork"])],clues:frames.shift()}});
   }
   terminate(){}
  }
  const candidate={...row("x","Test","NEEDS_REVIEW",5),photoGap,unresolved:1,cautions:["Missing fact","Keep caution"],
   photoGrants:frames.map(()=>({})),anyEdition:{tier:"NEEDS_REVIEW",rank:5,evidence:[],cautions:["Other issue"]}};
  const h=harness([{candidates:[candidate]},...frames.map(()=>new Response("img"))],{owner:true,Worker});
  h.get("ownerPhotoCheck").checked=true;
  await h.api.init();
  await h.api.run({...target,editionPreference:"budget-ok"},h.get("searchStatus"));
  await new Promise(resolve=>setImmediate(resolve));
  const count=i<4?1:0;
  assert.ok(h.button("Likely matches ("+count+")"),"case "+i);
  const texts=h.all(h.get("liveResults")).map(n=>n.textContent);
  assert.equal(texts.includes("Likely match — seller + photo"),!!count);
  assert.ok(texts.includes("Keep caution"));
  assert.equal(texts.includes("Missing fact"),!count);
  assert.equal(h.api.switchRelease("any"),true);
  assert.ok(h.button("Likely matches (0)"));
  assert.equal(h.api.switchRelease("budget-ok"),true);
  assert.ok(h.button("Likely matches ("+count+")"));
 }
});

test("starting with any edition can require release evidence on the same page",async()=>{
 const candidate={...row("a","Complete PAL","LIKELY_MATCH",50),
  strictEdition:{tier:"NEEDS_REVIEW",rank:40,evidence:[],cautions:["Edition remains unclear."],editionOnlyReview:true}};
 const h=harness([{candidates:[candidate],summaryCount:1}],{owner:true});
 await h.api.init();
 await h.api.run({...target,editionPreference:"any"},h.get("searchStatus"));
 assert.ok(h.button("Likely matches (1)"));
 assert.ok(h.button("Require original or reissue"));
 assert.ok(h.all(h.get("liveResults")).some(n=>n.textContent.includes("0 likely with release evidence required")));
 assert.equal(h.api.switchRelease("budget-ok"),true);
 assert.ok(h.button("Likely matches (0)"));
 assert.ok(h.button("Check edition (1)"));
 assert.equal(h.api.switchRelease("any"),true);
 assert.ok(h.button("Likely matches (1)"));
 assert.equal(h.calls.length,2);
});

test("manual sample scores separate missed eligible copies and false positives from uncertain entries",async()=>{
 const candidates=["LIKELY_MATCH","LIKELY_MATCH","LIKELY_MATCH","NEEDS_REVIEW","EXCLUDED"].map((tier,i)=>row("v1|12345678900"+i+"|0","Mock",tier,10));
 candidates.push(row("v1|123456789005|42","Ambiguous","LIKELY_MATCH",10));
 const h=harness([{candidates,unavailableIds:["v1|123456789006|0"]}],{owner:true});
 await h.api.init();
 await h.api.run({...target,editionPreference:"any",completeness:"cib"},h.get("searchStatus"));
 const {fields,compare,text}=sampleControls(h);
 fields[0].value="123456789000 123456789003 123456789004 123456789005 123456789006 123456789007";
 fields[1].value="123456789001";
 fields[2].value="123456789002";
 compare.events.click();
 assert.match(text(),/Any edition.*missing manual is ineligible/);
 assert.match(text(),/1 of 2 judged likely matches met your filters/);
 assert.match(text(),/1 of 4 eligible copies made the shortlist/);
 assert.match(text(),/unconfirmed and left out/);
 assert.equal(h.calls.length,2);
 assert.doesNotMatch(text(),/123456789/);
});

test("a single manual or PAL check precedes generic photo clues without changing tiers or hiding doubts",async()=>{
 const gap={...row("a","Manual","NEEDS_REVIEW",20),photoGap:"manual",unresolved:2};
 const pal={...gap,itemId:"b",title:"PAL",photoGap:"pal",rank:30};
 const clues={...row("c","Uncertain title","NEEDS_REVIEW",100),cautions:["Exact game title is not established."],
  photoReview:{read:1,total:1,priority:2,notes:["Booklet artwork · Disc artwork"]}};
 const conflict={...pal,itemId:"d",title:"Conflict",rank:110,photoReview:{conflict:true,notes:[],priority:0}};
 const h=harness([{candidates:[clues,conflict,gap,pal,row("e","Likely","LIKELY_MATCH",1)]}],{owner:true});
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 assert.deepEqual(h.titles(),["Likely","PAL","Manual","Uncertain title","Conflict"]);
 const lines=h.all(h.get("liveResults")).map(n=>n.textContent);
 assert.ok(lines.includes("Why review? Exact game title is not established."));
 assert.ok(lines.some(t=>t.includes("whether the manual is included")));
 assert.equal(lines.filter(t=>t.includes("Check the cover and disc for a PAL marking")).length,1);
 assert.ok(h.button("Likely matches (1)"));
 assert.ok(h.button("Needs review (4)"));
 assert.equal(h.calls.length,2);
});

test("first five sample counts follow the displayed order and leave unknown copies unscored",async()=>{
 const candidates=Array.from({length:6},(_,i)=>({...row("v1|12345678900"+i+"|0","Copy "+i,"NEEDS_REVIEW",i),itemPrice:i+1}));
 const h=harness([{candidates}],{owner:true});
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 function score(){
  const {fields,compare,text}=sampleControls(h);
  fields[0].value="123456789000 123456789003";
  fields[1].value="123456789005";
  fields[2].value="123456789002";
  compare.events.click();
  return text();
 }
 assert.match(score(),/First 5 in All copies .*1 eligible · 1 ineligible · 3 unscored/);
 h.get("sortResults").selectedIndex=1;h.get("sortResults").events.change();
 assert.match(score(),/First 5 in All copies .*2 eligible · 0 ineligible · 3 unscored/);
 h.button("Needs review (6)").events.click();
 assert.doesNotMatch(score(),/First 5 in All copies/);
 assert.equal(h.calls.length,2);
});

test("a strict-only cover gets deep scans when starting broad, and can survive switching scopes",async()=>{
 const modes=[];
 class Worker{
  postMessage({fast}){
   modes.push(fast);
   this.onmessage({data:{checks:fast?["vision","barcode"]:["vision","barcode","print"],
    clues:modes.length===1?["Requested title print","Requested platform print","AI: possible front cover","PAL print","PLATINUM print"]:[]}});
  }
  terminate(){}
 }
 const candidates=Array.from({length:9},(_,i)=>({...row("x"+i,"Copy "+i,i===8?"LIKELY_MATCH":"NEEDS_REVIEW",1),
  strictEdition:{tier:"NEEDS_REVIEW",rank:1,cautions:["Edition"],evidence:[],...(i===8?{photoGap:"platinum",unresolved:1}:{})},
  photoGrants:[{}]}));
 const h=harness([{candidates},...candidates.map(()=>new Response("img"))],{owner:true,Worker});
 h.get("ownerPhotoCheck").checked=true;
 await h.api.init();await h.api.run({...target,editionPreference:"any"},h.get("searchStatus"));
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(h.get("ownerPhotoProgress").textContent,/9 barcode scans · 6 text scans/);
 assert.equal(h.api.switchRelease("budget-ok"),true);
 assert.ok(h.button("Likely matches (1)"));
 assert.equal(h.titles()[0],"Copy 8");
 assert.equal(h.calls.length,11);
});

test("paired pictures help rank reviews but never prove contents or override contradictory codes",async()=>{
 const clues=[["AI: possible booklet"],["AI: possible disc"],["AI: possible booklet"],["Barcode 4012927021163"],["Barcode 1234567890128"],
  ["Barcode 0711719737025"],["Barcode 711719737025"]];
 class Worker{
  postMessage(){this.onmessage({data:{checks:["vision","barcode","print"],clues:clues.shift()}});}
  terminate(){}
 }
 const candidates=[2,1,2,2].map((n,i)=>({...row("x"+i,"Copy "+i,i>1?"LIKELY_MATCH":"NEEDS_REVIEW",i+1),
  completeness:"unknown",imageUrl:"https://i.ebayimg.com/front.jpg",
  photoGrants:Array.from({length:n},(_,j)=>({url:"https://i.ebayimg.com/other"+j+".jpg"}))}));
 const h=harness([{candidates},...clues.map(()=>new Response("img"))],{owner:true,Worker});
 h.get("ownerPhotoCheck").checked=true;
 await h.api.init();await h.api.run({...target,completeness:"cib"},h.get("searchStatus"));
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(h.titles(),["Copy 3","Copy 0","Copy 1","Copy 2"]);
 assert.ok(h.button("Likely matches (1)"));
 assert.ok(h.all(h.get("liveResults")).some(n=>n.alt==="Alternate view 2 checked by the reader"));
 assert.ok(h.all(h.get("liveResults")).some(n=>n.textContent.includes("Different barcodes appear")));
 h.button("Use text order").events.click();
 assert.deepEqual(h.titles(),["Copy 3","Copy 1","Copy 0","Copy 2"]);
});

test("missing barcode checks or an unavailable second view prevent a photo upgrade",async()=>{
 for(const missing of ["barcode","view"]){
  class Worker{
   postMessage(){this.onmessage({data:{checks:missing==="barcode"?["vision","print"]:["vision","barcode","print"],
    clues:["Requested title print","Requested platform print","AI: possible front cover","PAL print"]}});}
   terminate(){}
  }
  const candidate={...row("x","Copy","NEEDS_REVIEW",1),photoGap:"pal",unresolved:1,photoGrants:[{},{}]};
  const h=harness([{candidates:[candidate]},new Response("img"),new Response("img",{status:missing==="view"?404:200})],{owner:true,Worker});
  h.get("ownerPhotoCheck").checked=true;
  await h.api.init();await h.api.run(target,h.get("searchStatus"));
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(h.button("Likely matches (0)"));
 }
});

test("a possible group is a caution within a tier and never excludes a multi-disc copy",async()=>{
 for(const excludeBundles of [true,false]){
  class Worker{
   postMessage(){this.onmessage({data:{checks:["vision","barcode","print"],clues:["AI: possible multi-game group"]}});}
   terminate(){}
  }
  const group={...row("a","Many cases","LIKELY_MATCH",80),edition:"Unknown",itemPrice:2,photoGrants:[{}]};
  const h=harness([{candidates:[group,row("b","Single","LIKELY_MATCH",70),row("c","Review","NEEDS_REVIEW",95)]},new Response("img")],{owner:true,Worker});
  h.get("ownerPhotoCheck").checked=true;
  await h.api.init();await h.api.run({...target,excludeBundles,editionPreference:"any"},h.get("searchStatus"));
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(h.titles(),excludeBundles?["Single","Many cases","Review"]:["Many cases","Single","Review"]);
  assert.ok(h.button("Likely matches (2)"));
  const lines=h.all(h.get("liveResults")).map(n=>n.textContent);
  assert.equal(lines.some(t=>t.includes("Check the titles in the photo")),excludeBundles);
  assert.equal(lines.some(t=>t.includes("Matches your other filters")),!excludeBundles);
  h.button("Use text order").events.click();
  assert.equal(h.titles()[0],"Many cases");
  h.button("Use photo clues").events.click();
  h.get("sortResults").selectedIndex=1;h.get("sortResults").events.change();
  assert.equal(h.titles()[0],"Many cases");
  assert.equal(h.calls.length,3);
 }
});

test("Dreamcast codes identify possible mix-ups across views without proving a release",async()=>{
 const clues=[
  ["Requested title print","Requested platform print","PAL print","AI: possible front cover"],["Possible serial MK-51184-50"],
  ["Possible serial MK-51059-50","DISC 2 OF 3 wording"],["Barcode 5060004761302"],
  ["Possible serial MK-51059-51"],["Barcode 5060004761289"],["Possible serial MK-55555-50"]
 ];
 class Worker{
  postMessage(){this.onmessage({data:{checks:["vision","barcode","print"],clues:clues.shift()}});}
  terminate(){}
 }
 const candidates=Array.from({length:6},(_,i)=>({...row("x"+i,"Copy "+i,i<=1?"NEEDS_REVIEW":"LIKELY_MATCH",1),
  ...(i===0?{photoGap:"pal",unresolved:1}:{}),photoGrants:i===0?[{},{}]:[{}]}));
 const h=harness([{candidates},...clues.map(()=>new Response("img"))],{owner:true,Worker});
 vm.runInNewContext(await readFile(new URL("../release-evidence.js",import.meta.url),"utf8"),{window:h.window});
 for(const name of ["Shenmue","Shenmue II"])h.window.RELEASE_EVIDENCE.push([name,"Dreamcast","original","serial","MK-55555-50","PAL_EUROPE","high"]);
 h.get("ownerPhotoCheck").checked=true;
 await h.api.init();await h.api.run({game:"Shenmue",platform:"Dreamcast",completeness:"cib"},h.get("searchStatus"));
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(h.button("Likely matches (3)"));
 const lines=h.all(h.get("liveResults")).map(n=>n.textContent).join("\n");
 assert.match(lines,/MK-51059-50 fits the Shenmue reference/);
 assert.match(lines,/MK-51184-50 points to Shenmue II/);
 assert.match(lines,/5060004761302 points to Shenmue II/);
 assert.doesNotMatch(lines,/Photo code (MK-51059-51|5060004761289|MK-55555-50)/);
 assert.doesNotMatch(lines,/Likely match — seller \+ photo/);
 assert.deepEqual(h.titles().slice(0,3),["Copy 3","Copy 4","Copy 5"]);
});

test("Check contents isolates reviews, survives edition changes and never promotes AI hints",async()=>{
 const clues=[["AI: possible booklet"],["AI: possible multi-game group"],["NTSC print"]];
 class Worker{
  postMessage(){this.onmessage({data:{checks:["vision","barcode","print"],clues:clues.shift()}});}
  terminate(){}
 }
 const candidates=Array.from({length:4},(_,i)=>({...row("x"+i,"Copy "+i,"NEEDS_REVIEW",10+i),
   contentsOnlyReview:i<3,completeness:"unknown",photoGrants:i<3?[{}]:[],
   strictEdition:{tier:"NEEDS_REVIEW",cautions:["Edition","Contents"],evidence:[],rank:5}}));
 const h=harness([{candidates},...clues.map(()=>new Response("img"))],{owner:true,Worker});
 h.get("ownerPhotoCheck").checked=true;
 await h.api.init();await h.api.run({game:"Shenmue",platform:"Dreamcast",completeness:"cib",excludeBundles:true,editionPreference:"any"},h.get("searchStatus"));
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(h.button("Likely matches (0)"));
 assert.equal(h.titles()[0],"Copy 0");
 h.button("Check contents (1)").events.click();
 assert.deepEqual(h.titles(),["Copy 0"]);
 assert.ok(h.all(h.get("liveResults")).some(n=>n.textContent.includes("separate Passport disc")));
 h.button("Check titles (1)").events.click();
 assert.deepEqual(h.titles(),["Copy 1"]);
 assert.ok(h.all(h.get("liveResults")).some(n=>n.textContent.includes("single game can come in several cases")));
 assert.ok(h.button("Likely matches (0)"));
 h.button("Check contents (1)").events.click();
 assert.equal(h.api.switchRelease("budget-ok"),true);
 assert.ok(!h.button("Check contents (1)"));
 assert.equal(h.api.switchRelease("any"),true);
 assert.ok(h.button("Check contents (1)"));
 assert.equal(h.calls.length,5);
});

async function checkedPhotoFixture(extra=[],override={}){
 const revoked=[],created=[];
 class URLs extends URL{
  static createObjectURL(blob){created.push(blob.size);return "blob:checked-"+created.length;}
  static revokeObjectURL(value){revoked.push(value);}
 }
 const results=[[],["AI: possible disc"]];
 class Worker{
  postMessage(){this.onmessage({data:{checks:["vision","barcode"],clues:results.shift(),
   preview:{size:500,type:"image/jpeg",...override}}});}
  terminate(){}
 }
 const copy={...row("v1|123456789001|0","Review","NEEDS_REVIEW",10),
  imageUrl:"https://i.ebayimg.com/main.jpg",photoGrants:[1,2].map(i=>({url:"https://i.ebayimg.com/"+i+".jpg"}))};
 const h=harness([{candidates:[copy]},new Response("img"),new Response("img"),...extra],{owner:true,Worker,urls:URLs});
 h.get("ownerPhotoCheck").checked=true;
 await h.api.init();await h.api.run(target,h.get("searchStatus"));
 await new Promise(resolve=>setImmediate(resolve));
 return {...h,created,revoked,nodes:()=>h.all(h.get("liveResults"))};
}

test("owner can verify every checked frame including a no-clue view when thumbnails fail",async()=>{
 const h=await checkedPhotoFixture();
 assert.deepEqual(h.created,[500,500]);
 h.nodes().find(n=>n.tag==="img"&&n.alt.startsWith("Seller listing")).events.error();
 assert.ok(h.nodes().some(n=>n.alt==="View checked photo · Alternate view 1"&&n.src==="blob:checked-1"));
 h.button("View checked photos (2)").events.click();
 const viewer=h.nodes().find(n=>n.tag==="dialog"&&n.open);
 const photo=()=>h.all(viewer).find(n=>n.tag==="img").src;
 assert.equal(photo(),"blob:checked-1");
 assert.ok(h.all(viewer).some(n=>n.textContent.includes("No clear clues")));
 h.button("Next").events.click();
 assert.equal(photo(),"blob:checked-2");
 assert.ok(h.all(viewer).some(n=>n.textContent.includes("Alternate view 2 · AI: possible disc")));
 assert.ok(h.all(viewer).some(n=>n.textContent==="Checked with AI, barcode."));
 h.button("Previous").events.click();
 assert.equal(photo(),"blob:checked-1");
 assert.equal(h.calls.length,4);
 h.advance(300001);
 h.button("Next").events.click();
 assert.deepEqual(h.titles(),[]);
 assert.deepEqual(h.revoked,["blob:checked-1","blob:checked-2"]);
 h.api.stop();assert.equal(h.revoked.length,2);
});

test("release previews on opt-out, replacement, listing removal, access loss or stop",async()=>{
 for(const action of ["disable","search","refresh","gone","denied","stop"]){
  const fresh=row("v1|123456789001|0","Replacement","NEEDS_REVIEW",9);
  const h=await checkedPhotoFixture([action==="gone"?Response.json({error:"listing_unavailable"},{status:404}):
   action==="denied"?Response.json({},{status:403}):{candidate:fresh,candidates:[fresh]}]);
  const open=h.button("View checked photos (2)");
  if(action==="disable"){
   h.get("ownerPhotoCheck").checked=false;h.get("ownerPhotoCheck").events.change();
  }else if(action==="search")await h.api.run(target,h.get("searchStatus"));
  else if(action==="stop")h.api.stop();
  else await h.button("Inspect listing details").events.click();
  open.events.click();
  assert.equal(h.nodes().some(n=>n.tag==="dialog"&&n.open||n.src?.startsWith("blob:")),false,action);
  assert.deepEqual(h.revoked,["blob:checked-1","blob:checked-2"],action);
 }
});

test("unusable preview data leaves photo clues and seller links available",async()=>{
 for(const override of [{type:"image/svg+xml"},{size:0},{size:256*1024+1}]){
  const h=await checkedPhotoFixture([],override);
  assert.equal(h.created.length,0);
  assert.ok(h.button("Photo clues (1)"));
  assert.ok(h.nodes().some(n=>n.href==="https://i.ebayimg.com/main.jpg"));
 }
});
