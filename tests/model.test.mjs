import test from 'node:test';
import assert from 'node:assert/strict';
import {RUBRICS, questionsFor} from '../rubric.mjs';
import {emptyState, emptyReview, newSite, scoreDimension, assess, normalizeUrl, parseSites, parseCSV, backup, validateBackup, mergeSites, answersCSV, upgradeState, cameraPrefill, draftVerdict,validateEpisodePrep,mergeEpisodePrep,episodeSites,applyEpisodeLabels} from '../model.mjs';
import {readFile} from 'node:fs/promises';
import {PRICING_MODELS, strategyLabel} from '../strategy.mjs';
import {reportDocument} from '../report-render.mjs';
test('normalizes websites and rejects unsafe navigation', () => {
  assert.equal(normalizeUrl(' example.com '),'https://example.com/');
  for (const url of ['javascript:alert(1)','file:///C:/secret','https://user:password@example.com','data:text/html,hello']) assert.throws(() => normalizeUrl(url));
});
test('rubrics have independent questions and intended quick/deep depth', () => {
  assert.equal(questionsFor('quick').length,18); assert.equal(questionsFor('deep').length,24);
  assert.equal(questionsFor('camera').length,6);
  const ids = new Set(questionsFor('quick').map(q => q.id)); assert.ok(questionsFor('deep').every(q => !ids.has(q.id)));
  for (const rubric of Object.values(RUBRICS)) for (const d of rubric.dimensions) assert.ok(d.questions.some(q => q.type === 'rating') && d.questions.some(q => q.type === 'binary'));
});
test('ratings normalize to 0–100 and binary failures do not affect mean', () => {
  const d = RUBRICS.quick.dimensions[0], r = emptyReview();
  for (const q of d.questions) r.answers[q.id] = {value:q.type === 'rating' ? 4 : 'no'};
  const s = scoreDimension(d,r); assert.equal(s.score,75); assert.equal(s.low,75); assert.equal(s.high,75); assert.equal(s.failed.length,2);
});
test('unknown answers preserve observed mean and widen bounds', () => {
  const d = RUBRICS.quick.dimensions[0], r = emptyReview(); r.answers.QA1 = {value:5}; r.answers.QA2 = {value:'unknown'};
  const s = scoreDimension(d,r); assert.equal(s.score,100); assert.equal(s.answered,1); assert.equal(s.unknown,3); assert.equal(s.low,25); assert.equal(s.high,100);
});
test('N/A is excluded while unanswered evidence is not converted to failure', () => {
  const r = emptyReview(); r.answers.QA1 = {value:3}; r.answers.QA2 = {value:'na'};
  const s = scoreDimension(RUBRICS.quick.dimensions[0],r); assert.equal(s.applicable,3); assert.equal(s.score,50); assert.equal(s.failed.length,0); assert.equal(s.gateUnknown,2);
});
test('empty or all N/A dimension stays unscored', () => {
  const d = RUBRICS.quick.dimensions[0], r = emptyReview(); for (const q of d.questions) r.answers[q.id] = {value:'na'};
  assert.equal(scoreDimension(d,r).score,null); assert.equal(scoreDimension(d,r).low,null); assert.equal(scoreDimension(d,emptyReview()).score,null);
});
test('weakest stays provisional when missing-answer ranges overlap', () => {
  const site = newSite('Example','example.com');
  for (const d of RUBRICS.quick.dimensions) site.reviews.quick.answers[d.questions[0].id] = {value:d.id === 'protect' ? 2 : 4};
  assert.equal(assess(site,'quick').weakest,'Protect (provisional)'); assert.equal(assess(site,'deep').weakest,'More scoring needed');
});
test('fully scored unique weakest and ties are reported', () => {
  const site = newSite('Example','example.com');
  for (const d of RUBRICS.quick.dimensions) for (const q of d.questions) site.reviews.quick.answers[q.id] = {value:q.type === 'rating' ? (d.id === 'protect' ? 2 : 4) : 'yes'};
  assert.equal(assess(site,'quick').weakest,'Protect'); assert.equal(assess(site,'quick').complete,true);
  for (const q of RUBRICS.quick.dimensions[1].questions.filter(q => q.type === 'rating')) site.reviews.quick.answers[q.id].value = 2;
  assert.equal(assess(site,'quick').weakest,'Tie: Monetize / Protect');
});
test('list import supports plain URLs, pipe rows, and existing cohort CSV', () => {
  assert.equal(parseSites('example.com\nanother.example')[1].url,'https://another.example/');
  assert.equal(parseSites('Example | example.com | example.com/pricing')[0].pricingUrl,'https://example.com/pricing');
  const sites = parseSites('\uFEFF"company","website_url","pricing_or_docs_url"\r\n"Example, Inc.","https://example.com","https://example.com/pricing"');
  assert.equal(sites[0].name,'Example, Inc.'); assert.equal(sites[0].pricingUrl,'https://example.com/pricing');
});
test('CSV handles quoted newlines and rejects malformed or unsafe rows', () => {
  assert.deepEqual(parseCSV('"a\nb","a""b"\r\n'),[['a\nb','a"b']]);
  assert.throws(() => parseCSV('"unclosed')); assert.throws(() => parseSites('Name | javascript:alert(1)'));
});
test('append deduplicates normalized URLs and preserves reviews', () => {
  const state = emptyState(); const site = newSite('First','example.com'); site.reviews.quick.summary = 'Keep this';
  assert.equal(mergeSites(state,[site]),1); assert.equal(mergeSites(state,parseSites('example.com\nanother.example')),1); assert.equal(state.sites[0].reviews.quick.summary,'Keep this');
});
test('backup round-trip preserves both depths and rejects mismatched rubrics', () => {
  const state = emptyState(); mergeSites(state,[newSite('Example','example.com')]); const site = state.sites[0];
  site.reviews.quick.answers.QA1 = {value:4,evidence:'Published page'}; site.reviews.deep.answers.DP1 = {value:'unknown',evidence:'Costs unavailable'};
  assert.deepEqual(validateBackup(backup(state)),state);
  const invalid = backup(state); invalid.rubricVersion = 'old'; assert.throws(() => validateBackup(invalid));
});
test('backup rejects invalid ratings and duplicate IDs', () => {
  const state = emptyState(); mergeSites(state,[newSite('Example','example.com')]); state.sites[0].reviews.quick.answers.QA1 = {value:99}; assert.throws(() => validateBackup(backup(state)));
  state.sites[0].reviews.quick.answers = {}; state.sites.push(structuredClone(state.sites[0])); assert.throws(() => validateBackup(backup(state)));
});
test('CSV has evidence and independent depth rows; formula-like values are neutralized', () => {
  const state = emptyState(); mergeSites(state,[newSite('=BAD()','example.com')]); state.sites[0].reviews.quick.answers.QA1 = {value:5,evidence:'=SUM(1,2)'};
  const csv = answersCSV(state); assert.ok(csv.includes("'=")); assert.ok(csv.includes('QA1')); assert.ok(csv.includes('DP1')); assert.equal(parseCSV(csv).length,49);
});
test('upgrading an existing workspace preserves every Quick and Deep answer', () => {
  const state = emptyState(), site = newSite('Example','example.com');
  site.reviews.quick.answers.QA1 = {value:4,evidence:'Existing evidence'}; site.reviews.quick.summary = 'Manual verdict'; site.reviews.deep.answers.DP1 = {value:'unknown',evidence:'Need costs'};
  state.sites = [site]; state.mode = 'deep'; delete site.reviews.camera; state.rubricVersion = '2.0';
  const originalQuick = structuredClone(site.reviews.quick), originalDeep = structuredClone(site.reviews.deep);
  upgradeState(state); assert.deepEqual(site.reviews.quick,originalQuick); assert.deepEqual(site.reviews.deep,originalDeep); assert.equal(state.mode,'deep'); assert.deepEqual(site.reviews.camera,emptyReview());
});
test('2.0 JSON backups restore original answers and add an empty camera review', () => {
  const state = emptyState(); state.sites = [newSite('Example','example.com')]; state.selectedId = state.sites[0].id;
  state.sites[0].reviews.quick.answers.QA1 = {value:5,evidence:'Original'}; delete state.sites[0].reviews.camera;
  const data = backup(state); data.rubricVersion = '2.0'; data.state.rubricVersion = '2.0';
  const restored = validateBackup(data); assert.equal(restored.sites[0].reviews.quick.answers.QA1.value,5); assert.deepEqual(restored.sites[0].reviews.camera,emptyReview());
});
test('camera prefill copies matching answers and labels without overwriting camera judgments', () => {
  const site = newSite('Example','example.com'); site.reviews.quick.answers.QA1 = {value:4,evidence:'Quick evidence'}; site.reviews.quick.answers.QA6 = {value:'yes',evidence:'Try button'};
  site.reviews.quick.pricingModel = 'usage'; site.reviews.quick.entryOffer = 'freemium'; site.reviews.camera.answers.CA2 = {value:'no',evidence:'My later review'};
  const before = structuredClone(site.reviews.quick); assert.equal(cameraPrefill(site),1);
  assert.deepEqual(site.reviews.camera.answers.CA1,{value:4,evidence:'Quick evidence',copiedFrom:'QA1'});
  assert.equal(site.reviews.camera.answers.CA2.value,'no'); assert.equal(site.reviews.camera.pricingModel,'usage'); assert.equal(site.reviews.camera.classificationSources.pricingModel,'quick');
  assert.deepEqual(site.reviews.quick,before); assert.equal(cameraPrefill(site),0);
});
test('drafts use recorded answers and disclose gaps rather than inventing findings', () => {
  const site = newSite('Example','example.com'); site.reviews.camera.answers.CA1 = {value:4,evidence:'Page'}; site.reviews.camera.pricingModel = 'seat';
  const before = structuredClone(site.reviews); const draft = draftVerdict(site,'camera');
  assert.match(draft,/Acquire: 4\/5/); assert.match(draft,/Monetize: unscored/); assert.match(draft,/5 prompts are still unanswered/); assert.match(draft,/Per user \/ seat/); assert.match(draft,/unverified/); assert.deepEqual(site.reviews,before);
});
test('finite model names stay distinct from entry and packaging tags', () => {
  assert.equal(PRICING_MODELS.length,7); const r = emptyReview(); r.pricingModel='usage';r.entryOffer='freemium';r.packaging='tiers';
  assert.equal(strategyLabel(r),'Free tier / freemium · Usage-based · Tiered plans'); assert.equal(strategyLabel(emptyReview()),'Unlabeled');
  const state = emptyState();state.sites=[newSite('Example','example.com')];state.sites[0].reviews.quick.pricingModel='made-up';assert.throws(() => validateBackup(backup(state)));
});
test('existing label IDs and old backups retain answers after pricing descriptors are added', () => {
  const state=emptyState();const site=newSite('Legacy','legacy.example');state.sites=[site];
  for (const review of Object.values(site.reviews)) {
    delete review.billingUnit;delete review.paymentFrequency;delete review.usageMechanic;
    review.pricingModel='seat';review.answers={};
  }
  site.reviews.quick.answers.QA1={value:4,evidence:'Original note'};
  const restored=validateBackup(backup(state));const r=restored.sites[0].reviews.quick;
  assert.equal(strategyLabel(r),'Per user / seat');assert.equal(r.billingUnit,'');assert.equal(r.paymentFrequency,'');assert.equal(r.usageMechanic,'');
  assert.deepEqual(r.answers.QA1,{value:4,evidence:'Original note'});
  assert.equal(strategyLabel({...r,pricingModel:'flat'}),'Flat-rate');
});
test('billing units and payment descriptors survive backup and appear in safe report and CSV exports', () => {
  const state=emptyState();state.sites=[newSite('Example','example.com')];state.selectedId=state.sites[0].id;const r=state.sites[0].reviews.quick;
  Object.assign(r,{pricingModel:'usage',billingUnit:'task credits <img onerror=bad()>',paymentFrequency:'monthly',usageMechanic:'credits'});
  assert.deepEqual(validateBackup(backup(state)),state);
  const rows=parseCSV(answersCSV(state,['quick']));const headers=rows[0];
  assert.equal(rows[1][headers.indexOf('billing_unit')],r.billingUnit);assert.equal(rows[1][headers.indexOf('payment_frequency')],'monthly');assert.equal(rows[1][headers.indexOf('usage_mechanic')],'credits');
  const html=reportDocument(state,'quick','');assert.ok(html.includes('Bill unit: task credits &lt;img'));assert.ok(!html.includes('<img'));assert.ok(html.includes('Monthly'));assert.ok(html.includes('Credits'));
  r.paymentFrequency='invalid';assert.throws(()=>validateBackup(backup(state)));r.paymentFrequency='';r.usageMechanic='invalid';assert.throws(()=>validateBackup(backup(state)));
});
test('camera copying preserves existing billing-unit judgments and copies only blank descriptors', () => {
  const site=newSite('Example','example.com');Object.assign(site.reviews.quick,{billingUnit:'Student × subject',paymentFrequency:'monthly',usageMechanic:'allowance'});
  site.reviews.camera.billingUnit='My scoped unit';const before=structuredClone(site.reviews.quick);cameraPrefill(site);
  assert.equal(site.reviews.camera.billingUnit,'My scoped unit');assert.equal(site.reviews.camera.paymentFrequency,'monthly');assert.equal(site.reviews.camera.usageMechanic,'allowance');assert.deepEqual(site.reviews.quick,before);
  site.reviews.camera.billingUnit='';cameraPrefill(site);assert.equal(site.reviews.camera.billingUnit,'Student × subject');assert.equal(site.reviews.camera.classificationSources.billingUnit,'quick');
});
test('report displays camera grades separately and exports strategy labels', () => {
  const state = emptyState();state.sites=[newSite('Example','example.com')]; const r=state.sites[0].reviews.camera;r.answers.CA1={value:4};r.pricingModel='hybrid';r.strategyEvidence='Platform + usage';
  const html=reportDocument(state,'camera','');assert.ok(html.includes('4/5'));assert.ok(html.includes('Hybrid'));assert.ok(html.includes('Platform + usage'));assert.ok(!html.includes('75/100'));
});
test('report escapes user text and exported HTML has no executable scripts', () => {
  const state = emptyState(); state.title = '<script>bad()</script>'; mergeSites(state,[newSite('<img src=x onerror=bad()>','example.com')]); state.sites[0].reviews.quick.summary = '<svg onload=bad()>';
  const html = reportDocument(state,'both','body{color:black}'); assert.ok(!html.includes('<script')); assert.ok(!html.includes('<img')); assert.ok(html.includes('&lt;svg')); assert.ok(html.includes('Content-Security-Policy')); assert.ok(html.includes('Deep economics &amp; risk')); assert.ok(html.includes('Quick pricing review'));
});
test('episode preparation merges without changing scores, notes, or existing site references', async () => {
  const data=JSON.parse(await readFile(new URL('../examples/episode-prep.json',import.meta.url),'utf8'));const records=validateEpisodePrep(data);
  assert.equal(records.length,30);assert.equal(records.filter(r=>r.checkedAt).length,4);
  const state=emptyState();const asyncSite=newSite('Async','https://www.withasync.com','https://www.withasync.com/our-process');asyncSite.reviews.quick.answers.QA1={value:4,evidence:'My notes'};asyncSite.reviews.camera.summary='My own script';state.sites=[asyncSite];
  const before=structuredClone(asyncSite.reviews);assert.equal(mergeEpisodePrep(state,records),29);assert.deepEqual(asyncSite.reviews,before);assert.equal(asyncSite.pricingUrl,'https://www.withasync.com/our-process');
  assert.deepEqual(episodeSites(state,'pricing').map(s=>s.name),['OpenTag','Dock','Conifer']);assert.deepEqual(episodeSites(state,'strategy').map(s=>s.name),['Async']);
  assert.equal(episodeSites(state,'unreviewed').length,26);assert.equal(state.sites.length,30);
});
test('episode labels fill blanks without overriding a reviewer’s label or answers', async () => {
  const records=validateEpisodePrep(JSON.parse(await readFile(new URL('../examples/episode-prep.json',import.meta.url),'utf8')));const state=emptyState();mergeEpisodePrep(state,records);
  const dock=state.sites.find(s=>s.name==='Dock');dock.reviews.camera.pricingModel='seat';dock.reviews.camera.answers.CA1={value:3,evidence:'My rating'};
  assert.equal(applyEpisodeLabels(dock,'camera'),2);assert.equal(dock.reviews.camera.pricingModel,'seat');assert.equal(dock.reviews.camera.entryOffer,'waitlist');assert.equal(dock.reviews.camera.classificationSources.entryOffer,'episode-prep');assert.equal(dock.reviews.camera.answers.CA1.value,3);
  assert.equal(dock.reviews.quick.pricingModel,'');assert.deepEqual(validateBackup(backup(state)),state);
});
test('episode source links are validated and bad packs are rejected', () => {
  assert.throws(()=>validateEpisodePrep({format:'wrong',schemaVersion:1,records:[]}));
  assert.throws(()=>validateEpisodePrep({format:'usagetap-episode-prep',schemaVersion:1,records:[{route:'pricing',url:'example.com',sources:[{url:'javascript:alert(1)'}]}]}));
  assert.throws(()=>validateEpisodePrep({format:'usagetap-episode-prep',schemaVersion:1,records:[{route:'constructor',url:'example.com',sources:[]}]}));
});
