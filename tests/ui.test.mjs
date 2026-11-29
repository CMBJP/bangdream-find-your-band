import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recommend} from '../src/scoring.mjs';
import {resultView} from '../src/result.mjs';
import {revision,loadSession} from '../src/shared.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const model=read('model'), bands=read('bands'), questions=read('questions');
const answers=Object.fromEntries(questions.map(q=>[q.id,3]));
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
