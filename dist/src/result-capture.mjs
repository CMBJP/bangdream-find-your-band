import {finishScores} from './result-motion.mjs';

// SVG images cannot load external assets. Reuse the decoded pixels and transparency.
function embedImages(copy,originals) {
  const sources=new Map();
  const buffer=document.createElement('canvas');
  copy.querySelectorAll('img').forEach(img=>{
    const source=originals.get(img.src);
    if(!sources.has(img.src)) {
      buffer.width=source.naturalWidth;
      buffer.height=source.naturalHeight;
      buffer.getContext('2d').drawImage(source,0,0);
      sources.set(img.src,buffer.toDataURL());
    }
    img.decoding='sync';
    img.src=sources.get(img.src);
  });
  buffer.width=buffer.height=0;
}

// An SVG loaded as an image may report different input capabilities (e.g. touch).
function captureCSS(rule) {
  if(rule instanceof CSSMediaRule) {
    return matchMedia(rule.conditionText).matches?Array.from(rule.cssRules,captureCSS).join('\n'):'';
  }
  return rule.cssText;
}

function snapshot(result,originals) {
  const copy=result.cloneNode(true);
  finishScores(copy);
  copy.querySelector(':scope > .actions')?.remove();
  const credit=document.createElement('small');
  credit.className='capture-credit';
  credit.textContent='Unofficial Fan Project · ©BanG Dream! Project';
  copy.append(credit);
  // Hidden rankings and graphs shouldn't load or inflate the snapshot.
  for(const details of copy.querySelectorAll('details:not([open])')) {
    details.replaceChildren(details.querySelector('summary'));
  }
  // The selected option is live form state and may differ from the HTML attribute.
  const selects=result.querySelectorAll('select');
  copy.querySelectorAll('select').forEach((select,i)=>{
    for(const option of select.options)option.defaultSelected=selects[i].options[option.index].selected;
  });

  // Measure the actual layout without the controls, including any open disclosures.
  const bounds=result.getBoundingClientRect();
  const probe=document.createElement('div');
  probe.style.cssText=`position:fixed;inset:0 auto auto 0;width:${bounds.width}px;visibility:hidden;pointer-events:none`;
  probe.inert=true;
  probe.append(copy);
  document.body.append(probe);
  let height;
  try {
    height=Math.ceil(copy.getBoundingClientRect().height);
  } finally {
    probe.remove();
  }

  embedImages(copy,originals);
  const body=document.createElement('body');
  body.style.width=bounds.width+'px';
  body.style.backgroundSize=`${document.body.clientWidth}px ${document.body.offsetHeight}px`;
  body.style.backgroundPosition=`${-bounds.left}px ${-Math.round(bounds.top+scrollY)}px`;
  body.append(copy);
  const style=document.createElement('style');
  style.textContent=Array.from(document.styleSheets,sheet=>
    Array.from(sheet.cssRules,captureCSS).join('\n')).join('\n')+
    '\n* {animation:none!important;transition:none!important}';
  body.prepend(style);
  return {body,width:Math.ceil(bounds.width),height,viewport:window.innerWidth,theme:document.documentElement.dataset.theme};
}

async function renderResult({body,width,height,viewport,theme}) {
  // Match the original viewport for the site's breakpoints, then crop to the result.
  const html=new XMLSerializer().serializeToString(body);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" data-theme="${theme}" width="${viewport}" height="${height}">
    <foreignObject width="${width}" height="${height}">${html}</foreignObject>
  </svg>`;
  const image=new Image();
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  await image.decode();

  // Keep tall, fully expanded results within mobile canvas limits.
  const scale=Math.min(devicePixelRatio,2,16384/height,Math.sqrt(15000000/(width*height)));
  const canvas=document.createElement('canvas');
  canvas.width=Math.floor(width*scale);
  canvas.height=Math.floor(height*scale);
  const context=canvas.getContext('2d');
  const paint=()=>context.drawImage(image,0,0,width,height,0,0,canvas.width,canvas.height);
  // WebKit starts decoding nested images on the first paint of the SVG.
  if(body.querySelector('img')) {
    paint();
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  paint();
  const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  canvas.width=canvas.height=0;
  if(!png)throw new Error('Could not encode PNG');
  return png;
}

export async function downloadResult(result,bandId) {
  const originals=new Map();
  for(const img of result.querySelectorAll('img')) {
    if(!img.closest('.actions,details:not([open])'))originals.set(img.src,img);
  }
  await Promise.all([document.fonts.ready,...Array.from(originals.values(),img=>img.decode())]);
  const blob=await renderResult(snapshot(result,originals));
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download='Find-Your-Band-'+bandId+'.png';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
