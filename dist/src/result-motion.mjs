// Only animate the formatted display values. The recommendation data stays untouched.
export function scoreFrame(target,elapsed,duration) {
  const t=Math.min(1,Math.max(0,elapsed/duration));
  const text=(target*(1-(1-t)**3)).toFixed(1);
  return {text,scale:target?Number(text)/target:0};
}

// Also used on the detached PNG snapshot when saving during a count.
export function finishScores(container) {
  for(const el of container.querySelectorAll('[data-final-score]')) {
    el.firstChild.data=el.dataset.finalScore;
    delete el.dataset.finalScore;
    el.style.removeProperty('min-width');
    el.parentElement.querySelector('.rank-track')?.style.removeProperty('--rank-progress');
  }
}

export function mountResultMotion(root,seen=new Set()) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const active=new Set();
  let frame,observer,changes;
  const all=root.querySelector('#allranks');
  const motion={seen,dispose};
  const entering=!seen.has('hero');
  seen.add('hero');
  if(reduced.matches||!window.IntersectionObserver||!window.requestAnimationFrame)return motion;

  const css=getComputedStyle(root);
  const timing=name=>parseFloat(css.getPropertyValue('--motion-'+name));
  const countMs=timing('count');
  const stagger=timing('stagger');
  const rowGap=timing('row-gap');

  function dispose() {
    observer?.disconnect();
    changes?.disconnect();
    all.removeEventListener('toggle',expandRanks);
    reduced.removeEventListener('change',dispose);
    if(frame!=null)cancelAnimationFrame(frame);
    active.clear();
    finishScores(root);
    root.classList.remove('result-enter');
    root.querySelectorAll('.result-rise,.radar-enter').forEach(el=>el.classList.remove('result-rise','radar-enter'));
  }

  function tick(now) {
    frame=null;
    try {
      for(const item of active) {
        const {label,track,target,start}=item;
        const elapsed=now-start;
        if(elapsed>=countMs) {
          finishScores(label.parentElement);
          active.delete(item);
          continue;
        }
        if(elapsed<0)continue;
        const {text,scale}=scoreFrame(target,elapsed,countMs);
        label.firstChild.data=text;
        track?.style.setProperty('--rank-progress',scale);
      }
      if(active.size)frame=requestAnimationFrame(tick);
    } catch {
      dispose();
    }
  }

  function count(label,delay,width=label.getBoundingClientRect().width) {
    const text=label.firstChild.data;
    const target=Number(text);
    if(!Number.isFinite(target)||!target||!(countMs>0))return;
    const track=label.parentElement.querySelector('.rank-track');
    label.dataset.finalScore=text;
    label.style.minWidth=width+'px';
    label.firstChild.data='0.0';
    track?.style.setProperty('--rank-progress',0);
    active.add({label,track,target,start:performance.now()+delay});
    if(frame==null)frame=requestAnimationFrame(tick);
  }

  function rise(element,delay=0) {
    element.style.setProperty('--rise-delay',delay+'ms');
    element.classList.add('result-rise');
  }

  function ranks(list) {
    // Measure all final widths before changing any text so rows never reflow mid-count.
    const labels=Array.from(list.querySelectorAll('li em'));
    const widths=labels.map(label=>label.getBoundingClientRect().width);
    labels.forEach((label,index)=>{
      const delay=index*rowGap;
      rise(label.closest('li'),delay);
      count(label,delay,widths[index]);
    });
  }

  function expandRanks() {
    if(!all.open||seen.has('allranks'))return;
    seen.add('allranks');
    ranks(all);
  }

  function reveal(element,delay=0) {
    observer.unobserve(element);
    if(element.matches('.radar')) {
      const id=element.closest('[role=tabpanel]').getAttribute('aria-labelledby');
      const key=id+'-'+element.closest('.comparison').dataset.chartBand;
      if(!seen.has(key))element.classList.add('radar-enter');
      seen.add(key);
      return;
    }
    const key=element.dataset.resultPanel;
    if(seen.has(key))return;
    seen.add(key);
    rise(element,delay);
    if(key==='areas')element.querySelectorAll('.area').forEach((area,i)=>rise(area,delay+(i+1)*stagger));
    if(key==='ranks')ranks(element.querySelector('.ranks'));
  }

  try {
    if(entering) {
      root.classList.add('result-enter');
      count(root.querySelector('.bigscore b'),timing('score-delay'));
    }
    observer=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries) {
        if(isIntersecting&&root.contains(target))reveal(target);
      }
    });
    // Start visible panels before the first paint, so they don't flash at full opacity.
    for(const panel of root.querySelectorAll('[data-result-panel]')) {
      if(seen.has(panel.dataset.resultPanel))continue;
      const rect=panel.getBoundingClientRect();
      if(entering&&rect.top<innerHeight&&rect.bottom>0) {
        reveal(panel,panel.closest('.resultgrid')?timing('score-delay'):0);
      } else observer.observe(panel);
    }
    all.addEventListener('toggle',expandRanks);
    reduced.addEventListener('change',dispose);

    // Tabs and favorite selection replace only their local chart. Track the new SVG
    // independently so a closed favorite disclosure waits until it is visible.
    const favorite=root.querySelector('#favorite-info');
    const charts=new Map();
    function watchChart(container) {
      const old=charts.get(container);
      const chart=container.querySelector('.radar');
      if(old===chart)return;
      if(old)observer.unobserve(old);
      if(chart)observer.observe(chart);
      charts.set(container,chart);
    }
    changes=new MutationObserver(records=>{
      for(const {target} of records) {
        if(target===favorite||target.matches('[role=tabpanel]')) {
          watchChart(favorite.contains(target)?favorite:target);
        }
      }
    });
    for(const container of [root.querySelector('#compare-recommended'),favorite]) {
      watchChart(container);
      changes.observe(container,{childList:true,subtree:true});
    }
    motion.favoriteChanged=()=>Array.from(favorite.children).forEach((el,i)=>rise(el,i*stagger));
  } catch {
    dispose();
  }
  return motion;
}
