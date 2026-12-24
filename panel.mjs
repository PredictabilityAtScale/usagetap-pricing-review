import {ordered} from './queue.mjs';
import {RUBRICS, questionsFor} from './rubric.mjs';
import {assess, parseSites, draftVerdict, escapeHTML as h,EPISODE_ROUTES,PREP_FORMAT} from './model.mjs';
import {CLASSIFICATION_FIELDS, PRICING_MODELS, strategyLabel} from './strategy.mjs';
const $ = s => document.querySelector(s);
let state, dimension = 'acquire', mutationId = 0, saving = 0, lastSaveFailed = false, episodeFilter = 'all';
let writeChain = Promise.resolve();
const selected = () => state.sites.find(s => s.id === state.selectedId);
const review = () => selected()?.reviews[state.mode];
for (const [field,options] of Object.entries(CLASSIFICATION_FIELDS)) $(`[data-field="${field}"]`).innerHTML = '<option value="">Choose a label…</option>' + options.map(o => `<option value="${o.value}">${h(o.label)}</option>`).join('');
function labelHelp() {
  $('#strategy-summary').textContent = review() ? strategyLabel(review()) : '';
  $('#strategy-help').textContent = PRICING_MODELS.find(o => o.value === review()?.pricingModel)?.description || 'Choose the main way the bill grows. Labels do not change your score.';
  const copied = Object.keys(review()?.classificationSources || {}).length;
  const fromPrep = Object.values(review()?.classificationSources || {}).includes('episode-prep');
  $('#label-source').hidden = !copied; $('#label-source').textContent = copied ? (fromPrep ? 'Some labels supplied by the researched episode brief; confirm against the current page.' : 'Some labels copied from your Quick review; confirm against the page you are recording.') : '';
}
function renderEpisodeBrief() {
  const prep = selected()?.prep; $('#episode-brief').hidden = !prep;
  if (!prep) return;
  $('#episode-route').textContent = EPISODE_ROUTES[prep.route];
  $('#episode-hook').textContent = prep.hook; $('#episode-observations').textContent = prep.observations;
  $('#episode-question').textContent = prep.question ? `Question to leave viewers with: ${prep.question}` : '';
  $('#episode-caveat').textContent = prep.caveat;
  $('#episode-checked').textContent = prep.checkedAt ? `Public pages reviewed ${prep.checkedAt}. Recheck before filming.` : 'Not refreshed. Open the current pages before choosing an episode.';
  $('#episode-sources').innerHTML = prep.sources.map((s,i) => `<button data-source="${i}">${h(s.label)} ↗</button>`).join('');
  $('#episode-draft').disabled = !prep.script; $('#episode-labels').disabled = !Object.keys(prep.labels).length;
}
function toast(text) {$('#toast').textContent = text; $('#toast').hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => $('#toast').hidden = true, 6000);}
async function send(message) {const result = await chrome.runtime.sendMessage(message); if (!result?.ok) throw new Error(result?.error || 'The extension could not save.'); return result;}
function saveLabel() {const el = $('#save-status'); el.classList.toggle('error', lastSaveFailed); el.textContent = lastSaveFailed ? 'Save failed • retry edit' : saving ? 'Saving…' : 'Saved locally';}
function mutate(message) {
  saving++; saveLabel(); const number = ++mutationId;
  const result = writeChain.catch(() => {}).then(() => send(message)).then(result => {
    if (number === mutationId) state = result.state;
    lastSaveFailed = false; return result;
  }).catch(error => {lastSaveFailed = true; toast(error.message); throw error;}).finally(() => {saving--; saveLabel();});
  writeChain = result; return result;
}
function renderSummary() {
  const site = selected(); if (!site) return;
  const data = assess(site, state.mode);
  $('#score-summary').innerHTML = data.scores.map(s => `<button class="score-card" data-dimension="${s.id}" aria-label="${s.name}: ${s.score ?? 'unscored'}"><div class="label">${s.name}</div><div class="number">${s.score === null ? '—' : state.mode === 'camera' ? `${s.score/25+1}<small>/5</small>` : s.score}</div><div class="coverage">${s.answered}/${s.applicable} scored${s.unknown ? ' · provisional' : ''}</div><div class="checks"><span class="${s.failed.length ? 'fail' : ''}">${s.failed.length} fail</span> · ${s.passed} pass${s.gateUnknown ? `<br>${s.gateUnknown} unknown` : ''}</div></button>`).join('');
  $('#weakest').textContent = `Weakest observed: ${data.weakest}${state.mode !== 'deep' ? ' · public evidence only' : ''}`;
  $('#progress').textContent = `${data.resolved}/${data.total} answered`;
  const evidenceGaps = questionsFor(state.mode).filter(q => review().answers[q.id]?.value && !review().answers[q.id]?.evidence?.trim()).length;
  $('#review-warning').textContent = `${data.complete ? 'All questions addressed.' : `${data.total - data.resolved} questions still blank.`}${evidenceGaps ? ` ${evidenceGaps} answers have no evidence note.` : ''}`;
}
function renderQuestions() {
  $('#dimension-tabs').innerHTML = RUBRICS[state.mode].dimensions.map(d => `<button data-dimension="${d.id}" class="${d.id === dimension ? 'active' : ''}">${d.name}</button>`).join('');
  const d = RUBRICS[state.mode].dimensions.find(d => d.id === dimension);
  $('#questions').innerHTML = `<p class="dimension-intro">${h(d.purpose)}</p>` + d.questions.map(q => {
    const a = review().answers[q.id] || {};
    const values = q.type === 'rating' ? [[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5'],['unknown','? Unknown'],['na','N/A']] : [['yes','✓ Pass'],['no','✕ Fail'],['unknown','? Unknown'],['na','N/A']];
    return `<section class="question" data-question="${q.id}"><div class="qid">${q.id} · ${q.type === 'rating' ? 'QUALITY · 1–5' : 'BINARY CHECK'}${a.copiedFrom ? `<span class="copied"> · COPIED FROM ${h(a.copiedFrom)}</span>` : ''}</div><div class="qtext">${h(q.text)}</div><div class="answer-buttons" role="group" aria-label="${h(q.text)}">${values.map(([value, text]) => `<button data-value="${value}" class="${a.value === value ? 'selected' : ''} ${value}" aria-pressed="${a.value === value}">${text}</button>`).join('')}</div><details${a.evidence && state.mode !== 'camera' ? ' open' : ''}><summary>Scoring anchors & evidence${a.evidence ? ' • recorded' : ''}</summary>${q.anchors ? `<div class="anchors">${q.anchors.map((text,i) => `<p><strong>${[1,3,5][i]}</strong> — ${h(text)}</p>`).join('')}<p>Use 2 or 4 between anchors.</p></div>` : ''}${q.help ? `<p class="help">${h(q.help)}</p>` : ''}<label>Evidence / caveat<textarea data-evidence rows="2" placeholder="Page URL, visible terms, or a reason for Unknown / N/A.">${h(a.evidence || '')}</textarea></label></details></section>`;
  }).join('');
  $('#next-round').hidden = state.mode !== 'camera';
  $('#next-round').textContent = dimension === 'protect' ? 'Show verdict ↓' : `Next: ${dimension === 'acquire' ? 'Monetize' : 'Protect'} →`;
}
function render() {
  episodeFilter=state.group||'all';
  if(!ordered(state,episodeFilter).some(s=>s.id===state.selectedId)) episodeFilter='all';
  $('#episode-filter').value=episodeFilter;
  $('#sort').value=state.order||'rank';
  if($('#queue-dialog').open)drawQueue();
  document.querySelectorAll('[data-mode]').forEach(button => button.classList.toggle('active',button.dataset.mode === state.mode));
  document.body.classList.toggle('camera',state.mode === 'camera');
  $('#camera-tools').hidden = state.mode !== 'camera'; $('#draft-box').hidden = true;
  $('#mode-description').textContent = `${RUBRICS[state.mode].time}. ${RUBRICS[state.mode].description}`;
  const site = selected(); $('#empty').hidden = !!site; $('#workspace').hidden = !site;
  if (!site) return;
  const visible = ordered(state,episodeFilter);
  $('#company-select').innerHTML = visible.map((s, i) => `<option value="${s.id}"${s.id === site.id ? ' selected' : ''}>${i + 1}. ${h(s.name)}${s.reviews[state.mode].completed ? ' ✓' : ''}</option>`).join('');
  $('#company-name').textContent = site.name; $('#company-domain').textContent = new URL(site.url).hostname;
  $('#open-pricing').hidden = !site.pricingUrl;
  $('#previous').disabled = visible[0]?.id === site.id; $('#next').disabled = visible.at(-1)?.id === site.id;
  document.querySelectorAll('[data-field]').forEach(el => el.value = review()[el.dataset.field]);
  labelHelp();
  $('#completed').checked = review().completed;
  renderEpisodeBrief();
  if(site.ycRank && $('#episode-brief').dataset.site!==site.id) $('#episode-brief').open=true;
  $('#episode-brief').dataset.site=site.id;
  renderSummary(); renderQuestions();
}
async function navigate(url) {try {await writeChain.catch(() => {}); const win = await chrome.windows.getCurrent(); await send({type:'navigate',url,windowId:win.id});} catch(error) {toast(error.message);}}
async function choose(id, open = true) {try {await mutate({type:'settings',selectedId:id}); render(); if (open) await navigate(selected().url);} catch {}}
$('#q-filter').innerHTML=$('#episode-filter').innerHTML;
function drawQueue(){
  $('#q-sort').value=state.order||'rank';
  $('#q-filter').value=episodeFilter;
  const sites=ordered(state,episodeFilter);
  $('#yc-status').textContent=sites.length+' shown · '+sites.filter(s=>s.reviews[state.mode].completed).length+' completed · '+state.sites.length+' saved';
  $('#queue-list').innerHTML=sites.map((s,i)=>`<div class="queue-item"><span>${i+1}. ${h(s.name)} ${s.reviews[state.mode].completed?'✓':''}<br><small class="muted">${s.ycRank?'YC #'+s.ycRank+' · '+h(s.prep?.labels?.billingUnit||''):h(new URL(s.url).hostname)}</small></span><button aria-label="Move up" data-move="-1" data-id="${s.id}" ${i?'':'disabled'}>↑</button><button aria-label="Move down" data-move="1" data-id="${s.id}" ${i===sites.length-1?'disabled':''}>↓</button><button data-choose="${s.id}">Review</button></div>`).join('');
}
function showQueue(){drawQueue();$('#queue-dialog').showModal();}
async function loadGroup(limit,pack){
  try{
    if(!pack){
      const loaded=state.sites.filter(s=>s.ycRank).map(s=>({...s.prep,priority:s.ycRank}));
      if(loaded.length>=limit){
        const group=limit===40?'top40':'yc';
        await mutate({type:'settings',group,order:'rank',selectedId:state.sites.find(s=>s.ycRank===1).id});
        render();$('#queue-list').scrollTop=0;return;
      }
      else {
        const response=await fetch('yc-local.json');
        if(!response.ok)throw Error('Import your ranked yc-local.json research pack under Other imports first.');
        pack=await response.json();
      }
    }
    await mutate({type:'yc',limit,pack});render();
    $('#queue-list').scrollTop=0;
  }catch(e){$('#yc-status').textContent=e.message;toast(e.message);}
}
$('#yc40').onclick=()=>loadGroup(40);
$('#yc160').onclick=()=>loadGroup(160);
$('#sort').onchange=$('#q-sort').onchange=async e=>{await mutate({type:'settings',order:e.target.value});render()};
async function add(text) {const sites = parseSites(text); const result = await mutate({type:'add',sites}); state = result.state; $('#import-status').textContent = `${result.added} added; ${sites.length - result.added} duplicates skipped.`; render();}
$('#manage').onclick = showQueue; $('#empty-add').onclick = showQueue; $('#close-queue').onclick = () => $('#queue-dialog').close();
$('#add-list').onclick = async () => {try {await add($('#website-list').value); $('#website-list').value = '';} catch(e) {$('#import-status').textContent = e.message;}};
$('#load-cohort').onclick = async () => {try {const response = await fetch('examples/yc-cohort.csv'); if (!response.ok) throw new Error('Cohort list unavailable.'); await add(await response.text());} catch(e) {$('#import-status').textContent = e.message;}};
async function importPrep(prep) {
  const result = await mutate({type:'episode-prep',prep});state=result.state;
  $('#import-status').textContent = `Episode briefs merged; ${result.added} websites added. Your answers were kept. Choose Pricing episodes or Strategy clips in the recording queue.`;
  render();
}
$('#load-prep').onclick = async () => {try {const response=await fetch('examples/episode-prep.json');if (!response.ok) throw new Error('Episode prep unavailable.');await importPrep(await response.json());} catch(e) {$('#import-status').textContent=e.message;}};
$('#import-file').onchange = async event => {
  try {
    const file = event.target.files[0]; if (!file) return; if (file.size > 5_000_000) throw new Error('Choose a file smaller than 5 MB.');
    const text = await file.text();
    if (file.name.toLowerCase().endsWith('.json')) {
      const data = JSON.parse(text);
      if(data.format===PREP_FORMAT && data.rankedYC){await loadGroup(data.records.length,data);return;}
      if (data.format === PREP_FORMAT) {await importPrep(data);return;}
      const {validateBackup} = await import('./model.mjs'); const clean = validateBackup(data);
      if (!confirm(`Restore ${clean.sites.length} companies? This replaces this extension’s current reviews. Export a JSON backup first if you need to keep them.`)) return;
      const result = await mutate({type:'restore',backup:data}); state = result.state;episodeFilter='all';$('#episode-filter').value='all';render(); $('#import-status').textContent = 'Backup restored.';
    } else await add(text);
  } catch(e) {$('#import-status').textContent = e.message;} finally {event.target.value = '';}
};
$('#queue-list').onclick=async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.move){await mutate({type:'move',filter:episodeFilter,id:b.dataset.id,delta:Number(b.dataset.move)});render();}
  if(b.dataset.choose){$('#queue-dialog').close();choose(b.dataset.choose);}
};
$('#company-select').onchange = event => choose(event.target.value);
$('#previous').onclick = () => {const sites=ordered(state,episodeFilter);const index = sites.findIndex(s => s.id === state.selectedId); if (index > 0) choose(sites[index - 1].id);};
$('#next').onclick = () => {const sites=ordered(state,episodeFilter);const index = sites.findIndex(s => s.id === state.selectedId); if (index < sites.length - 1) choose(sites[index + 1].id);};
$('#q-filter').onchange = $('#episode-filter').onchange = async event => {
  const requested=event.target.value;const sites=ordered(state,requested);
  if (!sites.length) {event.target.value=episodeFilter;toast('No websites in that group yet. Load the researched briefs or review the full queue.');return;}
  await mutate({type:'settings',group:requested});episodeFilter=requested;
  if (!sites.some(s => s.id === state.selectedId)) await choose(sites[0].id,false);
  else render();
};
$('#open-site').onclick = () => navigate(selected().url); $('#open-pricing').onclick = () => navigate(selected().pricingUrl);
$('#report').onclick = async () => {try {await writeChain; await chrome.tabs.create({url:chrome.runtime.getURL('report.html')});} catch(e) {toast(e.message);}};
$('#recording').onclick = () => {const on = document.body.classList.toggle('recording'); $('#recording').setAttribute('aria-pressed', String(on)); $('#recording').textContent = on ? 'Standard view' : 'Recording view';};
$('#episode-sources').onclick = event => {const button=event.target.closest('[data-source]');if (button) navigate(selected().prep.sources[Number(button.dataset.source)].url);};
$('#episode-draft').onclick = () => {
  $('#draft-preview').value=selected().prep.script;$('#draft-box').hidden=false;
  $('#use-draft').textContent=review().summary?'Replace finding with this draft':'Use this draft';$('#draft-box').scrollIntoView({behavior:'smooth',block:'center'});
};
$('#episode-labels').onclick = async () => {try {const result=await mutate({type:'episode-labels',id:selected().id,mode:state.mode});state=result.state;render();toast(`${result.added} blank labels filled. Scores and existing labels kept.`);} catch {}};
$('#copy-quick').onclick = async () => {try {const result = await mutate({type:'prefill',id:selected().id}); state = result.state; render(); toast(`${result.added} matching answers copied; blank pricing labels also filled from Quick. Existing On-camera entries kept.`);} catch {}};
$('#draft-verdict').onclick = async () => {try {await writeChain; $('#draft-preview').value = draftVerdict(selected(),state.mode); $('#draft-box').hidden = false; $('#use-draft').textContent = review().summary ? 'Replace finding with this draft' : 'Use this draft'; $('#draft-box').scrollIntoView({behavior:'smooth',block:'center'});} catch(error) {toast(error.message);}};
$('#use-draft').onclick = async () => {try {const value = $('#draft-preview').value; await mutate({type:'update',id:selected().id,mode:state.mode,field:'summary',value}); $('[data-field="summary"]').value = value; $('#draft-box').hidden = true; toast('Draft saved as your editable finding.');} catch {}};
$('#next-round').onclick = () => {if (dimension === 'protect') {document.querySelector('.verdict').scrollIntoView({behavior:'smooth',block:'start'}); return;} dimension = dimension === 'acquire' ? 'monetize' : 'protect'; renderQuestions();};
document.querySelectorAll('[data-mode]').forEach(el => el.onclick = async () => {try {await mutate({type:'settings',mode:el.dataset.mode}); render();} catch {}});
function switchDimension(event) {const button = event.target.closest('[data-dimension]'); if (button) {dimension = button.dataset.dimension; renderQuestions();}}
$('#dimension-tabs').onclick = switchDimension; $('#score-summary').onclick = switchDimension;
$('#questions').onclick = event => {
  const button = event.target.closest('[data-value]'); if (!button) return;
  const card = button.closest('[data-question]'), id = card.dataset.question;
  const raw = button.dataset.value; const value = /^[1-5]$/.test(raw) ? Number(raw) : raw;
  const a = review().answers[id] || {evidence:''}; a.value = a.value === value ? '' : value; review().answers[id] = a;
  delete a.copiedFrom; card.querySelector('.copied')?.remove();
  card.querySelectorAll('[data-value]').forEach(b => {const match = String(a.value) === b.dataset.value; b.classList.toggle('selected',match); b.setAttribute('aria-pressed',String(match));});
  renderSummary(); mutate({type:'update',id:selected().id,mode:state.mode,questionId:id,value:a.value}).then(renderSummary).catch(() => {});
};
$('#questions').oninput = event => {
  const input = event.target.closest('[data-evidence]'); if (!input) return;
  const id = input.closest('[data-question]').dataset.question; const a = review().answers[id] || {value:''}; a.evidence = input.value; review().answers[id] = a;
  renderSummary(); mutate({type:'update',id:selected().id,mode:state.mode,questionId:id,evidence:input.value}).catch(() => {});
};
document.querySelectorAll('[data-field]').forEach(el => el.oninput = () => {
  review()[el.dataset.field] = el.value; delete review().classificationSources[el.dataset.field]; labelHelp();
  mutate({type:'update',id:selected().id,mode:state.mode,field:el.dataset.field,value:el.value}).catch(() => {});
});
$('#completed').onchange = () => {review().completed = $('#completed').checked; mutate({type:'update',id:selected().id,mode:state.mode,field:'completed',value:$('#completed').checked}).then(()=>{if(state.order==='pending')render()}).catch(() => {});};
try {state = (await send({type:'load'})).state;
if(!state.sites.some(s=>s.ycRank) && location.pathname.endsWith('sidepanel.html')){
  const pack=await fetch('yc-local.json').then(r=>r.ok?r.json():null).catch(()=>null);
  if(pack)await loadGroup(160,pack);
}
render(); saveLabel();} catch(error) {toast(error.message); $('#save-status').textContent = 'Unable to load';}
