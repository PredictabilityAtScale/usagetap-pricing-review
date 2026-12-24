import {RUBRICS, RUBRIC_VERSION} from './rubric.mjs';
import {assess, escapeHTML as h,EPISODE_ROUTES} from './model.mjs';
import {strategyLabel} from './strategy.mjs';
const answerLabel = value => typeof value === 'number' ? `${value}/5` : ({yes:'Pass',no:'Fail',unknown:'Unknown',na:'N/A','':'Not answered'}[value] || 'Not answered');
const note = value => h(value || 'Not recorded');
const displayedScore = (value,mode) => value === null ? '—' : mode === 'camera' ? value/25+1 : value;
const scoreScale = mode => mode === 'camera' ? '/5' : '/100';

function scoreCard(s,mode) {
  return `<div class="dimension-score">${s.name}<strong>${displayedScore(s.score,mode)}${s.score === null ? '' : scoreScale(mode)}</strong>
    <small>${s.answered}/${s.applicable} quality questions scored${s.na ? ` · ${s.na} N/A` : ''}</small>
    <small>${s.unknown ? `Possible range: ${displayedScore(s.low,mode)}–${displayedScore(s.high,mode)} · provisional` : 'No unanswered applicable quality questions'}</small>
    <small>${s.passed} pass · <span class="${s.failed.length ? 'fail' : ''}">${s.failed.length} fail</span> · ${s.gateUnknown} unknown${s.gateNA ? ` · ${s.gateNA} N/A` : ''}</small></div>`;
}
function answersTable(site,mode,dimension) {
  const review = site.reviews[mode];
  return `<h3 class="section-title">${dimension.name}</h3><table class="answer-table"><thead><tr><th>Question</th><th class="answer">Answer</th><th>Evidence / caveat</th></tr></thead><tbody>${dimension.questions.map(q => {
    const a = review.answers[q.id];
    return `<tr><td>${q.id} · ${h(q.text)}</td><td class="answer ${a?.value === 'no' ? 'fail' : a?.value === 'yes' ? 'pass' : ''}">${answerLabel(a?.value)}</td><td class="evidence">${note(a?.evidence)}${a?.copiedFrom ? `<br><small>Copied from Quick ${h(a.copiedFrom)}.</small>` : ''}</td></tr>`;
  }).join('')}</tbody></table>`;
}
function companyReport(site,mode) {
  const data = assess(site,mode), review = site.reviews[mode];
  const failures = data.scores.flatMap(s => s.failed.map(q => ({...q,dimension:s.name})));
  return `<article class="company-report"><h2>${h(site.name)}</h2>
    <p class="links"><a href="${h(site.url)}" target="_blank" rel="noopener noreferrer">${h(site.url)}</a>${site.pricingUrl ? ` · <a href="${h(site.pricingUrl)}" target="_blank" rel="noopener noreferrer">Pricing / reference</a>` : ''}</p>
    <p class="status">${h(RUBRICS[mode].name)} · ${review.completed ? 'Marked reviewed' : 'In progress'} · ${data.resolved}/${data.total} questions addressed${review.updatedAt ? ` · Last edited ${h(review.updatedAt)}` : ''}</p>
    ${site.prep ? `<div class="prep-report"><strong>${h(EPISODE_ROUTES[site.prep.route])} · ${h(site.prep.hook)}</strong><p>${h(site.prep.observations)}</p><p>${h(site.prep.caveat)}</p><p>${site.prep.sources.map(s => `<a href="${h(s.url)}" target="_blank" rel="noopener noreferrer">${h(s.label)}</a>`).join(' · ')}</p><small>${site.prep.checkedAt ? `Public pages checked ${h(site.prep.checkedAt)}.` : 'Not refreshed.'} This preparation does not prefill scores.</small></div>` : ''}
    <div class="context"><p><strong>Pricing strategy</strong>${h(strategyLabel(review))}${Object.keys(review.classificationSources || {}).length ? `<br><small>Some labels supplied by ${Object.values(review.classificationSources).includes('episode-prep') ? 'the episode brief' : 'Quick'}.</small>` : ''}</p><p><strong>Strategy evidence</strong>${note(review.strategyEvidence)}</p><p><strong>Target buyer</strong>${note(review.customer)}</p><p><strong>Core use case</strong>${note(review.useCase)}</p><p><strong>Usage scenarios</strong>${note(review.scenarios)}</p><p><strong>Weakest observed dimension</strong>${h(data.weakest)}</p></div>
    <div class="score-line">${data.scores.map(s => scoreCard(s,mode)).join('')}</div>
    ${review.summary ? `<div class="takeaway"><strong>Finding</strong><br>${h(review.summary)}</div>` : ''}
    ${review.nextStep ? `<div class="takeaway"><strong>First recommendation</strong><br>${h(review.nextStep)}</div>` : ''}
    ${failures.length ? `<div class="risk"><strong>${mode !== 'deep' ? 'Public evidence checks that failed' : 'Fundamentals that failed'}</strong><ul>${failures.map(q => `<li>${h(q.dimension)} · ${h(q.text)}</li>`).join('')}</ul>${mode !== 'deep' ? 'A disclosure failure does not prove that an operational control is absent.' : 'Review these failures separately from the quality averages.'}</div>` : ''}
    ${RUBRICS[mode].dimensions.map(d => answersTable(site,mode,d)).join('')}</article>`;
}
function overview(state,mode) {
  return `<div class="table-scroll"><table class="overview"><thead><tr><th>Company</th><th>Pricing strategy</th><th>Acquire ${scoreScale(mode)}</th><th>Monetize ${scoreScale(mode)}</th><th>Protect ${scoreScale(mode)}</th><th>Weakest observed</th><th>Binary checks</th></tr></thead><tbody>${state.sites.map(site => {
    const data = assess(site,mode), review = site.reviews[mode];
    const fails = data.scores.reduce((n,s) => n+s.failed.length,0), unknown = data.scores.reduce((n,s) => n+s.gateUnknown,0);
    return `<tr><td>${h(site.name)}<small>${review.completed ? 'Reviewed' : 'In progress'}${site.prep ? ` · ${h(EPISODE_ROUTES[site.prep.route])}` : ''}</small></td><td>${h(strategyLabel(review))}</td>${data.scores.map(s => `<td><strong>${displayedScore(s.score,mode)}</strong><small>${s.answered}/${s.applicable} scored${s.unknown ? ' · provisional' : ''}</small></td>`).join('')}<td>${h(data.weakest)}</td><td><span class="${fails ? 'fail' : ''}">${fails} fail</span><small>${unknown} unknown</small></td></tr>`;
  }).join('')}</tbody></table></div>`;
}
export function renderReport(state,mode = 'quick',editable = false) {
  const modes = mode === 'both' ? Object.keys(RUBRICS) : [mode];
  const title = editable ? `<input id="report-title" class="report-title title-input" aria-label="Report title" value="${h(state.title)}">` : `<h1 class="report-title">${h(state.title)}</h1>`;
  if (!state.sites.length) return `${title}<p class="subtitle">Your local pricing-review workspace</p><div class="empty">No websites yet. Open the extension panel and add a website queue to begin.</div>`;
  return `<span class="eyebrow">USAGETAP · PRICING STRATEGY SERIES</span>${title}<p class="subtitle">${state.sites.length} companies · Rubric ${RUBRIC_VERSION} · Local review data</p>${modes.map(mode => {
    const rubric = RUBRICS[mode];
    const scoring = mode === 'camera' ? 'Each dimension displays one direct 1–5 rating.' : 'Quality questions have equal weight within each dimension. Scores use 25 × (average answered rating − 1).';
    return `<h2 class="mode-heading">${h(rubric.name)}</h2><p class="method">${h(rubric.description)} ${scoring} Unknown and N/A are excluded from the displayed average. Ranges assign missing applicable answers first 1, then 5. Binary checks and pricing-strategy labels remain separate from quality scores. Scores from different depths should not be combined.</p>${overview(state,mode)}${state.sites.map(site => companyReport(site,mode)).join('')}`;
  }).join('')}<footer>These are editorial assessments, not validated predictions of company performance. On-camera and Quick evaluate public pricing impressions and disclosure. Deep depends on the cost and control evidence recorded by the reviewer. A missing disclosure is not proof that a capability is absent. Pricing model labels describe the billing basis; entry-offer and packaging tags describe separate choices. No overall score combines the three dimensions or the three depths.</footer>`;
}
export function reportDocument(state,mode,css) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; base-uri 'none'"><title>${h(state.title)}</title><style>${css}</style></head><body><main>${renderReport(state,mode)}</main></body></html>`;
}
