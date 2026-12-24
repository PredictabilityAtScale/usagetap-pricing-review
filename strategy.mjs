export const PRICING_MODELS = [
  {value:'flat',label:'Flat-rate',description:'A fixed price for a defined offer. May be recurring or one-time.'},
  {value:'seat',label:'Per user / seat',description:'The bill scales with the number of people covered, including employees or learners.'},
  {value:'usage',label:'Usage-based',description:'The bill scales with consumption, such as calls, tokens, minutes, or credits.'},
  {value:'outcome',label:'Outcome-based',description:'Payment is tied to a defined completed result or successful outcome.'},
  {value:'transaction',label:'Transaction fee / take rate',description:'A fee per commercial transaction or a percentage of transaction value.'},
  {value:'hybrid',label:'Hybrid',description:'Two or more separately charged components, such as a platform fee plus usage. Describe the mix in the evidence note.'},
  {value:'undisclosed',label:'Not disclosed',description:'Public information does not establish what determines the bill. Contact sales alone is not a pricing model.'}
];
export const ENTRY_OFFERS = [
  {value:'waitlist',label:'Waitlist / early access'},
  {value:'audit',label:'Free audit / assessment'},
  {value:'freemium',label:'Free tier / freemium'}, {value:'trial',label:'Free trial'},
  {value:'pilot',label:'Paid trial / pilot'}, {value:'paid',label:'Paid from start'},
  {value:'sales',label:'Demo / contact sales'}, {value:'mixed',label:'Multiple entry routes'},
  {value:'undisclosed',label:'Not disclosed'}
];
export const PACKAGING = [
  {value:'single',label:'Single offer'}, {value:'tiers',label:'Tiered plans'},
  {value:'addons',label:'Add-ons / modular'}, {value:'custom',label:'Custom package'},
  {value:'undisclosed',label:'Not disclosed'}
];
export const PAYMENT_FREQUENCIES = [
  {value:'recurring',label:'Subscription / recurring'},
  {value:'monthly',label:'Monthly'}, {value:'annual',label:'Annual'},
  {value:'once',label:'One-time'}, {value:'multiple',label:'Multiple payment frequencies'},
  {value:'undisclosed',label:'Not disclosed'}
];
export const USAGE_MECHANICS = [
  {value:'credits',label:'Credits'}, {value:'prepaid',label:'Prepaid balance'},
  {value:'payg',label:'Pay as you go'}, {value:'allowance',label:'Included allowance'},
  {value:'combined',label:'Combined usage mechanics'}, {value:'undisclosed',label:'Not disclosed'}
];
export const CLASSIFICATION_FIELDS = {pricingModel:PRICING_MODELS,entryOffer:ENTRY_OFFERS,packaging:PACKAGING,paymentFrequency:PAYMENT_FREQUENCIES,usageMechanic:USAGE_MECHANICS};
export function optionLabel(field,value) {return CLASSIFICATION_FIELDS[field]?.find(o => o.value === value)?.label || '';}
export function strategyLabel(review) {
  const labels = ['entryOffer','pricingModel'].map(field => optionLabel(field,review[field])).filter(Boolean);
  if (review.billingUnit?.trim()) labels.push(`Bill unit: ${review.billingUnit.trim()}`);
  labels.push(...['packaging','paymentFrequency','usageMechanic'].map(field => optionLabel(field,review[field])).filter(Boolean));
  return labels.join(' · ') || 'Unlabeled';
}
