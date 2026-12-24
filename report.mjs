import {backup, answersCSV} from './model.mjs';
import {renderReport, reportDocument} from './report-render.mjs';
import {RUBRICS} from './rubric.mjs';
let state, titleSave = Promise.resolve();
const $ = s => document.querySelector(s);
async function load() {const result = await chrome.runtime.sendMessage({type:'load'}); if (!result?.ok) throw new Error(result?.error || 'Could not load local reviews.'); state = result.state;}
function render() {
  $('#report-content').innerHTML = renderReport(state,$('#report-mode').value,true);
  $('#report-title').oninput = event => {
    const title = event.target.value; state.title = title;
    titleSave = titleSave.catch(() => {}).then(() => chrome.runtime.sendMessage({type:'settings',title})).then(result => {if (!result?.ok) throw new Error(result?.error || 'Could not save title.');}).catch(error => {$('#export-status').textContent = error.message; throw error;});
    titleSave.catch(() => {});
  };
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text],{type})); const link = document.createElement('a'); link.href = url; link.download = name; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  $('#export-status').textContent = `${name} requested. Check your Downloads folder.`;
}
const date = () => new Date().toISOString().slice(0,10);
async function action(fn) {try {await titleSave; await load(); await fn();} catch(error) {$('#export-status').textContent = error.message;}}
$('#report-mode').onchange = () => action(render);
$('#json').onclick = () => action(() => download(`usagetap-backup-${date()}.json`,JSON.stringify(backup(state),null,2),'application/json'));
$('#csv').onclick = () => action(() => download(`usagetap-answers-${date()}.csv`,'\uFEFF'+answersCSV(state,$('#report-mode').value === 'both' ? Object.keys(RUBRICS) : [$('#report-mode').value]),'text/csv;charset=utf-8'));
$('#html').onclick = () => action(async () => {const css = await (await fetch('report.css')).text(); download(`usagetap-report-${$('#report-mode').value}-${date()}.html`,reportDocument(state,$('#report-mode').value,css),'text/html;charset=utf-8');});
$('#print').onclick = () => action(() => {render(); window.print();});
chrome.storage.onChanged.addListener((changes,area) => {if (area === 'local' && changes.usageTapReviewState && document.activeElement?.id !== 'report-title') {state = changes.usageTapReviewState.newValue; render();}});
try {await load(); $('#report-mode').value = state.mode; render();} catch(error) {$('#export-status').textContent = error.message;}
