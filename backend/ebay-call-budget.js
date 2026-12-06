// Prospective production call budget; not connected to any route or cron yet.
// Store only our own API consumption counters. Never store provider response data,
// user IDs, query strings or listing identifiers in this table.
// D1 executes each conditional UPSERT atomically. Fail closed on DB errors.
export const EBAY_BUDGET_SCHEMA=`
CREATE TABLE IF NOT EXISTS ebay_api_budget (
 hour_utc INTEGER NOT NULL,
 lane TEXT NOT NULL CHECK(lane IN ('interactive','monitor')),
 used INTEGER NOT NULL CHECK(used >= 0),
 PRIMARY KEY(lane,hour_utc)
);
`;
const RESERVE_SQL=`
INSERT INTO ebay_api_budget(hour_utc,lane,used)
SELECT ?,?,1 WHERE COALESCE((SELECT SUM(used) FROM ebay_api_budget WHERE lane=? AND hour_utc>=?),0) < ?
ON CONFLICT(lane,hour_utc) DO UPDATE SET used=used+1
RETURNING used
`;
const VALID_LANES=new Set(["interactive","monitor"]);
export function createEbayCallBudget(db,{interactiveLimit=3000,monitorLimit=1000,now=()=>new Date()}={}){
 if(!db||typeof db.prepare!=="function")throw Error("budget_database_required");
 for(const n of [interactiveLimit,monitorLimit])if(!Number.isInteger(n)||n<0)throw Error("invalid_budget_limit");
 // Deliberately reserve headroom beneath eBay's documented default 5,000/day.
 // This is a local ceiling, not a claim about the actual application allowance.
 if(interactiveLimit+monitorLimit>4000)throw Error("budget_limit_exceeded");
 const limits={interactive:interactiveLimit,monitor:monitorLimit};
 return {
  async reserve(lane){
   if(!VALID_LANES.has(lane))return false;
   try{
    const date=now();
    const hour=Math.floor(date.getTime()/3600000),limit=limits[lane];
    if(!Number.isSafeInteger(hour)||hour<0)return false;
    // Include 25 hourly buckets, conservatively covering every rolling 24h
    // window without assuming eBay resets its quota at UTC midnight.
    if(!limit)return false;
    const row=await db.prepare(RESERVE_SQL).bind(hour,lane,lane,hour-24,limit).first();
    return Number.isInteger(row?.used)&&row.used>0&&row.used<=limit;
   }catch{return false;}
  },
  async prune(){
   try{
    const cutoff=Math.floor(now().getTime()/3600000)-7*24;
    if(!Number.isSafeInteger(cutoff))return false;
    await db.prepare("DELETE FROM ebay_api_budget WHERE hour_utc < ?").bind(cutoff).run();return true;
   }catch{return false;}
  }
 };
}
