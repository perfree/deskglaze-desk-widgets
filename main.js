// 桌面小组件：每个组件是一块贴在桌面上的图层。吸附、对齐、多选都是主程序做的，这里只管跟着鼠标走、记住位置
const ID = 'desk-widgets';
const L = (zh, en) => (desk.lang === 'zh' ? zh : en);
const zh = desk.lang === 'zh';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const two = n => String(n).padStart(2, '0');
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const HOUR = 3600e3, DAY = 24 * HOUR;

// ---------- 日期、农历、节气 ----------

// 日期都用「1970 年以来第几天」来算，不受时区和夏令时影响
const dn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
const ymd = n => { const d = new Date(n * DAY); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: d.getUTCDay() }; };
const today = () => { const d = new Date(); return dn(d.getFullYear(), d.getMonth() + 1, d.getDate()); };

// 1999–2100 年，每年 4 位三十六进制：低 13 位是各月是不是 30 天，再往上是闰几月
const MOONS = '01ft01ar0tgr010r021n0guy012i1dn902as028910ur0239010t0re502451p62015e02p117pm02mi02hh0tgu011y02450gxe01ci14th01et018r0y3b02i301220l3q0295224y028i0279174b021700x70wnv014d02960i1e02oi1e0502lh021h0zot00xi014l0lnu02x51klu02vm02li13yu021j00ye0qmt01g501ft0lub01ar1cff010r021n0ztm012i02910tvu028a1jth0239010t14190245014a0rl102p102mi0olx02hi1d8u011y02450zw201ci02w50s3u018r1h1z00x70123142e029601g20tut0279022z0gpn00x7';
const years = [];
for (let i = 0, at = dn(1999, 2, 16); i < MOONS.length / 4; i++) {
  const v = parseInt(MOONS.slice(i * 4, i * 4 + 4), 36), leap = v >> 13, months = [];
  for (let k = 0; k < (leap ? 13 : 12); k++) {
    months.push({ at, m: leap && k >= leap ? k : k + 1, leap: !!leap && k === leap });
    at += 29 + ((v >> k) & 1);
  }
  years.push({ at: months[0].at, end: at, months });
}
function lunar(n) {
  const y = years.find(v => n >= v.at && n < v.end);
  if (!y) return null;
  const k = y.months.findLastIndex(v => n >= v.at), v = y.months[k];
  return { m: v.m, d: n - v.at + 1, leap: v.leap, eve: n === y.end - 1 };
}
const MON = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'], NUM = '一二三四五六七八九十';
const monthName = l => (l.leap ? '闰' : '') + MON[l.m - 1] + '月';
const dayName = d => (d <= 10 ? '初' + NUM[d - 1] : d < 20 ? '十' + NUM[d - 11] : d === 20 ? '二十' : d < 30 ? '廿' + NUM[d - 21] : '三十');

// 太阳黄经每过 15 度是一个节气，按北京时间算在哪天
const TERMS = ['春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰'];
function sun(n) {
  // 87 秒：地球自转的差值 69 秒，减去和公布的时刻对出来的 156 秒
  const t = (n + 2440587.5 - 8 / 24 - 87 / 86400 - 2451545) / 36525, sin = d => Math.sin((d * Math.PI) / 180);
  const m = 357.52911 + 35999.05029 * t;
  const u = t + 1, cos = d => sin(d + 90);
  // 最后一行是金星、木星、月球的影响，不加会差十分钟，零点前后的节气就会错一天
  const v = 280.46646 + 36000.76983 * t + 0.0003032 * t * t + (1.914602 - 0.004817 * t) * sin(m) + 0.019993 * sin(2 * m) + 0.000289 * sin(3 * m) - 0.00569 - 0.00478 * sin(125.04 - 1934.136 * t)
    + 0.00134 * cos(153.23 + 22518.7541 * u) + 0.00154 * cos(216.57 + 45037.5082 * u) + 0.002 * cos(312.69 + 32964.3577 * u) + 0.00179 * sin(350.74 + 445267.1142 * u) + 0.00178 * sin(231.19 + 20.2 * u);
  return ((v % 360) + 360) % 360;
}
const term = n => { const a = Math.floor(sun(n) / 15), b = Math.floor(sun(n + 1) / 15); return a === b ? '' : TERMS[b]; };

const SOLAR = zh
  ? { '1-1': '元旦', '2-14': '情人节', '3-8': '妇女节', '5-1': '劳动节', '6-1': '儿童节', '9-10': '教师节', '10-1': '国庆节', '12-25': '圣诞节' }
  : { '1-1': 'New Year', '2-14': "Valentine's", '10-31': 'Halloween', '12-25': 'Christmas' };
const LUNAR = { '1-1': '春节', '1-15': '元宵节', '5-5': '端午节', '7-7': '七夕', '8-15': '中秋节', '9-9': '重阳节', '12-8': '腊八节' };
// 倒数日里自动出现的只要大节
const BIG = zh ? ['元旦', '春节', '元宵节', '清明', '劳动节', '端午节', '中秋节', '国庆节'] : Object.values(SOLAR);
function festival(n) {
  const v = ymd(n), l = zh && lunar(n);
  return (l && (l.eve ? '除夕' : !l.leap && LUNAR[`${l.m}-${l.d}`])) || SOLAR[`${v.m}-${v.d}`] || '';
}
/** 月历格子里的小字；hot 是节日、节气，用强调色 */
function note(n) {
  const f = festival(n) || term(n);
  if (f) return { t: f.replace(/(..)节$/, '$1'), hot: true };
  const l = lunar(n);
  return { t: l ? (l.d === 1 ? monthName(l) : dayName(l.d)) : '' };
}
const lunarText = n => { const l = zh && lunar(n); return l ? monthName(l) + dayName(l.d) : ''; };
const WEEK = zh ? ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const W1 = zh ? ['日', '一', '二', '三', '四', '五', '六'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const short = (m, d) => L(`${m}月${d}日`, `${MONTHS[m - 1].slice(0, 3)} ${d}`);
/** ISO 周数 */
function weekNo(n) { const th = n - ((ymd(n).w + 6) % 7) + 3; return 1 + Math.floor((th - dn(ymd(th).y, 1, 1)) / 7); }

// ---------- 状态 ----------

const IDS = ['clock', 'days', 'cal', 'weather', 'music'];
const NAME = { clock: L('时钟', 'Clock'), days: L('倒数日', 'Countdown'), cal: L('月历', 'Calendar'), weather: L('天气', 'Weather'), music: L('正在播放', 'Now playing') };
const TAB = { clock: L('时钟', 'Clock'), days: L('倒数日', 'Days'), cal: L('月历', 'Calendar'), weather: L('天气', 'Weather'), music: L('播放', 'Music') };
const ICON = { clock: 'E823', days: 'E7C1', cal: 'E163', weather: 'E706', music: 'EC4F' };
const SIZES = { s: [156, 156], m: [324, 156], l: [324, 324] };
const SIZE_NAME = { s: L('小', 'Small'), m: L('中', 'Medium'), l: L('大', 'Large') };
const HAS = { clock: 'sm', days: 'sm', cal: 'sml', weather: 'sm', music: 'sm' };
const FRESH = {
  clock: { on: true, size: 's', face: 'hands', h12: false, sec: false },
  days: { on: true, size: 's', fest: true },
  cal: { on: true, size: 'm', lunar: true, sunday: !zh },
  weather: { on: true, size: 'm' },
  music: { on: true, size: 'm' },
};
// api=5 仍可使用自绘和跟随，独立的系统材质从 API 9 开始。
const independent = desk.api >= 9;
const MATERIAL = {
  follow: L('跟随主程序', 'Follow DeskGlaze'), frost: L('毛玻璃', 'Frosted glass'),
  liquid: L('液态玻璃', 'Liquid glass'), clear: L('透明', 'Clear'), solid: L('纯色', 'Solid'),
  paper: L('纸张（自绘）', 'Paper (custom)'), none: L('无底板', 'No background'),
};
const materials = independent ? Object.keys(MATERIAL) : ['follow', 'paper', 'none'];
const percent = v => Number.isInteger(v) && v >= 0 && v <= 100 ? v : -1;
const old = obj(desk.storage.get('state'));
const cfg = {}, pos = {};
for (const id of IDS) {
  const c = obj(obj(old.cfg)[id]), p = obj(obj(old.pos)[id]);
  cfg[id] = { ...FRESH[id] };
  for (const k in cfg[id]) if (typeof c[k] === typeof cfg[id][k]) cfg[id][k] = c[k];
  if (!HAS[id].includes(cfg[id].size) || !cfg[id].size) cfg[id].size = FRESH[id].size;
  cfg[id].material = Object.hasOwn(MATERIAL, c.material) && typeof c.material === 'string' ? c.material : 'follow';
  cfg[id].alpha = percent(c.alpha);
  cfg[id].blur = percent(c.blur);
  // side 是靠哪边算的：换了分辨率，靠右放的还在右边
  if ((p.side === 'l' || p.side === 'r') && Number.isFinite(p.x) && Number.isFinite(p.y)) pos[id] = { side: p.side, x: p.x, y: p.y };
}
if (!['hands', 'digits'].includes(cfg.clock.face)) cfg.clock.face = 'hands';
const good = e => e && typeof e.n === 'string' && Number.isInteger(e.m) && e.m >= 1 && e.m <= 12 && Number.isInteger(e.d) && e.d >= 1 && e.d <= 31 && (e.y == null || (Number.isInteger(e.y) && e.y > 1900 && e.y < 2200));
let events = (Array.isArray(old.events) ? old.events : []).filter(good).slice(0, 20).map(({ n, y, m, d, moon }) => ({ n: n.slice(0, 20), y: y ?? null, m, d, moon: !!moon }));
let pin = Number.isInteger(old.pin) && old.pin >= 0 && old.pin < events.length ? old.pin : -1;
const zoomSet = () => clamp(Number(desk.settings.zoom) || 100, 70, 160) / 100;
let zoom = Number.isFinite(old.zoom) ? clamp(old.zoom, 0.7, 1.6) : zoomSet();
const save = () => desk.storage.set('state', { cfg, pos, events, pin, zoom });

let scr = null, laid = ''; // 最近一次的布局；上次摆放时屏幕多大
const box = {}; // 每个组件现在的位置和大小

// ---------- 摆放 ----------

const EDGE = 24, GAP = 12, CELL = 156, ICONS = 230; // 左边留给桌面图标
const topOf = () => Math.max(56, scr.bar && !scr.bar.low ? scr.bar.y + scr.bar.h + 16 : 0);
const dims = id => SIZES[cfg[id].size].map(v => v * zoom);
const hits = (a, b, pad) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
const inside = b => { b.x = clamp(b.x, 0, Math.max(0, scr.w - b.w)); b.y = clamp(b.y, 0, Math.max(0, scr.h - b.h)); return b; };

/** 找空位：从右上角起两列一组往下排，排满了往左。给了 want 就找离它最近的 */
function slot(id, taken, want) {
  const [w, h] = dims(id), step = (CELL + GAP) * zoom, top = topOf(), low = scr.dock?.pos === 0 ? scr.dock.y - 16 : scr.h - 96;
  const cols = cfg[id].size === 's' ? [1, 0] : [0];
  const list = [];
  for (const left of [Math.min(ICONS, scr.w / 3), 0]) {
    for (let g = 0; g < 40; g++) for (let y = top; y + h <= low + 1; y += step) for (const c of cols) {
      const b = { x: scr.w - EDGE - w - (g * 2 + c) * step, y, w, h };
      if (b.x >= left && !taken.some(t => hits(b, t, GAP * zoom * 0.5))) list.push(b);
    }
    if (list.length) break;
  }
  if (!list.length) return inside({ x: want?.x ?? scr.w - EDGE - w, y: want?.y ?? top, w, h });
  const far = b => Math.hypot(b.x - want.x, b.y - want.y);
  return want ? list.reduce((a, b) => (far(b) < far(a) ? b : a)) : list[0];
}
function keep(id) {
  const b = box[id], right = b.x + b.w / 2 > scr.w / 2;
  pos[id] = { side: right ? 'r' : 'l', x: right ? scr.w - b.x - b.w : b.x, y: b.y };
}
/** 算出每个组件放在哪。fix 是刚打开或改了大小的，压到别人就挪开并记住 */
function arrange(fix) {
  const done = [];
  for (const id of IDS.filter(v => cfg[v].on).sort((a, b) => (a === fix) - (b === fix))) {
    const p = pos[id], [w, h] = dims(id);
    if (!p) { box[id] = slot(id, done); keep(id); } else {
      const raw = { x: p.side === 'r' ? scr.w - p.x - w : p.x, y: p.y, w, h }, b = inside({ ...raw });
      const pushed = b.x !== raw.x || b.y !== raw.y;
      const bad = (pushed || id === fix) && done.some(t => hits(b, t, -1));
      box[id] = bad ? slot(id, done, b) : b;
      if (id === fix) keep(id);
    }
    done.push(box[id]);
  }
}
/** 改了整体大小：离角落的距离一起缩放，原来排好的还是排好的 */
function rezoom() {
  const next = zoomSet(), r = next / zoom;
  if (r === 1) return;
  const by = (v, from) => (v > from ? from + (v - from) * r : v);
  for (const p of Object.values(pos)) { p.x = by(p.x, EDGE); p.y = by(p.y, topOf()); }
  zoom = next;
  save();
}

// ---------- 画 ----------

let ops = [], zones = {}, press = null, palette = null;
const color = c => palette?.[c] ?? c;
const n1 = v => Math.round(v * zoom * 10) / 10;
const put = (name, nums, rest) => ops.push(`${name} ${nums.map(n1).join(' ')} ${rest}`);
const rect = (x, y, w, h, r, c) => put('rect', [x, y, w, h, r], color(c));
const line = (x, y, x2, y2, w, c) => put('line', [x, y, x2, y2, w], color(c));
const dot = (x, y, r, c) => put('circle', [x, y, r], color(c));
const icon = (x, y, s, code, c) => put('icon', [x, y, s], `${code} ${color(c)}`);
// 分号是指令的分隔符，歌名里可能有
const text = (x, y, w, h, s, al, c, t) => t !== '' && put('text', [x, y, w, h, s], `${al} ${color(c)} ${String(t).replaceAll(';', '；')}`);
/** 画布没有粗体，斜着错开一点画两遍 */
const bold = (x, y, w, h, s, al, c, t) => { const d = Math.min(s * 0.014, 0.42); for (const k of [-d, d]) text(x + k, y + k * 0.6, w, h, s, al, c, t); };
const cell = (file, x, y, w, h, cols, rows, i) => ops.push(`sprite ${[x, y, w, h].map(n1).join(' ')} ${cols} ${rows} ${i} ${file}`);
/** 圆头的线：指针 */
const hand = (cx, cy, turn, back, len, w, c) => {
  const a = turn * Math.PI * 2, sx = Math.sin(a), sy = -Math.cos(a);
  const [x1, y1, x2, y2] = [cx - sx * back, cy - sy * back, cx + sx * len, cy + sy * len];
  line(x1, y1, x2, y2, w, c); dot(x1, y1, w / 2, c); dot(x2, y2, w / 2, c);
};
/** 可以点的地方；按着时垫一块浅底 */
function zone(id, act, x, y, w, h) {
  zones[id].push({ act, x, y, w, h });
  if (press?.id === id && press.act === act) rect(x, y, w, h, Math.min(w, h) / 2, 'track');
}

const calm = () => scr.saver || scr.idle;
const seconds = () => cfg.clock.sec && !calm();

function drawClock(c) {
  const d = new Date(), day = today(), v = ymd(day), H = d.getHours(), M = d.getMinutes(), S = d.getSeconds(), wide = c.size === 'm';
  const date = short(v.m, v.d), moon = lunarText(day);
  if (c.face === 'hands') {
    const o = 78, R = 66;
    dot(o, o, R, 'track');
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, sx = Math.sin(a), sy = -Math.cos(a), big = i % 5 === 0, r2 = R - 4, r1 = r2 - (big ? 6 : 3);
      line(o + sx * r1, o + sy * r1, o + sx * r2, o + sy * r2, big ? 1.8 : 0.9, big ? 'fg' : 'fg2');
    }
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; bold(o + Math.sin(a) * 46 - 12, o - Math.cos(a) * 46 - 9, 24, 18, 13, 'c', 'fg', i); }
    hand(o, o, ((H % 12) + M / 60) / 12, 0, 31, 5, 'fg');
    hand(o, o, (M + (seconds() ? S / 60 : 0)) / 60, 0, 49, 3.6, 'fg');
    if (seconds()) hand(o, o, S / 60, 12, 54, 1.4, '#FF9500');
    dot(o, o, 4.6, '#FF9500');
    if (wide) {
      bold(164, 30, 148, 20, 14, 'l', 'accent', WEEK[v.w]);
      bold(164, 52, 148, 36, 27, 'l', 'fg', date);
      text(164, 90, 148, 18, 13, 'l', 'fg2', moon || String(v.y));
      text(164, 109, 148, 18, 12, 'l', 'fg2', L(`第 ${weekNo(day)} 周`, `Week ${weekNo(day)}`));
    }
    return;
  }
  const time = `${c.h12 ? H % 12 || 12 : two(H)}:${two(M)}`, half = c.h12 ? (H < 12 ? L('上午', 'AM') : L('下午', 'PM')) : '', sec = seconds() ? two(S) : '';
  if (!wide) {
    bold(16, 18, 124, 18, 13, 'l', 'accent', WEEK[v.w]);
    text(16, 18, 124, 18, 12, 'r', 'fg2', sec || half);
    bold(8, 42, 140, 56, 48, 'c', 'fg', time);
    text(16, 102, 124, 18, 13, 'l', 'fg', date);
    text(16, 120, 124, 18, 12, 'l', 'fg2', moon || L(`第 ${weekNo(day)} 周`, `Week ${weekNo(day)}`));
    return;
  }
  bold(20, 16, 180, 20, 14, 'l', 'accent', WEEK[v.w]);
  text(150, 16, 154, 20, 13, 'r', 'fg2', half);
  bold(17, 38, 240, 84, 76, 'l', 'fg', time);
  if (sec) bold(240, 84, 64, 26, 22, 'r', '#FF9500', sec);
  text(20, 122, 180, 18, 13, 'l', 'fg', date);
  text(124, 122, 180, 18, 13, 'r', 'fg2', moon || L(`第 ${weekNo(day)} 周`, `Week ${weekNo(day)}`));
}

let turn = 0, turned = 0; // 月历翻了几个月、什么时候翻的
/** 一个月的格子，画在 x、y 起，每格 cw×rh */
function month(first, day, x, y, cw, rows, size, tiny) {
  const start = first - ((ymd(first).w + (cfg.cal.sunday ? 0 : 6)) % 7), f = ymd(first), next = f.m === 12 ? dn(f.y + 1, 1, 1) : dn(f.y, f.m + 1, 1);
  const lines = Math.ceil((next - start) / 7), rh = rows / Math.max(5, lines), r = Math.min(cw, rh) / 2 - 0.5;
  for (let n = first; n < next; n++) {
    const k = n - start, cx = x + (k % 7) * cw + cw / 2, cy = y + Math.floor(k / 7) * rh + rh / 2, v = ymd(n), now = n === day, off = v.w === 0 || v.w === 6;
    if (now) tiny ? rect(cx - cw / 2 + 2, cy - rh / 2 + 1, cw - 4, rh - 2, 11, 'accent') : dot(cx, cy, r, 'accent');
    const c = now ? '#FFFFFF' : off ? 'fg2' : 'fg';
    if (tiny) {
      const t = note(n);
      (now ? bold : text)(cx - cw / 2, cy - 15, cw, 18, size, 'c', c, v.d);
      if (t.t) text(cx - cw / 2, cy + 3, cw, 12, t.t.length > 3 ? 8 : 9, 'c', now ? '#FFFFFF' : t.hot ? 'accent' : 'fg2', t.t);
    } else (now ? bold : text)(cx - cw / 2 - 2, cy - rh / 2, cw + 4, rh, size, 'c', c, v.d);
  }
}
const weekRow = (x, y, cw, s) => { for (let i = 0; i < 7; i++) text(x + i * cw, y, cw, 14, s, 'c', 'fg2', W1[(i + (cfg.cal.sunday ? 0 : 1)) % 7]); };
function drawCal(c) {
  const day = today(), v = ymd(day), moon = c.lunar ? lunarText(day) : '';
  if (c.size === 'l') {
    const at = v.y * 12 + v.m - 1 + turn, y = Math.floor(at / 12), m = (at % 12) + 1, tiny = zh && c.lunar;
    bold(20, 16, 200, 26, 19, 'l', 'fg', L(`${y}年${m}月`, `${MONTHS[m - 1]} ${y}`));
    if (turn) { zone('cal', 'today', 184, 17, 48, 24); text(184, 17, 48, 24, 12, 'c', 'accent', L('今天', 'Today')); }
    zone('cal', 'prev', 240, 15, 28, 28); icon(248, 23, 12, 'E76B', 'fg2');
    zone('cal', 'next', 276, 15, 28, 28); icon(284, 23, 12, 'E76C', 'fg2');
    weekRow(15, 50, 42, 11);
    month(dn(y, m, 1), day, 15, 68, 42, 242, 14.5, tiny);
    return;
  }
  const first = dn(v.y, v.m, 1);
  if (c.size === 's') {
    bold(15, 11, 70, 18, 13, 'l', 'accent', L(`${v.m}月`, MONTHS[v.m - 1].slice(0, 3)));
    text(60, 11, 81, 18, 11, 'r', 'fg2', moon || WEEK[v.w]);
    weekRow(11, 31, 19.2, 9);
    return month(first, day, 11, 46, 19.2, 100, 10.5);
  }
  bold(20, 16, 110, 20, 14, 'l', 'accent', WEEK[v.w]);
  bold(17, 36, 110, 62, 54, 'l', 'fg', v.d);
  text(20, 100, 110, 18, 13, 'l', 'fg', moon || L(`${v.y}年${v.m}月`, `${MONTHS[v.m - 1]}`));
  // 今天有节日就写节日，没有就写下一个节气
  let sub = c.lunar && zh ? festival(day) || term(day) : '';
  if (!sub && c.lunar && zh) for (let i = 1; i < 17; i++) { const t = term(day + i); if (t) { sub = `${i} 天后${t}`; break; } }
  text(20, 119, 110, 18, 12, 'l', 'fg2', sub || L(`第 ${weekNo(day)} 周`, `Week ${weekNo(day)}`));
  weekRow(134, 14, 24.8, 10);
  month(first, day, 134, 30, 24.8, 114, 12);
}

// ---------- 倒数日 ----------

/** 离今天最近的那一次；只有一次的过去了就是负数。农历没有三十的月份算二十九 */
function when(e, day) {
  if (e.y != null) return e.moon ? moonDay(e.y, e.m, e.d) ?? day : dn(e.y, e.m, Math.min(e.d, last(e.y, e.m)));
  const y = ymd(day).y;
  for (let i = y - 1; i <= y + 1; i++) { const n = e.moon ? moonDay(i, e.m, e.d) : dn(i, e.m, Math.min(e.d, last(i, e.m))); if (n != null && n >= day) return n; }
  return day;
}
const last = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
function moonDay(y, m, d) {
  const v = years[y - 1999], k = v?.months.findIndex(x => x.m === m && !x.leap) ?? -1;
  return k < 0 ? null : v.months[k].at + Math.min(d, (v.months[k + 1]?.at ?? v.end) - v.months[k].at) - 1;
}
/** 要显示的几条：选中的在最前，然后由近到远，过去的在后，最后用节日补齐 */
function coming(day, most) {
  const near = v => (v.left < 0 ? 1e6 - v.left : v.left);
  const mine = events.map((e, i) => ({ n: e.n, at: when(e, day), pin: i === pin })).map(v => ({ ...v, left: v.at - day })).sort((a, b) => b.pin - a.pin || near(a) - near(b));
  if (cfg.days.fest || !mine.length) {
    for (let i = 0; i < 400 && mine.length < most; i++) {
      const f = festival(day + i) || (zh && term(day + i) === '清明' ? '清明' : '');
      if (BIG.includes(f)) mine.push({ n: f, at: day + i, left: i });
    }
  }
  return mine.slice(0, most);
}
const dateOf = n => { const v = ymd(n); return L(`${v.y}年${v.m}月${v.d}日`, `${MONTHS[v.m - 1].slice(0, 3)} ${v.d}, ${v.y}`); };
function drawDays(c) {
  const day = today(), v = coming(day, c.size === 'm' ? 4 : 1), [a, ...more] = v;
  bold(18, 16, 122, 20, 14, 'l', 'accent', a.n);
  text(18, 36, 122, 16, 12, 'l', 'fg2', a.left > 0 ? L('还有', 'in') : a.left < 0 ? L('已经过去', 'passed') : L('就在', 'is'));
  if (a.left) {
    const t = String(Math.abs(a.left)), s = t.length > 4 ? 38 : t.length > 3 ? 46 : 56;
    bold(16, 50, 124, 66, s, 'l', 'fg', t);
    const wide = [...t].reduce((n, d) => n + (d === '1' ? 0.4 : 0.56), 0); // 「1」窄一些
    text(16 + wide * s + 6, 84, 40, 20, 14, 'l', 'fg2', L('天', a.left === 1 ? 'day' : 'days'));
  } else bold(16, 54, 124, 58, 38, 'l', 'fg', L('今天', 'Today'));
  text(18, 120, 122, 18, 12, 'l', 'fg2', dateOf(a.at));
  if (c.size !== 'm') return;
  line(158, 20, 158, 136, 1, 'track');
  if (!more.length) return text(166, 60, 150, 36, 12, 'c', 'fg2', L('在面板里添加日子', 'Add dates in the panel'));
  more.forEach((e, i) => {
    const y = 18 + i * 42;
    text(174, y, 88, 18, 13.5, 'l', 'fg', e.n);
    text(174, y + 17, 110, 15, 11, 'l', 'fg2', `${short(ymd(e.at).m, ymd(e.at).d)} ${zh ? WEEK[ymd(e.at).w] : WEEK[ymd(e.at).w].slice(0, 3)}`);
    bold(244, y, 62, 32, 18, 'r', 'fg', e.left ? Math.abs(e.left) : L('今天', 'Now'));
    if (e.left < 0) text(244, y + 26, 62, 10, 8, 'r', 'fg2', L('天前', 'ago'));
  });
}
/** 「生日 05-20」「考试 2027年6月7日」「妈妈生日 农历8-15」 */
function parseDay(s) {
  const r = /(农历|阴历|lunar)?\s*(?:(\d{4})\s*[-/.年]\s*)?(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*[日号]?/i.exec(s);
  if (!r) return null;
  const y = r[2] ? Number(r[2]) : null, m = Number(r[3]), d = Number(r[4]), moon = !!r[1];
  const e = { n: (s.slice(0, r.index) + s.slice(r.index + r[0].length)).replace(/\s+/g, ' ').trim().slice(0, 20) || NAME.days, y, m, d, moon };
  if (!good(e) || d > (moon ? 30 : last(y ?? 2024, m)) || (moon && y != null && moonDay(y, m, d) == null)) return null;
  return e;
}

// ---------- 天气 ----------

const city = () => String(desk.settings.city ?? '').trim();
const place = () => `${city()}|${desk.lang}`;
const num = v => Number.isFinite(v);
function readWx() {
  const v = obj(desk.storage.get('wx'));
  if (v.key !== place() || ![v.at, v.t, v.code, v.hi, v.lo, v.off].every(num) || !Array.isArray(v.hours) || v.at > Date.now() + HOUR) return null;
  v.hours = v.hours.filter(h => Array.isArray(h) && h.length === 4 && h.every(num));
  return v;
}
let wx = null, wxErr = '', wxNext = 0, wxFails = 0, wxJob = 0, wxBusy = false, wxTried = 0;
function resetWx() {
  wxJob++;
  wx = city() ? readWx() : null;
  [wxErr, wxFails, wxBusy, wxNext, wxTried] = ['', 0, false, wx ? wx.at + HOUR / 2 : 0, 0];
}
async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }
async function loadWx() {
  const job = ++wxJob, key = place();
  [wxBusy, wxTried] = [true, Date.now()];
  let fail = '';
  try {
    let at = obj(desk.storage.get('place'));
    if (at.key !== key || !num(at.lat) || !num(at.lon)) {
      const r = (await get(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=${desk.lang === 'zh' ? 'zh' : 'en'}&name=${encodeURIComponent(city())}`)).results?.[0];
      if (job !== wxJob) return;
      if (!r) fail = 'city';
      else { at = { key, name: String(r.name), lat: r.latitude, lon: r.longitude }; desk.storage.set('place', at); }
    }
    if (!fail) {
      const w = await get(`https://api.open-meteo.com/v1/forecast?latitude=${at.lat}&longitude=${at.lon}&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timeformat=unixtime&timezone=auto&forecast_days=3`);
      if (job !== wxJob) return;
      const { current: c, hourly: h, daily: d } = w;
      const v = { key, name: at.name, at: Date.now(), t: c.temperature_2m, code: c.weather_code, day: c.is_day, hi: d.temperature_2m_max[0], lo: d.temperature_2m_min[0], off: w.utc_offset_seconds, hours: [] };
      h.time.forEach((t, i) => { if (t * 1000 > v.at && v.hours.length < 24) v.hours.push([t, h.temperature_2m[i], h.weather_code[i], h.is_day[i]]); });
      if (![v.t, v.code, v.hi, v.lo, v.off].every(num)) throw new Error('bad data');
      wx = v;
      desk.storage.set('wx', v);
    }
  } catch (e) {
    if (job !== wxJob) return;
    console.warn(L('天气没有取到：', 'Weather failed: ') + e.message);
    fail = 'net';
  }
  [wxBusy, wxErr] = [false, fail];
  wxFails = fail ? wxFails + 1 : 0;
  // 失败了隔 5、10、20、30 分钟再试；城市名不对就等主人改
  wxNext = Date.now() + (fail === 'city' ? DAY : fail ? Math.min(30, 2.5 * 2 ** wxFails) * 60e3 : HOUR / 2);
  show('weather'); panel(); plan();
}
const SKY = [
  [[0], '晴', 'Clear', 0, 1], [[1, 2], '多云', 'Partly cloudy', 2, 3], [[3], '阴', 'Overcast', 4], [[45, 48], '雾', 'Fog', 5],
  [[51, 53, 55, 56, 57], '毛毛雨', 'Drizzle', 6], [[61, 80], '小雨', 'Light rain', 6], [[63, 66, 81], '中雨', 'Rain', 7], [[65, 67, 82], '大雨', 'Heavy rain', 8],
  [[71, 73, 77, 85], '小雪', 'Snow', 9], [[75, 86], '大雪', 'Heavy snow', 10], [[95, 96, 99], '雷雨', 'Storm', 11],
];
const sky = c => SKY.find(v => v[0].includes(c)) ?? [[], '未知', 'Unknown', 4];
const pic = (c, day) => { const s = sky(c); return day ? s[3] : s[4] ?? s[3]; };
const deg = t => `${Math.round(desk.settings.unit === 'F' ? t * 1.8 + 32 : t)}°`;
function clockOf(ms) {
  const d = new Date(ms), t = `${two(d.getHours())}:${two(d.getMinutes())}`;
  return dn(d.getFullYear(), d.getMonth() + 1, d.getDate()) === today() ? t : `${d.getMonth() + 1}/${d.getDate()} ${t}`;
}
const wxStatus = () => (!city() ? L('还没有填城市', 'No city yet')
  : wxErr === 'city' ? L('找不到这个城市', 'City not found')
  : wx ? (wxErr ? L(`没连上，这是 ${clockOf(wx.at)} 的`, `Offline, from ${clockOf(wx.at)}`) : L(`${clockOf(wx.at)} 更新`, `Updated ${clockOf(wx.at)}`))
  : wxErr ? L('没连上，稍后再试', 'Offline, will retry') : L('正在获取…', 'Loading…'));
function drawWeather(c) {
  const wide = c.size === 'm', W = wide ? 324 : 156;
  if (!wx) {
    cell('sky.png', W / 2 - 30, 24, 60, 60, 4, 3, 2);
    bold(8, 88, W - 16, 20, 14, 'c', 'fg', city() || NAME.weather);
    text(8, 110, W - 16, 18, 12, 'c', wxErr ? '#FF9500' : 'fg2', city() ? wxStatus() : L('点这里填写城市', 'Click to set a city'));
    return;
  }
  const s = sky(wx.code), name = L(s[1], s[2]), range = `${deg(wx.lo)} / ${deg(wx.hi)}`, stat = wxErr ? '#FF9500' : 'fg2';
  if (!wide) {
    bold(18, 14, 122, 20, 14, 'l', 'fg', wx.name);
    text(16, 33, 90, 48, 42, 'l', 'fg', deg(wx.t));
    cell('sky.png', 98, 34, 46, 46, 4, 3, pic(wx.code, wx.day));
    text(18, 85, 122, 18, 13, 'l', 'fg', name);
    text(18, 103, 122, 17, 12, 'l', 'fg2', range);
    text(18, 126, 126, 14, 10, 'l', stat, wxStatus());
    return;
  }
  bold(20, 13, 150, 20, 14, 'l', 'fg', wx.name);
  text(150, 13, 154, 20, 10.5, 'r', stat, wxStatus());
  text(18, 32, 100, 46, 40, 'l', 'fg', deg(wx.t));
  cell('sky.png', 252, 32, 50, 50, 4, 3, pic(wx.code, wx.day));
  text(110, 38, 134, 18, 13, 'r', 'fg', name);
  text(110, 56, 134, 17, 12, 'r', 'fg2', range);
  line(20, 85, 304, 85, 1, 'track');
  wx.hours.filter(h => h[0] * 1000 > Date.now()).slice(0, 6).forEach(([t, v, code, day], i) => {
    const x = 14 + i * 49.4;
    text(x, 90, 49, 14, 10.5, 'c', 'fg2', L(`${two(Math.floor((((t + wx.off) % 86400) / 3600)))}时`, `${two(Math.floor((((t + wx.off) % 86400) / 3600)))}:00`));
    cell('sky.png', x + 12.5, 104, 24, 24, 4, 3, pic(code, day));
    text(x, 128, 49, 16, 12, 'c', 'fg', deg(v));
  });
}

// ---------- 正在播放 ----------

let song = { title: '', artist: '', playing: false };
function drawMusic(c) {
  const on = !!song.title, wide = c.size === 'm';
  let h = 0;
  for (const ch of song.title + song.artist) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  const title = on ? song.title : L('没有在播放', 'Not playing'), sub = on ? song.artist || L('未知歌手', 'Unknown artist') : L('放首歌听听', 'Play something'), art = on ? h % 5 : 5;
  const keys = (x, y, gap) => [['prev', 'E892', 17], ['playpause', song.playing ? 'E769' : 'E768', 24], ['next', 'E893', 17]].forEach(([act, code, s], i) => {
    const cx = x + i * gap;
    zone('music', act, cx - 19, y - 19, 38, 38);
    icon(cx - s / 2, y - s / 2, s, code, 'fg');
  });
  if (wide) {
    cell('covers.png', 18, 18, 120, 120, 3, 2, art);
    text(154, 20, 152, 16, 11.5, 'l', 'accent', song.playing ? NAME.music : on ? L('已暂停', 'Paused') : L('音乐', 'Music'));
    bold(154, 38, 152, 24, 17, 'l', 'fg', title);
    text(154, 62, 152, 18, 13, 'l', 'fg2', sub);
    keys(178, 114, 52);
  } else {
    cell('covers.png', 16, 16, 54, 54, 3, 2, art);
    icon(122, 18, 16, 'EC4F', song.playing ? 'accent' : 'fg2');
    bold(16, 74, 124, 20, 14, 'l', 'fg', title);
    text(16, 92, 124, 17, 12, 'l', 'fg2', sub);
    keys(34, 128, 44);
  }
}

// ---------- 显示 ----------

const DRAW = { clock: drawClock, days: drawDays, cal: drawCal, weather: drawWeather, music: drawMusic };
const sent = {}, slide = {};
let slideTimer = 0;
const xy = id => ({ x: Math.round(box[id].x * 10) / 10, y: Math.round(box[id].y * 10) / 10 });
// 插件自己画底板和文字配色。可在这里增加自己的图形、图片、配色，不依赖宿主材质。
const PAPER = { fg: '#372D24', fg2: '#796650', accent: '#AB492C', track: '#EDE0C9' };
function background(c) {
  palette = null;
  if (c.material === 'paper' || c.material === 'none') {
    if (c.material === 'paper') {
      palette = PAPER;
      const [w, h] = SIZES[c.size];
      const opacity = independent && c.alpha >= 0 ? Math.round(255 * c.alpha / 100).toString(16).padStart(2, '0').toUpperCase() : '';
      rect(0, 0, w, h, 18, '#FFF6E5' + opacity);
      line(22, 6, w - 22, 6, 1, '#D8BC96' + opacity);
    }
    return { glass: null };
  }
  const plate = { glass: n1(24) };
  if (!independent) return plate;
  // 图层是增量更新。重置时要明确发 null，不能省略字段。
  return { ...plate, material: c.material, alpha: c.alpha < 0 ? null : c.alpha / 100, blur: c.blur < 0 ? null : c.blur / 100 };
}
function show(id) {
  if (!scr || scr.full) return;
  if (!cfg[id].on) { if (sent[id]) { desk.layer(id, null); delete sent[id]; } delete slide[id]; return; }
  (ops = []), (zones[id] = []);
  const plate = background(cfg[id]);
  DRAW[id](cfg[id]);
  palette = null;
  const v = { w: n1(SIZES[cfg[id].size][0]), h: n1(SIZES[cfg[id].size][1]), level: 'desktop', ...plate, draw: ops };
  const s = JSON.stringify(v);
  if (s === sent[id]) return;
  desk.layer(id, sent[id] ? v : { ...v, ...xy(id) });
  sent[id] = s;
}
/** 滑到新位置，稍稍冲过头再回来；省电时直接到位 */
function move(was) {
  for (const id of IDS) {
    if (!cfg[id].on || !sent[id]) continue;
    const a = slide[id]?.now ?? was[id], b = xy(id);
    if (!a || (Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1) || scr.saver || scr.full) { delete slide[id]; desk.layer(id, b); } else slide[id] = { from: a, now: a, t: Date.now() };
  }
  if (Object.keys(slide).length && !slideTimer) slideTimer = setTimeout(glide, 16);
}
function glide() {
  slideTimer = 0;
  for (const id of Object.keys(slide)) {
    const s = slide[id], t = clamp((Date.now() - s.t) / 420, 0, 1), to = xy(id), c = 1.2, e = 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
    const at = k => Math.round((s.from[k] + (to[k] - s.from[k]) * e) * 10) / 10;
    s.now = t === 1 ? to : { x: at('x'), y: at('y') };
    desk.layer(id, s.now);
    if (t === 1) delete slide[id];
  }
  if (Object.keys(slide).length) slideTimer = setTimeout(glide, 16);
}
const places = () => Object.fromEntries(IDS.filter(id => sent[id]).map(id => [id, xy(id)]));
/** 位置、大小、开关有变化：重新摆一遍 */
function relay(fix) {
  if (!scr) return;
  const was = places();
  arrange(fix);
  save();
  IDS.forEach(show);
  move(was);
  plan();
}

let timer = 0, seenDay = 0, seenHour = 0;
/** 只留一个定时器，约在最近的那件事上：换秒、换分、整点、取天气 */
function plan() {
  clearTimeout(timer);
  timer = 0;
  if (!scr || scr.full) return;
  const now = Date.now(), upto = n => n - (now % n), wants = [];
  if (cfg.clock.on) wants.push(upto(seconds() ? 1000 : 60e3));
  if (cfg.cal.on || cfg.days.on || (cfg.weather.on && wx)) wants.push(Math.min(upto(HOUR / 4), 600e3));
  if (cfg.weather.on && city() && !wxBusy && !scr.idle) wants.push(Math.max(0, wxNext - now));
  if (wants.length) timer = setTimeout(tick, clamp(Math.min(...wants) + 15, 15, 600e3));
}
function tick() {
  if (cfg.clock.on) show('clock');
  const day = today(), hour = Math.floor(Date.now() / HOUR);
  if (turn && Date.now() - turned > 180e3) { turn = 0; show('cal'); }
  if (day !== seenDay) { seenDay = day; turn = 0; show('cal'); show('days'); panel(); }
  if (hour !== seenHour) { seenHour = hour; show('weather'); }
  if (cfg.weather.on && city() && !wxBusy && !scr.idle && Date.now() >= wxNext) loadWx();
  plan();
}

// ---------- 面板和菜单 ----------

let tab = 'clock', undo = null, oops = '';
const sizeRow = id => ({ tag: 'select', options: [...HAS[id]].map(s => SIZE_NAME[s]), value: SIZE_NAME[cfg[id].size], act: `size:${id}` });
const FACE = { hands: L('指针', 'Analog'), digits: L('数字', 'Digital') }, H12 = [L('24 小时', '24-hour'), L('12 小时', '12-hour')], SUN = [L('周一开始', 'From Monday'), L('周日开始', 'From Sunday')];
function appearance(id) {
  const c = cfg[id], m = materials.includes(c.material) ? c.material : 'follow';
  const rows = [{ tag: 'select', drop: true, text: L('材质', 'Material'), options: materials.map(k => MATERIAL[k]), value: MATERIAL[m], act: `material:${id}` }];
  if (!independent) {
    rows.push({ tag: 'text', dim: true, size: 11, text: L('更新主程序至 API 9 可独立设置玻璃材质和强度', 'Update DeskGlaze to API 9 for individual glass settings') });
    return rows;
  }
  // 滑到最左端可单独恢复跟随，0% 是有效值。
  function slider(k, label, min = 0, fallback = L('跟随', 'Inherit')) {
    const value = c[k] < 0 ? min - 1 : Math.max(min, c[k]);
    rows.push({ tag: 'slider', text: label, min: min - 1, max: 100, step: 1, value, right: value < min ? fallback : `${value}%`, act: `${k}:${id}` });
  }
  if (m !== 'none') slider('alpha', L('底色不透明度', 'Background opacity'), m === 'solid' ? 90 : 0, m === 'paper' ? L('默认', 'Default') : undefined);
  if (['follow', 'liquid', 'frost'].includes(m)) slider('blur', L('模糊度', 'Blur'));
  if (m !== 'follow' || c.alpha >= 0 || c.blur >= 0) rows.push({ tag: 'button', text: L('恢复跟随主程序', 'Reset appearance'), act: `inherit:${id}` });
  return rows;
}
function options(id) {
  const c = cfg[id], v = [sizeRow(id), ...appearance(id)];
  if (id === 'clock') {
    v.push({ tag: 'select', options: Object.values(FACE), value: FACE[c.face], act: 'face' });
    if (c.face === 'digits') v.push({ tag: 'select', options: H12, value: H12[+c.h12], act: 'h12' });
    v.push({ tag: 'switch', text: L('显示秒', 'Show seconds'), sub: L('省电和没人用时自动停', 'Pauses on battery saver and when idle'), check: c.sec, act: 'sec' });
  }
  if (id === 'cal') {
    v.push({ tag: 'select', options: SUN, value: SUN[+c.sunday], act: 'sunday' });
    if (zh) v.push({ tag: 'switch', text: '农历和节气', sub: '「大」会写在每一天下面', check: c.lunar, act: 'lunar' });
  }
  if (id === 'weather') {
    v.push({ tag: 'row', text: wx?.name || city() || L('城市', 'City'), sub: wxStatus(), icon: 'E707', right: L('修改', 'Edit'), open: `:settings:${ID}` });
    if (city()) v.push({ tag: 'button', text: L('现在更新', 'Update now'), act: 'fetch' });
  }
  if (id === 'days') {
    v.push({ tag: 'input', text: L('添加：生日 05-20，按回车', 'Add: Birthday 05-20, then Enter'), act: 'add' });
    if (oops) v.push({ tag: 'text', text: oops, color: '#FF9500', size: 12 });
    events.forEach((e, i) => {
      const n = when(e, today()), left = n - today();
      v.push({ tag: 'row', text: e.n, sub: `${dateOf(n)}${e.moon ? L(' · 农历', ' · lunar') : ''}${e.y == null ? L(' · 每年', ' · yearly') : ''}`, right: left > 0 ? L(`还有 ${left} 天`, `in ${left} d`) : left < 0 ? L(`过去 ${-left} 天`, `${-left} d ago`) : L('今天', 'Today'), check: i === pin, act: `pin:${i}` });
    });
    if (events[pin]) v.push({ tag: 'button', text: L(`删除「${events[pin].n}」`, `Delete "${events[pin].n}"`), act: 'del' });
    v.push({ tag: 'text', size: 11, dim: true, text: L('不写年份就是每年，农历写成「农历8-15」。勾上的排在最前', 'No year means every year. The checked one comes first') });
    v.push({ tag: 'switch', text: L('用节日补空位', 'Fill with holidays'), check: c.fest, act: 'fest' });
  }
  if (id === 'music') v.push({ tag: 'text', size: 11, dim: true, text: L('点组件上的按钮切歌、暂停', 'Use the buttons on the widget to control playback') });
  return v;
}
function panel() {
  const on = IDS.filter(id => cfg[id].on).length;
  desk.panel([
    { tag: 'title', text: L('桌面小组件', 'Desktop widgets'), right: L(`打开了 ${on} 个`, `${on} on`) },
    ...IDS.map(id => ({ tag: 'switch', text: NAME[id], icon: ICON[id], check: cfg[id].on, act: `on:${id}` })),
    { tag: 'gap' },
    { tag: 'select', options: IDS.map(id => TAB[id]), value: TAB[tab], act: 'tab' },
    ...options(tab),
    { tag: 'gap' },
    undo ? { tag: 'button', text: L('撤销恢复', 'Undo reset'), act: 'undo', check: true } : { tag: 'button', text: L('恢复默认布局', 'Reset layout'), act: 'reset' },
    { tag: 'button', text: L('更多设置', 'More settings'), open: `:settings:${ID}` },
  ]);
}
function menu(id) {
  if (!id) return desk.menu([{ text: L('管理小组件', 'Manage widgets'), icon: 'ECA5', open: `:plugin:${ID}` }]);
  const c = cfg[id], v = [...HAS[id]].filter(s => s !== c.size).map(s => ({ text: L(`换成${SIZE_NAME[s]}尺寸`, `Make it ${SIZE_NAME[s].toLowerCase()}`), icon: 'E740', act: `size:${id}:${s}` }));
  if (id === 'clock') v.push({ text: c.face === 'hands' ? L('换成数字时钟', 'Digital clock') : L('换成指针时钟', 'Analog clock'), icon: 'E823', act: 'face' });
  if (id === 'weather' && city()) v.push({ text: L('现在更新', 'Update now'), icon: 'E72C', act: 'fetch' });
  v.push({ text: L(`收起${NAME[id]}`, `Hide ${NAME[id].toLowerCase()}`), icon: 'ED1A', act: `on:${id}:0` }, { sep: true }, { text: L('管理小组件', 'Manage widgets'), icon: 'ECA5', act: `manage:${id}` });
  desk.menu(v);
}
const refresh = () => { if (city() && !wxBusy && Date.now() - wxTried > 20e3) loadWx(); };
function open(id) { tab = id; oops = ''; panel(); desk.open(`:plugin:${ID}`); }

desk.on('act', ({ act, text: raw }) => {
  const t = String(raw ?? ''), [a, b, c] = String(act).split(':');
  const flip = (id, k, v) => { cfg[id][k] = v; save(); show(id); plan(); };
  if (a !== 'add') oops = '';
  if (a === 'on' && cfg[b]) { cfg[b].on = (c ?? t) === '1'; if (cfg[b].on) tab = b; relay(b); }
  if (a === 'size' && cfg[b]) { const s = c ?? [...HAS[b]].find(k => SIZE_NAME[k] === t); if (s && HAS[b].includes(s)) { cfg[b].size = s; relay(b); } }
  if (a === 'material' && IDS.includes(b)) {
    const m = materials.find(k => MATERIAL[k] === t);
    if (m) flip(b, 'material', m);
  }
  if ((a === 'alpha' || a === 'blur') && independent && IDS.includes(b) && t && Number.isInteger(Number(t))) {
    const min = a === 'alpha' && cfg[b].material === 'solid' ? 90 : 0;
    flip(b, a, Number(t) < min ? -1 : percent(Number(t)));
  }
  if (a === 'inherit' && IDS.includes(b)) {
    Object.assign(cfg[b], { material: 'follow', alpha: -1, blur: -1 });
    save(); show(b);
  }
  if (a === 'tab') tab = IDS.find(id => TAB[id] === t) ?? tab;
  if (a === 'manage' && cfg[b]) return open(b);
  if (a === 'face') flip('clock', 'face', t ? (t === FACE.digits ? 'digits' : 'hands') : cfg.clock.face === 'hands' ? 'digits' : 'hands');
  if (a === 'h12') flip('clock', 'h12', t === H12[1]);
  if (a === 'sec') flip('clock', 'sec', t === '1');
  if (a === 'sunday') flip('cal', 'sunday', t === SUN[1]);
  if (a === 'lunar') flip('cal', 'lunar', t === '1');
  if (a === 'fest') flip('days', 'fest', t === '1');
  if (a === 'fetch') refresh();
  if (a === 'add') {
    const e = parseDay(t);
    oops = e ? (events.length >= 20 ? L('最多 20 个', 'Up to 20 dates') : '') : L('没看懂日期，写成「生日 05-20」或「考试 2027-06-07」', 'Write it like "Birthday 05-20" or "Exam 2027-06-07"');
    if (e && !oops) { events.push(e); save(); show('days'); }
  }
  if (a === 'pin' && events[b]) { pin = pin === Number(b) ? -1 : Number(b); save(); show('days'); }
  if (a === 'del' && events[pin]) { events.splice(pin, 1); pin = -1; save(); show('days'); }
  if (a === 'reset') { undo = JSON.stringify(pos); for (const id of IDS) delete pos[id]; relay(); }
  if (a === 'undo' && undo) { for (const id of IDS) delete pos[id]; Object.assign(pos, JSON.parse(undo)); undo = null; relay(); }
  panel();
});
desk.on('hide', () => { if (undo || oops) { undo = null; oops = ''; panel(); } });

// ---------- 鼠标 ----------

let grab = null;
function click(id, act) {
  if (id === 'music' && act) return desk.open(`:${act}`);
  if (id === 'cal' && act) { turn = act === 'today' ? 0 : clamp(turn + (act === 'next' ? 1 : -1), -600, 600); turned = Date.now(); show('cal'); return plan(); }
  if (id === 'cal') desk.open(':calendar');
  if (id === 'days') open('days');
  if (id === 'weather') { if (city() && wxErr !== 'city') refresh(); else desk.open(`:settings:${ID}`); }
}
desk.on('layer', e => {
  const id = e.name, b = box[id];
  if (!b || !cfg[id]?.on || !scr) return;
  if (e.type === 'enter' || (e.type === 'down' && e.button === 1)) menu(id);
  if (e.type === 'leave') menu();
  // 主程序把它和别的小组件对齐了：记下新位置
  if (e.type === 'place') { delete slide[id]; [b.x, b.y] = [e.x, e.y]; inside(b); keep(id); save(); return desk.layer(id, xy(id)); }
  if (e.button !== 0) return;
  if (e.type === 'down') {
    delete slide[id];
    const x = (e.x - b.x) / zoom, y = (e.y - b.y) / zoom, z = zones[id]?.find(v => x >= v.x && x < v.x + v.w && y >= v.y && y < v.y + v.h);
    grab = { id, x: e.x - b.x, y: e.y - b.y, x0: e.x, y0: e.y, moved: false, act: z?.act };
    if (z) { press = { id, act: z.act }; show(id); }
  }
  if (e.type === 'move' && grab?.id === id) {
    if (!grab.moved && Math.hypot(e.x - grab.x0, e.y - grab.y0) < 5) return;
    grab.moved = true;
    if (press) { press = null; show(id); }
    [b.x, b.y] = [e.x - grab.x, e.y - grab.y];
    inside(b);
    desk.layer(id, xy(id));
  }
  if (e.type === 'up' && grab?.id === id) {
    const g = grab;
    grab = null;
    if (press) { press = null; show(id); }
    if (g.moved) { undo = null; keep(id); save(); } else click(id, g.act);
  }
});

// ---------- 其他事件 ----------

const topIcon = () => desk.bar(desk.settings.icon === '0' ? null : { icon: 'ECA5' });
desk.on('space', v => {
  const was = scr, size = `${v.w}x${v.h}`;
  scr = v;
  if (v.full) { clearTimeout(timer); clearTimeout(slideTimer); timer = slideTimer = 0; return; }
  if (laid !== size) { laid = size; if (zoom !== zoomSet()) rezoom(); seenDay = today(); return relay(); }
  if (was.full) { move({}); IDS.forEach(show); panel(); return tick(); }
  if (was.saver !== v.saver || was.idle !== v.idle) tick();
});
let where = place();
desk.on('set', () => {
  topIcon();
  if (where !== place()) { where = place(); resetWx(); }
  if (scr && zoom !== zoomSet()) { rezoom(); relay(); }
  show('weather'); panel(); plan();
});
desk.on('media', v => {
  song = { title: String(v.title ?? '').trim(), artist: String(v.artist ?? '').trim(), playing: !!v.playing };
  show('music');
});

resetWx();
topIcon();
menu();
panel();
