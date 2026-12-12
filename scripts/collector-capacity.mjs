// Pure offline scenario arithmetic. Never imported by the Worker or public UI.
export const defaults={
 activePct:15,searches:2,expandedPct:25,extraPages:0.25,manual:0.5,
 paidPct:5,hunts:2,uniquePct:80,checks:24,monitorDetails:0.25,
 price:3.99,feePct:2,feeFixed:0.20,fixed:50,variable:0.05
};
export function estimate(mau,overrides={}){
 const p={...defaults,...overrides};
 if(!Number.isSafeInteger(mau)||mau<1||mau>1e7)throw RangeError("Invalid monthly audience");
 for(const [key,value] of Object.entries(p)){
  if(!Object.hasOwn(defaults,key)||!Number.isFinite(value)||value<0||value>1000000||
     (key.endsWith("Pct")&&value>100))throw RangeError("Invalid "+key);
 }
 if(![1,2,3,4,6,8,12,24].includes(p.checks)||!Number.isInteger(p.hunts)||p.extraPages>4)throw RangeError("Invalid workload");
 const dailyUsers=Math.ceil(mau*p.activePct/100);
 const paid=Math.floor(mau*p.paidPct/100);
 const slots=paid*p.hunts;
 const groups=slots?Math.max(1,Math.ceil(slots*p.uniquePct/100)):0;
 // A session includes its baseline, then up to four searches and four
 // automatic item checks on each expanded run. No inter-session reuse.
 const callsPerSearch=1+8*p.expandedPct/100+p.extraPages+p.manual;
 const interactive=Math.ceil(dailyUsers*p.searches*callsPerSearch);
 const perRound=groups*(1+p.monitorDetails);
 const monitor=Math.ceil(perRound*p.checks);
 // Flat interactive traffic and fully aligned rounds in 25 hourly buckets.
 // A round every 24 hours can appear twice in that inclusive window.
 const searchWindow=Math.ceil(interactive*25/24);
 const monitorWindow=Math.ceil(perRound*(p.checks+1));
 const gross=paid*p.price;
 const fees=paid*(p.feeFixed+p.price*p.feePct/100);
 const overhead=p.fixed+mau*p.variable;
 const netPerSubscriber=p.price*(1-p.feePct/100)-p.feeFixed;
 return {mau,dailyUsers,paid,slots,groups,callsPerSearch,interactive,monitor,total:interactive+monitor,
  searchWindow,monitorWindow,searchFits:searchWindow<=3000,monitorFits:monitorWindow<=1000,
  gross,fees,overhead,balance:gross-fees-overhead,
  breakEvenPaid:netPerSubscriber>0?Math.ceil(overhead/netPerSubscriber):null};
}
