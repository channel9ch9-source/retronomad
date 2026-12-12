// node scripts/render-collector-capacity.mjs > collector-capacity.html
import {readFileSync} from "node:fs";
const model=readFileSync(new URL("./collector-capacity.mjs",import.meta.url),"utf8").replace(/^export /gm,"");
console.log(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>GrailRaven | Collector capacity</title>
<style>
*{box-sizing:border-box}body{background:#101820;color:#f2f4ef;font:15px/1.5 system-ui;margin:0}main{max-width:1150px;margin:auto;padding:3vw}
header,section,form{margin:16px 0}small,legend{color:#87dfc6;font-weight:650;letter-spacing:.07em}h1{font-size:clamp(28px,4vw,45px);letter-spacing:-.04em;margin:.3em 0}p{color:#b4c4d1;max-width:85ch;margin:8px 0}
section,fieldset{background:#182530;border:1px solid #344755;border-radius:14px;padding:16px;min-width:0}
form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px}
label{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:7px 0;font-size:14px}
input,select,button{background:#101820;color:inherit;border:1px solid #516879;border-radius:6px;padding:8px;font:inherit}
input,select{width:94px}button{cursor:pointer;margin:4px 5px 4px 0}button:hover,button:focus{border-color:#87dfc6}
#rows{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:12px}
h2{font-size:21px;margin:0}dl{margin:12px 0 0}dt{float:left;color:#c2d1de}dd{text-align:right;font-weight:650;margin:5px 0;font-variant-numeric:tabular-nums}
.warn,#error{color:#ffb99b}.ok{color:#87dfc6}meter{display:block;width:100%;height:14px;accent-color:#87dfc6}hr{border:0;border-top:1px solid #344755;margin:15px 0}
</style>
<main><header><small>GRAILRAVEN &nbsp; / &nbsp; COLLECTORS &nbsp; / &nbsp; 12 DEC 2026</small>
<h1>What limits growth first?</h1>
<p>Compare monthly active audiences under the same assumptions. This offline calculator uses no marketplace requests. Figures are scenarios, not measured demand or provider quotes.</p></header>
<nav><button id="base">Reset baseline</button><button id="one">One hourly hunt per payer</button><button id="light">Search only</button><button id="high">Heavy search use</button></nav>
<div id="error" role="alert"></div><div id="rows" aria-live="polite"></div>
<form id="inputs"></form>
<section><h2>Reading the estimates</h2>
<p>Daily Browse calls include one standard search per session, eight extra calls per expansion, extra pages and manual detail checks. Only paying users receive automated hunts here. A group is one distinct game and platform per round after sharing. A round uses one page per group plus the entered average detail calls.</p>
<p>The bars compare 25 hourly buckets against hypothetical budgets of 3,000 interactive and 1,000 monitor requests. Red means the model exceeds a budget. Searches are evenly distributed and monitoring rounds are aligned. The owner profile actually allows 30 interactive requests and monitoring is off.</p>
<p>Last recorded eBay allocation was 5,000 Browse calls per day. No increase assumed. Lower check frequencies require new coverage logic because the current trial looks back only one hour. An apparent fit does not establish capacity, access or alert coverage.</p>
<p>Monthly balance deducts example fees and operating costs from gross subscriptions. Excludes VAT, refunds, labour, acquisition and any unmodelled costs. Break-even payer counts hold audience and overhead constant. Revenue shown even when the service cannot support that audience.</p></section></main>
<script>
${model}
const fields=[
 ["Search activity",["activePct","Daily active share (%)"],["searches","Sessions per active day"],["expandedPct","Expanded sessions (%)"],["extraPages","Extra pages per session"],["manual","Manual checks per session"]],
 ["Saved Hunts",["paidPct","Paying share (%)"],["hunts","Hunts per payer"],["uniquePct","Distinct groups (%)"],["checks","Rounds per day"],["monitorDetails","Details per group per round"]],
 ["Monthly costs • illustrative",["price","Subscription (£)"],["feePct","Payment fee (%)"],["feeFixed","Fee per payment (£)"],["fixed","Fixed overhead (£)"],["variable","Per active account (£)"]]
];
const el=id=>document.getElementById(id);
function add(parent,tag,text){
 const n=document.createElement(tag);n.textContent=text||"";parent.append(n);return n;
}
for(const [title,...items] of fields){
 const group=add(el("inputs"),"fieldset");add(group,"legend",title);
 for(const [key,name] of items){
  const label=add(group,"label",name);
  const input=add(label,key==="checks"?"select":"input");input.id=key;
  if(key==="checks")for(const n of [1,2,3,4,6,8,12,24])add(input,"option",String(n));
  else{input.type="number";input.step=key==="hunts"?1:"any";input.min=0;input.required=true;}
 }
}
const gbp=n=>n.toLocaleString("en-GB",{style:"currency",currency:"GBP"});
const fmt=n=>n.toLocaleString("en-GB");
function draw(){
 el("rows").replaceChildren();el("error").textContent="";
 try{
  const p=Object.fromEntries(Object.keys(defaults).map(k=>[k,el(k).value===""?NaN:Number(el(k).value)]));
  for(const mau of [100,1000,10000]){
   const r=estimate(mau,p);
   const box=add(el("rows"),"section");
   add(box,"h2",fmt(mau)+" monthly active");
   add(box,"p",fmt(r.dailyUsers)+" daily · "+fmt(r.paid)+" paying · "+fmt(r.groups)+" groups");
   const list=add(box,"dl");
   function row(label,value){add(list,"dt",label);return add(list,"dd",value);}
   row("Daily Browse calls",fmt(r.total)).className=r.total>5000?"warn":"";
   for(const [name,n,limit] of [["Search · 25h",r.searchWindow,3000],["Alerts · 25h",r.monitorWindow,1000]]){
    row(name,fmt(n)+" / "+fmt(limit)).className=n>limit?"warn":"ok";
    const bar=add(list,"meter");bar.max=limit;bar.value=Math.min(n,limit);bar.setAttribute("aria-label",name);
   }
   add(list,"hr");row("Gross monthly",gbp(r.gross));row("Fees + overhead",gbp(r.fees+r.overhead));
   row("Monthly balance",gbp(r.balance)).className=r.balance<0?"warn":"ok";
   row("Break-even payers",r.breakEvenPaid===null?"Impossible":fmt(r.breakEvenPaid));
  }
 }catch(e){el("error").textContent=e.message+" — check the assumptions below.";}
}
function preset(values){for(const [k,v] of Object.entries({...defaults,...values}))el(k).value=v;draw();}
el("inputs").oninput=draw;el("inputs").onsubmit=e=>e.preventDefault();
el("base").onclick=()=>preset({});el("one").onclick=()=>preset({hunts:1,uniquePct:100,monitorDetails:0});
el("light").onclick=()=>preset({hunts:0});el("high").onclick=()=>preset({activePct:30,expandedPct:50,manual:1});
preset({});
</script></html>`);
