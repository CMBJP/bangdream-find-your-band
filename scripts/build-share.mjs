import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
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
  // Embeds can cache the image independently of the result page.
  const file='share/'+(band?.id??'home')+'.jpg';
  const image=new URL(file,base);
  const version=createHash('sha256').update(readFileSync(new URL(file,root))).digest('hex').slice(0,12);
  image.searchParams.set('v',version);
  const title=escape(band ? band.name+' · Find Your Band | 비공식 팬 테스트'
    : 'Find Your Band | 비공식 뱅드림 밴드 성향 테스트');
  const description=escape(band ? band.theme.title+' — '+band.description
    : '나와 가장 잘 어울리는 뱅드림 밴드를 찾아보세요. 팬이 만든 비공식 밴드 성향 테스트입니다.');
  const alt=escape(band ? band.name+' 단체 일러스트와 밴드 로고 · 비공식 팬 프로젝트'
    : 'Find Your Band · 비공식 뱅드림 밴드 성향 테스트');
  // Keep the incoming ?r= link as the embed destination. A static og:url would drop it.
  const metadata=`${band?'<base href="../">':'<meta property="og:url" content="'+escape(base.href)+'">'}
<meta name="referrer" content="no-referrer">
<title>${title}</title>
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="Find Your Band · 비공식 팬 프로젝트">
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
  const html=shell.replace(/<!-- share metadata -->[\s\S]*?<!-- \/share metadata -->/,
    ()=>'<!-- share metadata -->\n'+metadata+'<!-- /share metadata -->');
  if(!band)return html;
  return html.replace('<html ',`<html data-share-band="${band.id}" `)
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
const home=page();
if(home!==shell)writeFileSync(new URL('index.html',root),home);
for(const band of bands)writeFileSync(new URL('share/'+band.id+'.html',root),page(band));
console.log('Generated',bands.length,'share pages for',base.href);
