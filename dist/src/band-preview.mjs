import {rankBands} from './scoring.mjs';
import {reveals} from './reveal-config.mjs';
import {playReveal} from './reveal.mjs';
import {resultView,favoriteBlock} from './result.mjs';
import {mountResultMotion} from './result-motion.mjs';
import {bindComparisons} from './comparison.mjs';

// Paired questions allow half steps, music questions only whole steps.
// Soften extreme preferences and the first value and team axes to avoid a perfect copy.
export function previewResult(band,bands,model) {
  const {neutral}=model.scale;
  const soften=(x,i)=>i===0||Math.abs(x-neutral)>1?x-Math.sign(x-neutral)*.5:x;
  const {V,T,M}=band.profile;
  const profile={V:V.map(soften),T:T.map(soften),M:[...M]};
  const strongest=M.indexOf(Math.max(...M));
  profile.M[strongest]-=Math.sign(M[strongest]-neutral);
  const ranking=rankBands(profile,bands,model);
  if(ranking.rows[0].id===band.id&&ranking.rows[1]?.rank!==1)return {profile,...ranking};

  // A future, very similar band may win after softening. Use an exact match
  // in that case, preserving the scorer's scores and tie handling.
  const exact={V:[...V],T:[...T],M:[...M]};
  return {profile:exact,...rankBands(exact,bands,model)};
}

function controls(band) {
  return `<div class="preview-bar">
    <div class="preview-width">
      <div><strong>미리보기 모드</strong> <span>${band.name} 예시 결과</span></div>
      <button class="secondary" data-replay>연출 다시 보기</button>
      <button class="primary" data-exit>미리보기 종료</button>
    </div>
  </div>`;
}

// The underlying page and lineup DOM stay mounted. Only the band id enters
// history. The sample profile, favorite and chart state live in this dialog.
export function openBandPreview(lineup,band,bands,model,reasonData,ourNotes) {
  const sample=previewResult(band,bands,model);
  const scrollTop=lineup.scrollTop;
  const pageTop=window.scrollY;
  const overlay=document.createElement('dialog');
  overlay.className='band-preview';
  overlay.setAttribute('aria-label',band.name+' 결과 미리보기');
  const preserve=bindComparisons(overlay,model,bands,()=>sample.profile);
  let motion,cancelReveal,leaving=false;
  function showResult() {
    if(!overlay.open||leaving)return;
    if(!overlay.children.length) {
      overlay.innerHTML=controls(band)+`<div class="preview-width">${resultView(sample,model,bands,'',ourNotes,reasonData,'preview')}</div>`;
      motion=mountResultMotion(overlay.querySelector('.result'));
    }
    overlay.scrollTop=0;
  }
  function play() {
    if(leaving||document.querySelector('.cinema-modal[open]'))return;
    cancelReveal=playReveal(reveals[band.id],showResult);
  }
  function exit() {
    if(leaving)return;
    leaving=true;
    history.back();
  }
  function restore() {
    cancelReveal?.();
    motion?.dispose();
    overlay.close();
    overlay.remove();
    lineup.showModal();
    lineup.querySelector('[data-preview]').focus({preventScroll:true});
    lineup.scrollTop=scrollTop;
    window.scrollTo(0,pageTop);
  }
  overlay.addEventListener('cancel',event=>{
    event.preventDefault();
    exit();
  });
  overlay.addEventListener('click',event=>{
    if(event.target.closest('[data-exit]'))exit();
    if(event.target.closest('[data-replay]'))play();
  });
  overlay.addEventListener('change',event=>{
    if(event.target.id!=='favorite')return;
    const info=overlay.querySelector('#favorite-info');
    preserve(info,()=>{info.innerHTML=favoriteBlock(bands,sample,model,event.target.value);});
    motion.favoriteChanged?.();
  });

  history.pushState({bandPreview:band.id},'');
  window.addEventListener('popstate',restore,{once:true});
  lineup.close();
  document.body.append(overlay);
  overlay.showModal();
  play();
}
