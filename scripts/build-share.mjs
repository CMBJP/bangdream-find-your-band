import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {bandBanner} from '../dist/src/band-profile.mjs';

const root=new URL('../dist/',import.meta.url);
const base=new URL(process.env.SITE_URL||'https://cmbjp.github.io/bangdream-find-your-band/');
if(!['https:','http:'].includes(base.protocol)||base.search||base.hash||base.username||base.password)
  throw Error('SITE_URL must be the public directory containing index.html');
if(!base.pathname.endsWith('/'))base.pathname+='/';
const read=path=>readFileSync(new URL(path,root),'utf8');
const bands=JSON.parse(read('data/bands.json'));
const shell=read('index.html').replaceAll('\r\n','\n');
const escape=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
mkdirSync(new URL('share/',root),{recursive:true});

function page(band) {
  const image=new URL('share/'+band.id+'.jpg',base);
  const title=escape(band.name+' · Find Your Band');
  const description=escape(band.theme.title+' — '+band.description);
  const alt=escape(band.name+' 단체 일러스트와 밴드 로고');
  // Keep the incoming ?r= link as the embed destination. A static og:url would drop it.
  const metadata=`<base href="../">
<meta name="referrer" content="no-referrer">
<title>${title}</title>
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="BanG Dream! — Find Your Band">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${escape(image.href)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${escape(image.href)}">
<meta name="twitter:image:alt" content="${alt}">
`;
  // Keep the original shell and modules. Only the public band metadata is static.
  return shell.replace('<html ',`<html data-share-band="${band.id}" `)
    .replace(/<title>.*?<\/title>/,()=>metadata)
    .replace('테스트를 준비하고 있어요.','공유한 결과를 열고 있어요.');
}

if(process.argv.includes('--images')) {
  const cards=bands.map(band=>({
    id:band.id, color:band.theme.color, banner:bandBanner(band),
    title:band.theme.title, tags:band.keywords.map(k=>'#'+k).join('   ')
  }));
  execFileSync(process.env.PYTHON||'python',[fileURLToPath(new URL('render-share.py',import.meta.url))],
    {input:JSON.stringify(cards),stdio:['pipe','inherit','inherit']});
}
for(const band of bands)writeFileSync(new URL('share/'+band.id+'.html',root),page(band));
console.log('Generated',bands.length,'share pages for',base.href);
