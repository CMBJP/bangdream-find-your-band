import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {opening} from '../src/opening.mjs';
import {reveals} from '../src/reveal-config.mjs';
import {recommend} from '../src/scoring.mjs';
import {resultView} from '../src/result.mjs';
import {revision,loadSession} from '../src/shared.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const model=read('model'), bands=read('bands'), questions=read('questions');
const answers=Object.fromEntries(questions.map(q=>[q.id,3]));
test('Our Notes lineup uses twelve distinct local icons and leaves the default numbering intact',()=>{
  const html=opening(bands,null,true);
  const paths=[...html.matchAll(/<img src="(assets\/icons\/[^"]+)"/g)].map(m=>m[1]);
  assert.equal(paths.length,bands.length);
  assert.equal(new Set(paths).size,12);
  for(const path of paths)assert.ok(existsSync(new URL('../'+path,import.meta.url)),path);
  assert.equal(opening(bands,null,false).match(/class="band-index"/g).length,12);
});
test('Our Notes pairs each winner with its group artwork, logo, color and description',()=>{
  const pictures=new Set();
  for(const band of bands) {
    const responses=Object.fromEntries(questions.map(q=>{
      const x=band.profile[q.axis[0]][Number(q.axis.slice(1))-1];
      return [q.id,q.reverse?6-x:x];
    }));
    const result=recommend(responses,questions,bands,model);
    const html=resultView(result,model,bands,'',true);
    const path=html.match(/class="winner-members" src="([^"]+)"/)[1];
    assert.ok(existsSync(new URL('../'+path,import.meta.url)),path);
    pictures.add(path);
    assert.ok(html.includes(`class="winner-logo" src="${reveals[band.id].logo}"`));
    assert.ok(html.includes(`--theme:${band.theme.color}`));
    assert.ok(html.includes(band.theme.title));
    assert.ok(html.includes(band.description));
    assert.doesNotMatch(resultView(result,model,bands,'',false),/winner-banner|band_member_images/);
  }
  assert.equal(pictures.size,12);
});
test('Our Notes displays the winning reveal logo and preserves tied names and effective weights',()=>{
  const responses={...answers};
  for(const q of questions.filter(q=>q.type==='music'))responses[q.id]=null;
  const result=recommend(responses,questions,bands,model);
  const [winner,second]=result.rows;
  second.rank=1;
  const html=resultView(result,model,bands,'',true);
  assert.ok(html.includes(reveals[winner.id].logo));
  assert.ok(html.includes(winner.name+' · '+second.name));
  assert.match(html,/62\.5%/);
  assert.match(html,/37\.5%/);
  assert.match(html,/판단 보류/);
  assert.doesNotMatch(resultView(result,model,bands,'',false),/winner-logo/);
});
test('unknown music renders human-readable effective weights and omits unknown points',()=>{
  const responses={...answers};
  for(const q of questions.filter(q=>q.type==='music'))responses[q.id]=null;
  const result=recommend(responses,questions,bands,model);
  const html=resultView(result,model,bands,'');
  assert.match(html,/62\.5%/);assert.match(html,/37\.5%/);assert.match(html,/판단 보류/);
  assert.match(html,/참고용/);assert.equal((html.match(/class="dot d0"/g)||[]).length,9);
});
test('near winners are identified by raw scores, and TOP 3 includes a tie at third',()=>{
  const result=recommend(answers,questions,bands,model);
  assert.ok(result.nearTop.length>1);
  const html=resultView(result,model,bands,'');
  assert.match(html,/최고점과 2점 이내/);
  assert.ok(result.rows[0].score-result.rows[1].score<=2);
  const tied=structuredClone(result);tied.rows[3].rank=3;tied.rows[3].score=tied.rows[2].score;
  const top3=resultView(tied,model,bands,'').split('종합 추천 TOP 3</h2>')[1].split('</ol>')[0];
  assert.equal((top3.match(/<li>/g)||[]).length,4);
});
test('saved answers restore only for the current schema and valid question sequence',()=>{
  let stored;
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>stored,removeItem:()=>{stored=null;}}});
  try {
    const s={version:revision(model),page:'quiz',index:1,answers:{Q01:2},favorite:''};
    stored=JSON.stringify(s);assert.deepEqual(loadSession(model,questions,bands),s);
    for(const bad of ['{',JSON.stringify({...s,version:'old'}),JSON.stringify({...s,answers:{Q01:null}}),JSON.stringify({...s,page:'result'}),JSON.stringify({...s,answers:{Q02:2}})]){
      stored=bad;assert.equal(loadSession(model,questions,bands),null);assert.equal(stored,null);
    }
  } finally {
    if(original)Object.defineProperty(globalThis,'localStorage',original);
    else delete globalThis.localStorage;
  }
});
