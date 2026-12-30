import {appendFileSync,copyFileSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,statSync} from 'node:fs';
import {dirname,join,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {opening} from '../dist/src/opening.mjs';
import {bandBanner} from '../dist/src/band-profile.mjs';

// Only runtime entry points and their assets belong in the Pages artifact.
const dist=new URL('../dist/',import.meta.url);
const root=realpathSync(dist);
const read=path=>readFileSync(new URL(path,dist),'utf8');
const bands=JSON.parse(read('data/bands.json'));
if(bands.length!==12||new Set(bands.map(b=>b.id)).size!==12)throw Error('Expected 12 distinct bands');

const styles=['style.css','our-notes.css','garupa.css','reveal.css'];
const modules=['app','band-preview','band-profile','comparison','opening','reasons','result','result-capture',
  'result-motion','reveal','reveal-config','reveal-light','scoring','share','shared','stage'];
const data=['bands','common_interpretations','interpretations','model','questions'];
const files=new Set(['index.html','share/home.jpg',...styles,'assets/lucide-LICENSE.txt',
  ...modules.map(name=>'src/'+name+'.mjs'),...data.map(name=>'data/'+name+'.json')]);

function image(src) {
  const path=relative(root,fileURLToPath(new URL(src,dist))).split(sep).join('/');
  if(!/^assets\/[\w!'/.-]+\.(svg|png|jpe?g|webp)$/.test(path))throw Error('Invalid asset: '+src);
  files.add(path);
}

// Resolve the same icon, illustration and logo names as the UI, including file URLs in Node.
const html=[read('index.html'),opening(bands,null,true),...bands.map(bandBanner)].join('\n');
for(const [,src] of html.matchAll(/<(?:img\b|link rel="icon")[^>]*?\b(?:src|href)="([^"]+)"/g))image(src);
for(const css of styles) {
  for(const [,src] of read(css).matchAll(/url\(\s*["']?([^'")\s]+)["']?\s*\)/g))image(src);
}
for(const {id} of bands) {
  if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid band ID: '+id);
  files.add('share/'+id+'.html');
  files.add('share/'+id+'.jpg');
}

// Use a fresh directory so stale files from a previous build can never be published.
const cache=fileURLToPath(new URL('../.cache/',import.meta.url));
mkdirSync(cache,{recursive:true});
const output=mkdtempSync(join(cache,'pages-'));
for(const path of files) {
  const from=join(root,path),to=join(output,path);
  const info=statSync(from);
  if(realpathSync(from)!==from||!info.isFile()||!info.size)
    throw Error('Expected a nonempty regular file with exact case: '+path);
  mkdirSync(dirname(to),{recursive:true});
  copyFileSync(from,to);
}
if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'path='+output+'\n');
console.log(output);
