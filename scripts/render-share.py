"""Build-time only. Render the existing banner assets locally with Chromium."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / "dist"
cards = json.load(sys.stdin.buffer)
template = """<!doctype html><html lang="ko"><meta charset="utf-8">
<link rel="stylesheet" href="style.css">
<style>
body {margin:0; background:#131933; font-family:Pretendard,"Malgun Gothic",sans-serif}
main {width:1200px; height:630px; margin:0; padding:0; position:relative; isolation:isolate;
  background:linear-gradient(115deg,color-mix(in srgb,var(--color) 23%,#111830),#161934 80%);
  --accent:color-mix(in srgb,var(--color) 50%,white)}
.winner-banner {position:static; isolation:auto; background:radial-gradient(ellipse at 60% 100%,
  color-mix(in srgb,var(--color) 72%,#202444),color-mix(in srgb,var(--color) 28%,#151b3b))}
.winner-banner::after {inset:auto 0 0 auto; width:400px; height:278px;
  background:radial-gradient(ellipse closest-side,var(--logo-glow),transparent)}
.winner-logo {left:auto; right:54px; bottom:58px; width:275px; height:162px;
  object-position:center; transform-origin:center}
main[data-band="millsage"] .winner-logo,main[data-band="ave-mujica"] .winner-logo {
  filter:drop-shadow(0 0 2px white) drop-shadow(0 0 9px #ffffffd9)}
section {border-top:5px solid var(--color); padding:48px 54px}
header {display:flex; align-items:center; gap:18px; background:none; border:0;
  color:var(--accent); font:700 22px Arial; letter-spacing:3px}
header b {font:italic bold 32px Georgia; letter-spacing:-1px}
header i {width:46px; height:2px; background:var(--accent)}
h1 {margin:18px 0; color:white; font-size:46px; letter-spacing:-.05em; line-height:1.35}
aside {color:var(--accent); font-size:24px; font-weight:600; white-space:pre}
</style><main><div id="art"></div><section>
<header><b>BanG Dream!</b><i></i>FIND YOUR BAND</header>
<h1></h1><aside></aside></section></main></html>"""

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1200, "height": 630})
    page.goto((root / "style.css").as_uri())
    page.set_content(template)
    for card in cards:
        page.evaluate("""async card=>{
          document.querySelector('main').style.setProperty('--color',card.color);
          document.querySelector('main').dataset.band=card.id;
          document.querySelector('#art').innerHTML=card.banner;
          document.querySelector('h1').textContent=card.title;
          document.querySelector('aside').textContent=card.tags;
          await Promise.all([...document.images].map(i=>i.decode()));
          await document.fonts.ready;
          const logo=document.querySelector('.winner-logo').getBoundingClientRect();
          for(const text of document.querySelectorAll('h1,aside')){
            text.style.fontSize='';
            const range=document.createRange();
            range.selectNodeContents(text);
            const limit=logo.left-32;
            const rect=range.getBoundingClientRect();
            if(rect.right>limit){
              const size=parseFloat(getComputedStyle(text).fontSize);
              text.style.fontSize=Math.floor(size*(limit-rect.left)/rect.width)+'px';
              if(range.getBoundingClientRect().right>limit)throw Error('Text overflow: '+card.id);
            }
          }
        }""", card)
        page.screenshot(path=root / "share" / (card["id"] + ".jpg"), quality=94)
    browser.close()
