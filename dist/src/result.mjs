import {stageScene,officialUrl,artistSlug} from './stage.mjs';
import {groups,score,pad} from './shared.mjs';
import {reveals} from './reveal-config.mjs';
import {tag,icon} from './opening.mjs';
import {buildReasons} from './reasons.mjs';
const value = (profile,axis) => profile[axis.group][Number(axis.id.slice(1))-1];
// Lucide heart, users, music and git-compare. See assets/lucide-LICENSE.txt.
const reasonIcons={
  V:'<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
  T:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3.128a4 4 0 0 1 0 7.744M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
  M:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  difference:'<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7M11 18H8a2 2 0 0 1-2-2V9"/>'
};
const escapeText=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function reasonBar(label,points,role) {
  return `<span>${escapeText(label)}</span>
    <span class="reason-track reason-track--${role}" aria-hidden="true"><span style="width:${points/5*100}%"></span></span>
    <span class="reason-score">${points}/5</span>`;
}
function reasonItem({type,group,title,description,axisLabel,axisId,gap,bandName,userScore,bandScore}) {
  return `<article class="reason-item">
    <h3><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${reasonIcons[type==='difference'?type:group]}</svg>${escapeText(title)}</h3>
    <p class="reason-description">${escapeText(description)}</p>
    <details>
      <summary>분석 근거 <span class="expand-label">펼치기</span><span class="collapse-label">접기</span>${icon('chevron',14)}<span class="visually-hidden"> · ${escapeText(axisLabel)}</span></summary>
      <div class="reason-content"><div class="reason-evidence">
        <div class="reason-metric"><span>${escapeText(axisLabel)}</span><span>차이 ${gap}점</span></div>
        <div class="reason-bars">${reasonBar('나',userScore,'user')}${reasonBar(bandName,bandScore,'artist')}</div>
      </div></div>
    </details>
  </article>`;
}
function reasonPanel(model,profile,band,data) {
  const reasons=buildReasons(model,profile,band,data);
  const empty=data?.common?.fallback?.insufficient_data?.description;
  return `<section class="panel reason-section" style="--reason-band:${reveals[band.id].mainColor}">
    <h2>이 밴드를 추천한 이유</h2>
    ${reasons.length?reasons.map(reasonItem).join(''):`<p>${escapeText(empty||'추천 이유를 표시할 수 없어요.')}</p>`}
  </section>`;
}
function graph(model,profiles) {
  return `<div class="legend">${profiles.map((p,i)=>`<span class="key k${i}">${p.label}</span>`).join('')}</div>`+Object.entries(groups).map(([g,name])=>`<h4>${name}</h4>${model.axes.filter(a=>a.group===g).map(a=>`<div class="axis"><div class="axishead"><b>${a.label}</b><small>${profiles.map(p=>value(p.profile,a)??'판단 불가').join(' / ')}</small></div><div class="rail" aria-hidden="true">${profiles.map((p,i)=>value(p.profile,a)===null?'':`<i class="dot d${i}" style="left:${(value(p.profile,a)-1)*25}%"></i>`).join('')}</div><div class="endpoints"><span>${a.low}</span><span>${a.high}</span></div></div>`).join('')}`).join('');
}
function resultLogo(band) {
  return `<img class="result-logo" data-logo="${band.id}" src="${reveals[band.id].logo}" alt="${band.name}">`;
}

function rankList(rows,all,bandById,ourNotes) {
  return `<ol class="ranks">${rows.map(r=>{
    const band=bandById(r.id);
    const tie=all.some(other=>other.id!==r.id&&other.rank===r.rank);
    const rank=`<b class="ranknum">${tie?'공동 ':''}${pad(r.rank)}</b>`;
    const points=score(r.score);
    const label=`<em>${points}<small>점</small></em>`;
    if(!ourNotes)return `<li>${rank}<strong>${band.name}</strong>${label}</li>`;
    return `<li style="--rank-color:${reveals[r.id].mainColor}">
      ${rank}${resultLogo(band)}${label}
      <div class="rank-track" aria-hidden="true" style="--match-percent:${points}%"></div>
    </li>`;
  }).join('')}</ol>`;
}
export function favoriteBlock(bands,result,model,id) {
  if (!id) return '';
  const favorite=bands.find(b=>b.id===id), row=result.rows.find(r=>r.id===id), winner=bands.find(b=>b.id===result.rows[0].id);
  if (id===winner.id) return `<p class="notice">내 최애도 종합 추천 1위예요! 성향 일치도는 ${score(row.score)}점이에요.</p>`;
  return `<p class="notice">최애 밴드 ${favorite.name}의 결과는 ${row.rank}위 · ${score(row.score)}점이에요. 종합 추천 1위와의 차이는 ${score(result.rows[0].score-row.score)}점이에요.</p><details><summary>추천 밴드와 최애의 15개 지표 비교</summary>${graph(model,[{label:winner.name,profile:winner.profile},{label:favorite.name,profile:favorite.profile}])}</details>`;
}
const perspectives={
  V:['같은 곳을 바라보는 밴드','나의 생각과 삶의 방향에 가장 깊이 공명하는 밴드'],
  T:['함께 무대에 서고 싶은 밴드','당신이 멤버로 합류했을 때 가장 좋은 시너지를 낼 밴드'],
  M:['마음을 울리는 밴드','당신이 좋아하는 음악과 감성을 가장 잘 담아내는 밴드']
};

function perspectiveAttributes(winners) {
  if(!winners.length)return 'class="area"';
  const colors=winners.map(band=>reveals[band.id].mainColor);
  const stops=colors.map(color=>`oklch(from ${color} max(l,.74) min(c,.16) h)`);
  const gradient=colors.length>1?`;--area-stops:${stops.join(',')}`:'';
  return `class="area ${colors.length>1?'area-tie':'area-winner'}" style="--area-color:${colors[0]}${gradient}"`;
}

function areaView(result,bandById,ourNotes) {
  return Object.entries(groups).map(([g,name])=>{
    const winners=result.areaWinners[g].map(bandById);
    if(!ourNotes) {
      const weight=name+' · '+Number((result.effectiveWeights[g]*100).toFixed(1))+'%';
      const names=winners.map(band=>band.name).join(' · ');
      return `<div class="area"><small>${weight}</small><b>${winners.length>1?'공동 1위 · ':''}${names||'판단 보류'}</b></div>`;
    }
    const [heading,description]=perspectives[g];
    return `<div ${perspectiveAttributes(winners)}>
      <small>${heading}</small>
      <div class="area-logos">
        ${winners.length>1?'<span class="visually-hidden">공동 1위</span>':''}
        ${winners.length?winners.map(resultLogo).join(''):'<b>판단 보류</b>'}
      </div>
      <small>${description}</small>
    </div>`;
  }).join('');
}

// The transparent member illustrations share the official artist slugs.
// Only store exceptions to the shared framing and palette here.
const bannerSettings={
  'poppin-party':{logoScale:1.15},
  'hello-happy-world':{logoScale:1.12},
  'ave-mujica':{scoreLighten:'24%',glow:'#f5edff99'},
  'mugendai-mewtype':{glow:'#15183288'},
  millsage:{logoScale:1.1}
};

function winnerView(winner,tied,bandNames,points,ourNotes) {
  const title=ourNotes&&tied.length===1
    ? `<h1 class="visually-hidden">종합 추천 1위 ${bandNames}</h1>`
    : `<small class="eyebrow">종합 추천 ${tied.length>1?'공동 ':''}1위</small><h1>${bandNames}</h1>`;
  const info=`<div class="winner-info">
    ${title}<h3>${winner.theme.title}</h3><p>${winner.description}</p>
    <a class="official" href="${officialUrl(winner)}" target="_blank" rel="noopener noreferrer">공식 아티스트 페이지 ↗</a>
    <div class="keywords">${winner.keywords.map(k=>`<span>#${k}</span>`).join('')}</div>
  </div>
  <div class="bigscore"><small>성향 일치도</small><b>${score(points)}</b><span>/ 100점</span></div>`;
  if(!ourNotes)return tag('ENCORE','YOUR BAND MATCH')+
    `<section class="winner panel">${stageScene(winner)}${info}</section>`;

  const {position='center bottom',scale=1,logoScale=1,glow='#eef5ff55',scoreLighten='0%'}=bannerSettings[winner.id]??{};
  const members=`assets/band_member_images/img_list_${artistSlug(winner)}.webp`;
  return `<section class="winner-feature" style="--score-lighten:${scoreLighten}">
    <div class="winner-banner" style="--art-position:${position};--art-scale:${scale};--logo-scale:${logoScale};--logo-glow:${glow}">
      <img class="winner-members" src="${members}" width="1800" height="520" alt="">
      <img class="winner-logo" src="${reveals[winner.id].logo}" alt="${winner.name}">
    </div>
    <div class="winner panel">${info}</div>
  </section>`;
}

export function resultView(result,model,bands,favorite,ourNotes=false,reasonData) {
  const bandById=id=>bands.find(b=>b.id===id);
  const top=result.rows[0], winner=bandById(top.id), names=ids=>ids.map(id=>bandById(id).name).join(' · ');
  const tied=result.rows.filter(x=>x.rank===1), near=result.nearTop.filter(id=>!tied.some(x=>x.id===id));
  const bandNames=names(tied.map(r=>r.id));
  return `<div class="result" style="--theme:${winner.theme.color}">
  ${winnerView(winner,tied,bandNames,top.score,ourNotes)}
  ${tied.length>1?'<p class="notice">공동 1위 중 '+winner.name+'을 기준으로 아래 상세 설명과 그래프를 표시해요.</p>':''}
  ${result.neutral?'<p class="notice">응답한 성향값이 모두 중립이에요. 아래 순위는 참고용으로 봐 주세요.</p>':''}
  ${near.length?'<p class="notice">최고점과 2점 이내인 '+names(near)+'도 비슷한 수준으로 잘 어울려요.</p>':''}
  <div class="resultgrid">${reasonPanel(model,result.profile,winner,reasonData)}
  <section class="panel"><h2>${ourNotes?'세 가지 관점에서 바라본 나':'영역별 1위'}</h2>${areaView(result,bandById,ourNotes)}</section></div>
  <section class="panel"><h2>${ourNotes?'나와 비슷한 밴드':'종합 추천 TOP 3'}</h2>
    ${rankList(result.rows.filter(r=>r.rank<=3),result.rows,bandById,ourNotes)}
    <details id="allranks"><summary>12개 밴드 전체 순위</summary>${rankList(result.rows,result.rows,bandById,ourNotes)}</details>
  </section>
  <section class="panel"><h2>나와 추천 밴드의 성향 비교</h2><p>점은 1~5 척도에서의 위치예요. ‘판단 불가’인 항목은 내 점을 생략해요.</p>${graph(model,[{label:'나',profile:result.profile},{label:winner.name,profile:winner.profile}])}</section>
  <section class="panel after">${tag('AFTER LIVE','MY FAVORITE')}<h2>내 최애 밴드는 어디쯤일까?</h2><label for="favorite">최애 밴드</label><select id="favorite"><option value="">밴드를 선택하세요</option>${bands.map(b=>`<option value="${b.id}" ${favorite===b.id?'selected':''}>${b.name}</option>`).join('')}</select><div id="favorite-info">${favoriteBlock(bands,result,model,favorite)}</div></section>
  <section class="actions"><button class="primary" data-action="copy">결과 요약 복사</button><button class="secondary" data-action="card">결과 카드 저장</button><button class="secondary" data-action="edit">답변 수정</button><button class="secondary" data-action="restart">다시 검사</button></section><p class="fine">성향 일치도는 팬 해석에 기반한 오락용 추천 점수예요. 실제 확률이나 심리학적으로 검증된 적합도를 뜻하지 않아요.</p></div>`;
}
export async function downloadCard(band,result) {
  const canvas=document.createElement('canvas'); canvas.width=1000;canvas.height=640;
  const c=canvas.getContext('2d'); const img=new Image();img.src='assets/live-stage.webp';await img.decode();
  c.drawImage(img,0,0,1000,640);c.fillStyle='rgba(9,15,48,.82)';c.fillRect(0,0,1000,640);
  c.fillStyle='#9aedea';c.font='bold 28px sans-serif';c.fillText('FIND YOUR BAND.   /   ENCORE',60,75);
  c.fillStyle='#f1f2ea';c.font='bold 46px sans-serif';c.fillText(band.name,60,205,880);
  c.font='27px sans-serif';c.fillText(band.theme.title,60,267,870);
  c.fillStyle=band.theme.color;c.font='bold 72px sans-serif';c.fillText(score(result.rows[0].score)+'점',60,390);
  c.fillStyle='#ecede2';c.font='24px sans-serif';c.fillText('성향 일치도  ·  '+(result.rows.filter(r=>r.rank===1).length>1?'공동 1위':'종합 1위'),60,508);
  c.fillText('BanG Dream!  /  비공식 팬메이드 테스트',60,579);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png')); if(!blob) throw Error();
  const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='Find-Your-Band-'+band.id+'.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
