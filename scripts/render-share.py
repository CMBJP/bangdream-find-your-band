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
small {position:absolute; bottom:22px; left:54px; color:#d5dbee; font:18px Arial,sans-serif}
</style><main><div id="art"></div><section>
<header><b>BanG Dream!</b><i></i>FIND YOUR BAND</header>
<h1></h1><aside></aside></section>
<small>Unofficial Fan Project · ©BanG Dream! Project</small></main></html>"""

home = """<!doctype html><html lang="ko"><meta charset="utf-8">
<style>
body {margin:0; background:radial-gradient(ellipse at 85% 32%,#434689,transparent 55%),
  linear-gradient(115deg,#101c3b,#28254f); color:#f8f9ff;
  font-family:Pretendard,"Malgun Gothic",sans-serif}
main {height:630px; display:flex; flex-direction:column; align-items:center; justify-content:center}
svg {position:absolute; inset:0; z-index:-1}
b {font:700 22px Arial; color:#a4eced; letter-spacing:5px}
h1 {font:italic 132px/1 Georgia,"Times New Roman",serif; letter-spacing:-5px; word-spacing:8px; margin:32px 0}
p {font-size:34px; font-weight:700; margin:0}
small {position:absolute; bottom:105px; color:#c4cde3; font-size:20px}
</style><main>
<svg width="1200" height="630" fill="none">
  <defs>
    <path id="strings" d="M-30 10 Q0 200 350 70 T880 40 T1240 80" stroke="#b8c7fa" opacity=".27"/>
    <path id="star" d="M0 -32 Q3 -3 32 0 Q3 3 0 32 Q-3 3 -32 0 Q-3 -3 0 -32" fill="#b8ffff"/>
    <g id="staff"><use href="#strings"/><use href="#strings" y="15"/><use href="#strings" y="30"/>
      <use href="#strings" y="45"/><use href="#strings" y="60"/></g>
  </defs>
  <use href="#staff"/><use href="#staff" transform="rotate(180 600 315)"/>
  <use href="#star" x="150" y="176"/><use href="#star" x="1048" y="425"/>
  <use href="#star" transform="translate(1090 390) scale(.43)"/>
</svg>
<b>UNOFFICIAL FAN PROJECT</b>
<h1>Find Your Band</h1>
<p>나의 성향과 맞는 뱅드림 밴드 찾기</p>
<small>비공식 팬 프로젝트 · ©BanG Dream! Project</small>
</main></html>"""

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1200, "height": 630})
    page.set_content(home)
    page.screenshot(path=root / "share" / "home.jpg", quality=94)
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
