import {validateEpisodePrep, newSite, episodeSites, applyEpisodeLabels} from './model.mjs';
export const orders=['rank','manual','name','pending','added'];
export function ordered(state,filter='all'){
  const list=filter==='yc' || filter==='top40'
    ? state.sites.filter(s=>s.ycRank && (filter==='yc'||s.ycRank<=40))
    : [...episodeSites(state,filter)];
  const rank=s=>s.ycRank??(10000+(s.prep?.priority??999));
  switch(state.order){
    case 'manual':return list.sort((a,b)=>(a.position??Infinity)-(b.position??Infinity)||rank(a)-rank(b));
    case 'name':return list.sort((a,b)=>a.name.localeCompare(b.name));
    case 'pending':return list.sort((a,b)=>Number(a.reviews[state.mode].completed)-Number(b.reviews[state.mode].completed)||rank(a)-rank(b));
    case 'added':return state.sites.filter(s=>list.includes(s));
    default:return list.sort((a,b)=>rank(a)-rank(b));
  }
}
export function move(state,id,delta,filter){
  const visible=ordered(state,filter),i=visible.findIndex(s=>s.id===id);
  if(i<0||![1,-1].includes(delta)||!visible[i+delta])return;
  const all=ordered(state),a=all.indexOf(visible[i]),b=all.indexOf(visible[i+delta]);
  [all[a],all[b]]=[all[b],all[a]];
  all.forEach((s,k)=>s.position=k+1);
  state.order='manual';
}
const key=url=>{const u=new URL(url);return u.host.replace(/^www\./,'')+u.pathname.replace(/\/$/,'')+u.search};
export function loadYC(state,pack,limit){
  const records=validateEpisodePrep(pack).sort((a,b)=>a.priority-b.priority).slice(0,limit);
  if(records.length!==limit || records.some((r,i)=>r.priority!==i+1) || new Set(records.map(r=>key(r.url))).size!==limit)throw Error('Expected a ranked research pack with unique websites.');
  let added=0;
  for(const r of records){
    let site=state.sites.find(s=>key(s.url)===key(r.url));
    if(!site){site=newSite(r.name,r.url,r.pricingUrl);state.sites.push(site);added++}
    if(site.prep && !site.ycRank)site.previousBrief=site.prep;
    site.ycRank=r.priority;site.prep=r;site.pricingUrl ||= r.pricingUrl;
    for(const mode of Object.keys(site.reviews)){
      const rev=site.reviews[mode];
      if(rev.completed || rev.updatedAt || Object.keys(rev.answers).length)continue;
      const before=rev.updatedAt;applyEpisodeLabels(site,mode);rev.updatedAt=before;
    }
  }
  state.order='rank';state.group=limit===40?'top40':'yc';
  state.selectedId=ordered(state,state.group)[0].id;
  return added;
}
