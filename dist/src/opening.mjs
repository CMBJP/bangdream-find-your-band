import {pad} from './shared.mjs';
export const icon = (name, size=20) => {
  const paths={ arrow:'M4 12h15m-6-6 6 6-6 6',back:'M20 12H5m6 6-6-6 6-6',sound:'M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4', clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',list:'M7 5h14M7 12h14M7 19h14M3 5h.1M3 12h.1M3 19h.1',disc:'M12 3a9 9 0 1 0 .01 0M12 9a3 3 0 1 0 .01 0', chevron:'m9 5 7 7-7 7',play:'m7 4 13 8-13 8Z'};
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
};
export const tag = (en,ko) => '<p class="stage"><i></i>'+en+'<b>/</b>'+ko+'</p>';
const bandIcons = {
  'poppin-party':'popipa.svg', afterglow:'afterglow.svg', 'pastel-palettes':'pasupare.svg',
  roselia:'roselia.png', 'hello-happy-world':'hhw.svg', morfonica:'morfonica.svg',
  'raise-a-suilen':'ras.svg', mygo:'mygo.svg', 'ave-mujica':'avemujica.png',
  'mugendai-mewtype':'yumemita.png', millsage:'millsage.png', 'ikka-dumb-rock':'ikka.png'
};

export function opening(bands,session,ourNotes=false) {
  const saved=!!session && Object.keys(session.answers).length>0;
  return `<section class="hero">
    <div class="hero-copy"><p class="hero-label"><span>✦</span> BanG Dream! <i></i> 팬메이드 밴드 테스트</p>
    <h1>Find Your<br><em>Band<span>✧</span></em></h1>
    <p class="intro">나와 가장 잘 어울리는 뱅드림 밴드는?</p>
    <p class="sub">가치관과 팀 스타일, 음악 취향으로 만나는 나의 밴드.</p>
    <div class="cta"><button class="primary" data-action="${saved?'resume':'start'}">${icon('play',16)} ${saved?(Object.keys(session.answers).length===24?'저장된 결과 보기':'테스트 이어하기'):'테스트 시작하기'} ${icon('chevron',18)}</button>${saved?'<button class="secondary" data-action="restart">새로 시작</button>':''}</div></div>
    <div class="scene-caption">✧ <span>OUR NOTES</span></div></section>
    <div class="specbar">${[['disc','12','밴드'],['list','24','문항'],['clock','4–6','분 소요']].map(([ic,num,label])=>`<div>${icon(ic)}<strong>${num}</strong><span>${label}</span></div>`).join('')}</div>
    <section class="lineup" id="lineup"><div class="sectionhead"><div><p class="stage"><i></i>BAND LINEUP${ourNotes?'':'<b>/</b>아티스트'}</p><h2>밴드 라인업</h2></div></div>
    <div class="bandgrid">${bands.map((b,i)=>`<button class="bandtile" aria-haspopup="dialog" aria-controls="lineup-modal" style="--band:${b.theme.color}" data-band="${b.id}">${ourNotes?`<img src="assets/icons/icon_${bandIcons[b.id]}" alt="" width="44" height="44">`:`<span class="band-index">${pad(i+1)}</span>`}<span><strong>${b.name}</strong><small>${b.keywords.slice(0,2).join(' · ')}</small></span>${icon('chevron',15)}</button>`).join('')}</div></section>`;
}
