import {RUBRICS, RUBRIC_VERSION, questionsFor} from './rubric.mjs';
import {CLASSIFICATION_FIELDS, strategyLabel} from './strategy.mjs';
export const FORMAT = 'usagetap-pricing-review';
export const PREP_FORMAT = 'usagetap-episode-prep';
export const EPISODE_ROUTES = {pricing:'Pricing episode',strategy:'Strategy clip',research:'Needs verification',park:'Park for now',unreviewed:'Not refreshed'};
export const now = () => new Date().toISOString();
export const emptyState = () => ({schemaVersion: 1, rubricVersion: RUBRIC_VERSION, title: 'YC Pricing Review', mode: 'quick', selectedId: null, sites: []});
export const emptyReview = () => ({answers: {}, customer: '', useCase: '', scenarios: '', summary: '', nextStep: '', pricingModel: '', billingUnit: '', entryOffer: '', packaging: '', paymentFrequency: '', usageMechanic: '', strategyEvidence: '', classificationSources: {}, completed: false, updatedAt: null});
export function normalizeUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) throw new Error('A website URL is required.');
  const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password) throw new Error('Use a normal http or https website URL.');
  return url.href;
}
export function newSite(name, url, pricingUrl = '') {
  const normalized = normalizeUrl(url);
  return {id: crypto.randomUUID(), name: String(name || new URL(normalized).hostname.replace(/^www\./, '')).trim(), url: normalized, pricingUrl: pricingUrl ? normalizeUrl(pricingUrl) : '', createdAt: now(), reviews: Object.fromEntries(Object.keys(RUBRICS).map(mode => [mode,emptyReview()]))};
}
export function upgradeState(state) {
  state.rubricVersion = RUBRIC_VERSION;
  if (!RUBRICS[state.mode]) state.mode = 'quick';
  for (const site of state.sites) {
    site.reviews ||= {};
    for (const mode of Object.keys(RUBRICS)) site.reviews[mode] = {...emptyReview(),...site.reviews[mode]};
  }
  return state;
}
export function validatePrepRecord(raw) {
  if (!raw || !Object.hasOwn(EPISODE_ROUTES,raw.route)) throw new Error('Invalid episode route.');
  const record = {name:String(raw.name || '').slice(0,500),url:normalizeUrl(raw.url),pricingUrl:raw.pricingUrl ? normalizeUrl(raw.pricingUrl) : '',route:raw.route,checkedAt:String(raw.checkedAt || ''),priority:Number.isFinite(raw.priority) ? raw.priority : 999,sources:[],labels:{}};
  if (record.checkedAt && !/^\d{4}-\d{2}-\d{2}$/.test(record.checkedAt)) throw new Error('Use a date for the episode evidence check.');
  for (const field of ['hook','observations','question','script','caveat']) record[field] = String(raw[field] || '').slice(0,20000);
  if (!Array.isArray(raw.sources) || raw.sources.length > 15) throw new Error('Invalid episode sources.');
  record.sources = raw.sources.map(s => ({label:String(s.label || 'Source').slice(0,500),url:normalizeUrl(s.url)}));
  for (const [field,options] of Object.entries(CLASSIFICATION_FIELDS)) {
    const value = raw.labels?.[field]; if (value && !options.some(o => o.value === value)) throw new Error('Invalid episode pricing label.');
    if (value) record.labels[field] = value;
  }
  if (raw.labels?.billingUnit) record.labels.billingUnit = String(raw.labels.billingUnit).slice(0,500);
  return record;
}
export function validateEpisodePrep(input) {
  if (input?.format !== PREP_FORMAT || input?.schemaVersion !== 1 || !Array.isArray(input.records) || input.records.length > 2000) throw new Error('Choose a UsageTap episode-prep file.');
  return input.records.map(validatePrepRecord);
}
export function mergeEpisodePrep(state,records) {
  let added = 0;
  for (const record of records) {
    let site = state.sites.find(s => s.url === record.url);
    if (!site) {site = newSite(record.name,record.url,record.pricingUrl);state.sites.push(site);added++;}
    if(site.ycRank && record.checkedAt <= site.prep.checkedAt) continue;
    site.prep = record;
  }
  if (!state.selectedId) state.selectedId = state.sites[0]?.id || null;
  return added;
}
export function episodeSites(state,filter = 'all') {
  if (filter === 'all') return state.sites;
  return state.sites.filter(s => (s.prep?.route || 'unreviewed') === filter).sort((a,b) => (a.prep?.priority ?? 999)-(b.prep?.priority ?? 999));
}
export function applyEpisodeLabels(site,mode) {
  const review = site.reviews[mode];let copied = 0;
  for (const [field,value] of Object.entries(site.prep?.labels || {})) if (!review[field]) {review[field]=value;review.classificationSources[field]='episode-prep';copied++;}
  if (!review.strategyEvidence && site.prep) {review.strategyEvidence = `${site.prep.checkedAt ? `Public pages checked ${site.prep.checkedAt}. ` : ''}${site.prep.observations}\n${site.prep.sources.map(s => s.url).join('\n')}`;review.classificationSources.strategyEvidence='episode-prep';}
  if (copied) review.updatedAt = now();
  return copied;
}
export function cameraPrefill(site) {
  const target = site.reviews.camera; const from = site.reviews.quick;
  let copied = 0;
  for (const question of questionsFor('camera')) {
    const current = target.answers[question.id], source = from.answers[question.quickSource];
    if (current?.value !== undefined && current.value !== '') continue;
    if (current?.evidence?.trim()) continue;
    if (!source || source.value === '' || source.value === undefined) continue;
    target.answers[question.id] = {...source, copiedFrom: question.quickSource}; copied++;
  }
  let metadataCopied = false;
  for (const field of ['customer','useCase','scenarios',...Object.keys(CLASSIFICATION_FIELDS),'billingUnit','strategyEvidence']) if (!target[field] && from[field]) {
    target[field] = from[field]; metadataCopied = true;
    if (field in CLASSIFICATION_FIELDS || ['billingUnit','strategyEvidence'].includes(field)) target.classificationSources[field] = 'quick';
  }
  if (copied || metadataCopied) target.updatedAt = now();
  return copied;
}
export function draftVerdict(site, mode) {
  const review = site.reviews[mode], data = assess(site,mode);
  const rated = RUBRICS[mode].dimensions.map(d => {
    const ratings = d.questions.map(q => review.answers[q.id]?.value).filter(v => typeof v === 'number');
    return `${d.name}: ${ratings.length ? (ratings.reduce((a,b) => a+b,0)/ratings.length).toFixed(1).replace(/\.0$/, '') + '/5' : 'unscored'}`;
  });
  const failures = data.scores.flatMap(s => s.failed);
  const lines = [`${site.name} — ${rated.join(' · ')}.`];
  if (review.billingUnit || Object.keys(CLASSIFICATION_FIELDS).some(field => review[field])) lines.push(`Pricing strategy: ${strategyLabel(review)}.`);
  lines.push(`Weakest observed: ${data.weakest}.`);
  if (failures.length) lines.push(`Check to discuss: ${failures[0].text} Recorded answer: Fail.`);
  if (!data.complete) lines.push(`${data.total - data.resolved} prompts are still unanswered.`);
  if (mode !== 'deep') lines.push('This is a public pricing impression; delivery margins and implemented controls remain unverified.');
  const missingEvidence = questionsFor(mode).filter(q => review.answers[q.id]?.value && !review.answers[q.id]?.evidence?.trim()).length;
  if (missingEvidence) lines.push(`${missingEvidence} answers still need an evidence note.`);
  return lines.join('\n');
}
export function scoreDimension(dimension, review = emptyReview()) {
  const rated = dimension.questions.filter(q => q.type === 'rating');
  let total = 0, answered = 0, unknown = 0, na = 0, untouched = 0;
  for (const q of rated) {
    const value = review.answers[q.id]?.value;
    if (typeof value === 'number' && value >= 1 && value <= 5) {total += (value - 1) * 25; answered++;}
    else if (value === 'na') na++;
    else {unknown++; if (value === undefined || value === '') untouched++;}
  }
  const applicable = rated.length - na;
  const checks = dimension.questions.filter(q => q.type === 'binary');
  const passed = checks.filter(q => review.answers[q.id]?.value === 'yes');
  const failed = checks.filter(q => review.answers[q.id]?.value === 'no');
  const excluded = checks.filter(q => review.answers[q.id]?.value === 'na');
  return {score: answered ? Math.round(total / answered) : null, answered, applicable, unknown, na, untouched,
    low: applicable ? Math.round(total / applicable) : null,
    high: applicable ? Math.round((total + unknown * 100) / applicable) : null,
    passed: passed.length, failed: failed.map(q => ({id: q.id, text: q.text})),
    gateUnknown: checks.length - passed.length - failed.length - excluded.length, gateNA: excluded.length,
    gateCount: checks.length - excluded.length};
}
export function assess(site, mode) {
  const review = site.reviews[mode];
  const scores = RUBRICS[mode].dimensions.map(d => ({id: d.id, name: d.name, ...scoreDimension(d, review)}));
  const ranked = scores.filter(s => s.score !== null).sort((a, b) => a.score - b.score);
  const allComparable = scores.every(s => s.score !== null);
  const first = ranked[0];
  const ties = first ? ranked.filter(s => s.score === first.score).map(s => s.name) : [];
  const robust = allComparable && ties.length === 1 && scores.every(s => s.id === first.id || first.high < s.low);
  const weakest = !allComparable ? 'More scoring needed' : ties.length > 1 ? `Tie: ${ties.join(' / ')}` : `${first.name}${robust ? '' : ' (provisional)'}`;
  const qs = questionsFor(mode);
  const resolved = qs.filter(q => {const a = review.answers[q.id]; return a?.value !== undefined && a.value !== '';}).length;
  return {scores, weakest, robust, resolved, total: qs.length, complete: resolved === qs.length};
}
export function parseCSV(text) {
  const rows = []; let row = [], field = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {if (quoted && text[i + 1] === '"') {field += '"'; i++;} else quoted = !quoted;}
    else if (c === ',' && !quoted) {row.push(field); field = '';}
    else if ((c === '\n' || c === '\r') && !quoted) {if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); if (row.some(v => v.trim())) rows.push(row); row = []; field = '';}
    else field += c;
  }
  if (quoted) throw new Error('Unclosed quote in CSV.');
  row.push(field); if (row.some(v => v.trim())) rows.push(row);
  return rows;
}
export function parseSites(text) {
  const rows = parseCSV(text);
  if (!rows.length) throw new Error('Add at least one website.');
  const header = rows[0].map(v => v.trim().toLowerCase());
  const urlIndex = header.findIndex(v => ['url', 'website', 'website_url'].includes(v));
  const nameIndex = header.findIndex(v => ['name', 'company', 'company_name'].includes(v));
  const pricingIndex = header.findIndex(v => ['pricing_url', 'pricing_or_docs_url', 'reference_url'].includes(v));
  const errors = [], sites = [];
  const inputs = urlIndex >= 0 ? rows.slice(1) : rows;
  inputs.forEach((row, i) => {
    try {
      let name, url, pricing = '';
      if (urlIndex >= 0) {name = row[nameIndex]; url = row[urlIndex]; pricing = row[pricingIndex] || '';}
      else if (row.length > 1) [name, url, pricing = ''] = row;
      else if (row[0].includes('|')) [name, url, pricing = ''] = row[0].split('|').map(v => v.trim());
      else url = row[0];
      sites.push(newSite(name, url, pricing));
    } catch (e) {errors.push(`Row ${i + (urlIndex >= 0 ? 2 : 1)}: ${e.message}`);}
  });
  if (errors.length) throw new Error(errors.slice(0, 5).join('\n'));
  return sites;
}
export function validateBackup(input) {
  if (input?.format !== FORMAT || input?.schemaVersion !== 1 || !['2.0',RUBRIC_VERSION].includes(input?.rubricVersion)) throw new Error('Choose a UsageTap backup for rubric version 2.0 or 2.1.');
  const state = input.state;
  if (!state || !Array.isArray(state.sites) || state.sites.length > 2000) throw new Error('Invalid or oversized backup.');
  const clean = emptyState(); clean.title = String(state.title || clean.title).slice(0, 500);
  clean.mode = RUBRICS[state.mode] ? state.mode : 'quick';
  const ids = new Set();
  for (const raw of state.sites) {
    const site = newSite(String(raw.name || '').slice(0, 500), raw.url, raw.pricingUrl);
    if (typeof raw.id !== 'string' || !/^[\w-]{1,100}$/.test(raw.id) || ids.has(raw.id)) throw new Error('Invalid or duplicate company ID.');
    site.id = raw.id; ids.add(raw.id); site.createdAt = String(raw.createdAt || site.createdAt);
    if(Number.isInteger(raw.ycRank)&&raw.ycRank>0&&raw.ycRank<=160)site.ycRank=raw.ycRank;
    if(Number.isInteger(raw.position)&&raw.position>0)site.position=raw.position;
    if(raw.previousBrief)site.previousBrief=validatePrepRecord(raw.previousBrief);
    if (raw.prep) site.prep = validatePrepRecord(raw.prep);
    for (const mode of Object.keys(RUBRICS)) {
      const from = raw.reviews?.[mode] || {}; const review = emptyReview();
      for (const key of ['customer', 'useCase', 'scenarios', 'summary', 'nextStep', 'strategyEvidence']) review[key] = String(from[key] || '').slice(0, 30000);
      review.billingUnit = String(from.billingUnit || '').slice(0,500);
      for (const [field,options] of Object.entries(CLASSIFICATION_FIELDS)) {
        if (from[field] && !options.some(o => o.value === from[field])) throw new Error(`Invalid pricing label: ${field}.`);
        review[field] = from[field] || '';
      }
      for (const field of [...Object.keys(CLASSIFICATION_FIELDS),'billingUnit','strategyEvidence']) {
        const source = from.classificationSources?.[field];
        if (source === 'episode-prep' || (source === 'quick' && mode === 'camera')) review.classificationSources[field] = source;
      }
      review.completed = from.completed === true; review.updatedAt = from.updatedAt ? String(from.updatedAt) : null;
      for (const q of questionsFor(mode)) {
        const a = from.answers?.[q.id]; if (!a) continue;
        const choices = q.type === 'rating' ? [1, 2, 3, 4, 5, 'unknown', 'na', ''] : ['yes', 'no', 'unknown', 'na', ''];
        if (!choices.includes(a.value)) throw new Error(`Invalid answer for ${q.id}.`);
        review.answers[q.id] = {value: a.value, evidence: String(a.evidence || '').slice(0, 30000)};
        if (mode === 'camera' && a.copiedFrom === q.quickSource) review.answers[q.id].copiedFrom = q.quickSource;
      }
      site.reviews[mode] = review;
    }
    clean.sites.push(site);
  }
  if(['rank','manual','name','pending','added'].includes(state.order))clean.order=state.order;
  if(typeof state.group==='string')clean.group=state.group;
  clean.selectedId = ids.has(state.selectedId) ? state.selectedId : clean.sites[0]?.id || null;
  return clean;
}
export const backup = state => ({format: FORMAT, schemaVersion: 1, rubricVersion: RUBRIC_VERSION, exportedAt: now(), state});
export function mergeSites(state, sites) {
  const urls = new Set(state.sites.map(s => s.url)); let added = 0;
  for (const site of sites) {if (!urls.has(site.url)) {state.sites.push(site); urls.add(site.url); added++;}}
  if (!state.selectedId) state.selectedId = state.sites[0]?.id || null;
  return added;
}
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
}
export function answersCSV(state, modes = Object.keys(RUBRICS)) {
  const rows = [['company', 'website', 'scorecard', 'dimension', 'question_id', 'question', 'answer', 'evidence', 'reviewed_at', 'copied_from', 'pricing_model', 'entry_offer', 'packaging', 'strategy_evidence', 'episode_route', 'pages_checked', 'episode_hook', 'billing_unit', 'payment_frequency', 'usage_mechanic']];
  for (const site of state.sites) for (const mode of modes) for (const d of RUBRICS[mode].dimensions) for (const q of d.questions) {
    const a = site.reviews[mode].answers[q.id];
    const review = site.reviews[mode];
    rows.push([site.name, site.url, RUBRICS[mode].name, d.name, q.id, q.text, a?.value ?? '', a?.evidence || '', review.updatedAt || '', a?.copiedFrom || '', review.pricingModel, review.entryOffer, review.packaging, review.strategyEvidence,site.prep?.route || 'unreviewed',site.prep?.checkedAt || '',site.prep?.hook || '', review.billingUnit || '', review.paymentFrequency || '', review.usageMechanic || '']);
  }
  return rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}
