import test, {beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {newSite, backup, emptyState} from '../model.mjs';
let listener, local = {}, session = {}, tabs = new Map(), nextTab = 1;
globalThis.chrome = {
  runtime:{id:'test-extension',onMessage:{addListener:fn => listener = fn}},
  sidePanel:{setPanelBehavior:async () => {}},
  storage:{local:{get:async key => structuredClone({[key]:local[key]}),set:async data => Object.assign(local,structuredClone(data))},session:{get:async key => structuredClone({[key]:session[key]}),set:async data => Object.assign(session,structuredClone(data))}},
  tabs:{get:async id => {if (!tabs.has(id)) throw new Error('Tab closed'); return tabs.get(id);},update:async(id,data) => {const tab = {...tabs.get(id),...data}; tabs.set(id,tab); return tab;},create:async data => {const tab = {id:nextTab++,...data}; tabs.set(tab.id,tab); return tab;}}
};
await import('../background.mjs');
const send = message => new Promise(resolve => listener(message,{id:'test-extension'},resolve));
beforeEach(() => {local={};session={};tabs=new Map();nextTab=1;});
test('first run starts empty and defaults to quick mode', async () => {const result = await send({type:'load'}); assert.equal(result.state.mode,'quick'); assert.equal(result.state.sites.length,0);});
test('concurrent answer and evidence saves are serialized without data loss', async () => {
  const site = newSite('Example','example.com'); await send({type:'add',sites:[site]});
  await Promise.all([send({type:'update',id:site.id,mode:'quick',questionId:'QA1',value:4}),send({type:'update',id:site.id,mode:'quick',questionId:'QA1',evidence:'Published terms'}),send({type:'update',id:site.id,mode:'deep',questionId:'DP1',value:'unknown'})]);
  const {state} = await send({type:'load'}); assert.deepEqual(state.sites[0].reviews.quick.answers.QA1,{value:4,evidence:'Published terms'}); assert.equal(state.sites[0].reviews.deep.answers.DP1.value,'unknown');
});
test('answer values are validated before persistence', async () => {const site = newSite('Example','example.com'); await send({type:'add',sites:[site]}); const result = await send({type:'update',id:site.id,mode:'quick',questionId:'QA1',value:999}); assert.equal(result.ok,false); assert.equal((await send({type:'load'})).state.sites[0].reviews.quick.answers.QA1,undefined);});
test('navigation reuses dedicated tab and recreates it when closed', async () => {
  assert.equal((await send({type:'navigate',url:'example.com',windowId:7})).ok,true); await send({type:'navigate',url:'another.example',windowId:7}); assert.equal(tabs.size,1); assert.equal(tabs.get(1).url,'https://another.example/');
  tabs.delete(1); await send({type:'navigate',url:'example.com',windowId:7}); assert.equal(tabs.size,1); assert.equal(tabs.get(2).windowId,7);
});
test('restore and later loading preserve settings', async () => {const state=emptyState();state.title='My episode';state.mode='deep';state.sites=[newSite('Example','example.com')];state.selectedId=state.sites[0].id; await send({type:'restore',backup:backup(state)}); assert.deepEqual((await send({type:'load'})).state,state);});
test('failed storage write is reported and a later save can recover', async () => {
  const original = chrome.storage.local.set; chrome.storage.local.set = async () => {throw new Error('Quota exceeded');};
  assert.equal((await send({type:'settings',title:'Bad save'})).ok,false); chrome.storage.local.set = original;
  assert.equal((await send({type:'settings',title:'Recovered'})).ok,true); assert.equal((await send({type:'load'})).state.title,'Recovered');
});
test('loading 2.0 storage adds camera without changing original review data', async () => {
  const state=emptyState();const site=newSite('Example','example.com');site.reviews.quick.answers.QA1={value:3,evidence:'Keep'};site.reviews.deep.summary='Deep note';delete site.reviews.camera;state.sites=[site];state.rubricVersion='2.0';local.usageTapReviewState=structuredClone(state);
  const loaded=(await send({type:'load'})).state;assert.deepEqual(loaded.sites[0].reviews.quick.answers,site.reviews.quick.answers);assert.equal(loaded.sites[0].reviews.deep.summary,'Deep note');assert.ok(loaded.sites[0].reviews.camera);assert.equal(local.usageTapReviewState.rubricVersion,'2.1');
});
test('pricing labels are validated, saved separately, and copied only on request', async () => {
  const site=newSite('Example','example.com');await send({type:'add',sites:[site]});
  assert.equal((await send({type:'update',id:site.id,mode:'quick',field:'pricingModel',value:'usage'})).ok,true);
  assert.equal((await send({type:'load'})).state.sites[0].reviews.camera.pricingModel,'');
  await send({type:'prefill',id:site.id});assert.equal((await send({type:'load'})).state.sites[0].reviews.camera.pricingModel,'usage');
  assert.equal((await send({type:'update',id:site.id,mode:'camera',field:'pricingModel',value:'nonsense'})).ok,false);
  await send({type:'update',id:site.id,mode:'camera',field:'pricingModel',value:'seat'});
  const updated=(await send({type:'load'})).state.sites[0];assert.equal(updated.reviews.camera.pricingModel,'seat');assert.equal(updated.reviews.quick.pricingModel,'usage');assert.equal(updated.reviews.camera.classificationSources.pricingModel,undefined);
});
test('new billing details persist locally and invalid descriptors leave saved values intact', async () => {
  const site=newSite('Example','example.com');await send({type:'add',sites:[site]});
  for(const [field,value] of Object.entries({billingUnit:'Resolved conversation',paymentFrequency:'monthly',usageMechanic:'credits'}))assert.equal((await send({type:'update',id:site.id,mode:'quick',field,value})).ok,true);
  assert.equal((await send({type:'update',id:site.id,mode:'quick',field:'usageMechanic',value:'nonsense'})).ok,false);
  const r=(await send({type:'load'})).state.sites[0].reviews.quick;assert.equal(r.billingUnit,'Resolved conversation');assert.equal(r.paymentFrequency,'monthly');assert.equal(r.usageMechanic,'credits');
});
test('episode-prep import is additive and never applies scores or labels on its own', async () => {
  const site=newSite('Example','example.com');await send({type:'add',sites:[site]});await send({type:'update',id:site.id,mode:'quick',questionId:'QA1',value:4});
  const prep={format:'usagetap-episode-prep',schemaVersion:1,records:[{name:'Example',url:'example.com',route:'pricing',checkedAt:'2026-10-13',sources:[{label:'Pricing',url:'https://example.com/pricing'}],labels:{pricingModel:'usage'},observations:'A usage offer'}]};
  assert.equal((await send({type:'episode-prep',prep})).added,0);
  let saved=(await send({type:'load'})).state.sites[0];assert.equal(saved.reviews.quick.answers.QA1.value,4);assert.equal(saved.reviews.quick.pricingModel,'');
  await send({type:'episode-labels',id:site.id,mode:'quick'});saved=(await send({type:'load'})).state.sites[0];assert.equal(saved.reviews.quick.pricingModel,'usage');assert.equal(saved.reviews.quick.answers.QA1.value,4);
});
