-- First-party Browse request counters only; no user or eBay listing data.

CREATE TABLE IF NOT EXISTS ebay_api_budget (
 hour_utc INTEGER NOT NULL,
 lane TEXT NOT NULL CHECK(lane IN ('interactive','monitor')),
 used INTEGER NOT NULL CHECK(used >= 0),
 PRIMARY KEY(lane,hour_utc)
);
