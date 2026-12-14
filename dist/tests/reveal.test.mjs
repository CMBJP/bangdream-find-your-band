import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {recommend} from '../src/scoring.mjs';
import {reveals,revealFor,paletteFor} from '../src/reveal-config.mjs';
import {sample,timeline} from '../src/reveal.mjs';

const id='mugendai-mewtype', config=reveals[id];
const at=t=>sample(config,t);
test('All 12 real survey profiles select their own reveal and logo',()=>{
  const [model,bands,questions]=['model','bands','questions'].map(file=>
    JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url))));
  assert.deepEqual(Object.keys(reveals),bands.map(b=>b.id));
  assert.equal(new Set(Object.values(reveals).map(c=>c.logo)).size,12);
  for(const band of bands){
    const answers=Object.fromEntries(questions.map(q=>{
      const v=band.profile[q.axis[0]][Number(q.axis[1])-1];
      return [q.id,q.reverse ? 6-v : v];
    }));
    const result=recommend(answers,questions,bands,model);
    assert.equal(result.rows[0].id,band.id);
    const selected=revealFor(result.rows);
    assert.equal(selected.id,band.id);
    assert.ok(existsSync(new URL(selected.logo)));
    assert.ok(selected.line.trim());
    assert.equal(selected.backgroundMix,.35);
    assert.deepEqual(selected.effects,config.effects);
    assert.deepEqual(selected.particles,config.particles);
    assert.equal(selected.duration,4500);
  }
  assert.equal(revealFor([{id,rank:1},{id:'mygo',rank:1}]),config);
  assert.equal(revealFor([]),null);
});
test('Each effect uses its own palette and the raw band colors stay unchanged',()=>{
  const colors=['#FF3377','#EE3344','#33DDAA','#3344AA','#FFDD00','#33AAFF',
    '#33CCCC','#0088BB','#881144','#FF7788','#AA22EE','#FFAA33'];
  const presets=Object.values(reveals);
  assert.deepEqual(presets.map(r=>r.mainColor),colors);
  for(const key of ['sky','flare','bloom','bokeh','digital','halo']){
    assert.equal(new Set(presets.map(r=>String(r.palette[key]))).size,12);
  }
  const base=paletteFor('#881144',0);
  assert.deepEqual(base.sky,['#0a0c21','#252851','#44366d']);
  assert.equal(base.flare,reveals['ave-mujica'].palette.flare);
  for(const band of ['ave-mujica','roselia']){
    const peak=color=>Math.max(...color.slice(1).match(/../g).map(c=>parseInt(c,16)));
    assert.ok(peak(reveals[band].palette.flare)>peak(reveals[band].mainColor));
  }
});
test('Reveal timing, flash boundaries and scaling',()=>{
  assert.equal(at(0).opacity,0);
  assert.equal(at(500).opacity,1);
  assert.equal(at(500).spread,0);
  assert.equal(at(1200).spread,1);
  assert.equal(at(1200).read,1);
  assert.equal(at(2200).read,1);
  assert.equal(at(2400).read,.5);
  assert.equal(at(2600).read,0);
  assert.equal(at(2600).flash,0);
  assert.ok(at(2890).flash>.9);
  assert.equal(at(3000).logo,0);
  assert.equal(at(3500).logo,1);
  assert.equal(at(4500).logo,1);
  assert.equal(at(4500).flash,0);
  for(let t=0;t<=4500;t+=25) {
    const f=at(t);
    assert.equal(f.read*f.logo,0);
    assert.deepEqual(sample({...config,duration:9000},2*t),f);
  }
});
test('Replays own one clock, skip cancels it, completion fires just once',()=>{
  const frames=new Map();
  let seq=0, completed=0;
  globalThis.requestAnimationFrame=fn=>{frames.set(++seq,fn);return seq;};
  globalThis.cancelAnimationFrame=id=>frames.delete(id);
  try{
    const player=timeline(4500,()=>{},()=>completed++);
    player.play();player.play(0);
    assert.equal(frames.size,1);
    player.pause();
    assert.equal(frames.size,0);
    player.seek(2800);
    assert.equal(player.time,2800);
    player.play();
    const fn=frames.get(seq);
    frames.delete(seq);
    fn(performance.now()+5000);
    assert.equal(player.time,4500);
    assert.equal(completed,1);
    assert.equal(frames.size,0);
    assert.equal(player.playing,false);
  }finally{
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  }
});
