import {loadData,loadSession,copyText,groups,score} from './shared.mjs';
import {recommend,rankBands} from './scoring.mjs';
const {model,questions,bands}=await loadData();
const $=s=>document.querySelector(s);
let audit,simulation,profile;
const table=(headers,rows)=>'<div class="scrolltable"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const scores=rows=>table(['순위','밴드','가치관','소속','음악','종합'],rows.map(r=>[r.rank,r.name,...Object.keys(groups).map(g=>score(r.parts[g])),score(r.score)]));
function refresh(){
  const s=loadSession(model,questions,bands),answers=s?.answers??{};
  const mapped=questions.map(q=>{
    const answered=Object.hasOwn(answers,q.id),raw=answered?answers[q.id]:null;
    return {id:q.id,axis:q.axis,reverse:q.reverse,answered,raw,converted:raw===null?null:q.reverse?6-raw:raw};
  });
  const complete=mapped.every(q=>q.answered);
  const result=complete?recommend(answers,questions,bands,model):null;
  audit={version:model.version,answers,mapped,result};
  $('#audit').innerHTML='<section class="panel"><h2>실제 응답 · '+Object.keys(answers).length+' / 24</h2>'+table(['문항','지표','방향','응답','변환'],mapped.map(q=>[q.id,q.axis,q.reverse?'역':'정',q.answered?(q.raw??'판단 불가'):'미응답',q.converted??'—']))+'</section>'+
    (result?'<section class="panel"><h2>사용자 벡터와 두 응답의 차이</h2>'+table(['지표','값','응답 차이'],model.axes.map(a=>[a.id,result.profile[a.group][Number(a.id.slice(1))-1]??'판단 불가',result.responseDifferences[a.id]??'—']))+'<h2>실제 추천 순위</h2>'+scores(result.rows)+'</section>':'<p>24개 문항을 완료하면 실제 벡터와 순위가 표시됩니다.</p>');
  profile=result?structuredClone(result.profile):{V:Array(6).fill(3),T:Array(3).fill(3),M:Array(6).fill(3)};
  $('#sliders').innerHTML=model.axes.map(a=>{
    const i=Number(a.id.slice(1))-1;
    const vals=Array.from({length:a.group==='M'?5:9},(_,j)=>1+j*(a.group==='M'?1:.5));
    if(a.group==='M')vals.push(null);
    return '<label class="simaxis">'+a.id+' · '+a.label+'<select data-group="'+a.group+'" data-index="'+i+'">'+vals.map(x=>'<option value="'+x+'" '+(x===profile[a.group][i]?'selected':'')+'>'+(x??'판단 불가')+'</option>').join('')+'</select></label>';
  }).join(''); simulate();
}
function simulate(){simulation=rankBands(profile,bands,model);$('#sim').innerHTML='<h3>시뮬레이션 순위</h3>'+scores(simulation.rows);}
$('#sliders').addEventListener('change',e=>{const el=e.target;profile[el.dataset.group][Number(el.dataset.index)]=el.value==='null'?null:Number(el.value);simulate();});
$('#refresh').onclick=refresh;
$('#copy').onclick=async()=>{const text=JSON.stringify({audit,simulator:{profile,result:simulation}},null,2);if(await copyText(text))$('#status').textContent='검증 JSON을 복사했습니다.';else{$('#status').innerHTML='<textarea aria-label="복사용 JSON" readonly></textarea>';$('#status textarea').value=text;$('#status textarea').select();}};
refresh();
