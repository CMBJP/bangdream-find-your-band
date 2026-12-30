import {stageScene} from './stage.mjs';
import {bandBanner,bandDetails} from './band-profile.mjs';
import {groups,score,pad} from './shared.mjs';
import {reveals} from './reveal-config.mjs';
import {tag,icon} from './opening.mjs';
import {buildReasons} from './reasons.mjs';
import {comparisonChart} from './comparison.mjs';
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
      <div class="reason-content"><div class="reason-evidence" role="group" aria-label="분석 지표 · ${axisId}">
        <div class="reason-metric"><span>${escapeText(axisLabel)}</span><span>차이 ${gap}점</span></div>
        <div class="reason-bars">${reasonBar('나',userScore,'user')}${reasonBar(bandName,bandScore,'artist')}</div>
      </div></div>
    </details>
  </article>`;
}
function reasonPanel(model,profile,band,data) {
  const reasons=buildReasons(model,profile,band,data);
  const empty=data?.common?.fallback?.insufficient_data?.description;
  return `<section class="panel reason-section" data-result-panel="reasons" style="--reason-band:${reveals[band.id].mainColor}">
    <h2>이 밴드를 추천한 이유</h2>
    ${reasons.length?reasons.map(reasonItem).join(''):`<p>${escapeText(empty||'추천 이유를 표시할 수 없어요.')}</p>`}
  </section>`;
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
  const favorite=bands.find(b=>b.id===id), row=result.rows.find(r=>r.id===id);
  const gap=score(result.rows[0].score-row.score);
  return `<p class="notice" role="status">최애 밴드 ${favorite.name}의 결과는 ${row.rank}위 · ${score(row.score)}점이에요.<br>종합 추천 1위와의 차이는 ${gap}점이에요.</p>
    <details class="favorite-chart">
      <summary>나와 최애 밴드의 성향 비교 ${icon('chevron',16)}</summary>
      <div class="compare-body">${comparisonChart(model,result.profile,favorite,'favorite')}</div>
    </details>`;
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

function winnerView(winner,tied,bandNames,points,ourNotes) {
  const title=ourNotes&&tied.length===1
    ? `<h1 class="visually-hidden">종합 추천 1위 ${bandNames}</h1>`
    : `<small class="eyebrow">종합 추천 ${tied.length>1?'공동 ':''}1위</small><h1>${bandNames}</h1>`;
  const info=`<div class="winner-info">
    ${title}<h3>${winner.theme.title}</h3>${bandDetails(winner)}
  </div>
  <div class="bigscore"><small>성향 일치도</small><b>${score(points)}</b><span>/ 100점</span></div>`;
  if(!ourNotes)return tag('ENCORE','YOUR BAND MATCH')+
    `<section class="winner panel">${stageScene(winner)}${info}</section>`;
  return bandFeature(winner,info);
}

function bandFeature(winner,info) {
  const scoreLighten=winner.id==='ave-mujica'?'24%':'0%';
  return `<section class="winner-feature" style="--score-lighten:${scoreLighten}">
    ${bandBanner(winner)}
    <div class="winner panel">${info}</div>
  </section>`;
}

export function sharePreview(band,invalid) {
  const help=invalid
    ? '결과 코드가 손상되었거나 지원하지 않는 버전이에요. 친구에게 결과 링크를 다시 복사해 보내 달라고 해 주세요.'
    : '공유 메시지에 있는 원본 링크를 눌러 주세요. 미리보기에서 열면 개인 결과 코드가 빠질 수 있어요.';
  const feature=band?bandFeature(band,`<div class="winner-info">
    <strong class="preview-name">${band.name}</strong>
    <h1>${band.theme.title}</h1>${bandDetails(band)}
  </div>`):'';
  return `<div class="result share-preview" style="--theme:${band?.theme.color??'var(--lime)'}">
    ${feature}
    <section class="panel preview-help">
      <div><h2>${invalid?'공유 결과를 복원할 수 없어요':'친구의 검사 결과가 궁금하다면?'}</h2><p>${help}</p></div>
      <button class="primary" data-action="try-test">나도 검사하기</button>
    </section>
  </div>`;
}

export function resultView(result,model,bands,favorite,ourNotes=false,reasonData,mode='personal') {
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
  <section class="panel" data-result-panel="areas"><h2>${ourNotes?'세 가지 관점에서 바라본 나':'영역별 1위'}</h2>${areaView(result,bandById,ourNotes)}</section></div>
  <section class="panel" data-result-panel="ranks"><h2>${ourNotes?'나와 비슷한 밴드':'종합 추천 TOP 3'}</h2>
    ${rankList(result.rows.filter(r=>r.rank<=3),result.rows,bandById,ourNotes)}
    <details id="allranks"><summary>${bands.length}개 밴드 전체 순위</summary><div class="rank-content">${rankList(result.rows,result.rows,bandById,ourNotes)}</div></details>
  </section>
  <section class="panel" data-result-panel="comparison"><h2>나와 추천 밴드의 성향 비교</h2><p>나의 성향과 추천 밴드의 특징을 비교해 보세요.</p>
    ${comparisonChart(model,result.profile,winner,'recommended')}
  </section>
  <section class="panel after" data-result-panel="favorite"><h2>내 최애 밴드는 어디쯤일까?</h2><label for="favorite">최애 밴드</label><select id="favorite"><option value="">밴드를 선택하세요</option>${bands.map(b=>`<option value="${b.id}" ${favorite===b.id?'selected':''}>${b.name}</option>`).join('')}</select><div id="favorite-info">${favoriteBlock(bands,result,model,favorite)}</div></section>
  ${mode==='preview'?'':`<section class="actions" aria-label="결과 공유 및 검사">
    <button class="primary" data-action="link">결과 링크 복사</button>
    <button class="primary" data-action="share">결과 공유하기</button>
    <button class="secondary" data-action="copy">결과 요약 복사</button>
    <button class="secondary" data-action="card">결과 카드 저장</button>
    ${mode==='shared'?'<button class="secondary" data-action="try-test">나도 검사하기</button>':
      '<button class="secondary" data-action="edit">답변 수정</button><button class="secondary" data-action="restart">다시 검사</button>'}
    <p class="fine">결과 링크에는 24개 응답과 최애 밴드를 복원할 수 있는 코드가 들어 있어요. 이 코드는 서버 로그에 남을 수 있어요. 순위와 점수만 공개하려면 ‘결과 요약 복사’를 이용하세요.</p>
  </section>`}<p class="fine">성향 일치도는 팬 해석에 기반한 오락용 추천 점수예요. 실제 확률이나 심리학적으로 검증된 적합도를 뜻하지 않아요.</p></div>`;
}
