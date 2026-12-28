// 生成图片的 SVG：天气图标 sky.svg（4×3 格）、唱片封面 covers.svg（3×2 格）、插件图标 icon.svg
// node tools/art.mjs 输出文件夹，再用任意工具转成 png：sky 1024 宽、covers 768 宽、icon 256 宽
import fs from 'node:fs';
import path from 'node:path';
const out = process.argv[2];
const svg = (w, h, defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;
const grad = (id, a, b, x2 = 0) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

// 天气图标：每格 128，深浅底上都要看得清，云用带一点蓝灰的白
const cloud = (x, y, k, fill) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M26 66 A20 20 0 0 1 27 26 A28 28 0 0 1 80 20 A23 23 0 0 1 84 66 Z" fill="url(#${fill})"/></g>`;
const sun = (x, y, r, rays) => {
  let s = `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#sun)"/>`;
  if (rays) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, p = q => `${(x + Math.cos(a) * r * q).toFixed(1)} ${(y + Math.sin(a) * r * q).toFixed(1)}`; s += `<path d="M${p(1.38)} L${p(1.72)}" stroke="#FFB020" stroke-width="${r * 0.26}" stroke-linecap="round"/>`; }
  return s;
};
const moon = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M10 -34 A35 35 0 1 0 34 12 A28 28 0 0 1 10 -34 Z" fill="url(#moon)"/>`;
const drops = (list, len, w) => list.map(([x, y]) => `<path d="M${x} ${y} l${-len * 0.32} ${len}" stroke="url(#rain)" stroke-width="${w}" stroke-linecap="round"/>`).join('');
const flake = (x, y, r) => [0, 60, 120].map(a => { const c = Math.cos((a * Math.PI) / 180) * r, s = Math.sin((a * Math.PI) / 180) * r; return `<path d="M${(x - c).toFixed(1)} ${(y - s).toFixed(1)} L${(x + c).toFixed(1)} ${(y + s).toFixed(1)}" stroke="#7CC4F5" stroke-width="4.6" stroke-linecap="round"/>`; }).join('');
const cells = [
  sun(64, 64, 29, true),
  moon(60, 64, 1.2),
  sun(82, 46, 21, true) + cloud(6, 38, 0.98, 'cloud'),
  moon(84, 42, 0.86) + cloud(6, 38, 0.98, 'cloud'),
  cloud(38, 18, 0.74, 'dark') + cloud(6, 36, 1.0, 'cloud'),
  cloud(12, 12, 0.94, 'cloud') + [[26, 92, 76], [40, 106, 62]].map(([x, y, w]) => `<path d="M${x} ${y} h${w}" stroke="#A9B8CC" stroke-width="8" stroke-linecap="round"/>`).join(''),
  cloud(10, 14, 0.98, 'cloud') + drops([[48, 92], [76, 92]], 16, 6.5),
  cloud(10, 10, 0.98, 'dark') + drops([[40, 88], [64, 88], [88, 88]], 24, 6.5),
  cloud(10, 6, 0.98, 'dark') + drops([[36, 82], [56, 92], [74, 82], [94, 92]], 30, 7),
  cloud(10, 10, 0.98, 'cloud') + flake(46, 100, 10) + flake(80, 100, 10),
  cloud(10, 6, 0.98, 'cloud') + flake(34, 92, 10) + flake(64, 106, 10) + flake(94, 92, 10),
  cloud(10, 8, 0.98, 'dark') + '<path d="M68 70 L48 98 H62 L56 122 L82 90 H67 L76 70 Z" fill="url(#sun)" stroke="#FFF3D0" stroke-width="1.5" stroke-linejoin="round"/>',
];
fs.writeFileSync(path.join(out, 'sky.svg'), svg(512, 384,
  grad('sun', '#FFD84D', '#FF9F1A') + grad('moon', '#FFE9A8', '#F2B84B') + grad('cloud', '#FFFFFF', '#B9C9DE') + grad('dark', '#B4C2D6', '#7D8FA9') + grad('rain', '#5AC0FF', '#2A8BF2'),
  cells.map((c, i) => `<g transform="translate(${(i % 4) * 128} ${Math.floor(i / 4) * 128})">${c}</g>`).join('')));

// 封面：主程序不给真封面，按歌名挑一张唱片
const tones = [['#FF8A6B', '#E0417F'], ['#6FB1FF', '#5B4BE0'], ['#5FE0B7', '#1F8FA8'], ['#FFC75A', '#F0683C'], ['#C58BFF', '#6A3FD1'], ['#A9B2C1', '#6E788A']];
fs.writeFileSync(path.join(out, 'covers.svg'), svg(768, 512, tones.map((t, i) => grad(`t${i}`, ...t, 1)).join('') + '<clipPath id="r"><rect x="4" y="4" width="248" height="248" rx="38"/></clipPath>' + grad('shine', '#FFFFFF', '#FFFFFF'),
  tones.map((_, i) => `<g transform="translate(${(i % 3) * 256} ${Math.floor(i / 3) * 256})" clip-path="url(#r)"><rect width="256" height="256" fill="url(#t${i})"/>
<circle cx="206" cy="42" r="112" fill="#fff" opacity=".12"/><circle cx="206" cy="42" r="70" fill="#fff" opacity=".10"/><circle cx="30" cy="236" r="84" fill="#000" opacity=".07"/>
<g fill="#fff"><path d="M101 88 L175 72 V96 L101 112 Z"/><rect x="101" y="90" width="11" height="84"/><rect x="164" y="76" width="11" height="84"/><ellipse cx="93" cy="174" rx="20" ry="15.5" transform="rotate(-18 93 174)"/><ellipse cx="156" cy="160" rx="20" ry="15.5" transform="rotate(-18 156 160)"/></g></g>`).join('')));

// 插件图标：几块玻璃卡片
fs.writeFileSync(path.join(out, 'icon.svg'), svg(256, 256, grad('bg', '#6FA8F5', '#5A5FD6'),
  `<rect width="256" height="256" rx="56" fill="url(#bg)"/>
<rect x="46" y="46" width="76" height="76" rx="22" fill="#fff"/><path d="M84 64 V85 L98 93" fill="none" stroke="#5A6FDC" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="134" y="46" width="76" height="76" rx="22" fill="#fff" fill-opacity=".5"/><circle cx="172" cy="84" r="17" fill="#fff"/>
<rect x="46" y="134" width="164" height="76" rx="22" fill="#fff" fill-opacity=".78"/>
${[0, 1, 2, 3, 4].map(i => [0, 1].map(j => `<circle cx="${72 + i * 28}" cy="${159 + j * 26}" r="7.5" fill="${i === 3 && j === 0 ? '#FF9F1A' : '#5A6FDC'}" fill-opacity="${i === 3 && j === 0 ? 1 : 0.62}"/>`).join('')).join('')}`));
