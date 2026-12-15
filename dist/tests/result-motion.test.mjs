import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreFrame} from '../src/result-motion.mjs';
import {comparisonChart} from '../src/comparison.mjs';
import {readFileSync} from 'node:fs';

test('count and bar share one rounded, monotonic value without overshoot',()=>{
  for(const target of [0,.1,54.9,80.9,98.3,100]) {
    let previous=0;
    for(let ms=-100;ms<=900;ms+=5) {
      const {text,scale}=scoreFrame(target,ms,800);
      assert.match(text,/^\d+\.\d$/);
      const shown=Number(text);
      assert.ok(shown>=previous&&shown<=target);
      assert.ok(scale>=0&&scale<=1);
      assert.ok(Math.abs(target*scale-shown)<1e-9);
      if(ms<=0)assert.equal(shown,0);
      if(ms>=800)assert.equal(shown,target);
      previous=shown;
    }
  }
});

test('marker offsets start at the radar origin and preserve axis order across missing values',()=>{
  const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
  const html=comparisonChart(read('model'),{M:[4,null,1,3,null,2]},read('bands')[0],'recommended','M');
  const markers=[...html.matchAll(/<circle cx="([^"]+)" cy="([^"]+)"[^>]+--axis-index:(\d);--from-x:([^;]+)px;--from-y:([^"]+)px/g)];
  assert.deepEqual(markers.map(m=>Number(m[3])),[0,2,3,5]);
  for(const [,x,y,,dx,dy] of markers) {
    assert.equal(Number(x)+Number(dx),260);
    assert.equal(Number(y)+Number(dy),190);
  }
});
