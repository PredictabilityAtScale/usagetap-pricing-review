import test from 'node:test';
import assert from 'node:assert/strict';
import {loadYC,ordered,move} from '../queue.mjs';
import {emptyState,newSite,backup,validateBackup} from '../model.mjs';
const pack={format:'usagetap-episode-prep',schemaVersion:1,records:Array.from({length:160},(_,i)=>({name:'Company '+i,url:'https://example'+i+'.org',priority:i+1,route:'pricing',checkedAt:'2026-12-24',sources:[],labels:{billingUnit:'minutes'},observations:'Monthly minutes'}))};
test('ranked packs merge by domain and keep existing work',()=>{
 const s=emptyState(),old=newSite('Existing','http://www.example0.org');
 old.reviews.quick.answers.QA1={value:4,evidence:'Keep it'};old.reviews.deep.completed=true;
 const saved=structuredClone(old.reviews.quick);s.sites.push(old);
 assert.equal(loadYC(s,pack,40),39);assert.equal(loadYC(s,pack,160),120);
 assert.equal(loadYC(s,pack,160),0);assert.deepEqual(old.reviews.quick,saved);
 assert.equal(old.reviews.deep.billingUnit,'');assert.equal(old.reviews.camera.billingUnit,'minutes');
 assert.equal(ordered(s,'top40').length,40);
});
test('manual order survives backup and priority is recoverable',()=>{
 const s=emptyState();loadYC(s,pack,160);move(s,s.sites[0].id,1,'top40');
 const restored=validateBackup(backup(s));assert.equal(ordered(restored)[0].ycRank,2);
 restored.order='rank';assert.equal(ordered(restored)[0].ycRank,1);
 restored.sites[0].reviews.quick.completed=true;restored.order='pending';assert.equal(ordered(restored,'top40').at(-1).ycRank,1);
});
test('invalid ranks cannot partially import',()=>{
 const s=emptyState(),bad=structuredClone(pack);bad.records[5].priority=1;
 assert.throws(()=>loadYC(s,bad,40));assert.equal(s.sites.length,0);
});
