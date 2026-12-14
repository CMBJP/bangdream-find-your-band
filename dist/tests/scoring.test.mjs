import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildProfile,areaScore,rankBands,recommend} from '../src/scoring.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data/'+name,import.meta.url),'utf8'));
const model=read('model.json'), bands=read('bands.json'), questions=read('questions.json');
const middle=()=>Object.fromEntries(questions.map(q=>[q.id,3]));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('12 bands, 15 axes, 24 questions and correct mapping',()=>{
 assert.equal(bands.length,12); assert.equal(model.axes.length,15); assert.equal(questions.length,24);
 assert.equal(new Set(bands.map(b=>b.id)).size,12); assert.equal(new Set(questions.map(q=>q.id)).size,24);
 for(const a of model.axes){const q=questions.filter(q=>q.axis===a.id);assert.equal(q.length,a.group==='M'?1:2);assert.equal(q.filter(q=>q.reverse).length,a.group==='M'?0:1);}
 for(const b of bands)for(const g of ['V','T','M']){assert.equal(b.profile[g].length,g==='T'?3:6);assert.ok(b.profile[g].every(n=>Number.isInteger(n)&&n>=1&&n<=5));}
});
test('reverse scoring, half points and response difference',()=>{const a=middle();a.Q01=4;a.Q07=3;const p=buildProfile(a,questions,model);assert.equal(p.profile.V[0],3.5);assert.equal(p.responseDifferences.V1,1);});
test('every band is reachable from actual question responses and scores 100',()=>{for(const b of bands){const a={};for(const q of questions){const x=b.profile[q.axis[0]][Number(q.axis.slice(1))-1];a[q.id]=q.reverse?6-x:x;}const r=recommend(a,questions,bands,model);assert.equal(r.rows[0].id,b.id);close(r.rows[0].score,100);assert.ok(r.rows.every(r=>r.score>=0&&r.score<=100));}});
test('complete neutrality is flagged; zero centered vector uses E',()=>{const r=recommend(middle(),questions,bands,model);assert.equal(r.neutral,true);close(areaScore([3,3],[1,5],'V',model),50);});
test('missing music subset is ignored; known neutral is included',()=>{const a=middle();a.Q19=null;const r=recommend(a,questions,bands,model);assert.equal(r.profile.M[0],null);close(r.effectiveWeights.M,.2);close(areaScore([null,3],[5,5],'M',model),50);});
test('all music unknown: weights 62.5:37.5:0, no music winner',()=>{const a=middle();for(const q of questions.filter(q=>q.type==='music'))a[q.id]=null;const r=recommend(a,questions,bands,model);close(r.effectiveWeights.V,.625);close(r.effectiveWeights.T,.375);close(r.effectiveWeights.M,0);assert.deepEqual(r.areaWinners.M,[]);assert.ok(r.rows.every(x=>x.parts.M===null));});
test('missing, invalid and unknown required answers rejected',()=>{for(const x of [null,0,6,2.5,'3',undefined]){const a=middle();a.Q01=x;assert.throws(()=>recommend(a,questions,bands,model));}const a=middle();delete a.Q19;assert.throws(()=>recommend(a,questions,bands,model));});
test('identical profiles give shared rank and all corresponding area winners',()=>{const b=bands[0], c={...b,id:'copy'};const r=rankBands(b.profile,[b,c],model);assert.deepEqual(r.rows.map(x=>x.rank),[1,1]);assert.equal(r.nearTop.length,2);assert.equal(r.areaWinners.T.length,2);});
test('deterministic results and expected formula for aligned strength',()=>{const a=middle();a.Q01=5;const r=recommend(a,questions,bands,model);assert.deepEqual(r,recommend(a,questions,bands,model));close(areaScore([4,4],[5,5],'V',model),85);close(areaScore([4,4],[5,5],'M',model),75);});
