import test from "node:test";
import assert from "node:assert/strict";
import {refinePrivateEdition} from "../backend/private-copy-evidence.js";
const edition="Original / not flagged";
const c=title=>({edition,itemType:"GAME",catalogueIdentity:{status:"UNIQUE",title},conflicts:[]});
test("recognizes explicit original territory and reissue claims outside the resolved title",()=>{
 assert.equal(refinePrivateEdition({title:"Silent Hill 2 PS2 PAL UK 2009 Blue Case Reissue 7122167 Complete Rare"},c("Silent Hill 2")),"Budget / reissue");
 assert.equal(refinePrivateEdition({title:"SEGA Dreamcast Shenmue PAL Original UK Release Complete"},c("Shenmue")),"Original");
 assert.equal(refinePrivateEdition({title:"Example Game PS1 PAL Re-release complete"},c("Example Game")),"Budget / reissue");
});
test("does not invent editions or override conflicts and unrelated component claims",()=>{
 for(const title of ["Example Game PS2 PAL CIB","Example Game PS2 not a reissue","Example Game PS2 reissue or original release","Example Game PS2 reissue case","Example Game PS2 bootleg reissue","Example Game PS2 complete collection reissue","Example Game PS2 original release reissue","Example Game PS2 possibly reissue"])assert.equal(refinePrivateEdition({title},c("Example Game")),edition,title);
 assert.equal(refinePrivateEdition({title:"Original UK Release PS1 PAL"},c("Original UK Release")),edition);
 assert.equal(refinePrivateEdition({title:"Example Game PS2 reissue"},{...c("Example Game"),isBundle:true}),edition);
 assert.equal(refinePrivateEdition({title:"Example Game PS2 reissue"},{...c("Example Game"),conflicts:["conflict"]}),edition);
 assert.equal(refinePrivateEdition({title:"Example Game PS2 reissue"},{...c("Example Game"),edition:"Platinum"}),"Platinum");
});
