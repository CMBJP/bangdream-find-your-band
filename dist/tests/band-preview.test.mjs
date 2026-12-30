import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {previewResult} from '../src/band-preview.mjs';
import {rankBands} from '../src/scoring.mjs';
import {lineupProfile} from '../src/band-profile.mjs';
import {resultView} from '../src/result.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const bands=read('bands'),model=read('model');

test('each example has a reproducible, independent profile and an unmodified ranking',()=>{
  const original=structuredClone(bands);
  for(const band of bands) {
    const sample=previewResult(band,bands,model);
    assert.deepEqual(sample,previewResult(band,bands,model));
    const {profile,...ranking}=sample;
    assert.deepEqual(ranking,rankBands(profile,bands,model));
    assert.equal(ranking.rows[0].id,band.id);
    assert.equal(ranking.rows[1].rank,2);
    assert.equal(Object.values(profile).flat().length,model.axes.length);
    for(const key of Object.keys(profile))assert.notEqual(profile[key],band.profile[key]);
  }
  assert.deepEqual(bands,original);
});

test('a closer new neighbor triggers rescoring at the original profile',()=>{
  const band=bands[0];
  const neighbor={...band,id:'neighbor',profile:previewResult(band,bands,model).profile};
  const sample=previewResult(band,[...bands,neighbor],model);
  assert.deepEqual(sample.profile,band.profile);
  assert.equal(sample.rows[0].id,band.id);
});

test('only preview results hide all personal actions and retain the radar chart',()=>{
  for(const band of bands) {
    assert.ok(lineupProfile(band).includes(`data-preview="${band.id}">▶ 연출 및 결과 미리보기`));
    const sample=previewResult(band,bands,model);
    const view=mode=>resultView(sample,model,bands,'',true,undefined,mode);
    const html=view('preview');
    assert.doesNotMatch(html,/class="actions"|data-action=/);
    assert.doesNotMatch(html,/2차원 성향 좌표/);
    assert.match(html,/class="radar"/);
    assert.ok(html.includes(`data-chart-band="${band.id}"`));
    assert.match(view('personal'),/data-action="edit"/);
    assert.match(view('shared'),/data-action="share"/);
  }
});
