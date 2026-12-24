export const RUBRIC_VERSION = '2.1';
const q = (id, text, anchors, help = '') => ({id, text, type: 'rating', anchors, help});
const gate = (id, text, help = '') => ({id, text, type: 'binary', help});
const dim = (id, name, purpose, questions) => ({id, name, purpose, questions});
export const RUBRICS = {
  camera: {
    name: 'On-camera snapshot', short: 'On-camera', time: 'Aim for 60–90 seconds',
    description: 'Six prompts from the visible pricing page. A first impression for the episode; keep Quick and Deep for fuller assessments.',
    dimensions: [
      dim('acquire', 'Acquire', 'Getting in: is the starting offer obvious?', [
        {...q('CA1', 'How clear is the starting offer?', ['The right starting offer is hard to identify', 'I can identify it with some interpretation', 'The target buyer and starting offer are immediately clear']), quickSource: 'QA1'},
        {...gate('CA2', 'Is there an obvious next step to try or buy?', 'A demo, trial, contact-sales, or purchase route can pass.'), quickSource: 'QA6'}
      ]),
      dim('monetize', 'Monetize', 'Paying: can I make sense of the bill?', [
        {...q('CM1', 'How easily can I work out what I’ll pay?', ['I cannot estimate it from public information', 'I can estimate it with some interpretation', 'Published units, rates, and terms make it easy']), quickSource: 'QM1'},
        {...gate('CM2', 'Are the billing unit and allowance spelled out?', 'For a flat fee, the plan or seat can be the unit; a feature-only plan can state that no usage allowance applies.'), quickSource: 'QM5'}
      ]),
      dim('protect', 'Protect', 'Avoiding surprises: what happens at the limit?', [
        {...q('CP1', 'How clear is what happens when I hit a limit?', ['No public explanation found', 'The main consequence is stated, with gaps', 'Overage, upgrade, slowdown, or stop behavior is explicit']), quickSource: 'QP1'},
        {...gate('CP2', 'Is the allowance or spending-boundary behavior stated?', 'For a fixed fee without an allowance, look for explicit billing behavior. A missing disclosure does not prove a missing control.'), quickSource: 'QP5'}
      ])
    ]
  },
  quick: {
    name: 'Quick pricing review', short: 'Quick', time: 'About 5–10 minutes',
    description: 'Public pricing pages and docs. Scores visible offer design and disclosure, not verified customer outcomes, delivery margins, or implemented controls.',
    dimensions: [
      dim('acquire', 'Acquire', 'Can the right buyer understand the offer and start?', [
        q('QA1', 'How clearly can the target buyer identify a suitable starting offer?', ['No clear starting offer', 'Identifiable with some interpretation', 'Suitable buyer and starting offer are immediately clear']),
        q('QA2', 'How clearly is a practical way to evaluate the core use case offered?', ['No evaluation route described', 'Demo, trial, or pilot exists but scope is vague', 'Evaluation route and representative capabilities are explicit'], 'A sales-led demo or paid pilot can score as well as a free trial.'),
        q('QA3', 'How proportionate is the stated entry commitment to evaluating the offer?', ['Large commitment before evaluation', 'Some manageable restrictions or commitments', 'Small, reversible commitment suited to the stated buyer'], 'Look at minimum seats, annual commitments, trial terms, and cancellation.'),
        q('QA4', 'How well does the entry package include a useful first use case?', ['Core use case is blocked by the entry package', 'Useful but materially constrained first use case', 'Published inclusions support a coherent first use case'], 'Assess the published package; do not infer actual customer ROI.'),
        gate('QA5', 'Is an entry price or a clear quote-request route published?'),
        gate('QA6', 'Is the next step to evaluate or purchase explicitly available?')
      ]),
      dim('monetize', 'Monetize', 'Can buyers understand the bill and a sensible growth path?', [
        q('QM1', 'How easily can a buyer estimate the bill from the published mechanics?', ['Cannot estimate from public information', 'Estimate needs interpretation or several pages', 'Units, rates, and terms support a reproducible estimate'], 'A custom quote can be appropriate but its undisclosed mechanics remain unverified.'),
        q('QM2', 'How clearly are each plan’s inclusions and exclusions described?', ['Material inclusions are missing', 'Main inclusions are clear with some gaps', 'Features, usage, seats, and exclusions are explicit']),
        q('QM3', 'How clear and gradual is the published path to a larger paid offer?', ['No expansion path or a severe unexplained jump', 'A workable path with some discontinuities', 'Explicit upgrade triggers and proportionate price steps']),
        q('QM4', 'How well do published offers fit light, typical, and heavy target users?', ['Only one target usage level has a workable offer', 'Two target usage levels have workable offers', 'All three have a coherent offer or quote route'], 'Define the three usage scenarios first; stay within the stated target segment.'),
        gate('QM5', 'Are the billing unit and included allowance explicitly stated?', 'For a flat fee, the plan or seat can be the unit; feature-only plans can have no usage allowance.'),
        gate('QM6', 'Is the treatment of supported automated usage explicitly stated?', 'N/A if automation is neither supported nor material. Included automation can pass without a separate fee.')
      ]),
      dim('protect', 'Protect', 'Can buyers discover the financial boundaries?', [
        q('QP1', 'How clearly are allowance-limit consequences documented?', ['No public explanation found', 'Main consequence stated with important gaps', 'Overages, upgrade, slowdown, or stop behavior is explicit'], 'A fixed-fee plan without an allowance can explain that no usage charge applies.'),
        q('QP2', 'How predictably can a buyer estimate the bill at heavy or 10× usage?', ['Material charges or pricing boundaries are undisclosed', 'Estimate possible with qualifications', 'Public rates or caps support a reproducible estimate'], 'This examines the customer bill, not provider profitability.'),
        q('QP3', 'How clearly are usage visibility and billing warnings documented?', ['No public description found', 'Some visibility or warnings described', 'Visibility, warning triggers, and timing are explicit'], 'Score documentation quality; do not infer that undisclosed features are absent.'),
        q('QP4', 'How clearly can a buyer discover the maximum financial commitment?', ['Potential commitment cannot be established publicly', 'A boundary exists with material qualifications', 'Fixed bill, enforced spend cap, or approval boundary is clearly described'], 'A warning or a per-minute rate limit alone does not establish a spending ceiling.'),
        gate('QP5', 'Is behavior at the allowance or spending boundary explicitly stated?'),
        gate('QP6', 'Are any unlimited or fair-use claims bounded by stated terms?', 'N/A if neither claim is made. A failure means missing public terms, not proven operational exposure.')
      ])
    ]
  },
  deep: {
    name: 'Deep economics & risk', short: 'Deep', time: 'Evidence-led investigation',
    description: 'Use interviews, measured costs, representative usage, and verified controls. Cost and risk claims need evidence; mark unavailable information Unknown.',
    dimensions: [
      dim('acquire', 'Acquire', 'Does the offer deliver credible initial customer value?', [
        q('DA1', 'How clearly can the target customer identify the right starting offer?', ['Suitable offer is hard to identify', 'Offer is identifiable with explanation', 'Suitable starting offer is immediately clear']),
        q('DA2', 'How easily can a prospect verify meaningful value before a major commitment?', ['No practical evaluation route', 'Evaluation requires substantial effort', 'Representative value is easy to verify through trial, demo, or pilot']),
        q('DA3', 'How compelling is the entry price relative to initial customer value?', ['Expected benefit falls below cost', 'Credible payoff in typical cases', 'Strong payoff under conservative assumptions'], 'Document the benefit and cost assumptions; distinguish measured outcomes from modeled estimates.'),
        q('DA4', 'How proportionate is the initial commitment to the buyer’s uncertainty?', ['Large commitment before value is established', 'Some avoidable restrictions', 'Commitment matches evidence available to the buyer']),
        q('DA5', 'How smoothly does evaluation lead into a useful paid offering?', ['Dead end or disruptive transition', 'Workable transition with friction', 'Clear transition preserves demonstrated value']),
        gate('DA6', 'Can a prospect obtain the entry price or quote before committing?'),
        gate('DA7', 'Can a prospect evaluate the core use case before a long-term commitment?'),
        gate('DA8', 'Is the next step to purchase explicitly available?')
      ]),
      dim('monetize', 'Monetize', 'Does revenue capture real customer value and expansion?', [
        q('DM1', 'How easily can a customer estimate the bill from the pricing mechanics?', ['Bill cannot be reproduced', 'Estimate requires effort', 'Reproducible estimate from units, rates, and inclusions']),
        q('DM2', 'How closely does the pricing unit track customer value?', ['Charges grow independently of value', 'Reasonable but imperfect proxy', 'Charges consistently track meaningful value']),
        q('DM3', 'How well do offers fit light, typical, and heavy target users?', ['Only one usage level has a viable offer', 'Two levels work well', 'All three have economically sensible offers']),
        q('DM4', 'How effectively can pricing capture additional customer value?', ['Major value expansion creates little revenue expansion', 'Some expansion captured with gaps', 'Clear paths capture additional value without punitive jumps']),
        q('DM5', 'How well does pricing account for automated or non-human usage?', ['Material automated value escapes the model', 'Automation covered with meaningful gaps', 'Suitable fees, units, or packages capture automated value'], 'N/A if automation is neither supported nor material.'),
        gate('DM6', 'Are the billing unit and applicable rates explicitly defined?'),
        gate('DM7', 'Is the trigger for additional payment explicitly defined?'),
        gate('DM8', 'Is the commercial treatment of supported automated usage explicitly defined?')
      ]),
      dim('protect', 'Protect', 'Are economics sustainable and extreme exposure contained?', [
        q('DP1', 'How sustainably does paid revenue cover delivery costs at typical and 10× usage?', ['Routine paid use loses money', 'Typical use works but 10× materially erodes margin', 'Both scenarios preserve a reasonable delivery margin'], 'Include relevant compute, third-party services, support, and payment costs; document cost assumptions.'),
        q('DP2', 'How clearly are the consequences of reaching an allowance or limit explained?', ['Unclear or surprising consequences', 'Main consequences explained with gaps', 'Charges, restrictions, and next steps explicit']),
        q('DP3', 'How effectively can customers anticipate and control spending?', ['Little visibility or control', 'Warnings and visibility with limited control', 'Forecasts, timely warnings, and effective spending controls']),
        q('DP4', 'How effectively is provider loss contained during 100× usage or abuse?', ['Large losses accumulate unchecked', 'Controls reduce exposure but need intervention', 'Enforced controls contain exposure within a defined budget or period']),
        q('DP5', 'How effectively are customers protected from compromised-access charges?', ['Unauthorized use can create substantial charges', 'Some controls with material residual exposure', 'Limits, access controls, and incident policies contain exposure']),
        gate('DP6', 'Does revenue cover ongoing delivery costs of typical paid usage?'),
        gate('DP7', 'Do enforced controls bound provider loss from runaway usage?'),
        gate('DP8', 'Is customer financial exposure from compromised access bounded?')
      ])
    ]
  }
};
export const questionsFor = mode => RUBRICS[mode].dimensions.flatMap(d => d.questions);
