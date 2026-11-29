/** Deterministic reference scoring. No browser, network or storage dependency. */
export function buildProfile(answers, questions, model) {
  if (!answers || !questions.every(q => Object.hasOwn(answers, q.id))) throw new Error('모든 문항에 응답해야 합니다.');
  const buckets = Object.fromEntries(model.axes.map(a => [a.id, []]));
  for (const q of questions) {
    const x = answers[q.id];
    if (x === null && q.type === 'music' && q.allowUnknown) continue;
    if (!Number.isInteger(x) || x < 1 || x > 5) throw new Error(`${q.id}: 유효하지 않은 응답`);
    buckets[q.axis].push(q.reverse ? 6 - x : x);
  }
  const mean = a => a.length ? a.reduce((s,x)=>s+x,0)/a.length : null;
  const profile = Object.fromEntries(['V','T','M'].map(g => [g,model.axes.filter(a=>a.group===g).map(a=>mean(buckets[a.id]))]));
  const responseDifferences = Object.fromEntries(Object.entries(buckets).filter(([,a])=>a.length===2).map(([id,a])=>[id,Math.abs(a[0]-a[1])]));
  return {profile,responseDifferences};
}
export function areaScore(user, band, group, model) {
  if (user.length !== band.length) throw new Error('프로필 차원 불일치');
  const pairs = user.map((x,i)=>[x,band[i]]).filter(([x])=>x!==null);
  if (!pairs.length) return null;
  const n=pairs.length;
  const E=100*(1-Math.sqrt(pairs.reduce((s,[x,y])=>s+(x-y)**2,0)/n)/4);
  if (group==='M') return E;
  const a=pairs.map(([x])=>x-3), b=pairs.map(([,y])=>y-3);
  const na=Math.hypot(...a), nb=Math.hypot(...b);
  if (!na || !nb) return E;
  const cos=Math.max(-1,Math.min(1,a.reduce((s,x,i)=>s+x*b[i],0)/(na*nb)));
  const C=50*(1+cos), alpha=model.cosineMax*Math.min(1,na/Math.sqrt(n));
  return (1-alpha)*E+alpha*C;
}
export function rankBands(profile,bands,model) {
  const groups=['V','T','M'];
  for (const g of groups) {
    if (!Array.isArray(profile[g]) || profile[g].length!==model.axes.filter(a=>a.group===g).length || profile[g].some(x=>!(g==='M'&&x===null) && !(typeof x==='number'&&Number.isFinite(x)&&x>=1&&x<=5))) throw new Error(`잘못된 ${g} 프로필`);
  }
  const active=groups.filter(g=>profile[g].some(x=>x!==null));
  const denom=active.reduce((s,g)=>s+model.weights[g],0);
  const effectiveWeights=Object.fromEntries(groups.map(g=>[g,active.includes(g)?model.weights[g]/denom:0]));
  const rows=bands.map(b=>{
    const parts=Object.fromEntries(groups.map(g=>[g,areaScore(profile[g],b.profile[g],g,model)]));
    const score=active.reduce((s,g)=>s+parts[g]*effectiveWeights[g],0);
    return {id:b.id,name:b.name,parts,score};
  }).sort((a,b)=>b.score-a.score || a.id.localeCompare(b.id,'en'));
  for (let i=0;i<rows.length;i++) rows[i].rank=i>0&&Math.abs(rows[i].score-rows[i-1].score)<=model.tieEpsilon?rows[i-1].rank:i+1;
  const areaWinners=Object.fromEntries(groups.map(g=>[g,active.includes(g)?rows.filter(r=>Math.abs(r.parts[g]-Math.max(...rows.map(v=>v.parts[g])))<=model.tieEpsilon).map(r=>r.id):[]]));
  const neutral=groups.every(g=>profile[g].every(x=>x===null||x===3));
  return {rows,areaWinners,effectiveWeights,neutral,nearTop:rows.filter(r=>rows[0].score-r.score<=model.nearTieThreshold).map(r=>r.id)};
}
export function recommend(answers,questions,bands,model) {
  const {profile,responseDifferences}=buildProfile(answers,questions,model);
  return {profile,responseDifferences,...rankBands(profile,bands,model)};
}
