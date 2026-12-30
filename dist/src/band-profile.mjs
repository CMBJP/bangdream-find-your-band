import {artistSlug,officialUrl} from './stage.mjs';
import {reveals} from './reveal-config.mjs';

// Both the result and the lineup use the same artwork and logo framing.
const bannerSettings={
  'poppin-party':{logoScale:1.15},
  'hello-happy-world':{logoScale:1.12},
  'ave-mujica':{glow:'#f5edff99'},
  'mugendai-mewtype':{glow:'#15183288'},
  millsage:{logoScale:1.1}
};

export function bandBanner(band) {
  const {position='center bottom',scale=1,logoScale=1,glow='#eef5ff55'}=bannerSettings[band.id]??{};
  const members=`assets/band_member_images/img_list_${artistSlug(band)}.webp`;
  return `<div class="winner-banner" style="--art-position:${position};--art-scale:${scale};--logo-scale:${logoScale};--logo-glow:${glow}">
    <img class="winner-members" src="${members}" width="1800" height="520" alt="">
    <img class="winner-logo" src="${reveals[band.id].logo}" alt="${band.name}">
  </div>`;
}

export function bandDetails(band) {
  return `<p>${band.description}</p>
    <a class="official" href="${officialUrl(band)}" target="_blank" rel="noopener noreferrer">공식 아티스트 페이지 ↗</a>
    <div class="keywords">${band.keywords.map(k=>`<span>#${k}</span>`).join('')}</div>`;
}

export function lineupProfile(band) {
  return `${bandBanner(band)}
    <div class="lineup-info">
      <div>
        <h2 id="lineup-title"><span class="visually-hidden">${band.name} · </span>${band.theme.title}</h2>
        ${bandDetails(band)}
      </div>
      <form method="dialog">
        <button type="button" class="primary" data-preview="${band.id}">▶ 연출 및 결과 미리보기</button>
        <button class="secondary" autofocus>닫기</button>
      </form>
    </div>`;
}
