import {groups} from './shared.mjs';
import {reveals} from './reveal-config.mjs';
import {icon} from './opening.mjs';

const shortLabels={
  V1:'새로운 관계',V2:'목표·완성도',V3:'예술적 표현',V4:'타인의 행복',V5:'행동·돌파',V6:'창의적 실험',
  T1:'체계적 활동',T2:'역할·전문성',T3:'리더 중심',
  M1:'밝고 경쾌함',M2:'록·메탈',M3:'서정적 선율',M4:'어둡고 극적',M5:'전자음',M6:'리듬·그루브'
};

// The viewBox origin for the scale is (260,190). Only the 1–5 rings represent scores.
function point(index,count,score) {
  const angle=index*2*Math.PI/count;
  const distance=144*score/5;
  return [260+Math.sin(angle)*distance,190-Math.cos(angle)*distance];
}

function series(scores,kind) {
  const points=scores.map((score,i)=>score==null?null:point(i,scores.length,score));
  if(!points.some(Boolean))return '';
  let shape;
  if(points.every(Boolean)) {
    shape=`<polygon points="${points.join(' ')}"/>`;
  } else {
    // Include the last-to-first edge only if both endpoints are known.
    const edges=points.map((p,i)=>{
      const next=points[(i+1)%points.length];
      return p&&next?`M${p}L${next}`:'';
    }).join('');
    shape=edges?`<path d="${edges}" fill="none"/>`:'';
  }
  const markers=points.map((p,index)=>{
    if(!p)return '';
    const [x,y]=p;
    const motion=`style="--axis-index:${index};--from-x:${260-x}px;--from-y:${190-y}px"`;
    return kind==='user'?`<circle cx="${x}" cy="${y}" r="4.3" ${motion}/>`:
      `<rect x="${x-5.5}" y="${y-5.5}" width="11" height="11" rx="1" ${motion}/>`;
  }).join('');
  return `<g class="radar-${kind}">${kind==='band'?`<g class="radar-outline">${shape}</g>`:''}
    <g class="radar-shape">${shape}</g><g class="radar-markers">${markers}</g></g>`;
}

function radar(metrics,name) {
  const n=metrics.length;
  const ring=score=>metrics.map((_,i)=>point(i,n,score)).join(' ');
  const labels=metrics.map(({axis},i)=>{
    const [x,y]=point(i,n,5);
    const center=i===0||i===n/2;
    const anchor=center?'middle':x>260?'start':'end';
    const dx=center?0:x>260?14:-14;
    const dy=(y<190?-1:1)*(center?26:13);
    return `<text x="${x+dx}" y="${y+dy}" text-anchor="${anchor}" dominant-baseline="central">${shortLabels[axis.id]}</text>`;
  });
  const summary=metrics.map(({axis,user,band})=>`${axis.label} 나 ${user??'판단 불가'}, ${name} ${band}`).join('. ');
  return `<svg class="radar" viewBox="0 0 520 ${n===3?312:380}" role="img" aria-label="${summary}">
    <g class="radar-grid">
      ${[1,2,3,4,5].map(score=>`<polygon points="${ring(score)}"/>`).join('')}
      <path d="${metrics.map((_,i)=>'M260 190L'+point(i,n,5)).join('')}"/>
    </g>
    ${series(metrics.map(m=>m.band),'band')}
    ${series(metrics.map(m=>m.user),'user')}
    ${labels.join('')}
  </svg>`;
}

function bar(name,score,kind) {
  const fill=score==null?'':`<span style="width:${score/5*100}%"></span>`;
  return `<span>${name}</span><span class="compare-track compare-${kind}" aria-hidden="true">${fill}</span>
    <span class="compare-score">${score==null?'판단 불가':score+'/5'}</span>`;
}

function metricRow({axis,user,band},name) {
  const poles=axis.group==='M'?'':`<div class="compare-poles"><span>1 · ${axis.low}</span><span>${axis.high} · 5</span></div>`;
  return `<div class="compare-metric">
    <strong>${axis.label}</strong>${poles}
    <div class="compare-bars">${bar('나',user,'user')}${bar(name,band,'band')}</div>
  </div>`;
}

function chartContent(model,profile,band,group,expanded=false) {
  const metrics=model.axes.filter(a=>a.group===group).map(axis=>{
    const index=Number(axis.id.slice(1))-1;
    return {axis,user:profile[group][index],band:band.profile[group][index]};
  });
  const missing=metrics.filter(m=>m.user==null).length;
  const message=missing===metrics.length?'이 영역은 모든 응답이 판단 불가여서 내 성향을 비교하기 어려워요. 밴드의 음악적 특징만 표시해요.':
    missing?'판단 불가로 응답한 항목은 내 그래프에서 비워 두었어요.':'';
  const guide=group==='M'?'1~5점 척도로 나의 선호도와 밴드의 음악에서 각 특징이 나타나는 정도를 비교해요.':
    '1~5점 척도로 표현한 성향이에요. 도형의 크기는 성향의 우열을 의미하지 않아요.';
  return `<div class="compare-view">
    <div class="compare-legend"><span class="compare-user">나</span><span class="compare-band">${band.name}</span></div>
    ${radar(metrics,band.name)}
    <div class="compare-guide">${guide}${message?`<strong>${message}</strong>`:''}</div>
    <details class="compare-details"${expanded?' open':''}>
      <summary><span>세부 지표 비교 <span class="expand-label">펼치기</span><span class="collapse-label">접기</span></span>${icon('chevron',16)}</summary>
      <div class="compare-body">${metrics.map(m=>metricRow(m,band.name)).join('')}</div>
    </details>
  </div>`;
}

export function comparisonChart(model,profile,band,scope,active='V') {
  const id='compare-'+scope;
  const tabs=Object.entries(groups).map(([key,label])=>`<button type="button" id="${id}-${key}" role="tab"
    data-group="${key}" aria-selected="${key===active}" aria-controls="${id}" tabindex="${key===active?0:-1}">${label}</button>`);
  return `<div class="comparison" data-chart-band="${band.id}" style="--chart-band:${reveals[band.id].mainColor}">
    <div class="compare-tabs" role="tablist" aria-label="${scope==='favorite'?'최애':'추천'} 밴드 비교 영역">${tabs.join('')}</div>
    <div id="${id}" role="tabpanel" tabindex="0" aria-labelledby="${id}-${active}">${chartContent(model,profile,band,active)}</div>
  </div>`;
}

export function bindComparisons(root,model,bands,getProfile) {
  function activate(tab) {
    if(tab.getAttribute('aria-selected')==='true')return;
    const chart=tab.closest('.comparison');
    const panel=chart.querySelector('[role=tabpanel]');
    const band=bands.find(b=>b.id===chart.dataset.chartBand);
    for(const button of chart.querySelectorAll('[role=tab]')) {
      button.setAttribute('aria-selected',String(button===tab));
      button.tabIndex=button===tab?0:-1;
    }
    panel.setAttribute('aria-labelledby',tab.id);
    panel.innerHTML=chartContent(model,getProfile(),band,tab.dataset.group,panel.querySelector('details').open);
  }
  root.addEventListener('click',event=>{
    const tab=event.target.closest('.compare-tabs button');
    if(tab)activate(tab);
  });
  root.addEventListener('keydown',event=>{
    const tab=event.target.closest('.compare-tabs button');
    if(!tab)return;
    const list=tab.parentElement;
    const next={ArrowRight:tab.nextElementSibling||list.firstElementChild,
      ArrowLeft:tab.previousElementSibling||list.lastElementChild,
      Home:list.firstElementChild,End:list.lastElementChild}[event.key];
    if(!next)return;
    event.preventDefault();
    next.focus();
    activate(next);
  });

  // Theme changes rebuild the result, while a favorite change only replaces its own block.
  return function preservePanelState(container,render) {
    const selected=Array.from(container.querySelectorAll('.compare-tabs [aria-selected=true]'),tab=>tab.id);
    const expanded=Array.from(container.querySelectorAll('details'),d=>d.open);
    render();
    for(const id of selected) {
      const tab=container.querySelector('#'+id);
      if(tab)activate(tab);
    }
    container.querySelectorAll('details').forEach((d,i)=>d.open=expanded[i]??false);
  };
}
