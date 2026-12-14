// Decorative scenery for the reveal. These motifs are not artist logos.
const scenes = {
  'poppin-party': ['별빛이 모이는 무대', 'stars'],
  'afterglow': ['석양이 물드는 무대', 'sunset'],
  'pastel-palettes': ['파스텔빛 스포트라이트', 'ribbons'],
  'roselia': ['장미가 피어나는 무대', 'rose'],
  'hello-happy-world': ['축제의 막이 오르는 순간', 'circus'],
  'morfonica': ['나비가 하늘을 가르는 순간', 'butterfly'],
  'raise-a-suilen': ['네온 파형이 깨어나는 무대', 'wave'],
  'mygo': ['푸른 도시의 라이브', 'city'],
  'ave-mujica': ['달빛 아래 열리는 극장', 'moon'],
  'mugendai-mewtype': ['픽셀로 그려지는 무대', 'pixel'],
  'millsage': ['빛과 그림자가 만나는 무대', 'prism'],
  'ikka-dumb-rock': ['지붕 아래 퍼지는 그루브', 'house']
};
const each=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const star=(x,y,r)=>`<path transform="translate(${x} ${y}) scale(${r})" d="M0-1 .2-.2 1 0 .2.2 0 1-.2.2-1 0-.2-.2Z"/>`;
const shapes={
  stars:()=>each(27,i=>star(i*97%730,i*47%245,3+i%5*3)),
  sunset:()=>'<circle cx="515" cy="130" r="88"/>'+each(9,i=>`<path fill="#151a37" d="M0 ${158+i*10}q190 -20 380 -6t360 -9v5q-185 19 -360 9T0 ${164+i*10}Z"/>`),
  ribbons:()=>each(7,i=>`<path opacity=".6" fill="none" stroke="currentColor" stroke-width="${2+i%3*4}" d="M${i*120-140} -50q180 90 4 210t25 120"/>`),
  rose:()=>each(9,i=>`<path transform="rotate(${40*i} 540 128)" d="M540 128Q435 106 463 55q52-30 77 73Z" fill="none" stroke="currentColor" stroke-width="3"/>`),
  circus:()=>each(14,i=>`<path d="M490 125l-30-360h66Z" transform="rotate(${i*26} 490 125)" opacity=".5"/>`)+each(16,i=>star(i*97%730,i*31%240,5)),
  butterfly:()=>each(9,i=>`<path transform="translate(${i*91%720} ${i*63%210}) rotate(-18) scale(${.24+i%3*.13})" d="M0 0Q-90-24-67-73-22-79 0-9q19-77 67-70 25 44-62 79 50 2 38 35Q16 46 1 8q-22 45-49 34-12-30 48-42Z"/>`),
  wave:()=>each(56,i=>`<rect x="${i*14}" y="${120-(18+Math.abs(Math.sin(i*.41)*Math.cos(i*.12))*85)}" width="7" height="${36+Math.abs(Math.sin(i*.41)*Math.cos(i*.12))*170}"/>`),
  city:()=>each(20,i=>`<path d="M${i*40} 250v-${55+i*37%120}h32v190Z"/>`)+each(60,i=>`<rect x="${(i%20)*40+8}" y="${212-Math.floor(i/20)*14}" width="5" height="6" fill="#defaff"/>`),
  moon:()=>'<path d="M540 22a86 86 0 1 0 70 134 77 77 0 0 1-70-134Z"/><path d="M0 0h165q1 120-165 204m740-204H610q-1 120 130 204Z"/>',
  pixel:()=>each(65,i=>`<rect x="${i*73%37*20}" y="${i*17%13*19}" width="${i%3*7+6}" height="${i%3*7+6}" opacity="${.3+(i%4)*.2}"/>`),
  prism:()=>each(15,i=>`<path d="M${i*65-150} 245l175-250h${5+i*1.5}l-175 250Z"/>`),
  house:()=>each(9,i=>`<g transform="translate(${i*92-25} ${85+i*29%70}) rotate(${i%2?7:-7})"><path d="M0 35 40 0l40 35v62H0Z"/><path fill="#202041" d="M11 42h15v17H11zm40 14h16v41H51z"/></g>`)
};
export const sceneFor=band=>scenes[band.id];
export function stageScene(band){
  const [,kind]=sceneFor(band);
  return `<svg class="scenery scene-${kind}" aria-hidden="true" viewBox="0 0 740 245" preserveAspectRatio="xMidYMid slice" fill="currentColor">${shapes[kind]()}</svg>`;
}
export function artistSlug(band) {
  return ({'poppin-party':'poppinparty','ave-mujica':'avemujica','mugendai-mewtype':'yumemita'})[band.id]||band.id;
}
export function officialUrl(band){
  return 'https://bang-dream.com/artist/'+artistSlug(band)+'/';
}
