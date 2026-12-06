// Marketplace account-deletion webhook; isolated from GrailRaven account deletion.
// Current MVP stores no eBay API user data. Do not enable persistence without
// implementing targeted erasure and auditing every store/cache/log/backup.
import { createHash, createPublicKey, verify } from "node:crypto";
import { Buffer } from "node:buffer";

export const EBAY_DELETION_PATH = "/api/ebay/account-deletion";
export const EBAY_DELETION_URL = "https://grailraven.com" + EBAY_DELETION_PATH;
const MAX_BODY = 65536;
const keys = new Map();
let tokenCache;
const reply = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), {
  status, headers: {"content-type":"application/json","cache-control":"no-store","x-content-type-options":"nosniff"}
});
// Log only fixed stage codes and numeric upstream HTTP status, never exception
// text, URLs, key IDs, credentials, notification bodies or account identifiers.
class VerificationFailure extends Error {
  constructor(stage, status) { super(stage); this.stage=stage; this.status=status; }
}
const diagnostic = (stage,status) => console.warn(JSON.stringify({
  event:"ebay_deletion_failure",stage,
  ...(Number.isInteger(status)&&status>=100&&status<=599?{upstream_status:status}:{})
}));
const runStage=async(stage,fn)=>{
  try { return await fn(); }
  catch(error) { if(error instanceof VerificationFailure)throw error; throw new VerificationFailure(stage); }
};
const validToken = value => /^[A-Za-z0-9_-]{32,80}$/.test(value || "");
const decode64 = (value,max) => {
  if (typeof value !== "string" || !value.length || value.length > max || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error("invalid_encoding");
  const decoded = Buffer.from(value,"base64");
  if (decoded.toString("base64").replace(/=+$/,"") !== value.replace(/=+$/,"")) throw new Error("invalid_encoding");
  return decoded;
};

export function challengeResponse(code,token) {
  return createHash("sha256").update(code).update(token).update(EBAY_DELETION_URL).digest("hex");
}

function parseSignature(value) {
  const header = JSON.parse(decode64(value,8192).toString("utf8"));
  if (!header || typeof header.kid !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(header.kid)) throw new Error("invalid_key_id");
  if (header.alg && !["ECC","ECDSA","EC"].includes(String(header.alg).toUpperCase())) throw new Error("unsupported_algorithm");
  return {kid:header.kid, signature:decode64(header.signature,1024)};
}

async function appToken(env, fetcher) {
  const now = Date.now();
  const id = env.EBAY_PRODUCTION_CLIENT_ID, secret = env.EBAY_PRODUCTION_CLIENT_SECRET;
  if (!id || !secret) throw new VerificationFailure("credentials_unavailable");
  if (tokenCache?.id===id && tokenCache.until>now) return tokenCache.value;
  const response = await runStage("oauth_fetch",()=>fetcher("https://api.ebay.com/identity/v1/oauth2/token",{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(8000),
    headers:{"authorization":"Basic "+Buffer.from(id+":"+secret).toString("base64"),"content-type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({grant_type:"client_credentials",scope:"https://api.ebay.com/oauth/api_scope"})
  }));
  if (!response.ok) throw new VerificationFailure("oauth_http",response.status);
  const data = await runStage("oauth_json",()=>response.json());
  if (typeof data.access_token!=="string" || !data.access_token) throw new VerificationFailure("oauth_invalid");
  const seconds = Number(data.expires_in);
  if (Number.isFinite(seconds) && seconds>60) tokenCache={id,value:data.access_token,until:now+(seconds-60)*1000};
  return data.access_token;
}

async function publicKey(kid,env,fetcher) {
  const id = env.EBAY_PRODUCTION_CLIENT_ID;
  const cacheId = id+"|"+kid, now = Date.now();
  const cached = keys.get(cacheId);
  if (cached?.until>now) return cached;
  const token = await appToken(env,fetcher);
  const response = await runStage("public_key_fetch",()=>fetcher("https://api.ebay.com/commerce/notification/v1/public_key/"+encodeURIComponent(kid),{
    headers:{authorization:"Bearer "+token,accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(8000)
  }));
  if (!response.ok) throw new VerificationFailure("public_key_http",response.status);
  const data = await runStage("public_key_json",()=>response.json());
  if (typeof data.key!=="string" || data.key.length>4096) throw new VerificationFailure("invalid_public_key");
  // eBay can return compact PEM; conventional multiline PEM is valid too.
  // Decode the SPKI payload instead of inserting duplicate PEM line breaks.
  const envelope = /^-----BEGIN PUBLIC KEY-----([\s\S]+)-----END PUBLIC KEY-----$/.exec(data.key.trim());
  if (!envelope) throw new VerificationFailure("invalid_public_key");
  const der = await runStage("public_key_encoding",()=>decode64(envelope[1].replace(/\s/g,""),4096));
  const key = await runStage("public_key_import",()=>createPublicKey({key:der,format:"der",type:"spki"}));
  if (key.asymmetricKeyType!=="ec") throw new VerificationFailure("unexpected_key_type");
  // eBay's official Node notification SDK uses SHA-1; also accept SHA-256
  // when the authenticated public-key service explicitly specifies it.
  const digest = String(data.digest || "SHA1").toLowerCase().replace(/-/g,"");
  if (!["sha1","sha256"].includes(digest)) throw new VerificationFailure("unsupported_digest");
  const entry={key,digest,until:now+3600000};
  if (keys.size>=64) keys.delete(keys.keys().next().value);
  keys.set(cacheId,entry);
  return entry;
}

async function boundedBody(request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length>MAX_BODY || !request.body) throw new Error("body_size");
  const reader = request.body.getReader();
  let size=0; const chunks=[];
  try {
    while (true) {
      const {value,done}=await reader.read();
      if (done) break;
      size+=value.byteLength;
      if (size>MAX_BODY) { await reader.cancel(); throw new Error("body_size"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks,size);
}

export async function assertNoStoredEbayData(env) {
  if (!env.DB || String(env.MARKETPLACE_PROVIDER || "disabled")!=="disabled") throw new Error("storage_policy_not_verified");
  // The known server stores use provider source labels. Never silently claim
  // deletion if records are present; block acknowledgement and investigate.
  for (const table of ["hunt_matches","notification_queue"]) {
    const row=await env.DB.prepare("SELECT EXISTS(SELECT 1 FROM "+table+" WHERE lower(source) LIKE '%ebay%') AS present").first();
    if (!row || Number(row.present)!==0) throw new Error("ebay_storage_requires_erasure");
  }
}

export async function handleEbayDeletion(request,env,{fetcher=fetch,lookup=publicKey,storageCheck=assertNoStoredEbayData}={}) {
  const url=new URL(request.url);
  if (url.origin+url.pathname!==EBAY_DELETION_URL) return reply(404,{error:"not_found"});
  if (!["GET","POST"].includes(request.method)) return reply(405,{error:"method_not_allowed"});
  if (!validToken(env.EBAY_DELETION_VERIFICATION_TOKEN)) return reply(503,{error:"not_configured"});
  if (request.method==="GET") {
    const codes=url.searchParams.getAll("challenge_code");
    if (codes.length!==1 || !codes[0] || codes[0].length>2048) return reply(400,{error:"invalid_challenge"});
    return reply(200,{challengeResponse:challengeResponse(codes[0],env.EBAY_DELETION_VERIFICATION_TOKEN)});
  }
  let sig,raw,message;
  try { sig=parseSignature(request.headers.get("x-ebay-signature")); }
  catch { return reply(412,{error:"invalid_signature"}); }
  try { raw=await boundedBody(request); }
  catch { return reply(413,{error:"invalid_body_size"}); }
  try { message=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw)); }
  catch { return reply(400,{error:"invalid_json"}); }
  let verified=false;
  try {
    const {key,digest}=await lookup(sig.kid,env,fetcher);
    // Raw body first; official SDK also verifies JSON.stringify(parsed body).
    verified=verify(digest,raw,key,sig.signature) || verify(digest,Buffer.from(JSON.stringify(message)),key,sig.signature);
  } catch (error) { diagnostic(error instanceof VerificationFailure?error.stage:"signature_verification",error instanceof VerificationFailure?error.status:undefined); return reply(503,{error:"verification_unavailable"}); }
  if (!verified) return reply(412,{error:"invalid_signature"});
  const data=message?.notification?.data;
  if (message?.metadata?.topic!=="MARKETPLACE_ACCOUNT_DELETION" ||
      typeof message?.notification?.notificationId!=="string" || !message.notification.notificationId ||
      !data || !["userId","username","eiasToken"].some(k=>typeof data[k]==="string" && data[k].trim()))
    return reply(400,{error:"invalid_notification"});
  try { await storageCheck(env); }
  catch { diagnostic("storage_policy_requires_review"); return reply(503,{error:"storage_policy_requires_review"}); }
  // Verified deletion notice, no retained eBay API user data in this MVP.
  // No personal identifiers, bodies, or OAuth tokens are logged or persisted.
  return reply(204);
}
