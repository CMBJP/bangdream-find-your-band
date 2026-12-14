// All bands use the original 4.5 s timeline. Optional per-band overrides
// can replace particles, duration, or individual fields in effects.
const backgroundMix = .35;
const navy = ['#0a0c21', '#252851', '#44366d'];
const particles = [
  { type:'bokeh', count:56, speed:0.033 },
  { type:'dust', count:245, speed:0.024 },
  { type:'digital', count:60, speed:0.12 },
  { type:'glint', count:14, speed:0.016 }
];
const effects = {
  dialogue: { enter:500, sharp:1200, exit:2200, gone:2600, blur:16, bloom:1 },
  flare: { expand:500, wide:1200, charge:2600, peak:2890, fade:3500 },
  flash: { start:2790, end:3110, intensity:0.92 },
  logo: { enter:3000, sharp:3500, scale:1.42, blur:21 },
  crossfade: 320
};

const bands = [
  {
    id:'poppin-party', name:'Poppin’Party', mainColor:'#FF3377',
    line:'너와 함께라면, 더 반짝일 수 있을 거야!', logo:"Poppin'Party_logo.png"
  },
  {
    id:'afterglow', name:'Afterglow', mainColor:'#EE3344',
    line:'달려가자. 언제나처럼, 평소대로.', logo:'Afterglow_logo_white_outline.png'
  },
  {
    id:'pastel-palettes', name:'Pastel＊Palettes', mainColor:'#33DDAA',
    line:'꿈을 향한 마음은, 분명 빛날 테니까!', logo:'Pastel_Palettes_logo.png'
  },
  {
    id:'roselia', name:'Roselia', mainColor:'#3344AA',
    line:'정점을 향해, 전부를 걸 각오는 되어 있어?', logo:'Roselia_logo_white_outline.png'
  },
  {
    id:'hello-happy-world', name:'Hello, Happy World!', mainColor:'#FFDD00',
    line:'온 세상을 웃음으로 가득 채우자!', logo:'HHW_logo.webp'
  },
  {
    id:'morfonica', name:'Morfonica', mainColor:'#33AAFF',
    line:'아직은 작은 날개지만… 날아오르고 싶어.', logo:'Morfonica_logo.png'
  },
  {
    id:'raise-a-suilen', name:'RAISE A SUILEN', mainColor:'#33CCCC',
    line:'한계를 부숴! 이게 우리의 사운드야!', logo:'RAISE_A_SUILEN_logo.png'
  },
  {
    id:'mygo', name:'MyGO!!!!!', mainColor:'#0088BB',
    line:'길을 잃어도… 함께라면 나아갈 수 있어.', logo:'MyGO!!!!!_logo.png'
  },
  {
    id:'ave-mujica', name:'Ave Mujica', mainColor:'#881144',
    line:'달빛 아래, 그대를 위한 막이 오릅니다.', logo:'AveMujica_logo.webp'
  },
  {
    id:'mugendai-mewtype', name:'夢限大みゅーたいぷ', mainColor:'#FF7788',
    line:'우리의 가능성은, 무한대!', logo:'MugendaiMutype_logo.webp'
  },
  {
    id:'millsage', name:'millsage', mainColor:'#AA22EE',
    line:'단 한 번뿐인 삶에, 행복이 깃들기를.', logo:'Millsage_logo.png'
  },
  {
    id:'ikka-dumb-rock', name:'一家Dumb Rock!', mainColor:'#FFAA33',
    line:'골치 아픈 세상 따위, 신나게 날려 버리자!', logo:'Ikka_Dumb_Rock!_logo.png'
  }
];

const rgb = hex => hex.slice(1).match(/../g).map(channel=>parseInt(channel,16));
const hex = channels => '#'+channels.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
function mix(a,b,amount) {
  const target=rgb(b);
  return hex(rgb(a).map((v,i)=>v+(target[i]-v)*amount));
}

export function paletteFor(mainColor,ratio) {
  const dark=mix(mainColor,'#000000',.77);
  // Preserve channel ratios while lifting dim light sources. The sky always
  // uses the original color, even for dark bands like Ave Mujica.
  const channels=rgb(mainColor);
  const gain=Math.max(1,248/Math.max(...channels));
  const lit=hex(channels.map(c=>c*gain));
  const tint=amount=>mix(lit,'#ffffff',amount);
  return {
    sky:navy.map(base=>mix(base,dark,ratio)),
    flare:tint(.07), ambient:mix(lit,'#a699ff',.36),
    rays:tint(.55), fringe:mix(lit,'#ffbcff',.42),
    bokeh:[tint(.29),mix(lit,'#baaaff',.31),tint(.12)],
    digital:tint(.83), bloom:tint(.17), halo:tint(.6),
    shadow:mix(mainColor,'#0b0c27',.78)
  };
}

function configure(band) {
  const ratio=band.backgroundMix??backgroundMix;
  const overrides=band.effects??{};
  return {
    ...band, backgroundMix:ratio,
    logo:new URL('../assets/'+band.logo,import.meta.url).href,
    palette:paletteFor(band.mainColor,ratio),
    duration:band.duration??4500,
    particles:(band.particles??particles).map(layer=>({...layer})),
    effects:{
      dialogue:{...effects.dialogue,...overrides.dialogue},
      flare:{...effects.flare,...overrides.flare},
      flash:{...effects.flash,...overrides.flash},
      logo:{...effects.logo,...overrides.logo},
      crossfade:overrides.crossfade??effects.crossfade
    }
  };
}

export const reveals=Object.fromEntries(bands.map(band=>[band.id,configure(band)]));

export function revealFor(rows) {
  // The result page still reports every tied winner.
  return reveals[rows[0]?.id]??null;
}
