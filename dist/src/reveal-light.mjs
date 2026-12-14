// Optical layers share a small set of cached radial textures. No full-frame blur.
const falloff = [[0,1],[.09,.9],[.24,.61],[.46,.28],[.7,.09],[1,0]];
function texture(color, stops=falloff) {
  const tile = document.createElement('canvas');
  tile.width=tile.height=192;
  const ctx=tile.getContext('2d'), gradient=ctx.createRadialGradient(96,96,0,96,96,96);
  for(const [offset,alpha] of stops) {
    gradient.addColorStop(offset,color+Math.round(alpha*255).toString(16).padStart(2,'0'));
  }
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,192,192);
  return tile;
}

function field(layers) {
  // Stable coordinates let the preview seek backwards without resimulating physics.
  let seed=7193;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  return layers.flatMap(({type,count,speed})=>Array.from({length:count},(_,i)=>({
    type, speed:speed*(.45+random()), x:random(), y:random(), size:random(),
    phase:random()*Math.PI*2, depth:random(), tint:i%3
  })));
}

export function lightRenderer(canvas,config) {
  const ctx=canvas.getContext('2d');
  if(!ctx) return ()=>{};
  const {palette}=config;
  const beam=texture(palette.flare), ambient=texture(palette.ambient), white=texture('#ffffff'),
    ray=texture(palette.rays), fringe=texture(palette.fringe);
  const orbs=palette.bokeh.map(color=>[
    texture(color,[[0,.76],[.48,.8],[.63,.95],[.72,.54],[.85,.1],[1,0]]),
    texture(color,[[0,.86],[.4,.74],[.7,.42],[1,0]])
  ]);
  const points=field(config.particles);
  function glow(sprite,x,y,rx,ry,alpha) {
    if(alpha<.003 || rx<.1 || ry<.1) return;
    ctx.globalAlpha=Math.min(1,alpha);
    ctx.drawImage(sprite,x-rx,y-ry,rx*2,ry*2);
  }
  function star(x,y,r,a) {
    glow(beam,x,y,r*2.7,r*2.7,.52*a);
    glow(ray,x,y,r*.23,r*1.32,.8*a);
    glow(ray,x,y,r,r*.17,.74*a);
    glow(white,x,y,r*.38,r*.38,a);
    glow(white,x,y,r*.1,r*.94,a);
    glow(white,x,y,r*.84,r*.085,a);
  }
  const wrap=n=>n-Math.floor(n);
  return function light(w,h,seconds,{spread,charge,peak,after,read,logo}) {
    const dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(2100000/(w*h)));
    const W=Math.round(w*dpr),H=Math.round(h*dpr);
    if(canvas.width!==W || canvas.height!==H) {canvas.width=W;canvas.height=H;}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    const cx=w/2,cy=h/2,u=Math.min(w,h),s=seconds;
    const energy=.18+.14*spread+.34*charge+.6*peak-.12*after;
    glow(ambient,cx-u*.12,cy,w*.59,h*.73,energy*.5);
    glow(beam,cx,cy,w*.58,u*.56,energy*.66);
    // Out-of-focus lens reflections travel along an oblique optical axis.
    const drift=Math.sin(s*1.7)*.024;
    for(const [offset,rx,ry,alpha] of [[-.43,.038,.034,.07],[-.27,.055,.041,.14],[.16,.123,.031,.38],[.248,.085,.032,.35],[.29,.052,.026,.22],[.47,.054,.05,.1]]) {
      const x=cx+(offset*.48+drift)*u,y=cy-offset*u*(.91+.04*Math.sin(s));
      glow(orbs[2][0],x,y,u*rx,u*ry,alpha*energy*1.48);
      glow(beam,x,y,u*rx*1.18,u*ry*2.3,alpha*energy);
    }
    for(const p of points) {
      const a=p.phase, wave=.5+.5*Math.sin(a+s*(1.6+p.depth*1.8));
      const x=(p.x*1.08-.04)*w+Math.sin(a+s*.83)*.025*u;
      const y=(wrap(p.y-(s+.72*logo)*p.speed)*1.16-.08)*h;
      const r=p.size;
      if(p.type==='bokeh') {
        const radius=u*(.013+r*r*.07);
        glow(orbs[p.tint][p.depth>.42?1:0],x,y,radius,radius,(.028+.123*wave)*(.6+p.depth*.56+charge));
      } else if(p.type==='dust') {
        const size=.44+u*.00185*r*r;
        glow(p.tint===1?ambient:ray,x,y,size*3.7,size*3.7,.23*wave);
        glow(white,x,y,size,size,.18+.64*wave);
      } else if(p.type==='glint') {
        star(x,y,u*(.005+.018*r),.08+Math.pow(wave,3)*.85);
      } else if(p.type==='digital') {
        const edge=.22+.78*Math.pow(Math.sin(Math.PI*p.x),2);
        const sy=cy+(y-cy)*(.48+.68*p.depth);
        const brightness=wave*edge*(.74+charge)*(.4+.6*spread);
        const length=u*(.003+.016*r)*(.8+charge*1.6), width=.38+u*.0017*p.depth;
        glow(p.tint===1?ambient:beam,x,sy,width*6,length*1.9,brightness*.8);
        glow(ray,x,sy,width*1.7,length,brightness);
        ctx.globalAlpha=Math.min(1,brightness*.83);
        ctx.fillStyle=palette.digital;
        ctx.fillRect(x-width*.45,sy-length*.46,width*.9,length*.92);
      }
    }

    const span=w*.82*spread, power=spread*(.94-.48*after+.16*charge);
    const radius=u*(.09+.02*Math.sin(s*3.4)+.10*charge+.3*peak);
    // Wide overlapping envelopes, then fine chromatic streaks. Keep contrast under the text.
    glow(beam,cx,cy,span,radius*1.52,power*(.54-.33*read));
    glow(beam,cx,cy,span*.98,radius*.54,power*(.69-.49*read));
    glow(ray,cx,cy,span*.88,radius*.27,power*(.82-.74*read));
    glow(white,cx,cy,span*.75,radius*.21,charge);
    const hot=cx+u*(.26*Math.sin((s-.9)*2.6))*(1-read*.45);
    glow(beam,hot,cy,u*.41,u*.32,energy*.61);
    glow(white,hot,cy,radius*1.55,radius*1.41,charge*.75+peak);
    glow(white,cx,cy,w*peak,h*peak,peak);
    for(const side of [-1,1]) {
      const knot=cx+side*spread*w*(w<h?.37:.305+.027*Math.sin(2*s+side));
      glow(beam,knot,cy,span*.47,u*.105,power*.69);
      glow(ray,knot,cy,span*.37,u*.026,power*.56);
      glow(white,knot,cy,span*.26,u*.006,power*.92);
      star(knot,cy,u*.034,power*.84);
      glow(ambient,knot,cy+side*u*.014,span*.35,u*.006,power*.46);
      glow(beam,knot,cy-side*u*.022,span*.25,u*.003,power*.63);
    }
    glow(ray,cx,cy,span,Math.max(1,u*.003),power*(.34-.22*read));
    glow(fringe,cx-u*.06,cy+u*.006,span*.8,u*.003,power*.19);
    star(hot,cy,radius*(.45+peak),power*(1-read)*(.87-.78*logo));
  };
}
