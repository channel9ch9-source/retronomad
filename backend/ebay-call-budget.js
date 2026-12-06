// Prospective production call budget; not connected to any route or cron yet.
// Store only our own API consumption counters. Never store provider response data,
// user IDs, query strings or listing identifiers in this table.
// D1 executes each conditional UPSERT atomically. Fail closed on DB errors.
export const EBAY_BUDGET_SCHEMA=`
CREATE TABLE IF NOT EXISTS ebay_api_budget (
 day_utc TEXT NOT NULL,
 lane TEXT NOT NULL CHECK(lane IN ('interactive','monitor')),
 used INTEGER NOT NULL CHECK(used >= 0),
 PRIMARY KEY(day_utc,lane)
);
`;
const RESERVE_SQL=`
INSERT INTO ebay_api_budget(day_utc,lane,used)
SELECT ?,?,1 WHERE ? > 0
ON CONFLICT(day_utc,lane) DO UPDATE SET used=used+1 WHERE used < ?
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
    const day=date.toISOString().slice(0,10),limit=limits[lane];
    if(!limit)return false;
    const row=await db.prepare(RESERVE_SQL).bind(day,lane,limit,limit).first();
    return Number.isInteger(row?.used)&&row.used>0&&row.used<=limit;
   }catch{return false;}
  },
  async prune(){
   try{
    const cutoff=new Date(now().getTime()-7*86400000).toISOString().slice(0,10);
    await db.prepare("DELETE FROM ebay_api_budget WHERE day_utc < ?").bind(cutoff).run();return true;
   }catch{return false;}
  }
 };
}
