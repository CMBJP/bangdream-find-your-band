import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildReasons} from '../src/reasons.mjs';
import {resultView} from '../src/result.mjs';
import {recommend} from '../src/scoring.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const model=read('model'), bands=read('bands'), questions=read('questions');
const common=read('common_interpretations'), dedicated=read('interpretations');
const data={common,dedicated};
const axis=id=>model.axes.find(a=>a.id===id);
const ave=bands.find(b=>b.id==='ave-mujica');
const profile=(V=[],T=[],M=[])=>({V,T,M});

test('all supplied dedicated phrases match the actual direction, metric and band',()=>{
  for(const band of bands) {
    for(const [id,entry] of Object.entries(dedicated[band.id])) {
      const [reason]=buildReasons({axes:[axis(id)]},band.profile,band,data);
      const point=band.profile[id[0]][id.slice(1)-1];
      assert.equal(reason.title,entry.match[point>=4?'high':'low'].title);
      assert.equal(reason.axisLabel,axis(id).label);
      assert.equal(reason.userScore,point);
      assert.equal(reason.bandScore,point);
      assert.equal(reason.bandName,band.name);
      assert.equal(reason.gap,0);
    }
  }
});

test('selection is independent of copy, excludes unknown answers and never repeats an axis',()=>{
  const user=profile([3,4,4.5],[],[null,5]);
  const reasons=buildReasons(model,user,ave,data);
  const without=buildReasons(model,user,ave,{common});
  assert.deepEqual(reasons.map(r=>r.axisId),['M2','V3','V2']);
  assert.deepEqual(without.map(r=>r.axisId),reasons.map(r=>r.axisId));
  assert.equal(reasons[1].title,dedicated[ave.id].V3.match.high.title);
  assert.equal(without[1].title,axis('V3').label);
  assert.equal(reasons[2].title,'조금 다른 성향');
  assert.deepEqual(buildReasons(model,profile([],[],[null]),ave,data),[]);
  assert.equal(buildReasons(model,profile([null,4]),ave,data).length,1);
});

test('weak, neutral, missing or invalid copy cannot imply a strong shared preference',()=>{
  const band={...ave,profile:profile([3,4,4])};
  const [neutral]=buildReasons(model,profile([3]),band,data);
  assert.match(neutral.description,/균형/);
  const invalid={...data,dedicated:{[band.id]:{V2:{match:{high:{title:'전용',description:'{missing}'}}}}}};
  const items=buildReasons(model,profile([null,4,3.5]),band,invalid);
  assert.deepEqual(items.map(r=>r.title),[axis('V2').label,axis('V3').label]);
  assert.doesNotMatch(JSON.stringify(items.map(r=>r.description)),/[{}]/);
  const [weak]=buildReasons(model,profile([null,3.5]),band,data);
  assert.equal(weak.title,axis('V2').label);
});

test('difference thresholds, relative strength on both poles, neutrals, opposites and music',()=>{
  const cases=[
    [1,2,'user_stronger','조금 다른 성향'],[4,5,'band_stronger','조금 다른 성향'],
    [3,1,'user_neutral','서로 다른 성향'],[4.5,3,'band_neutral','조금 다른 성향'],
    [2,5,'opposite_direction','서로 다른 성향'],[4.5,1,'opposite_direction','뚜렷한 성향 차이'],
    [1,5,'opposite_direction','뚜렷한 성향 차이'],
    [5,2,'user_higher','서로 다른 성향'],[1,2,'band_higher','조금 다른 성향']
  ];
  for(const [u,b,relation,title] of cases) {
    const music=relation.endsWith('_higher');
    const make=n=>music?profile([1,5],[],[n]):profile([1,5,n]);
    const band={...ave,profile:make(b)};
    const reasons=buildReasons(model,make(u),band,data);
    const diff=reasons[2];
    assert.equal(diff.title,title);
    assert.equal(diff.type,'difference');
    assert.equal(diff.gap,Math.abs(u-b));
    assert.equal(diff.axisId,music?'M1':'V3');
    assert.doesNotMatch(diff.description,/[{}]/);
    const copy={description:'{axisLabel} 차이 {gap}점'};
    const custom={[band.id]:{[diff.axisId]:{difference:{[relation]:copy}}}};
    const [,,special]=buildReasons(model,make(u),band,{common,dedicated:custom});
    assert.equal(special.description,diff.axisLabel+' 차이 '+diff.gap+'점');
  }
  const tiny=buildReasons(model,profile([3,5,4.5]),ave,data);
  assert.ok(tiny.every(r=>r.type==='match'));
});

test('common templates use Korean particles for labels and band names',()=>{
  const [a]=buildReasons(model,profile([3]),ave,{common});
  assert.match(a.description,/Ave Mujica는 ‘기존 관계 유지’와/);
  const [b]=buildReasons(model,profile([null,5]),bands.find(b=>b.id==='raise-a-suilen'),{common});
  assert.match(b.description,/RAISE A SUILEN은 모두 ‘목표와 완성도’라는/);
  const [c]=buildReasons(model,profile([],[],[null,5]),ave,{common});
  assert.match(c.description,/사운드’는/);
});

test('both themes render independent closed evidence from the exact scored rows',()=>{
  const answers=Object.fromEntries(questions.map((q,i)=>[q.id,q.type==='music'&&i%2?null:(i%5)+1]));
  const result=recommend(answers,questions,bands,model), snapshot=structuredClone(result);
  const winner=bands.find(b=>b.id===result.rows[0].id);
  const items=buildReasons(model,result.profile,winner,data);
  for(const theme of [true,false]) {
    const panel=resultView(result,model,bands,'',theme,data).split('이 밴드를 추천한 이유</h2>')[1].split('</section>')[0];
    const articles=panel.split('<article class="reason-item">').slice(1);
    assert.equal(articles.length,items.length);
    items.forEach((r,i)=>{
      assert.ok(articles[i].includes(r.description));
      assert.match(articles[i],/<details>\s*<summary>분석 근거 [\s\S]*?<\/summary>\s*<div class="reason-content">/);
      assert.ok(articles[i].includes('분석 지표 · '+r.axisId));
      assert.ok(articles[i].includes('차이 '+r.gap+'점'));
      assert.ok(articles[i].includes(r.bandName));
      assert.deepEqual([...articles[i].matchAll(/width:([\d.]+)%/g)].map(m=>Number(m[1])),[r.userScore*20,r.bandScore*20]);
    });
  }
  assert.deepEqual(result,snapshot);
});
