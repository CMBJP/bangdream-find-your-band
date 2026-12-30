import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resultLink,shareCode,readSharedResult} from '../src/share.mjs';
import {recommend} from '../src/scoring.mjs';
import {resultView,sharePreview} from '../src/result.mjs';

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
    const path=base+'share/'+band.id+'.html';
    assert.equal(url.href.split('?')[0],path);
    assert.match(url.search,/^\?r=[a-zA-Z0-9_-]{18}$/);
    assert.equal(url.hash,'');
    const saved=unpack(shareCode(url),band.id);
    const old=new URL(path+'#'+url.searchParams.get('r'));
    assert.deepEqual(unpack(shareCode(old),band.id),saved);
    assert.equal(saved.favorite,favorite);
    assert.deepEqual(saved.answers,answers);
    const restored=recommend(saved.answers,questions,bands,model);
    assert.deepEqual(restored,result);
    const view=(data,shared)=>resultView(data,model,bands,favorite,true,undefined,shared?'shared':'personal');
    const html=view(restored,true);
    assert.equal(html.split('<section class="actions"')[0],view(result,false).split('<section class="actions"')[0]);
    assert.doesNotMatch(html,/data-action="(edit|restart)"/);
    for(const action of ['link','share','copy','card','try-test'])assert.ok(html.includes('data-action="'+action+'"'));
  }
});

test('unknown preferences, no favorite, damaged codes and incompatible revisions',()=>{
  const answers=Object.fromEntries(questions.map(q=>[q.id,q.allowUnknown?null:3]));
  const id=recommend(answers,questions,bands,model).rows[0].id;
  const token=shareCode(pack({answers,favorite:''},id));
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

test('a query takes precedence over a fragment and duplicate result parameters fail closed',()=>{
  // Synthetic legacy fixture: the band's own profile and Roselia as favorite.
  const code='11EjilTURTUckbsMXz', id='mugendai-mewtype';
  const parse=suffix=>shareCode(new URL('share/'+id+'.html'+suffix,base));
  assert.equal(parse('?utm_source=chat'),null);
  assert.equal(parse('?utm_source=chat#'+code),code);
  assert.equal(parse('?r='+code+'&utm_source=chat#other'),code);
  assert.equal(parse('?r=#'+code),'');
  assert.equal(parse('?r='+code+'&r='+code),'');
  const legacy=unpack(parse('#'+code),id);
  assert.equal(legacy.favorite,'roselia');
  assert.deepEqual(legacy.answers,answersFor(bands.find(b=>b.id===id)));
  assert.equal(recommend(legacy.answers,questions,bands,model).rows[0].id,id);
  assert.equal(pack(legacy,id).search,'?r='+code);
});

test('missing and damaged links show the band, guidance and no personal scores',()=>{
  for(const band of bands) {
    const preview=sharePreview(band,false);
    assert.ok(preview.includes(band.theme.title)&&preview.includes(band.description));
    assert.match(preview,/원본 링크/);
    assert.match(sharePreview(band,true),/결과 코드가 손상/);
    assert.match(preview,/data-action="try-test"/);
    assert.doesNotMatch(preview,/bigscore|allranks|id="favorite"|data-action="edit"/);
  }
});

test('home and result links identify the fan project without running JavaScript',()=>{
  const base=new URL(process.env.SITE_URL||'https://cmbjp.github.io/bangdream-find-your-band/');
  if(!base.pathname.endsWith('/'))base.pathname+='/';
  for(const path of ['index.html',...bands.map(b=>'share/'+b.id+'.html')]) {
    const html=read(path);
    const meta=key=>{
      const tags=[...html.matchAll(new RegExp('<meta (?:property|name)="'+key+'" content="([^"]+)">','g'))];
      assert.equal(tags.length,1,path+' '+key);
      return tags[0][1];
    };
    assert.match(meta('og:title'),/비공식/);
    assert.ok(html.includes('<title>'+meta('og:title')+'</title>'));
    assert.equal(meta('og:description'),meta('description'));
    assert.equal(meta('twitter:card'),'summary_large_image');
    for(const key of ['title','description','image'])assert.equal(meta('twitter:'+key),meta('og:'+key));
    const file=path==='index.html'?'share/home.jpg':path.replace('.html','.jpg');
    const jpeg=readFileSync(new URL('../'+file,import.meta.url));
    const version=createHash('sha256').update(jpeg).digest('hex').slice(0,12);
    assert.equal(meta('og:image'),new URL(file+'?v='+version,base).href);
    assert.equal((html.match(/<footer>/g)||[]).length,1);
    assert.match(html,/비영리·비공식 팬 프로젝트/);
    assert.match(html,/©BanG Dream! Project/);
    if(path==='index.html') {
      assert.match(meta('description'),/비공식/);
      assert.equal(meta('og:url'),base.href);
      assert.doesNotMatch(html,/data-share-band|<base /);
    }
  }
});

test('static metadata and illustrations are available without executing scripts',()=>{
  for(const band of bands) {
    const html=read('share/'+band.id+'.html');
    const meta=key=>html.match(new RegExp('<meta (?:property|name)="'+key+'" content="([^"]+)">'))?.[1];
    assert.ok(html.includes('data-share-band="'+band.id+'"'));
    assert.ok(html.includes('<base href="../">'));
    assert.ok(meta('og:title').includes(band.name));
    assert.equal(meta('og:description'),band.theme.title+' — '+band.description);
    assert.equal(meta('twitter:card'),'summary_large_image');
    for(const key of ['title','description','image'])assert.equal(meta('og:'+key),meta('twitter:'+key));
    assert.doesNotMatch(html,/og:url|twitter:url|rel="canonical"/);
    assert.equal(meta('referrer'),'no-referrer');
    const url=new URL(meta('og:image'));
    assert.match(url.protocol,/^https?:$/);
    assert.ok(url.pathname.endsWith('/share/'+band.id+'.jpg'));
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
