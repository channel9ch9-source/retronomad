import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {build} from "esbuild";
import {readFile} from "node:fs/promises";
const url="https://grailraven.com/api/ebay/account-deletion";
const token="local_runtime_fixture_token_1234567890";
const {privateKey,publicKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
const outboundCalls=[];
const outboundService=async req=>{
  const u=new URL(req.url);
  outboundCalls.push(req.method+" "+u.origin+u.pathname);
  if(u.origin==="https://api.ebay.com" && req.method==="POST" && u.pathname==="/identity/v1/oauth2/token"){
    assert.equal(req.headers.get("authorization"),"Basic "+Buffer.from("fixture-id:fixture-secret").toString("base64"));
    return Response.json({access_token:"fixture-token",expires_in:7200});
  }
  if(u.origin==="https://api.ebay.com" && req.method==="GET" && u.pathname==="/commerce/notification/v1/public_key/runtime-key"){
    assert.equal(req.headers.get("authorization"),"Bearer fixture-token");
    return Response.json({key:publicKey.export({type:"spki",format:"pem"}),digest:"SHA1"});
  }
  return new Response("Unexpected outbound request", {status:502});
};
// Wrangler now uses Miniflare v5. The official compatibility converter
// accepts an explicit module list; it cannot infer the old module graph.
assert.equal(process.execArgv.length,0,"Use a file-based Node entrypoint, not --input-type=module");
console.log("Bundling Worker");
// Temporary diagnostics are applied only to the isolated synthetic fixture bundle.
// Never deploy this bundle or enable exception dumps against real eBay data.
const diagnosticPlugin={name:"fixture-verification-diagnostics",setup(b){
  b.onLoad({filter:/ebay-account-deletion\.js$/},async args=>{
    const source=await readFile(args.path,"utf8");
    const marker='} catch { return reply(503,{error:"verification_unavailable"}); }';
    assert.ok(source.includes(marker),"verification catch changed");
    return {contents:source.replace(marker,'} catch (error) { console.error("Synthetic verification failure", error.name, error.message, error.stack); return reply(503,{error:"verification_unavailable"}); }'),loader:"js"};
  });
}};
const bundle=await build({entryPoints:["backend/alerts-worker.js"],bundle:true,write:false,format:"esm",platform:"neutral",external:["node:*","cloudflare:*"],plugins:[diagnosticPlugin]});
assert.equal(bundle.outputFiles.length,1);
const mf=new Miniflare(convertV4MiniflareOptions({
  cf:false,workers:[{name:"grailraven-runtime-fixture",modules:[{type:"ESModule",path:"worker.mjs",contents:bundle.outputFiles[0].text}],
  compatibilityDate:"2026-09-23",compatibilityFlags:["nodejs_compat","fetch_redirect_error"],
  outboundService,d1Databases:["DB"],
  bindings:{EBAY_DELETION_VERIFICATION_TOKEN:token,EBAY_PRODUCTION_CLIENT_ID:"fixture-id",EBAY_PRODUCTION_CLIENT_SECRET:"fixture-secret",MARKETPLACE_PROVIDER:"disabled"}
  }]
}));
try {
  console.log("Starting local Worker and D1");
  const db=await mf.getD1Database("DB","grailraven-runtime-fixture");
  await db.prepare("CREATE TABLE hunt_matches(source TEXT)").run();
  await db.prepare("CREATE TABLE notification_queue(source TEXT)").run();
  const worker=await mf.getWorker("grailraven-runtime-fixture");
  const challenge=await worker.fetch(url+"?challenge_code=runtime");
  assert.equal(challenge.status,200);
  assert.equal((await challenge.json()).challengeResponse,createHash("sha256").update("runtime"+token+url).digest("hex"));
  console.log("Challenge passed; testing signed POST");
  const body=JSON.stringify({metadata:{topic:"MARKETPLACE_ACCOUNT_DELETION"},notification:{notificationId:"fixture",data:{userId:"fixture-user"}}});
  const signature=Buffer.from(JSON.stringify({kid:"runtime-key",alg:"ECC",signature:sign("sha1",Buffer.from(body),privateKey).toString("base64")})).toString("base64");
  const post=(payload,sig)=>worker.fetch(url,{method:"POST",body:payload,headers:sig?{"x-ebay-signature":sig}:{}});
  const valid=await post(body,signature);
  console.log("Synthetic outbound requests:",JSON.stringify(outboundCalls));
  assert.equal(valid.status,204,"signed notification: "+await valid.text());
  assert.equal((await post(body.replace("fixture-user","tampered"),signature)).status,412);
  assert.equal((await post(body,null)).status,412);
  await db.prepare("INSERT INTO hunt_matches(source) VALUES (?)").bind("ebay").run();
  assert.equal((await post(body,signature)).status,503);
  console.log("Worker runtime challenge, signed POST, tamper rejection and D1 guard passed; no production resources used.");
  assert.deepEqual(outboundCalls,["POST https://api.ebay.com/identity/v1/oauth2/token","GET https://api.ebay.com/commerce/notification/v1/public_key/runtime-key"]);
} finally {await mf.dispose();}
