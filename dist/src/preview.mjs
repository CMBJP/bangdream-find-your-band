import {reveals} from './reveal-config.mjs';
import {createScene,timeline} from './reveal.mjs';

let config,scene,player;
const $=id=>document.getElementById(id);
const controls=$('play'), slider=$('seek'), loop=$('loop'), speed=$('speed');
const full=$('full'), portrait=$('portrait');
const format=ms=>(ms/1000).toFixed(2);
const pressed=button=>button.getAttribute('aria-pressed')==='true';
const label=(button,text)=>{button.title=text;button.setAttribute('aria-label',text);};
const picker=$('band');
const rates=[1,1.5,2,.25,.5,.75];
let rate=0,poster=true,resume=false;
for(const band of Object.values(reveals)){
  picker.add(new Option(band.name,band.id));
}

function draw(ms) {
  scene.paint(ms);
  slider.value=ms;
  slider.setAttribute('aria-valuetext',format(ms)+'초');
  slider.parentElement.style.setProperty('--p',ms/config.duration*100+'%');
  $('time').textContent=format(ms);
}

function selectBand(band) {
  // Paused frames stay aligned for comparisons. Running previews restart.
  const playing=player?.playing;
  const progress=player ? player.time/config.duration : .36;
  player?.pause();
  scene?.destroy();
  config=band;
  picker.value=config.id;
  document.title=config.name+' · 결과 연출 미리보기';
  document.body.style.setProperty('--band-glow',config.palette.halo);
  document.querySelector('#t stop:last-child').setAttribute('stop-color',config.palette.bloom);
  slider.max=config.duration;
  $('length').textContent=format(config.duration);
  scene=createScene($('screen'),config);
  player=timeline(config.duration,draw,()=>{
    if(pressed(loop)) player.play(0);
    update();
  });
  player.speed=rates[rate];
  if(playing) restart();
  else player.seek(config.duration*progress);
}
const requested=new URL(location.href).searchParams.get('band');
selectBand(Object.hasOwn(reveals,requested)?reveals[requested]:reveals['mugendai-mewtype']);
picker.onchange=()=>{
  selectBand(reveals[picker.value]);
  const url=new URL(location.href);
  url.searchParams.set('band',config.id);
  history.replaceState(null,'',url);
};

function update(){
  controls.classList.toggle('playing',player.playing);
  label(controls,player.playing?'일시 정지 (Space)':'재생 (Space)');
}
function toggle(){
  if(player.playing) player.pause();
  else player.play(poster?0:player.time);
  poster=false;
  update();
}
function restart(){poster=false;player.play(0);update();}
function seek(ms){poster=false;player.pause();player.seek(ms);update();}

controls.onclick=toggle;
$('restart').onclick=restart;
$('skip').onclick=()=>seek(config.duration);
slider.onpointerdown=()=>{resume=player.playing;player.pause();update();};
slider.oninput=()=>seek(+slider.value);
slider.onchange=()=>{if(resume && player.time<config.duration) toggle();resume=false;};
loop.onclick=()=>{
  loop.setAttribute('aria-pressed',!pressed(loop));
  if(pressed(loop)&&!player.playing) restart();
};
speed.onclick=()=>{
  rate=(rate+1)%rates.length;
  player.speed=rates[rate];
  speed.textContent=rates[rate]+'×';
};
portrait.onclick=()=>portrait.setAttribute('aria-pressed',document.body.classList.toggle('portrait'));
full.hidden=!document.fullscreenEnabled;
full.onclick=async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{full.hidden=true;}
};
document.onfullscreenchange=()=>{
  full.setAttribute('aria-pressed',!!document.fullscreenElement);
  label(full,document.fullscreenElement?'전체 화면 종료':'전체 화면');
};
document.addEventListener('keydown',event=>{
  if(event.target===picker||event.ctrlKey||event.metaKey||event.altKey) return;
  if(event.code==='Space' && event.target.tagName!=='BUTTON'){event.preventDefault();toggle();}
  if(event.code==='KeyR') restart();
  if(event.code==='Escape'&&!document.fullscreenElement) seek(config.duration);
});
window.addEventListener('pagehide',()=>{player.pause();scene.destroy();update();});
window.addEventListener('pageshow',event=>{
  if(event.persisted){scene=createScene($('screen'),config);player.seek(player.time);}
});
