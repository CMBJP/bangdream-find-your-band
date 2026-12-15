import {revision} from './shared.mjs';

// The first two characters identify the questionnaire and scoring rules, respectively.
// Freeze the wire order independently of any changes to the display order.
const versions={'1/prototype-v1.0/1.0-draft/0.3':'11'};
const bandIds=['','poppin-party','afterglow','pastel-palettes','roselia','hello-happy-world',
  'morfonica','raise-a-suilen','mygo','ave-mujica','mugendai-mewtype','millsage','ikka-dumb-rock'];
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const validAnswer=(q,x)=>Number.isInteger(x)&&x>=1&&x<=5 || x===null&&q.allowUnknown===true;

// CRC-16/CCITT over the band slug and payload detects copying errors, not forgery.
function checksum(text) {
  let crc=0xffff;
  for(const ch of text) {
    crc^=ch.charCodeAt(0)<<8;
    for(let i=0;i<8;i++)crc=((crc<<1)^(crc&0x8000?0x1021:0))&0xffff;
  }
  return alphabet[crc>>12]+alphabet[(crc>>6)&63]+alphabet[crc&63];
}

export function resultLink(session,winner,model,questions,base=new URL('../',import.meta.url)) {
  const version=versions[revision(model)], favorite=bandIds.indexOf(session.favorite);
  if(!version||questions.length!==24||favorite<0||bandIds.indexOf(winner)<1)throw Error('공유할 수 없는 검사 버전입니다.');
  let payload=version+alphabet[favorite];
  // Two 3-bit answers per character. Zero represents an unanswered music preference.
  const values=questions.map(q=>{
    const value=session.answers[q.id];
    if(!validAnswer(q,value))throw Error('검사 응답을 확인해 주세요.');
    return value??0;
  });
  for(let i=0;i<values.length;i+=2)payload+=alphabet[(values[i]<<3)|values[i+1]];
  const url=new URL('share/'+winner+'.html',base);
  url.searchParams.set('r',payload+checksum(winner+payload));
  return url.href;
}

// A missing code opens the band profile. Empty or ambiguous codes are invalid.
// Old links used the fragment, which some embed links drop.
export function shareCode(url) {
  const codes=url.searchParams.getAll('r');
  if(codes.length)return codes.length===1?codes[0]:'';
  return url.hash.slice(1)||null;
}

export function readSharedResult(token,winner,model,questions,bands) {
  if(typeof token!=='string'||!/^[A-Za-z0-9_-]{18}$/.test(token)||!bands.some(b=>b.id===winner))return null;
  const payload=token.slice(0,-3);
  if(checksum(winner+payload)!==token.slice(-3))return null;
  if(payload.slice(0,2)!==versions[revision(model)]||questions.length!==24)return null;
  const favorite=bandIds[alphabet.indexOf(payload[2])];
  if(favorite!==''&&!bands.some(b=>b.id===favorite))return null;
  const answers={};
  for(const [index,q] of questions.entries()) {
    const pair=alphabet.indexOf(payload[3+(index>>1)]);
    const value=(index%2 ? pair&7 : pair>>3)||null;
    if(!validAnswer(q,value))return null;
    answers[q.id]=value;
  }
  return {version:revision(model),page:'result',index:questions.length-1,answers,favorite};
}
