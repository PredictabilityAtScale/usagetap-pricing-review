import {emptyState, mergeSites, validateBackup, normalizeUrl, upgradeState, cameraPrefill,validateEpisodePrep,mergeEpisodePrep,applyEpisodeLabels} from './model.mjs';
import {RUBRICS, RUBRIC_VERSION, questionsFor} from './rubric.mjs';
import {CLASSIFICATION_FIELDS} from './strategy.mjs';
import {loadYC,orders,move} from './queue.mjs';
const KEY = 'usageTapReviewState';
let pending = Promise.resolve();
chrome.sidePanel.setPanelBehavior({openPanelOnActionClick: true}).catch(console.error);
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return false;
  const task = pending.catch(() => {}).then(async () => {
    if (message.type === 'navigate') {
      const url = normalizeUrl(message.url);
      const {reviewTabs = {}} = await chrome.storage.session.get('reviewTabs');
      const windowId = Number(message.windowId); const oldId = reviewTabs[windowId]; let tab;
      if (oldId) {try {const old = await chrome.tabs.get(oldId); if (old.windowId === windowId) tab = await chrome.tabs.update(oldId, {url, active: true});} catch {}}
      if (!tab) tab = await chrome.tabs.create({url, active: true, windowId});
      reviewTabs[windowId] = tab.id; await chrome.storage.session.set({reviewTabs});
      return {ok: true};
    }
    const stored = (await chrome.storage.local.get(KEY))[KEY];
    const needsUpgrade = stored && stored.rubricVersion !== RUBRIC_VERSION;
    let state = upgradeState(stored || emptyState());
    if (message.type === 'load') {
      if (needsUpgrade) await chrome.storage.local.set({[KEY]:state});
      return {ok: true, state};
    }
    let result;
    if(message.type==='yc'){
      const limit=message.limit===40?40:160;
      result=loadYC(state,message.pack,limit);
    } else if(message.type==='move') move(state,message.id,message.delta,message.filter);
    else if (message.type === 'add') {result = mergeSites(state, message.sites);state.group='all';}
    else if (message.type === 'episode-prep') result = mergeEpisodePrep(state,validateEpisodePrep(message.prep));
    else if (message.type === 'restore') state = validateBackup(message.backup);
    else if (message.type === 'settings') {
      if(orders.includes(message.order))state.order=message.order;
      if(typeof message.group==='string')state.group=message.group;
      if (message.mode && RUBRICS[message.mode]) state.mode = message.mode;
      if ('title' in message) state.title = String(message.title).slice(0, 500);
      if ('selectedId' in message && state.sites.some(s => s.id === message.selectedId)) state.selectedId = message.selectedId;
    } else if (message.type === 'prefill') {
      const site = state.sites.find(s => s.id === message.id); if (!site) throw new Error('Company not found.');
      result = cameraPrefill(site);
    } else if (message.type === 'episode-labels') {
      const site = state.sites.find(s => s.id === message.id); if (!site || !RUBRICS[message.mode]) throw new Error('Unknown company or scorecard.');
      result = applyEpisodeLabels(site,message.mode);
    } else if (message.type === 'update') {
      const site = state.sites.find(s => s.id === message.id); if (!site) throw new Error('Company not found.');
      if (!RUBRICS[message.mode]) throw new Error('Unknown scorecard.');
      const review = site.reviews[message.mode];
      if (message.questionId) {
        const q = questionsFor(message.mode).find(q => q.id === message.questionId); if (!q) throw new Error('Unknown question.');
        const answer = review.answers[q.id] || {value: '', evidence: ''};
        if ('value' in message) {
          const values = q.type === 'rating' ? [1,2,3,4,5,'unknown','na',''] : ['yes','no','unknown','na',''];
          if (!values.includes(message.value)) throw new Error('Invalid answer.'); answer.value = message.value;
          delete answer.copiedFrom;
        }
        if ('evidence' in message) answer.evidence = String(message.evidence).slice(0, 30000);
        review.answers[q.id] = answer;
      } else if (message.field in CLASSIFICATION_FIELDS) {
        if (message.value !== '' && !CLASSIFICATION_FIELDS[message.field].some(o => o.value === message.value)) throw new Error('Unknown pricing label.');
        review[message.field] = message.value; delete review.classificationSources[message.field];
      } else if (['customer','useCase','scenarios','summary','nextStep','strategyEvidence','billingUnit'].includes(message.field)) {
        review[message.field] = String(message.value).slice(0, message.field === 'billingUnit' ? 500 : 30000);
        if (['strategyEvidence','billingUnit'].includes(message.field)) delete review.classificationSources[message.field];
      }
      else if (message.field === 'completed') review.completed = message.value === true;
      else throw new Error('Unknown review field.');
      review.updatedAt = new Date().toISOString();
    } else if (message.type !== 'add' && message.type !== 'restore' && message.type !== 'settings') throw new Error('Unknown action.');
    await chrome.storage.local.set({[KEY]: state});
    return {ok: true, state, added: result};
  });
  pending = task;
  task.then(respond, error => respond({ok: false, error: error.message}));
  return true;
});
