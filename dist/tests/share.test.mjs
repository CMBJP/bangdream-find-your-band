import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resultLink,readSharedResult} from '../src/share.mjs';
import {recommend} from '../src/scoring.mjs';
import {resultView} from '../src/result.mjs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const [questions,bands,model]=['questions','bands','model'].map(id=>JSON.parse(read('data/'+id+'.json')));
const base='https://host.example/path/to/test/';
const pack=(session,id)=>new URL(resultLink(session,id,model,questions,base));
const unpack=(token,id,m=model)=>readSharedResult(token,id,m,questions,bands);
const answersFor=band=>Object.fromEntries(questions.map(q=>{
  const value=band.profile[q.axis[0]][Number(q.axis.slice(1))-1];
  return [q.id,q.reverse?6-value:value];
}));

test('links reproduce scores, ranks, comparisons and reasoning for each band',()=>{
  for(const [i,band] of bands.entries()) {
    const answers=answersFor(band), favorite=bands[(i+1)%bands.length].id;
    const result=recommend(answers,questions,bands,model);
    assert.equal(result.rows[0].id,band.id);
    const url=pack({answers,favorite},band.id);
    assert.equal(url.href.split('#')[0],base+'share/'+band.id+'.html');
    assert.match(url.hash,/^#[a-zA-Z0-9_-]{18}$/);
    const saved=unpack(url.hash.slice(1),band.id);
    assert.equal(saved.favorite,favorite);
    assert.deepEqual(saved.answers,answers);
    const restored=recommend(saved.answers,questions,bands,model);
    assert.deepEqual(restored,result);
    const view=(data,shared)=>resultView(data,model,bands,favorite,true,undefined,shared);
    const html=view(restored,true);
    assert.equal(html.split('<section class="actions"')[0],view(result,false).split('<section class="actions"')[0]);
    assert.doesNotMatch(html,/data-action="(edit|restart)"/);
    for(const action of ['link','share','copy','card','try-test'])assert.ok(html.includes('data-action="'+action+'"'));
  }
});

test('unknown preferences, no favorite, damaged codes and incompatible revisions',()=>{
  const answers=Object.fromEntries(questions.map(q=>[q.id,q.allowUnknown?null:3]));
  const id=recommend(answers,questions,bands,model).rows[0].id;
  const token=pack({answers,favorite:''},id).hash.slice(1);
  assert.deepEqual(unpack(token,id).answers,answers);
  assert.equal(unpack(token,id).favorite,'');
  for(let i=0;i<token.length;i++) {
    assert.equal(unpack(token.slice(0,i)+(token[i]==='A'?'B':'A')+token.slice(i+1),id),null);
  }
  for(const bad of ['',token.slice(1),token+'x','<script>',token.replace(/^./,'!')])assert.equal(unpack(bad,id),null);
  assert.equal(unpack(token,bands.find(b=>b.id!==id).id),null);
  for(const key of ['version','questionVersion','bandProfileVersion'])assert.equal(unpack(token,id,{...model,[key]:'future'}),null);
  for(const value of [null,undefined,0,6,2.5,'3'])assert.throws(()=>pack({answers:{...answers,Q01:value},favorite:''},id));
  assert.throws(()=>pack({answers,favorite:'missing'},id));
});

test('static metadata and illustrations are available without executing scripts',()=>{
  for(const band of bands) {
    const html=read('share/'+band.id+'.html');
    const meta=key=>html.match(new RegExp('<meta (?:property|name)="'+key+'" content="([^"]+)">'))?.[1];
    assert.ok(html.includes('data-share-band="'+band.id+'"'));
    assert.ok(html.includes('<base href="../">'));
    assert.ok(meta('og:title').includes(band.name));
    assert.ok(meta('og:description').includes(band.theme.title));
    assert.equal(meta('twitter:card'),'summary_large_image');
    for(const key of ['title','description','image'])assert.equal(meta('og:'+key),meta('twitter:'+key));
    const url=new URL(meta('og:url'));
    assert.match(url.protocol,/^https?:$/);
    assert.ok(url.pathname.endsWith('/share/'+band.id+'.html'));
    assert.equal(meta('og:image'),new URL(band.id+'.jpg',url).href);
    assert.equal(meta('og:image:width'),'1200');
    assert.equal(meta('og:image:height'),'630');
    const jpeg=readFileSync(new URL('../share/'+band.id+'.jpg',import.meta.url));
    assert.equal(jpeg.readUInt16BE(),0xffd8);
    const frame=jpeg.indexOf(Buffer.from([0xff,0xc0]));
    assert.ok(frame>0);
    assert.equal(jpeg.readUInt16BE(frame+5),630);
    assert.equal(jpeg.readUInt16BE(frame+7),1200);
  }
});
