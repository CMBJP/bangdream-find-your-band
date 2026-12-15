// Explanations consume the scored profiles. Copy availability never affects selection.
const maxMatchGap=1;
const differenceLevels=[
  {min:3.5,title:'뚜렷한 성향 차이'},
  {min:2,title:'서로 다른 성향'},
  {min:1,title:'조금 다른 성향'}
];
const strength=score=>Math.abs(score-3);
const valid=score=>Number.isFinite(score)&&score>=1&&score<=5;

export async function loadReasonData() {
  async function read(name) {
    try {
      const response=await fetch(new URL('../data/'+name+'.json',import.meta.url));
      if(response.ok)return await response.json();
    } catch { /* Missing copy must not prevent the quiz or results from loading. */ }
    return {};
  }
  const [dedicated,common]=await Promise.all([read('interpretations'),read('common_interpretations')]);
  return {dedicated,common};
}

function selectAxes(model,profile,band) {
  const known=[];
  for(const axis of model.axes) {
    const index=Number(axis.id.slice(1))-1;
    const u=profile[axis.group]?.[index], b=band.profile[axis.group]?.[index];
    if(!valid(u)||!valid(b))continue;
    known.push({axis,u,b,gap:Math.abs(u-b),shared:Math.min(strength(u),strength(b))});
  }
  // A neutral pair may describe balance, but never outranks a shared direction.
  const matches=known.filter(({u,b,gap})=>gap<=maxMatchGap &&
    ((u-3)*(b-3)>0 || Math.max(strength(u),strength(b))<=.5))
    .sort((a,b)=>Number(a.shared===0)-Number(b.shared===0)
      || a.gap-b.gap || b.shared-a.shared || strength(b.u)-strength(a.u))
    .slice(0,2);
  const selected=matches.map(item=>({...item,type:'match'}));
  const other=known.filter(item=>!matches.includes(item)).sort((a,b)=>b.gap-a.gap)[0];
  const level=differenceLevels.find(level=>other?.gap>=level.min);
  if(level)selected.push({...other,type:'difference',level});
  return selected;
}

function relationFor({axis,type,u,b,shared}) {
  if(axis.group==='M') {
    if(type==='difference')return u>b?'user_higher':'band_higher';
    if(u===3||b===3)return 'moderate_match';
    if(u<3)return 'low_match';
    return u===b?'high_match':u>b?'user_higher':'band_higher';
  }
  if(u===3&&b===3)return 'neutral_match';
  if(type==='match'&&Math.max(strength(u),strength(b))<=.5)return 'near_neutral_match';
  if(u===3)return 'user_neutral';
  if(b===3)return 'band_neutral';
  if((u-3)*(b-3)<0)return 'opposite_direction';
  if(u!==b)return strength(u)>strength(b)?'user_stronger':'band_stronger';
  return shared>=1.5?'strong_match':'same_direction';
}

const particles={는:['은','는'],은:['은','는'],을:['을','를'],를:['을','를'],
  와:['과','와'],과:['과','와'],이라는:['이라는','라는'],라는:['이라는','라는']};
function fill(source,fields) {
  if(typeof source!=='string')return '';
  const text=source.trim().replace(/\{(\w+)\}(’?)(이라는|라는|[는은을를와과])?/g,(token,key,quote,particle)=>{
    if(!Object.hasOwn(fields,key)||fields[key]==null)return token;
    const value=String(fields[key]);
    if(!particle)return value+quote;
    const last=value.at(-1);
    const final=/[가-힣]/.test(last)?(last.charCodeAt(0)-0xac00)%28!==0:
      /(?:SUILEN|Rock!)$/.test(value);
    return value+quote+particles[particle][final?0:1];
  });
  return /[{}]/.test(text)?'':text;
}

function describe(item,band,{dedicated,common}) {
  const {axis,type,u,b,gap,level}=item;
  const relation=relationFor(item);
  const direction=score=>score===3?undefined:score<3?axis.low:axis.high;
  const fields={axisId:axis.id,axisLabel:axis.label,lowLabel:axis.low,highLabel:axis.high,
    directionLabel:direction(u),userDirectionLabel:direction(u),bandDirectionLabel:direction(b),
    userScore:u,bandScore:b,bandName:band.name,gap};
  const custom=dedicated?.[band.id]?.[axis.id]?.[type];
  const category=axis.group==='M'?'music':'bipolar';
  // Match copy describes a definite preference. Both scores must support it.
  // Difference copy uses difference[relation] or a general difference.description.
  // The gap determines its heading, regardless of the source of the description.
  let specific;
  if(type==='difference')specific=custom?.[relation]??custom;
  else if(u>=4&&b>=4)specific=custom?.high;
  else if(u<=2&&b<=2)specific=custom?.low;
  for(const template of [specific,common?.[category]?.[type]?.[relation]]) {
    const title=level?.title??fill(template?.title,fields);
    const description=fill(template?.description,fields);
    if(title&&description)return {type,axisId:axis.id,axisLabel:axis.label,group:axis.group,
      title,description,userScore:u,bandScore:b,bandName:band.name,gap};
  }
}

export function buildReasons(model,profile,band,data={}) {
  return selectAxes(model,profile,band).map(item=>describe(item,band,data)).filter(Boolean);
}
