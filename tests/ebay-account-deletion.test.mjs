import test from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {Buffer} from "node:buffer";
import worker from "../backend/alerts-worker.js";
import {EBAY_DELETION_URL,handleEbayDeletion,assertNoStoredEbayData} from "../backend/ebay-account-deletion.js";
const token="fixture_token_not_a_secret_1234567890";
const env={EBAY_DELETION_VERIFICATION_TOKEN:token};
const {privateKey,publicKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
const payload=JSON.stringify({metadata:{topic:"MARKETPLACE_ACCOUNT_DELETION"},notification:{notificationId:"fixture",data:{userId:"test-user"}}});
const header=(text,digest="sha1",kid="fixture-key")=>Buffer.from(JSON.stringify({kid,alg:"ECC",signature:sign(digest,Buffer.from(text),privateKey).toString("base64")})).toString("base64");
const request=(body=payload,sig=header(payload))=>new Request(EBAY_DELETION_URL,{method:"POST",headers:{"x-ebay-signature":sig},body});
const lookup=async()=>({key:publicKey,digest:"sha1"});
test("Worker route hashes challenge in eBay order and returns JSON",async()=>{
 const r=await worker.fetch(new Request(EBAY_DELETION_URL+"?challenge_code=abc"),env);
 assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");
 assert.equal((await r.json()).challengeResponse,createHash("sha256").update("abc"+token+EBAY_DELETION_URL).digest("hex"));
});
test("missing configuration, wrong host, missing and repeated challenge fail",async()=>{
 assert.equal((await handleEbayDeletion(new Request(EBAY_DELETION_URL+"?challenge_code=abc"),{})).status,503);
 assert.equal((await handleEbayDeletion(new Request("https://example.com/api/ebay/account-deletion?challenge_code=abc"),env)).status,404);
 for(const suffix of ["","?challenge_code=a&challenge_code=b"])assert.equal((await handleEbayDeletion(new Request(EBAY_DELETION_URL+suffix),env)).status,400);
 assert.equal((await handleEbayDeletion(new Request(EBAY_DELETION_URL,{method:"PUT"}),env)).status,405);
});
test("real ECC signature verification, rejects tampering and unsigned request",async()=>{
 let checks=0;const options={lookup,storageCheck:async()=>{checks++;}};
 assert.equal((await handleEbayDeletion(request(),env,options)).status,204);
 assert.equal((await handleEbayDeletion(request(payload.replace("test-user","different-user")),env,options)).status,412);
 assert.equal((await handleEbayDeletion(request(payload,"not-a-signature"),env,options)).status,412);
 assert.equal(checks,1);
});
test("verified malformed topic, unavailable key, oversize and storage errors fail safely",async()=>{
 const wrong=payload.replace("MARKETPLACE_ACCOUNT_DELETION","OTHER");
 assert.equal((await handleEbayDeletion(request(wrong,header(wrong)),env,{lookup})).status,400);
 assert.equal((await handleEbayDeletion(request(),env,{lookup:async()=>{throw Error("fixture");}})).status,503);
 assert.equal((await handleEbayDeletion(request(" ".repeat(65537)),env,{lookup})).status,413);
 assert.equal((await handleEbayDeletion(request(),env,{lookup,storageCheck:async()=>{throw Error("fixture");}})).status,503);
});
test("storage guard checks both existing tables and blocks new provider or data",async()=>{
 let seen=[];const db=present=>({prepare:sql=>({first:async()=>{seen.push(sql);return {present};}})});
 await assertNoStoredEbayData({DB:db(0),MARKETPLACE_PROVIDER:"disabled"});
 assert.equal(seen.length,2);assert.match(seen[0],/hunt_matches/);assert.match(seen[1],/notification_queue/);
 await assert.rejects(assertNoStoredEbayData({DB:db(1)}));
 await assert.rejects(assertNoStoredEbayData({DB:db(0),MARKETPLACE_PROVIDER:"ebay"}));
 await assert.rejects(assertNoStoredEbayData({}));
});
test("production public key fetch uses app OAuth, fixed HTTPS endpoints, trusted ECC key and cache",async()=>{
 const calls=[];const fetcher=async(url,opts)=>{
   calls.push({url,opts});
   if(url.includes("/oauth2/token")) return Response.json({access_token:"fixture-app-token",expires_in:7200});
   return Response.json({key:publicKey.export({type:"spki",format:"pem"}),digest:"SHA256"});
 };
 const config={...env,EBAY_PRODUCTION_CLIENT_ID:"fixture-app",EBAY_PRODUCTION_CLIENT_SECRET:"fixture-secret"};
 const req=()=>request(payload,header(payload,"sha256","fixture-cached-key"));
 const opts={fetcher,storageCheck:async()=>{}};
 assert.equal((await handleEbayDeletion(req(),config,opts)).status,204);
 assert.equal((await handleEbayDeletion(req(),config,opts)).status,204);
 assert.equal(calls.length,2);
 assert.equal(calls[0].url,"https://api.ebay.com/identity/v1/oauth2/token");
 assert.equal(calls[1].url,"https://api.ebay.com/commerce/notification/v1/public_key/fixture-cached-key");
 assert.equal(calls[1].opts.headers.authorization,"Bearer fixture-app-token");
});

test("production key parser supports compact PEM and rejects malformed or non-EC keys",async()=>{
 const pem=publicKey.export({type:"spki",format:"pem"});
 const {publicKey:rsa}=generateKeyPairSync("rsa",{modulusLength:2048});
 const config={...env,EBAY_PRODUCTION_CLIENT_ID:"fixture-format-app",EBAY_PRODUCTION_CLIENT_SECRET:"fixture-secret"};
 const check=async(kid,key,expected)=>{
   const fetcher=async url=>url.includes("/oauth2/token")
     ?Response.json({access_token:"fixture-format-token",expires_in:7200})
     :Response.json({key,digest:"SHA1"});
   const response=await handleEbayDeletion(request(payload,header(payload,"sha1",kid)),config,{fetcher,storageCheck:async()=>{}});
   assert.equal(response.status,expected);
 };
 await check("fixture-compact-key",pem.replace(/\s*\r?\n\s*/g,""),204);
 await check("fixture-malformed-key","-----BEGIN PUBLIC KEY-----bad!-----END PUBLIC KEY-----",503);
 await check("fixture-rsa-key",rsa.export({type:"spki",format:"pem"}),503);
});

test("live diagnostics distinguish upstream failures and never log credentials or payload",async()=>{
 const config={...env,EBAY_PRODUCTION_CLIENT_ID:"diagnostic-fixture-id",EBAY_PRODUCTION_CLIENT_SECRET:"private-fixture-secret"};
 const captured=[];const warn=console.warn;console.warn=value=>captured.push(JSON.parse(value));
 try {
   const req=kid=>request(payload,header(payload,"sha1",kid));
   const unauthorized=await handleEbayDeletion(req("diagnostic-oauth-key"),config,{fetcher:async()=>new Response("sensitive-upstream-body",{status:401})});
   assert.equal(unauthorized.status,503);
   const unavailable=await handleEbayDeletion(req("diagnostic-public-key"),config,{fetcher:async url=>url.includes("/oauth2/token")?Response.json({access_token:"private-fixture-token",expires_in:7200}):new Response("sensitive-upstream-body",{status:404})});
   assert.equal(unavailable.status,503);
   assert.equal((await handleEbayDeletion(req("diagnostic-storage"),config,{lookup,storageCheck:async()=>{throw Error("sensitive-fixture-detail");}})).status,503);
   assert.deepEqual(captured,[
     {event:"ebay_deletion_failure",stage:"oauth_http",upstream_status:401},
     {event:"ebay_deletion_failure",stage:"public_key_http",upstream_status:404},
     {event:"ebay_deletion_failure",stage:"storage_policy_requires_review"}
   ]);
 } finally {console.warn=warn;}
});
