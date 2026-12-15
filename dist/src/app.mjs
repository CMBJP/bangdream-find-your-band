import {loadData,storageKey,revision,loadSession,pad,score,copyText} from './shared.mjs';
import {revealFor,reveals} from './reveal-config.mjs';
import {playReveal} from './reveal.mjs';
import {recommend} from './scoring.mjs';
import {opening,tag,icon} from './opening.mjs';
import {resultView,favoriteBlock} from './result.mjs';
import {downloadResult} from './result-capture.mjs';
import {mountResultMotion} from './result-motion.mjs';
import {loadReasonData} from './reasons.mjs';
import {bindComparisons} from './comparison.mjs';
import {stageScene,sceneFor} from './stage.mjs';
import {lineupProfile} from './band-profile.mjs';
const main=document.querySelector('#app'), modal=document.querySelector('#modal');
const lineupModal=document.querySelector('#lineup-modal');
lineupModal.addEventListener('click',event=>{
  if(event.target===lineupModal)lineupModal.close();
});
const bipolar=['A에 매우 가까움','A에 조금 가까움','어느 한쪽에 치우치지 않음','B에 조금 가까움','B에 매우 가까움'];
const music=['선호하지 않음','별로 선호하지 않음','보통','조금 선호함','매우 선호함'];
const themeButtons=document.querySelectorAll('[data-theme-choice]');
const themeKey='find-your-band:theme:'+new URL('../',import.meta.url).pathname;
const themeColors={'our-notes':'#141a38',garupa:'#fff2f7',default:'#101113'};
const usesNotesLayout=()=>document.documentElement.dataset.theme!=='default';
function setTheme(theme) {
  if(!Object.hasOwn(themeColors,theme))return;
  document.documentElement.dataset.theme=theme;
  document.querySelector('meta[name="theme-color"]').content=themeColors[theme];
  for(const button of themeButtons)button.setAttribute('aria-pressed',button.dataset.themeChoice===theme);
}
try {setTheme(localStorage.getItem(themeKey));} catch { /* Storage is optional. */ }

function answerScale(isMusic,answer) {
  // Strongest preference is on the left. Persist the original 1–5 values.
  const values=isMusic?[5,4,3,2,1]:[1,2,3,4,5];
  const labels=isMusic?music:bipolar;
  const poles=isMusic?['선호','보통','선호하지 않음']:['A에 가까움','중립','B에 가까움'];
  const radio=(v,label)=>`<input type="radio" name="answer" value="${v}" aria-label="${label}" ${answer===v?'checked':''}>`;
  return `<fieldset class="scale${isMusic?' music':''}">
    <legend>${isMusic?'나의 선호도':'나와 가까운 정도'}</legend>
    <div class="scale-row">${values.map(v=>`<label class="circle-choice" title="${labels[v-1]}">${radio(v,labels[v-1])}<span aria-hidden="true"></span></label>`).join('')}</div>
    <div class="poles">${poles.map(label=>`<span>${label}</span>`).join('')}</div>
    ${isMusic?`<label class="unknown">${radio(null,'잘 모르겠음')}<span>잘 모르겠음</span></label>`:`<output class="picked">${bipolar[answer-1]||'가까운 원을 선택해 주세요'}</output>`}
  </fieldset>`;
}

async function init() {
  const [{model,questions,bands},reasonData]=await Promise.all([loadData(),loadReasonData()]);
  let session=loadSession(model,questions,bands), page=session?.page||'home', result, storageFailed=false, toastTimer;
  const fresh=()=>({version:revision(model),index:0,answers:{},page:'quiz',favorite:''});
  function notify(message) {
    const el=document.querySelector('#toast');el.textContent=message;el.classList.add('visible');
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3000);
  }
  function save() {
    if(!session)return;
    try {localStorage.setItem(storageKey(model),JSON.stringify(session));}
    catch {if(!storageFailed){storageFailed=true;notify('이 브라우저에서는 진행 상황을 저장할 수 없어요.');}}
  }
  let cueTimer,resultMotion;
  function go(p) {
    clearTimeout(cueTimer);
    page=p;if(session){session.page=p;save();}render();main.focus({preventScroll:true});window.scrollTo(0,0);
  }
  function dialog(html,showThemeChoice=false) {
    modal.querySelector('[data-theme-choice]').hidden=!showThemeChoice||!usesNotesLayout();
    document.querySelector('#modalbody').innerHTML=html;
    if(!modal.open)modal.showModal();
  }
  const preservePanelState=bindComparisons(main,model,bands,()=>result.profile);
  for(const button of themeButtons)button.addEventListener('click',()=>{
    if(button.getAttribute('aria-pressed')==='true')return;
    const wasNotesLayout=usesNotesLayout();
    if(modal.contains(button))modal.close();
    setTheme(button.dataset.themeChoice);
    try {localStorage.setItem(themeKey,button.dataset.themeChoice);} catch {notify('테마 선택을 저장할 수 없어요.');}
    // The two illustrated themes share the same DOM, including open comparisons and in-flight animations.
    if(wasNotesLayout!==usesNotesLayout())preservePanelState(main,render);
  });
  function quiz() {
    const q=questions[session.index], i=session.index, m=q.type==='music', count=Object.keys(session.answers).length;
    const act=i<12?['01','VALUE','가치관']:i<18?['02','TEAM','소속 적합성']:['03','MUSIC','음악 취향'];
    const prompt=usesNotesLayout()?q.prompt.replace('. ','. <br>'):q.prompt;
    const options=(m?music:bipolar).map((t,j)=>[j+1,t]);if(m) options.push([null,'잘 모르겠다']);
    return `<section class="quiz">${tag('ACT '+act[0],act[1])}<div class="quizhead"><h1>${act[2]}</h1><span>${count} / 24 응답</span></div><progress max="24" value="${count}" aria-label="전체 응답 진행률"></progress>
    <div class="qpanel"><small class="eyebrow">QUESTION ${pad(i+1)} / 24</small><h2>${prompt}</h2>${m?'<p>이런 음악을 얼마나 선호하나요?</p>':`<div class="ab"><div><b>A</b><span>${q.a}</span></div><div><b>B</b><span>${q.b}</span></div></div>`}
    ${m&&!usesNotesLayout() ? `<fieldset><legend>${m?'나의 선호도':'나와 가까운 정도'}</legend>${options.map(([v,t],j)=>`<label class="option"><input type="radio" name="answer" value="${v}" ${session.answers[q.id]===v?'checked':''}><span class="radio"></span><span>${t}</span><small>${v===null?'?':pad(j+1)}</small></label>`).join('')}</fieldset>` : answerScale(m,session.answers[q.id])}
    <div class="qnav"><button class="secondary" data-action="prev">${icon('back',17)} ${i?'이전':'오프닝'}</button><button class="primary" data-action="next" ${Object.hasOwn(session.answers,q.id)?'':'disabled'}>${i===23?'결과 보기':'다음 문항'} ${icon('arrow',17)}</button></div>
    ${count===24&&i<23?'<button class="textbutton" data-action="finish">수정한 답변으로 결과 보기</button>':''}</div></section>`;
  }
  function render() {
    const seen=resultMotion?.seen;
    resultMotion?.dispose();
    resultMotion=null;
    document.querySelector('header a[href="#opening"][data-action="home"]:not(.brand)')?.classList.toggle('on',page==='home');
    if(page==='home')main.innerHTML=opening(bands,session,usesNotesLayout());
    if(page==='quiz')main.innerHTML=quiz();
    if(page==='result') {
      result=recommend(session.answers,questions,bands,model);
      main.innerHTML=resultView(result,model,bands,session.favorite,usesNotesLayout(),reasonData);
      resultMotion=mountResultMotion(main.querySelector('.result'),seen);
    }
  }
  function start(){session=fresh();result=null;go('quiz');}
  function finish(){
    if(!questions.every(q=>Object.hasOwn(session.answers,q.id)))return;
    result=recommend(session.answers,questions,bands,model);
    const winner=bands.find(b=>b.id===result.rows[0].id);
    page='interlude';
    session.page='result';save();
    const cinematic=revealFor(result.rows);
    if(cinematic) {
      page='reveal';
      playReveal(cinematic,()=>go('result'));
      return;
    }
    main.focus({preventScroll:true});window.scrollTo(0,0);
    main.innerHTML=`<section class="cue analysing" role="status"><div class="cue-body"><div class="orbit" aria-hidden="true">✧</div>${tag('INTERLUDE','ANALYSIS')}<h1>나의 밴드를 찾는 중</h1><p>24개의 답변으로 12개 밴드와의 공통점을 분석하고 있어요.</p><div class="measure" aria-hidden="true"></div></div><button class="secondary skip" data-action="skip">연출 건너뛰기</button></section>`;
    cueTimer=setTimeout(()=>{
      page='reveal';
      const leaders=result.rows.filter(r=>r.rank===1).map(r=>r.name);
      main.innerHTML=`<section class="cue reveal" role="status" style="--band:${winner.theme.color}">${stageScene(winner)}<div class="cue-body">${tag('ENCORE',leaders.length>1?'공동 1위':'YOUR BAND')}<h1>${leaders.join(' · ')}</h1><p>${sceneFor(winner)[0]}</p></div><button class="secondary skip" data-action="skip">결과 보기</button></section>`;
      cueTimer=setTimeout(()=>go('result'),2100);
    },2600);
  }
  document.addEventListener('change',e=>{
    if(e.target.name==='answer'&&page==='quiz'){
      const q=questions[session.index];session.answers[q.id]=e.target.value==='null'?null:Number(e.target.value);
      const picked=main.querySelector('.picked');if(picked)picked.textContent=bipolar[session.answers[q.id]-1];
      const count=Object.keys(session.answers).length;
      document.querySelector('progress').value=count;document.querySelector('.quizhead span').textContent=count+' / 24 응답';
      document.querySelector('[data-action=next]').disabled=false;save();
    }else if(e.target.id==='favorite'&&page==='result'){
      session.favorite=e.target.value;save();
      const info=main.querySelector('#favorite-info');
      preservePanelState(info,()=>{info.innerHTML=favoriteBlock(bands,result,model,session.favorite);});
      resultMotion?.favoriteChanged?.();
    }
  });
  document.addEventListener('click',async e=>{
    const button=e.target.closest('[data-action],[data-band]');if(!button)return;
    e.preventDefault();const action=button.dataset.action;
    if(button.dataset.band){
      const band=bands.find(b=>b.id===button.dataset.band);
      lineupModal.style.setProperty('--theme',band.theme.color);
      lineupModal.style.setProperty('--band',reveals[band.id].mainColor);
      lineupModal.innerHTML=lineupProfile(band);
      lineupModal.showModal();
      lineupModal.scrollTop=0;
      return;
    }
    switch(action){
      case 'home':go('home');break;
      case 'lineup':go('home');document.querySelector('#lineup').scrollIntoView();break;
      case 'guide':dialog('<h2>테스트 안내</h2><p>24문항에 약 4~6분이 걸려요. 평소의 나와 가장 가까운 답을 골라 주세요.</p><p>가치관 12문항(50%), 소속 적합성 6문항(30%), 음악 취향 6문항(20%)을 바탕으로 12개 밴드를 비교해요.</p><p>음악에서 ‘잘 모르겠다’를 고르면 해당 항목은 계산에서 빠져요. 최애 밴드는 결과를 본 뒤 비교할 수 있어요.</p><p>진행 상황은 이 브라우저에 저장돼요. 답변은 외부로 전송되지 않아요.</p>',true);break;
      case 'start':start();break;
      case 'restart':dialog('<h2>처음부터 다시 할까요?</h2><p>지금까지의 답변과 최애 선택을 지우고 첫 문항으로 돌아가요.</p><button class="primary" data-action="confirm-restart">다시 시작하기</button>');break;
      case 'confirm-restart':modal.close();start();break;
      case 'resume':go(Object.keys(session.answers).length===24?'result':'quiz');break;
      case 'prev':if(!session.index)go('home');else{session.index--;go('quiz');}break;
      case 'next':if(!Object.hasOwn(session.answers,questions[session.index].id))break;
        if(session.index===23)finish();else {session.index++;go('quiz');}break;
      case 'finish':finish();break;
      case 'skip':go('result');break;
      case 'edit':session.index=0;go('quiz');break;
      case 'copy':{
        const summary='BanG Dream! — Find Your Band\n'+result.rows.filter(r=>r.rank<=3).map(r=>r.rank+'위 '+r.name+' · '+score(r.score)+'점').join('\n')+'\n비공식 팬메이드 성향 테스트';
        if(await copyText(summary))notify('결과 요약을 복사했어요.');else{dialog('<h2>결과 요약</h2><textarea readonly></textarea>');modal.querySelector('textarea').value=summary;modal.querySelector('textarea').select();}break;
      }
      case 'card':{
        button.disabled=true;
        try {
          await downloadResult(button.closest('.result'),result.rows[0].id);
          notify('결과 본문 PNG 저장을 요청했어요.');
        } catch(error) {
          console.error('결과 본문 저장 실패',error);
          notify('이미지를 저장할 수 없어요. 다시 시도해 주세요.');
        } finally {
          button.disabled=false;
        }
        break;
      }
    }
  });
  render();
}
init().catch(()=>{main.innerHTML='<h2>테스트 데이터를 열 수 없어요.</h2><p>HTTP 서버나 미리보기 링크에서 열고 새로고침해 주세요.</p>';});
