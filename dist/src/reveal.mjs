import {lightRenderer} from './reveal-light.mjs';

function ramp(t,start,end) {
  const x=Math.max(0,Math.min(1,(t-start)/(end-start)));
  return x*x*(3-2*x);
}

export function sample(config,ms) {
  const t=ms*4500/config.duration;
  const {dialogue:d,logo:l,flare:f,flash}=config.effects;
  const enter=ramp(t,d.enter,d.sharp), exit=ramp(t,d.exit,d.gone);
  const read=enter*(1-exit);
  const peak=ramp(t,f.charge,f.peak)*(1-ramp(t,f.peak,l.sharp));
  const charge=Math.max(enter*(1-ramp(t,d.enter+250,d.sharp)),
    ramp(t,d.exit,f.charge)*(1-ramp(t,f.peak,l.sharp)));
  const logo=1-(1-ramp(t,l.enter,l.sharp))**2;
  return {
    seconds:t/1000, opacity:ramp(t,0,d.enter),
    spread:1-(1-ramp(t,f.expand,f.wide))**2, peak,charge,
    after:ramp(t,f.fade,4500), read, exit, logo,
    flash:flash.intensity*ramp(t,flash.start,f.peak)*(1-ramp(t,f.peak,flash.end))
  };
}

export function createScene(host,config) {
  const root=document.createElement('div');
  root.className='cinema';
  root.innerHTML='<canvas aria-hidden="true"></canvas><div class="logo-light"></div><div class="line"></div><img class="mark" alt=""><div class="veil"></div>';
  const [canvas,halo,line,mark,veil]=root.children;
  const {palette}=config;
  palette.sky.forEach((c,i)=>root.style.setProperty('--sky'+i,c));
  for(const key of ['bloom','halo','shadow','ambient']) {
    root.style.setProperty('--'+key,palette[key]);
  }
  // Keep long lines between the two bright knots of the lens flare.
  const ems=Array.from(config.line).reduce((n,c)=>n+(/[.,! ]/.test(c) ? .39 : 1.07),0);
  root.style.setProperty('--line-size',Math.min(3.35,51/ems)+'cqw');
  line.textContent=config.line;
  mark.alt=config.name;
  mark.onerror=()=>{
    const fallback=document.createElement('div');
    fallback.textContent=config.name;
    fallback.className='name-fallback';
    fallback.style.cssText=mark.style.cssText;
    mark.replaceWith(fallback);
    logoNode=fallback;
  };
  let logoNode=mark;
  mark.src=config.logo;
  const light=lightRenderer(canvas,config);
  host.prepend(root);
  let w=root.clientWidth, h=root.clientHeight, position=0;
  const {dialogue:d,logo:l}=config.effects;
  function paint(ms) {
    position=ms;
    const frame=sample(config,ms);
    const {opacity,seconds,read,exit,logo,flash,after}=frame;
    root.style.opacity=opacity;
    if(w && h) light(w,h,seconds,frame);
    line.style.opacity=read;
    line.style.transform='scale('+(1+.05*(1-read)+.07*exit)+')';
    line.style.filter=read===1?'none':
      'blur('+d.blur*(1-read)+'px) brightness('+(1+exit*d.bloom*3)+')';
    halo.style.opacity=logo*(1-.5*after);
    logoNode.style.opacity=logo;
    const scale=1+(l.scale-1)*(1-logo);
    logoNode.style.transform='scale('+scale+')';
    logoNode.style.maxWidth=(96/scale)+'%';
    logoNode.style.filter='blur('+l.blur*(1-logo)+'px) drop-shadow(0 0 3px #fff) drop-shadow(0 0 12px '+palette.halo+'aa)';
    veil.style.opacity=flash;
  }
  const observer=new ResizeObserver(()=>{
    w=root.clientWidth; h=root.clientHeight; paint(position);
  });
  observer.observe(root);
  paint(0);
  return {paint,destroy(){
    observer.disconnect();
    mark.onerror=null;
    canvas.width=canvas.height=0;
    root.remove();
  }};
}

// The preview and quiz use the same clock. Only one animation frame can be pending.
export function timeline(duration,draw,done) {
  let time=0, rate=1, handle=null, last;
  function seek(ms) {
    time=Math.min(duration,Math.max(ms,0));
    last=performance.now();
    draw(time);
  }
  function pause() {
    if(handle!==null) cancelAnimationFrame(handle);
    handle=null;
  }
  function tick(now) {
    time=Math.min(duration,time+Math.max(0,now-last)*rate);
    last=now;
    draw(time);
    if(time>=duration) {handle=null;done();}
    else handle=requestAnimationFrame(tick);
  }
  return {
    get playing(){return handle!==null;},
    get time(){return time;},
    set speed(value){rate=value;},
    seek,pause,
    play(from=time) {
      pause();
      seek(from>=duration?0:from);
      handle=requestAnimationFrame(tick);
    }
  };
}

// Use the native modal layer to keep the previous page visible during the fade-in
// and prevent clicks on the quiz while its result is being revealed.
export function playReveal(config,showResult) {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  if(reduce.matches || !window.HTMLDialogElement || !window.ResizeObserver) {
    showResult();
    return;
  }
  const dialog=document.createElement('dialog');
  dialog.className='cinema-modal';
  dialog.setAttribute('aria-label','밴드 공개');
  const skip=document.createElement('button');
  skip.className='cinema-skip';
  skip.textContent='건너뛰기';
  dialog.append(skip);
  document.body.append(dialog);
  let scene,player,fade,shown=false;
  function cleanup(){
    if(!dialog.isConnected) return;
    player?.pause();
    fade?.cancel();
    scene?.destroy();
    window.removeEventListener('pagehide',finish);
    reduce.removeEventListener('change',finish);
    dialog.close();
    dialog.remove();
    document.querySelector('#app')?.focus({preventScroll:true});
  }
  function finish(){
    cleanup();
    if(!shown){shown=true;showResult();}
  }
  function complete(){
    shown=true;
    showResult();
    if(!dialog.animate || !config.effects.crossfade) return cleanup();
    fade=dialog.animate([{opacity:1},{opacity:0}],{
      duration:config.effects.crossfade,easing:'ease-in-out',fill:'forwards'
    });
    fade.onfinish=cleanup;
  }
  try {
    dialog.showModal();
    scene=createScene(dialog,config);
    player=timeline(config.duration,scene.paint,complete);
    skip.onclick=finish;
    dialog.oncancel=event=>{event.preventDefault();finish();};
    window.addEventListener('pagehide',finish);
    reduce.addEventListener('change',finish);
    player.play();
  } catch(error) {
    console.warn('밴드 연출을 생략합니다.',error);
    finish();
  }
  // Leaving a preview via history must also cancel a pending frame or crossfade.
  return cleanup;
}
