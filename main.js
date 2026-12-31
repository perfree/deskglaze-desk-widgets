// 桌面小组件：每个组件是一块贴在桌面上的图层。吸附、对齐、多选都是主程序做的，这里只管跟着鼠标走、记住位置
const ID = desk.id || 'desk-widgets';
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

const TYPES = ['clock', 'days', 'cal', 'weather', 'music', 'agenda', 'spectrum'];
const MAX = 16, IDS = [...TYPES];
const kind = id => id.replace(/\d+$/, '');
const instances = type => IDS.filter(id => kind(id) === type);
const label = id => NAME[kind(id)] + (id === kind(id) ? '' : ' ' + id.slice(kind(id).length));
const NAME = { clock: L('时钟', 'Clock'), days: L('倒数日', 'Countdown'), cal: L('月历', 'Calendar'), weather: L('天气', 'Weather'), agenda: L('日程', 'Agenda'), spectrum: L('频谱','Spectrum'), music: L('正在播放', 'Now playing') };
const TAB = { clock: L('时钟', 'Clock'), days: L('倒数日', 'Days'), cal: L('月历', 'Calendar'), weather: L('天气', 'Weather'), agenda: L('日程', 'Agenda'), spectrum: L('频谱','Spectrum'), music: L('播放', 'Music') };
const ICON = { clock: 'E823', days: 'E7C1', cal: 'E163', weather: 'E706', music: 'EC4F', agenda: 'E787', spectrum: 'E9D9' };
const SIZES = { s: [156, 156], m: [324, 156], l: [324, 324], w: [520, 112] };
const SIZE_NAME = { s: L('小', 'Small'), m: L('中', 'Medium'), l: L('大', 'Large'), w: L('宽条','Strip') };
const HAS = { clock: 'sm', days: 'sm', cal: 'sml', weather: 'sm', music: 'sm', agenda: 'sml', spectrum: 'smlw' };
const FRESH = {
  clock: { on: true, size: 's', face: 'hands', h12: false, sec: false, info: 'date', weight: 'regular', animation: true, offset: '',
    onlyDigits:false, tiles:true, colon:true, tracks:true, digitSize:100, spacing:0 },
  days: { on: true, size: 's', fest: true, date: true },
  cal: { on: true, size: 'm', lunar: true, sunday: !zh, weekends: false },
  weather: { on: true, size: 'm', updated: true, hours: 'six', city: '' },
  music: { on: true, size: 'm', cover: true, spectrum: false },
  spectrum: { on:false, size:'m', mode:'mirror', density:'medium', gain:130, ramp:'aurora' },
  agenda: { on: false, size: 'm', tomorrow: true, past: false },
};
const MODES = { bars:L('音柱','Bars'), mirror:L('镜像','Mirror'), wave:L('波形','Wave'), orbit:L('环形','Ring') };
const DENSITY = { five:'5', low:'17', medium:'33', high:'49' };
const RAMP = { accent:L('强调色','Accent'), aurora:L('极光','Aurora'), sunset:L('落日','Sunset'), ocean:L('海蓝','Ocean') };
const FACE = { hands: L('指针', 'Analog'), digits: L('经典数字', 'Classic digital'), flip: L('翻页', 'Split flap'), slim: L('极简', 'Minimal'), led: L('数码管', 'LED'), matrix: L('点阵', 'Dot matrix'), neon: L('霓虹', 'Neon'), big: L('超大透明', 'Oversized') };
const INFO = { time: L('只看时间', 'Time only'), date: L('日期和星期', 'Date and day'), ...(zh ? { lunar: '日期和农历' } : {}), week: L('日期和周数', 'Date and week') };
const WEIGHT = { thin: L('细', 'Light'), regular: L('标准', 'Regular'), heavy: L('粗', 'Heavy') };
const HOURS = { three: L('未来 3 小时', 'Next 3 hours'), six: L('未来 6 小时', 'Next 6 hours') };
const INK = { auto: L('自动', 'Auto'), light: L('浅色', 'Light'), dark: L('深色', 'Dark') };
const TONE = { night: L('石墨橙', 'Graphite'), oat: L('燕麦红', 'Oat'), pine: L('松石绿', 'Pine'), iris: L('暮光紫', 'Iris') };
const BACK = { flat: L('纯色', 'Color'), gradient: L('渐变', 'Gradient'), image: L('图片', 'Image') };
const LOOK = { material: 'follow', alpha: -1, blur: -1, radius: -1, tone: 'night', ink: 'auto', accent: '', back: 'flat', start: '', end: '', image: '', shade: 35, tile:'', digit:'' };
const independent = desk.api >= 9;
const MATERIAL = {
  follow: L('跟随主程序', 'Follow DeskGlaze'), frost: L('毛玻璃', 'Frosted glass'),
  liquid: L('液态玻璃', 'Liquid glass'), clear: L('透明', 'Clear'), solid: L('纯色', 'Solid'),
  paper: L('纸张（自绘）', 'Paper (custom)'), tint: L('主题色板', 'Palette'), none: L('无底板', 'No background'),
};
const materials = independent ? Object.keys(MATERIAL) : ['follow', 'paper', 'tint', 'none'];
const hex = s => typeof s === 'string' && /^#[a-f\d]{6}$/i.test(s) ? s.toUpperCase() : '';
const oneOf = (map, k, fallback) => typeof k === 'string' && Object.hasOwn(map, k) ? k : fallback;
const percent = v => Number.isInteger(v) && v >= 0 && v <= 100 ? v : -1;
const good = e => e && typeof e.n === 'string' && Number.isInteger(e.m) && e.m >= 1 && e.m <= 12 && Number.isInteger(e.d) && e.d >= 1 && e.d <= 31 && (e.y == null || (Number.isInteger(e.y) && e.y > 1900 && e.y < 2200));
const int = (v, lo, hi, def) => Number.isInteger(v) && v >= lo && v <= hi ? v : def;
const picture = s => typeof s === 'string' && /^[\w\u4e00-\u9fff-][\w\u4e00-\u9fff.-]{0,73}\.(png|jpe?g|webp|bmp)$/i.test(s) ? s : '';
const offsetOK = v => typeof v === 'string' && /^(?:[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))?$/.test(v);
const cleanCity = s => typeof s === 'string' ? s.trim().slice(0, 60) : '';
function appearanceOf(c) {
  return {
    material: oneOf(MATERIAL, c.material, 'follow'), tone: oneOf(TONE, c.tone, 'night'),
    ink: oneOf(INK, c.ink, 'auto'), accent: hex(c.accent), alpha: percent(c.alpha),
    blur: percent(c.blur), radius: int(c.radius, 0, 40, -1), back: oneOf(BACK, c.back, 'flat'),
    tile: hex(c.tile), digit: hex(c.digit), start: hex(c.start), end: hex(c.end), image: picture(c.image), shade: int(c.shade, 0, 100, 35),
  };
}
const old = obj(desk.storage.get('state'));
const cfg = {}, pos = {};
const BIG_PRESET = { size:'m', info:'time', sec:false, scale:170, material:'none', ink:'light' };
const clockFields = c => Object.fromEntries(Object.keys(BIG_PRESET).map(k => [k,c[k]]));
function settings(type, raw) {
  const c = obj(raw), base = FRESH[type], out = { ...base, ...appearanceOf(c) };
  for (const k in base) if (typeof base[k] === 'boolean' && typeof c[k] === 'boolean') out[k] = c[k];
  out.size = [...HAS[type]].includes(c.size) ? c.size : base.size;
  out.scale = int(c.scale, 50, 200, 100);
  out.lock = c.lock === true;
  out.pass = c.pass === true;
  out.screen = typeof c.screen === 'string' ? c.screen.slice(0, 40) : '';
  if (type === 'clock') {
    out.face = oneOf(FACE, c.face, base.face);
    out.info = c.info === 'lunar' ? c.info : oneOf(INFO, c.info, base.info);
    out.weight = oneOf(WEIGHT, c.weight, base.weight);
    out.digitSize = int(c.digitSize,60,100,100);
    out.spacing = int(c.spacing,0,24,0);
    out.offset = offsetOK(c.offset) ? c.offset : '';
    if (out.face === 'big' && c.beforeBig) {
      const prev = obj(c.beforeBig);
      out.beforeBig = clockFields(settings('clock', { ...prev, face:'hands', beforeBig:undefined }));
    }
  } else if (type === 'spectrum') {
    out.mode = oneOf(MODES,c.mode,base.mode);
    out.ramp = oneOf(RAMP,c.ramp,base.ramp);
    out.density = oneOf(DENSITY,c.density,base.density);
    out.gain = int(c.gain,20,300,130);
  } else if (type === 'days') {
    out.events = (Array.isArray(c.events) ? c.events : []).filter(good).slice(0, 20).map(({ n, y, m, d, moon }) => ({ n: n.slice(0, 20), y: y ?? null, m, d, moon: !!moon }));
    out.pin = int(c.pin, 0, out.events.length - 1, -1);
  } else if (type === 'weather') {
    out.hours = oneOf(HOURS, c.hours, base.hours);
    out.city = cleanCity(c.city);
  }
  return out;
}
for (const id of Object.keys(obj(old.cfg))) {
  if (IDS.length < MAX && /^(clock|days|weather|cal|music|agenda|spectrum)([2-9]|1[0-6])$/.test(id)) IDS.push(id);
}
for (const id of IDS) {
  const c = obj(obj(old.cfg)[id]), p = obj(obj(old.pos)[id]);
  cfg[id] = settings(kind(id), id === 'days' ? { events: old.events, pin: old.pin, ...c } : c);
  if (['l','r'].includes(p.side) && Number.isFinite(p.x) && Number.isFinite(p.y)) pos[id] = { side:p.side, x:p.x, y:p.y };
}
// 首次安装展示翻页时钟。升级时沿用所有旧表盘和位置。
if (!old.cfg?.spectrum) Object.assign(cfg.spectrum, { material:'tint', tone:'night' });
if (!old.cfg) Object.assign(cfg.clock, { face:'flip', size:'m', material:'tint', info:zh ? 'lunar' : 'date' });
const zoomSet = () => clamp(Number(desk.settings.zoom) || 100, 70, 160) / 100;
let zoom = Number.isFinite(old.zoom) ? clamp(old.zoom, 0.7, 1.6) : zoomSet();
const save = () => desk.storage.set('state', { cfg, pos, zoom });
let scr = null, laid = '';
const box = {};

// ---------- 摆放 ----------
const EDGE = 24, GAP = 12, CELL = 156, ICONS = 230;
const displays = () => scr?.screens?.length ? scr.screens : scr ? [scr] : [];
const screenFor = id => cfg[id].screen ? displays().find(s => s.id === cfg[id].screen) : displays().find(s => s.home) ?? scr;
const visible = id => cfg[id]?.on && !!screenFor(id) && !screenFor(id).full;
const calm = id => scr?.saver || scr?.idle || screenFor(id)?.idle || screenFor(id)?.saver;
const topOf = s => Math.max(56, s?.bar && !s.bar.low ? s.bar.y + s.bar.h + 16 : 0);
const scaleOf = id => {
  const s = screenFor(id), [w, h] = SIZES[cfg[id].size];
  return Math.min(zoom * cfg[id].scale / 100, s ? s.w / w : Infinity, s ? s.h / h : Infinity);
};
const dims = id => SIZES[cfg[id].size].map(v => v * scaleOf(id));
const hits = (a, b, pad) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
function inside(b, s) {
  b.x = clamp(b.x, 0, Math.max(0, s.w - b.w));
  b.y = clamp(b.y, 0, Math.max(0, s.h - b.h));
  return b;
}
function slot(id, taken, want) {
  const s = screenFor(id), [w, h] = dims(id), gap = GAP * zoom, top = topOf(s);
  const low = s.dock?.pos === 0 ? Math.min(s.h, s.dock.y - 16) : s.h - 96;
  const edge = s.w - EDGE - w, xs = [edge], ys = [top];
  // 以现有组件的边为候选，独立缩放后也能填满空位。
  for (const b of taken) {
    xs.push(b.x - w - gap, b.x, b.x + b.w + gap);
    ys.push(b.y + b.h + gap, b.y, b.y - gap - h);
  }
  if (cfg[id].size === 's') xs.push(edge - w - gap);
  for (const loose of [false, true]) {
    let best, score = Infinity;
    for (const x of xs) for (const y of ys) {
      const b = { x, y, w, h };
      if (x < (loose ? 0 : Math.min(ICONS, s.w / 3)) || x + w > s.w || y < top || y + h > (loose ? s.h : low) + 1) continue;
      if (taken.some(t => hits(b, t, gap * 0.45))) continue;
      const d = want ? Math.hypot(x - want.x, y - want.y) : Math.floor((edge - x + 1) / ((CELL + GAP) * 2 * zoom)) * s.h * 2 + y + x / s.w;
      if (d < score) { best = b; score = d; }
    }
    if (best) return best;
  }
  return inside({ x: want?.x ?? edge, y: want?.y ?? top, w, h }, s);
}
function keep(id) {
  const b = box[id], s = screenFor(id), right = b.x + b.w / 2 > s.w / 2;
  pos[id] = { side: right ? 'r' : 'l', x: right ? s.w - b.x - b.w : b.x, y: b.y };
}
function arrange(fix) {
  const done = new Map();
  const changed = id => fix instanceof Set ? fix.has(id) : fix === id;
  const rank = id => changed(id) ? 2 : pos[id] ? 0 : 1;
  for (const id of IDS.filter(id => cfg[id].on && screenFor(id)).sort((a, b) => rank(a) - rank(b))) {
    const s = screenFor(id), taken = done.get(s) ?? [], p = pos[id], [w, h] = dims(id);
    const raw = p && { x: p.side === 'r' ? s.w - p.x - w : p.x, y: p.y, w, h };
    const b = raw && inside({ ...raw }, s);
    const conflict = b && (changed(id) || b.x !== raw.x || b.y !== raw.y) && taken.some(t => hits(b, t, -1));
    box[id] = !b || conflict ? slot(id, taken, b) : b;
    box[id].screen = cfg[id].screen;
    if (!p || changed(id)) keep(id);
    taken.push(box[id]);
    done.set(s, taken);
  }
}
function rezoom() {
  const next = zoomSet(), r = next / zoom;
  if (r === 1) return;
  const by = (v, from) => (v > from ? from + (v - from) * r : v);
  for (const [id,p] of Object.entries(pos)) {
    p.x = by(p.x, EDGE); p.y = by(p.y, topOf(screenFor(id)));
  }
  zoom = next;
}

// ---------- 画 ----------

let drawScale = 1, ops = [], zones = {}, press = null, palette = null;
const color = c => palette?.[c] ?? c;
const n1 = v => Math.round(v * drawScale * 10) / 10;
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

// 只留数字是显示开关，保留用户此前选择的背景、日期、秒和翻牌。
const clockText = c => c.face && c.face !== 'hands';
const bareTime = c => clockText(c) && c.onlyDigits;
const hasTiles = c => c.face === 'flip' && c.tiles && !bareTime(c);
const seconds = id => cfg[id].sec && !bareTime(cfg[id]) && !calm(id);

// 数字的笔画中心线，宽 48 高 80。三次曲线在加载时采样，缩放不依赖系统字体。
function stroke(x, y, ...parts) {
  const points = [x, y];
  for (const p of parts) {
    if (p.length === 2) points.push(...p);
    else for (let i = 1; i <= 12; i++) {
      const t = i / 12, u = 1 - t;
      const at = (v, j) => u ** 3 * v + 3 * u * u * t * p[j] + 3 * t * t * u * p[j + 2] + t ** 3 * p[j + 4];
      points.push(at(x, 0), at(y, 1));
    }
    [x, y] = p.slice(-2);
  }
  return points;
}
const loop = (cx, cy, w, h) => Array.from({ length: 49 }, (_, i) => {
  const a = i * Math.PI / 24;
  return [cx + Math.cos(a) * w, cy + Math.sin(a) * h];
}).flat();
const SIX = [stroke(44, 10, [34, -8, 0, -5, 0, 35], [0, 57]), loop(24, 57, 24, 23)];
const NUMERAL = [
  [stroke(0, 40, [0, 25], [0, -8, 48, -8, 48, 25], [48, 55], [48, 88, 0, 88, 0, 55], [0, 40])],
  [stroke(6, 15, [27, 0]), stroke(27, 0, [27, 80])],
  [stroke(1, 19, [6, -11, 49, -4, 47, 22], [47, 37, 30, 46, 0, 80]), stroke(0, 80, [48, 80])],
  [stroke(1, 15, [11, -9, 46, -2, 46, 19], [46, 32, 37, 38, 23, 38]), stroke(23, 38, [39, 38, 48, 46, 48, 59], [48, 84, 10, 88, 0, 65])],
  [stroke(36, 80, [36, 0]), stroke(36, 0, [0, 56]), stroke(0, 56, [49, 56])],
  [stroke(45, 0, [6, 0]), stroke(6, 0, [3, 36]), stroke(3, 36, [20, 23, 48, 29, 48, 55], [48, 85, 12, 87, 0, 66])],
  SIX,
  [stroke(0, 0, [48, 0]), stroke(48, 0, [14, 80])],
  [loop(24, 19, 21.5, 19), loop(24, 59, 24, 21)],
  SIX.map(path => path.map((v, i) => (i % 2 ? 80 : 48) - v)),
];
const SEGMENTS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
const DOTS = ['0E11111111110E','040C040404040E','0E11010204081F','1E01010E01011E','02060A121F0202','1F10101E01011E','0E10101E11110E','1F010204080808','0E11110E11110E','0E11110F01010E'].map(v => v.match(/../g).map(h => parseInt(h, 16)));
function matrixDigit(n, x, y, k, weight, ink, tracks) {
  DOTS[n].forEach((row, j) => {
    for (let i = 0; i < 5; i++) {
      const lit = row & (16 >> i);
      if (lit || tracks) dot(x + (i - 2) * 12 * k, y + (j - 3) * 13 * k, (3 + weight / 4) * k, lit ? ink : 'track');
    }
  });
}
// 绕横轴翻转。先将笔画裁到半张牌内，再按叶片投影压缩纵坐标。
function halfStroke(points, y, half, scale, width, ink) {
  const part = [];
  const emit = () => {
    if (part.length >= 4) ops.push(`poly ${n1(width)} ${color(ink)} ${part.map(n1).join(' ')}`);
    part.length = 0;
  };
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i], d = points[i + 1] - y;
    if (i) {
      const prev = points[i - 1] - y;
      if ((prev * half >= 0) !== (d * half >= 0)) {
        part.push(x - (x - points[i-2]) * d / (d - prev), y);
        if (d * half < 0) emit();
      }
    }
    if (d * half >= 0) {
      part.push(x, y + d * scale);
      if (i === 0 || i === points.length - 2) dot(x, y + d * scale, width / 2, ink);
    }
  }
  emit();
}
function numeral(n, x, y, k, weight, ink, led, half = 0, scale = 1, tracks = true) {
  x -= 24 * k; y -= 40 * k;
  const b = weight * k;
  if (led) {
    const bar = (name, dx, dy, w, h) => {
      const lit = SEGMENTS[n].includes(name);
      if (lit || tracks) rect(x + dx * k - w / 2, y + dy * k - h / 2, w, h, b * 0.38, lit ? ink : 'track');
    };
    for (const [key, dy] of [['a', 0], ['g', 40], ['d', 80]]) bar(key, 24, dy, 48 * k - b - 3 * k, b);
    for (const [key, dx, dy] of [['b', 48, 20], ['c', 48, 60], ['e', 0, 60], ['f', 0, 20]]) bar(key, dx, dy, b, 40 * k - b - 3 * k);
    return;
  }
  let lastX, lastY;
  for (const path of NUMERAL[n]) {
    const points = path.map((v, i) => (i % 2 ? y : x) + v * k);
    if (half) { halfStroke(points, y + 40 * k, half, scale, b * Math.sqrt(scale), ink); continue; }
    ops.push(`poly ${n1(b)} ${color(ink)} ${points.map(n1).join(' ')}`);
    // 宿主的折线两端平切，闭环也要封住第一段和最后一段间的接缝。
    if (lastX !== points[0] || lastY !== points[1]) dot(points[0], points[1], b / 2, ink);
    [lastX, lastY] = points.slice(-2);
    if (Math.hypot(points[0] - lastX, points[1] - lastY) > 0.001) dot(lastX, lastY, b / 2, ink);
  }
}

const faces = {}, folding = {};
let flipTimer = 0;
function animateFlips() {
  flipTimer = 0;
  for (const id of Object.keys(folding)) {
    if (!visible(id) || calm(id) || !cfg[id].animation || cfg[id].face !== 'flip') delete folding[id];
    else show(id);
  }
}
function flipState(id, digits) {
  const prev = faces[id], now = Date.now(), minute = Math.floor(now / 60000);
  faces[id] = { digits, minute };
  if (prev && prev.minute + 1 === minute && prev.digits !== digits && cfg[id].animation && !calm(id) && now % 60000 < 800) {
    folding[id] = { at: now, old: prev.digits };
  }
  const f = folding[id];
  if (!f) return;
  if (now < f.at || now - f.at >= 360 || calm(id) || !cfg[id].animation) { delete folding[id]; return; }
  if (!flipTimer) flipTimer = setTimeout(animateFlips, 33);
  return { old: f.old, projection: Math.cos((now - f.at) / 360 * Math.PI) };
}
function digital(c, d, day, id) {
  const wide = c.size === 'm', W = wide ? 324 : 156, H = d.getHours(), S = d.getSeconds(), v = ymd(day);
  const hours = two(c.h12 ? H % 12 || 12 : H), minutes = two(d.getMinutes());
  const half = c.h12 ? (H < 12 ? L('上午', 'AM') : L('下午', 'PM')) : '';
  const date = c.info === 'time' ? '' : short(v.m, v.d) + '  ' + (zh ? WEEK[v.w] : WEEK[v.w].slice(0, 3));
  const extra = c.info === 'lunar' && zh ? lunarText(day) : ['week', 'lunar'].includes(c.info) ? L(`第 ${weekNo(day)} 周`, `Week ${weekNo(day)}`) : '';
  const sec = seconds(id), footer = !bareTime(c) && !!(date || half || sec), flip = c.face === 'flip', led = c.face === 'led';
  const motion = flip && flipState(id, hours + minutes), tracks = !bareTime(c) && c.tracks;
  const digitScale = c.digitSize / 100;
  const weight = (flip ? 12 : led ? 9 : 7) * ({ thin: 0.68, regular: 1, heavy: 1.27 })[c.weight];
  const pair = (digits, x, y, k, ink, half, scale) => {
    for (let i = 0; i < 2; i++) {
      const cx = x + (i * 2 - 1) * 34 * k, n = +digits[i];
      if (c.face === 'matrix') matrixDigit(n, cx, y, k, weight, ink, tracks);
      else if (c.face === 'neon') {
        const glow = c.digit || palette?.accent || '#56E8FF';
        for (const [mult, opacity] of [[2.5,'19'], [1.55,'50'], [1,'FF']]) numeral(n, cx, y, k, weight * mult, glow + opacity, false);
        numeral(n, cx, y, k, weight * 0.36, '#FFFFFF', false);
      } else numeral(n, cx, y, k, weight, ink, led, half, scale, tracks);
    }
  };
  const cy = footer ? (wide ? 64 : 58) : 78;
  if (hasTiles(c)) {
    const w = wide ? 144 : 67, h = wide ? (footer ? 100 : 128) : 72, gap = wide ? 8 : 4;
    const top = cy - h / 2, r = wide ? 13 : 9, face = [...(palette?.flap ?? THEMES.night.flap)];
    if (c.tile) {
      face[0] = c.tile;
      face[1] = mix(rgb(c.tile),[0,0,0],0.16);
      face[2] = lightSurface(c.tile) ? '#1F2024' : '#FFFFFF';
      face[3] = mix(rgb(c.tile),[0,0,0],0.52);
    }
    if (c.digit) face[2] = c.digit;
    const k = digitScale * Math.min((w - (wide ? 20 : 9)) / (116 + weight), (h - 18) / (80 + weight));
    for (let i = 0; i < 2; i++) {
      const x = W / 2 + (i ? gap / 2 : -gap / 2 - w);
      rect(x, top, w, h, r, face[1]);
      rect(x, top, w, h / 2, r, face[0]);
      rect(x, cy - r, w, r, 0, face[0]);
      const next = i ? minutes : hours, prev = motion?.old.slice(i * 2, i * 2 + 2), cx = x + w / 2;
      if (motion && prev !== next) {
        pair(next, cx, cy, k, face[2], -1, 1);
        pair(prev, cx, cy, k, face[2], 1, 1);
        const scale = Math.abs(motion.projection), up = motion.projection > 0;
        if (scale > 0.045) {
          const height = h * scale / 2, y = up ? cy - height : cy;
          rect(x, y, w, height, r * scale, up ? face[0] : face[1]);
          rect(x, up ? cy - r * scale : cy, w, r * scale, 0, up ? face[0] : face[1]);
          pair(up ? prev : next, cx, cy, k, face[2], up ? -1 : 1, scale);
          rect(x, y, w, height, r * scale, '#000000' + byte((1 - scale) * 110));
        }
      } else pair(next, cx, cy, k, face[2]);
      rect(x, cy - (wide ? 1.25 : 0.85), w, wide ? 2.5 : 1.7, 0, face[3]);
      for (const edge of [x + 1, x + w - 4]) rect(edge, cy - 4, 3, 8, 1.4, face[3]);
    }
  } else {
    const gap = 81 + c.spacing;
    const k = digitScale * Math.min((W - (c.face === 'big' ? 6 : wide ? 44 : 22)) / (2 * gap + 116 + weight), (footer ? 88 : 112) / (80 + weight));
    const ink = c.digit || (led || c.face === 'matrix' ? 'accent' : 'fg');
    for (const [i, next] of [hours, minutes].entries()) {
      const x = W / 2 + (i ? gap : -gap) * k;
      const prev = motion && motion.old.slice(2*i, 2*i+2);
      if (!motion || prev === next) pair(next, x, cy, k, ink);
      else {
        // 没有不透明的翻牌遮挡时只画朝向用户的两个半面，避免新旧数字叠影。
        const up = motion.projection > 0, scale = Math.abs(motion.projection);
        pair(up ? prev : next, x, cy, k, ink, up ? 1 : -1);
        if (scale > 0.045) pair(up ? prev : next, x, cy, k, ink, up ? -1 : 1, scale);
      }
    }
    const sep = c.face === 'neon' ? (c.digit || palette?.accent || '#56E8FF') : bareTime(c) ? ink : 'accent';
    if (c.colon) for (const sign of [-1, 1]) dot(W / 2, cy + sign * 16 * k, k * (led ? 5 : 5.6), sep);
  }
  if (!footer) return;
  // 秒和上下午独立占位，小尺寸也能同时阅读。
  const pad = wide ? 21 : 13, y = wide ? 132 : 119, end = W - pad;
  if (sec) {
    const cx = end - 12;
    for (const [ink, p] of [['track', 1], ['accent', S / 60]]) {
      if (p) ops.push(`ring ${[cx, y, 11, 1.8].map(n1).join(' ')} ${p.toFixed(4)} ${color(ink)}`);
    }
    text(cx - 10, y - 8, 20, 16, 10, 'c', 'fg', two(S));
  }
  const right = end - (sec ? 30 : 0);
  if (half) text(right - 27, y - 9, 27, 18, 11.5, 'r', 'accent', half);
  const room = right - pad - (half ? 30 : 0);
  if (wide) {
    text(pad, y - 10, room, 20, 13.5, 'l', 'fg', date);
    if (extra) text(pad + 116, y - 10, room - 116, 20, 12, 'l', 'fg2', extra);
  } else if (date) {
    const compact = room < 80;
    const label = compact ? `${two(v.m)}/${two(v.d)}  ${zh ? WEEK[v.w] : WEEK[v.w].slice(0, 3)}` : date;
    text(pad, y - (extra ? 17 : 9), room, 18, compact ? 11 : 12, 'l', 'fg', label);
    if (extra) text(pad, y, room, 17, 11, 'l', 'fg2', extra);
  }
}

function drawClock(c, id) {
  const now = new Date();
  let d = now;
  if (c.offset) {
    const minutes = Number(c.offset.slice(1, 3)) * 60 + Number(c.offset.slice(4));
    const at = new Date(now.getTime() + (c.offset[0] === '-' ? -1 : 1) * minutes * 60000);
    d = { getHours: () => at.getUTCHours(), getMinutes: () => at.getUTCMinutes(), getSeconds: () => at.getUTCSeconds(),
      getFullYear: () => at.getUTCFullYear(), getMonth: () => at.getUTCMonth(), getDate: () => at.getUTCDate() };
  }
  const day = dn(d.getFullYear(), d.getMonth() + 1, d.getDate()), v = ymd(day), H = d.getHours(), M = d.getMinutes(), S = d.getSeconds(), wide = c.size === 'm';
  if (c.face !== 'hands' && c.face !== 'digits') return digital(c, d, day, id);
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
    hand(o, o, (M + (seconds(id) ? S / 60 : 0)) / 60, 0, 49, 3.6, 'fg');
    if (seconds(id)) hand(o, o, S / 60, 12, 54, 1.4, palette?.accent || '#FF9500');
    dot(o, o, 4.6, palette?.accent || '#FF9500');
    if (wide) {
      bold(164, 30, 148, 20, 14, 'l', 'accent', WEEK[v.w]);
      bold(164, 52, 148, 36, 27, 'l', 'fg', date);
      text(164, 90, 148, 18, 13, 'l', 'fg2', moon || String(v.y));
      text(164, 109, 148, 18, 12, 'l', 'fg2', L(`第 ${weekNo(day)} 周`, `Week ${weekNo(day)}`));
    }
    return;
  }
  const time = `${c.h12 ? H % 12 || 12 : two(H)}:${two(M)}`, half = c.h12 ? (H < 12 ? L('上午', 'AM') : L('下午', 'PM')) : '', sec = seconds(id) ? two(S) : '';
  if (bareTime(c)) {
    const w = wide ? 324 : 156;
    bold(2, 0, w - 4, 156, (wide ? 102 : 50) * c.digitSize / 100, 'c', c.digit || 'fg', c.colon ? time : time.replace(':',''));
    return;
  }
  if (!wide) {
    bold(16, 18, 124, 18, 13, 'l', 'accent', WEEK[v.w]);
    text(64, 18, 76, 18, 12, 'r', 'fg2', [half, sec].filter(Boolean).join('  '));
    bold(8, 42, 140, 56, 48 * c.digitSize / 100, 'c', c.digit || 'fg', time);
    text(16, 102, 124, 18, 13, 'l', 'fg', date);
    text(16, 120, 124, 18, 12, 'l', 'fg2', moon || L(`第 ${weekNo(day)} 周`, `Week ${weekNo(day)}`));
    return;
  }
  bold(20, 16, 180, 20, 14, 'l', 'accent', WEEK[v.w]);
  text(150, 16, 154, 20, 13, 'r', 'fg2', half);
  bold(17, 38, 240, 84, 76 * c.digitSize / 100, 'l', c.digit || 'fg', time);
  if (sec) bold(240, 84, 64, 26, 22, 'r', palette?.accent || '#FF9500', sec);
  text(20, 122, 180, 18, 13, 'l', 'fg', date);
  text(124, 122, 180, 18, 13, 'r', 'fg2', moon || L(`第 ${weekNo(day)} 周`, `Week ${weekNo(day)}`));
}

const months = {};
/** 一个月的格子，画在 x、y 起，每格 cw×rh */
function month(first, day, x, y, cw, rows, size, tiny, cal) {
  const start = first - ((ymd(first).w + (cal.sunday ? 0 : 6)) % 7), f = ymd(first), next = f.m === 12 ? dn(f.y + 1, 1, 1) : dn(f.y, f.m + 1, 1);
  const lines = Math.ceil((next - start) / 7), rh = rows / Math.max(5, lines), r = Math.min(cw, rh) / 2 - 0.5;
  for (let n = first; n < next; n++) {
    const k = n - start, cx = x + (k % 7) * cw + cw / 2, cy = y + Math.floor(k / 7) * rh + rh / 2, v = ymd(n), now = n === day, off = v.w === 0 || v.w === 6;
    if (now) tiny ? rect(cx - cw / 2 + 2, cy - rh / 2 + 1, cw - 4, rh - 2, 11, 'accent') : dot(cx, cy, r, 'accent');
    const c = now ? onAccent() : off ? (cal.weekends ? 'accent' : 'fg2') : 'fg';
    if (tiny) {
      const t = note(n);
      (now ? bold : text)(cx - cw / 2, cy - 15, cw, 18, size, 'c', c, v.d);
      if (t.t) text(cx - cw / 2, cy + 3, cw, 12, t.t.length > 3 ? 8 : 9, 'c', now ? c : t.hot ? 'accent' : 'fg2', t.t);
    } else (now ? bold : text)(cx - cw / 2 - 2, cy - rh / 2, cw + 4, rh, size, 'c', c, v.d);
  }
}
const weekRow = (cal, x, y, cw, s) => { for (let i = 0; i < 7; i++) text(x + i * cw, y, cw, 14, s, 'c', 'fg2', W1[(i + (cal.sunday ? 0 : 1)) % 7]); };
function drawCal(c, id) {
  const turn = months[id]?.turn ?? 0;
  const day = today(), v = ymd(day), moon = c.lunar ? lunarText(day) : '';
  if (c.size === 'l') {
    const at = v.y * 12 + v.m - 1 + turn, y = Math.floor(at / 12), m = (at % 12) + 1, tiny = zh && c.lunar;
    bold(20, 16, 200, 26, 19, 'l', 'fg', L(`${y}年${m}月`, `${MONTHS[m - 1]} ${y}`));
    if (turn) { zone(id, 'today', 184, 17, 48, 24); text(184, 17, 48, 24, 12, 'c', 'accent', L('今天', 'Today')); }
    zone(id, 'prev', 240, 15, 28, 28); icon(248, 23, 12, 'E76B', 'fg2');
    zone(id, 'next', 276, 15, 28, 28); icon(284, 23, 12, 'E76C', 'fg2');
    weekRow(c, 15, 50, 42, 11);
    month(dn(y, m, 1), day, 15, 68, 42, 242, 14.5, tiny, c);
    return;
  }
  const first = dn(v.y, v.m, 1);
  if (c.size === 's') {
    bold(15, 11, 70, 18, 13, 'l', 'accent', L(`${v.m}月`, MONTHS[v.m - 1].slice(0, 3)));
    text(60, 11, 81, 18, 11, 'r', 'fg2', moon || WEEK[v.w]);
    weekRow(c, 11, 31, 19.2, 9);
    return month(first, day, 11, 46, 19.2, 100, 10.5, false, c);
  }
  bold(20, 16, 110, 20, 14, 'l', 'accent', WEEK[v.w]);
  bold(17, 36, 110, 62, 54, 'l', 'fg', v.d);
  text(20, 100, 110, 18, 13, 'l', 'fg', moon || L(`${v.y}年${v.m}月`, `${MONTHS[v.m - 1]}`));
  // 今天有节日就写节日，没有就写下一个节气
  let sub = c.lunar && zh ? festival(day) || term(day) : '';
  if (!sub && c.lunar && zh) for (let i = 1; i < 17; i++) { const t = term(day + i); if (t) { sub = `${i} 天后${t}`; break; } }
  text(20, 119, 110, 18, 12, 'l', 'fg2', sub || L(`第 ${weekNo(day)} 周`, `Week ${weekNo(day)}`));
  weekRow(c, 134, 14, 24.8, 10);
  month(first, day, 134, 30, 24.8, 114, 12, false, c);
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
function coming(c, day, most) {
  const { events, pin } = c;
  const near = v => (v.left < 0 ? 1e6 - v.left : v.left);
  const mine = events.map((e, i) => ({ n: e.n, at: when(e, day), pin: i === pin })).map(v => ({ ...v, left: v.at - day })).sort((a, b) => b.pin - a.pin || near(a) - near(b));
  if (c.fest || !mine.length) {
    for (let i = 0; i < 400 && mine.length < most; i++) {
      const f = festival(day + i) || (zh && term(day + i) === '清明' ? '清明' : '');
      if (BIG.includes(f)) mine.push({ n: f, at: day + i, left: i });
    }
  }
  return mine.slice(0, most);
}
const dateOf = n => { const v = ymd(n); return L(`${v.y}年${v.m}月${v.d}日`, `${MONTHS[v.m - 1].slice(0, 3)} ${v.d}, ${v.y}`); };
function drawDays(c) {
  const day = today(), v = coming(c, day, c.size === 'm' ? 4 : 1), [a, ...more] = v;
  bold(18, 16, 122, 20, 14, 'l', 'accent', a.n);
  text(18, 36, 122, 16, 12, 'l', 'fg2', a.left > 0 ? L('还有', 'in') : a.left < 0 ? L('已经过去', 'passed') : L('就在', 'is'));
  if (a.left) {
    const t = String(Math.abs(a.left)), s = t.length > 4 ? 38 : t.length > 3 ? 46 : 56;
    bold(16, 50, 124, 66, s, 'l', 'fg', t);
    const wide = [...t].reduce((n, d) => n + (d === '1' ? 0.4 : 0.56), 0); // 「1」窄一些
    text(16 + wide * s + 6, 84, 40, 20, 14, 'l', 'fg2', L('天', a.left === 1 ? 'day' : 'days'));
  } else bold(16, 54, 124, 58, 38, 'l', 'fg', L('今天', 'Today'));
  if (c.date) text(18, 120, 122, 18, 12, 'l', 'fg2', dateOf(a.at));
  if (c.size !== 'm') return;
  line(158, 20, 158, 136, 1, 'track');
  if (!more.length) return text(166, 60, 150, 36, 12, 'c', 'fg2', L('在面板里添加日子', 'Add dates in the panel'));
  more.forEach((e, i) => {
    const y = 18 + i * 42;
    text(174, y, 88, 18, 13.5, 'l', 'fg', e.n);
    if (c.date) text(174, y + 17, 110, 15, 11, 'l', 'fg2', `${short(ymd(e.at).m, ymd(e.at).d)} ${zh ? WEEK[ymd(e.at).w] : WEEK[ymd(e.at).w].slice(0, 3)}`);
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

// ---------- 天气：每个城市共用一份请求和缓存，切换城市后忽略旧结果 ----------
const city = c => c.city || cleanCity(desk.settings.city);
const forecasts = new Map();
const num = Number.isFinite;
function weather(c) {
  const name = city(c), key = name + '|' + desk.lang;
  if (!forecasts.has(key)) {
    const cache = obj(desk.storage.get('wx:' + key) ?? desk.storage.get('wx'));
    const ok = cache.key === key && [cache.at, cache.t, cache.code, cache.hi, cache.lo, cache.off].every(num)
      && Array.isArray(cache.hours) && cache.at <= Date.now() + HOUR;
    const wx = ok ? cache : null;
    if (wx) wx.hours = wx.hours.filter(h => Array.isArray(h) && h.length === 4 && h.every(num)).slice(0, 24);
    forecasts.set(key, { key, name, wx, place:wx?.location, err: '', busy: false, fails: 0, tried: 0, next: wx ? wx.at + HOUR / 2 : 0 });
  }
  return forecasts.get(key);
}
function weatherJobs() {
  const cards = instances('weather');
  const used = new Set(cards.map(id => weather(cfg[id])));
  for (const [key, item] of forecasts) if (!used.has(item)) forecasts.delete(key);
  return new Set(cards.filter(visible).map(id => weather(cfg[id])).filter(j => j.name));
}
function refresh(id) {
  const item = weather(cfg[id]);
  if (item.name && !item.busy && Date.now() - item.tried > 20000) loadWx(item);
}
async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }
async function loadWx(item) {
  const { key, name } = item;
  item.busy = true;
  item.tried = Date.now();
  let fail = '';
  try {
    let at = item.place ?? obj(desk.storage.get('place'));
    if (at.key !== key || !num(at.lat) || !num(at.lon)) {
      const r = (await get(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=${desk.lang === 'zh' ? 'zh' : 'en'}&name=${encodeURIComponent(name)}`)).results?.[0];
      if (forecasts.get(key) !== item) return;
      if (!r) fail = 'city';
      else { at = { key, name: String(r.name), lat: r.latitude, lon: r.longitude }; item.place = at; }
    }
    if (!fail) {
      const w = await get(`https://api.open-meteo.com/v1/forecast?latitude=${at.lat}&longitude=${at.lon}&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timeformat=unixtime&timezone=auto&forecast_days=3`);
      if (forecasts.get(key) !== item) return;
      const { current: c, hourly: h, daily: d } = w;
      const v = { key, name: at.name, at: Date.now(), t: c.temperature_2m, code: c.weather_code, day: c.is_day, hi: d.temperature_2m_max[0], lo: d.temperature_2m_min[0], off: w.utc_offset_seconds, hours: [] };
      h.time.forEach((t, i) => { if (t * 1000 > v.at && v.hours.length < 24) v.hours.push([t, h.temperature_2m[i], h.weather_code[i], h.is_day[i]]); });
      if (![v.t, v.code, v.hi, v.lo, v.off].every(num)) throw new Error('bad data');
      v.location = at;
      item.wx = v;
      // 只为现有城市保留缓存。历史城市不会无限占用存储。
      const cached = desk.storage.get('cities', []);
      const keep = [...new Set(instances('weather').map(id => weather(cfg[id]).key))];
      if (Array.isArray(cached)) for (const k of cached) if (typeof k === 'string' && !keep.includes(k)) desk.storage.remove?.('wx:' + k);
      desk.storage.set('cities', keep);
      desk.storage.set('wx:' + key, v);
    }
  } catch (e) {
    if (forecasts.get(key) !== item) return;
    console.warn(L('天气没有取到：', 'Weather failed: ') + e.message);
    fail = 'net';
  }
  item.busy = false;
  item.err = fail;
  item.fails = fail ? item.fails + 1 : 0;
  item.next = Date.now() + (fail === 'city' ? DAY : fail ? Math.min(30, 2.5 * 2 ** item.fails) * 60000 : HOUR / 2);
  for (const id of instances('weather')) if (weather(cfg[id]) === item) show(id);
  if (kind(tab) === 'weather') panel();
  plan();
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
const wxStatus = ({ name, wx, err: wxErr }) => (!name ? L('还没有填城市', 'No city yet')
  : wxErr === 'city' ? L('找不到这个城市', 'City not found')
  : wx ? (wxErr ? L(`没连上，这是 ${clockOf(wx.at)} 的`, `Offline, from ${clockOf(wx.at)}`) : L(`${clockOf(wx.at)} 更新`, `Updated ${clockOf(wx.at)}`))
  : wxErr ? L('没连上，稍后再试', 'Offline, will retry') : L('正在获取…', 'Loading…'));
function drawWeather(c) {
  const job = weather(c), { wx, err: wxErr } = job;
  const wide = c.size === 'm', W = wide ? 324 : 156;
  if (!wx) {
    cell('sky.png', W / 2 - 30, 24, 60, 60, 4, 3, 2);
    bold(8, 88, W - 16, 20, 14, 'c', 'fg', city(c) || NAME.weather);
    text(8, 110, W - 16, 18, 12, 'c', wxErr ? '#FF9500' : 'fg2', city(c) ? wxStatus(job) : L('点这里填写城市', 'Click to set a city'));
    return;
  }
  const s = sky(wx.code), name = L(s[1], s[2]), range = `${deg(wx.lo)} / ${deg(wx.hi)}`, stat = wxErr ? '#FF9500' : 'fg2';
  if (!wide) {
    bold(18, 14, 122, 20, 14, 'l', 'fg', wx.name);
    text(16, 33, 90, 48, 42, 'l', 'fg', deg(wx.t));
    cell('sky.png', 98, 34, 46, 46, 4, 3, pic(wx.code, wx.day));
    text(18, 85, 122, 18, 13, 'l', 'fg', name);
    text(18, 103, 122, 17, 12, 'l', 'fg2', range);
    if (c.updated || wxErr) text(18, 126, 126, 14, 10, 'l', stat, wxStatus(job));
    return;
  }
  bold(20, 13, 150, 20, 14, 'l', 'fg', wx.name);
  if (c.updated || wxErr) text(150, 13, 154, 20, 10.5, 'r', stat, wxStatus(job));
  text(18, 32, 100, 46, 40, 'l', 'fg', deg(wx.t));
  cell('sky.png', 252, 32, 50, 50, 4, 3, pic(wx.code, wx.day));
  text(110, 38, 134, 18, 13, 'r', 'fg', name);
  text(110, 56, 134, 17, 12, 'r', 'fg2', range);
  line(20, 85, 304, 85, 1, 'track');
  const count = c.hours === 'three' ? 3 : 6;
  wx.hours.filter(h => h[0] * 1000 > Date.now()).slice(0, count).forEach(([t, v, code, day], i) => {
    const x = 14 + (i + 0.5) * 296 / count - 24.5;
    text(x, 90, 49, 14, 10.5, 'c', 'fg2', L(`${two(Math.floor((((t + wx.off) % 86400) / 3600)))}时`, `${two(Math.floor((((t + wx.off) % 86400) / 3600)))}:00`));
    cell('sky.png', x + 12.5, 104, 24, 24, 4, 3, pic(code, day));
    text(x, 128, 49, 16, 12, 'c', 'fg', deg(v));
  });
}

// ---------- 正在播放 ----------

let song = { title: '', artist: '', playing: false };
function drawMusic(c, id) {
  const on = !!song.title, wide = c.size === 'm';
  let h = 0;
  for (const ch of song.title + song.artist) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  const title = on ? song.title : L('没有在播放', 'Not playing'), sub = on ? song.artist || L('未知歌手', 'Unknown artist') : L('放首歌听听', 'Play something'), art = on ? h % 5 : 5;
  const keys = (x, y, gap) => [['prev', 'E892', 17], ['playpause', song.playing ? 'E769' : 'E768', 24], ['next', 'E893', 17]].forEach(([act, code, s], i) => {
    const cx = x + i * gap;
    zone(id, act, cx - 19, y - 19, 38, 38);
    icon(cx - s / 2, y - s / 2, s, code, 'fg');
  });
  const meter = c.spectrum && song.playing && !calm(id) && bands.length;
  if (meter) {
    const x = wide ? (c.cover ? 264 : 272) : 102, y = wide ? 19 : 17;
    bands.forEach((v, i) => {
      const h = 3 + Math.round(v * 14);
      rect(x + i * 7, y + 16 - h, 4, h, 2, 'accent');
    });
  }
  if (!c.cover) {
    const w = wide ? 324 : 156;
    text(14, 15, !wide && meter ? 84 : w - 28, 16, 11.5, 'c', 'accent', song.playing ? NAME.music : on ? L('已暂停', 'Paused') : L('音乐', 'Music'));
    bold(12, 36, w - 24, 26, wide ? 19 : 16, 'c', 'fg', title);
    text(12, 64, w - 24, 18, 13, 'c', 'fg2', sub);
    const gap = wide ? 64 : 44;
    keys(w / 2 - gap, 115, gap);
  } else if (wide) {
    cell('covers.png', 18, 18, 120, 120, 3, 2, art);
    text(154, 20, meter ? 106 : 152, 16, 11.5, 'l', 'accent', song.playing ? NAME.music : on ? L('已暂停', 'Paused') : L('音乐', 'Music'));
    bold(154, 38, 152, 24, 17, 'l', 'fg', title);
    text(154, 62, 152, 18, 13, 'l', 'fg2', sub);
    keys(178, 114, 52);
  } else {
    cell('covers.png', 16, 16, 54, 54, 3, 2, art);
    if (!meter) icon(122, 18, 16, 'EC4F', song.playing ? 'accent' : 'fg2');
    bold(16, 74, 124, 20, 14, 'l', 'fg', title);
    text(16, 92, 124, 17, 12, 'l', 'fg2', sub);
    keys(34, 128, 44);
  }
}

let bands = [], stopMeter, stopCalendar, agendaData = [], agendaError = '', agendaSeq = 0, agendaDay = 0;
const permitted = p => !desk.permissions || desk.permissions.includes(p);
const hasMeter = id => visible(id) && !calm(id) && (kind(id) === 'spectrum' || (cfg[id].spectrum && song.playing));
const listeners = () => IDS.filter(id => (kind(id) === 'music' || kind(id) === 'spectrum') && hasMeter(id));
// 只有五个真实频段。加密显示时在相邻频段做余弦插值，静音不生成假数据。
const ramps = {
  aurora:['#55F3CB','#6DA6FF','#DA92FF'],
  sunset:['#FFCA72','#FF807A','#D379FF'],
  ocean:['#91F5FF','#48C8FF','#788CFF'],
};
function drawSpectrum(c,id) {
  const [w,h] = SIZES[c.size], n = +DENSITY[c.density], cx = w / 2, cy = h / 2;
  const ring = c.mode === 'orbit', pad = w < 200 ? 14 : 19, step = (w - pad * 2) / n;
  const thickness = Math.min(17, step * 0.65), colors = ramps[c.ramp]?.map(rgb);
  const data = !calm(id) && bands.length ? bands : [0,0,0,0,0];
  let previous;
  if (!permitted('spectrum') || !desk.media?.onSpectrum) {
    text(6, cy-12, w-12, 24, 12, 'c', 'fg', L('请开启频谱权限','Enable spectrum access'));
    return;
  }
  for (let i=0; i<n; i++) {
    const u = i / (n - 1), t = u * 4, j = Math.min(3,Math.floor(t)), k = (1-Math.cos((t-j)*Math.PI))/2;
    const power = clamp((data[j]*(1-k) + data[j+1]*k) * c.gain / 100,0,1);
    const ink = colors ? (u < 0.5 ? mix(colors[0],colors[1],u*2) : mix(colors[1],colors[2],u*2-1)) : 'accent';
    const x = pad + step * (i + 0.5), height = 3 + power * (h - 2 * pad - 3);
    if (ring) {
      const a = i * Math.PI * 2 / n, sin = Math.sin(a), cos = Math.cos(a);
      const radius = Math.min(w,h), inner = radius * 0.22, outer = inner + 3 + power * radius * 0.17;
      const pen = Math.min(10, inner * 4 / n);
      line(cx + inner*sin,cy - inner*cos,cx + outer*sin,cy - outer*cos,pen,ink);
      dot(cx + outer*sin,cy - outer*cos,pen/2,ink);
    } else if (c.mode === 'wave') {
      const y = h - pad - height;
      if (previous) line(previous.x,previous.y,x,y,2.4,ink);
      dot(x,y,1.3,ink);
      if (colors) rect(x-thickness/2,y+4,thickness,Math.max(1,height-4),1,ink+'2E');
      previous = {x,y};
    } else {
      rect(x-thickness/2, c.mode === 'mirror' ? cy-height/2 : h-pad-height, thickness,height,thickness/2,ink);
    }
  }
}

function subscriptions() {
  const meter = listeners().length && permitted('spectrum') && desk.media?.onSpectrum;
  if (meter && !stopMeter) {
    stopMeter = desk.media.onSpectrum(values => {
      if (!Array.isArray(values) || values.length !== 5 || !values.every(num)) return;
      bands = values.map(v => clamp(v, 0, 1));
      listeners().forEach(show);
    });
  } else if (!meter && stopMeter) {
    stopMeter(); stopMeter = null; bands = [];
  }
  const agenda = instances('agenda').some(visible) && permitted('calendar') && desk.calendar?.events;
  if (agenda && !stopCalendar) {
    stopCalendar = desk.on('calendar.changed', readAgenda);
    readAgenda();
  } else if (!agenda && stopCalendar) {
    stopCalendar(); stopCalendar = null; agendaSeq++; agendaDay = 0; agendaData = [];
  }
}
const midnight = days => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
};
async function readAgenda() {
  if (!instances('agenda').some(visible) || !permitted('calendar') || !desk.calendar?.events) return;
  const seq = ++agendaSeq;
  agendaDay = today();
  try {
    const data = await desk.calendar.events(midnight(0), midnight(2));
    if (seq !== agendaSeq) return;
    agendaData = data.filter(e => e && num(e.start) && num(e.end) && e.end >= e.start).slice(0, 128).sort((a,b) => a.start - b.start);
    agendaError = '';
  } catch {
    if (seq !== agendaSeq) return;
    agendaData = []; agendaError = L('日程读取失败，请检查权限', 'Cannot access the calendar');
  }
  instances('agenda').forEach(show);
}
const hm = ms => { const d = new Date(ms); return two(d.getHours()) + ':' + two(d.getMinutes()); };
function drawAgenda(c) {
  const w = SIZES[c.size][0], wide = w > 156, now = Date.now(), next = midnight(1), rows = c.size === 'l' ? 7 : 3;
  const data = agendaData.filter(e => (c.past || e.end > now) && (c.tomorrow || e.start < next));
  const denied = !permitted('calendar') || !desk.calendar?.events;
  const title = c.tomorrow ? L('今明日程', 'Today & tomorrow') : L('今日日程', 'Today');
  bold(16, 13, w - 66, 21, 14, 'l', 'accent', title);
  if (!denied) text(w - 50, 13, 34, 20, 12, 'r', 'fg2', data.length);
  if (!data.length) {
    icon(w / 2 - 11, 57, 22, 'E787', 'fg2');
    text(8, 88, w - 16, 24, 12, 'c', 'fg2', denied ? L('需要日历权限', 'Calendar disabled') : agendaError || L('暂无日程', 'Nothing scheduled'));
  }
  data.slice(0, rows).forEach((e, i) => {
    const y = 44 + i * (rows > 3 ? 39 : 35), active = e.start <= now && e.end > now;
    const day = e.start >= next ? L('明天 ', 'Tmr ') : '';
    const time = day + (e.allDay ? L('全天', 'All day') : hm(e.start));
    const name = String(e.title || L('无标题', 'Untitled')).replace(/[\r\n]/g, ' ');
    rect(16, y, 3, 23, 1.5, active ? 'accent' : 'track');
    text(25, y - 3, wide ? 87 : 118, wide ? 27 : 14, wide ? 12 : 10, 'l', active ? 'accent' : 'fg2', time);
    text(wide ? 111 : 25, wide ? y - 3 : y + 10, wide ? w - 127 : 118, wide ? 27 : 16, wide ? 13 : 11, 'l', e.end <= now ? 'fg2' : 'fg', name);
  });
}

// ---------- 显示 ----------

const DRAW = { clock: drawClock, days: drawDays, cal: drawCal, weather: drawWeather, music: drawMusic, agenda: drawAgenda, spectrum: drawSpectrum };
const sent = {}, slide = {};
let slideTimer = 0;
const xy = id => ({ x: Math.round(box[id].x * 10) / 10, y: Math.round(box[id].y * 10) / 10 });
// 插件自己画底板和文字配色。可在这里增加自己的图形、图片、配色，不依赖宿主材质。
// flap 依次为翻牌上半、下半、数字和中缝的颜色。
const THEMES = {
  night: { bg: '#141518', fg: '#F6F4F1', fg2: '#B5B4B9', accent: '#FF9E60', track: '#303236', flap: ['#333438', '#28292D', '#F7F6F3', '#121316'] },
  oat: { bg: '#F6EEE0', fg: '#302A26', fg2: '#796650', accent: '#B04126', track: '#E6D7C1', flap: ['#FFFAF2', '#ECE0CE', '#372D24', '#C5B4A1'] },
  pine: { bg: '#0D2824', fg: '#E5FFF3', fg2: '#9CC1B3', accent: '#7AF2BF', track: '#20423B', flap: ['#244A42', '#1B3D36', '#C8FFE6', '#0B231F'] },
  iris: { bg: '#252339', fg: '#F5F0FF', fg2: '#BEB5D9', accent: '#CFB3FF', track: '#413B59', flap: ['#44405C', '#37344C', '#FAF7FF', '#1C1A2B'] },
};
const PAPER = { ...THEMES.oat, bg: '#FFF6E5', fg: '#372D24', accent: '#AB492C', track: '#EDE0C9' };
function onAccent() {
  if (!palette?.accent) return '#FFFFFF';
  const [r, g, b] = palette.accent.slice(1).match(/../g).map(s => parseInt(s, 16) / 255).map(t => t <= 0.04045 ? t / 12.92 : ((t + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#000000' : '#FFFFFF';
}
const byte = n => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0').toUpperCase();
const rgb = s => s.slice(1).match(/../g).map(h => parseInt(h, 16));
const mix = (a,b,t) => '#' + a.map((n,i) => byte(n * (1 - t) + b[i] * t)).join('');
function lightSurface(s) {
  const [r,g,b] = rgb(s);
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
}
const gradientCache = new Map();
function gradient(w, h, radius, from, to, alpha) {
  const key = [w,h,radius,from,to,alpha,drawScale].join('/');
  let strips = gradientCache.get(key);
  if (!strips) {
    const a = rgb(from), b = rgb(to), r = Math.min(radius, w / 2, h / 2);
    strips = [];
    // 用对齐到逻辑像素的色带拼出圆角渐变，频谱和翻页帧共用结果。
    const count = clamp(Math.round(h * drawScale), 2, 112);
    for (let i = 0; i < count; i++) {
      const y = Math.round(i * h * drawScale / count), y2 = Math.round((i + 1) * h * drawScale / count);
      const d = Math.max(0, r - Math.min(i + 0.5, count - i - 0.5) * h / count);
      const pad = r - Math.sqrt(Math.max(0, r*r - d*d));
      strips.push(`rect ${n1(pad)} ${y} ${n1(w - 2 * pad)} ${y2 - y} 0 ${mix(a,b,i / (count - 1))}${alpha}`);
    }
    if (gradientCache.size >= MAX) gradientCache.delete(gradientCache.keys().next().value);
    gradientCache.set(key, strips);
  }
  ops.push(...strips);
}
function background(c) {
  const paper = c.material === 'paper', tint = c.material === 'tint';
  const theme = paper ? PAPER : tint ? THEMES[c.tone] : null;
  const radius = c.radius < 0 ? (paper ? 18 : 24) : c.radius;
  palette = { ...theme };
  let ink = c.ink;
  if (tint && ink === 'auto') {
    if (c.back === 'image') ink = 'light';
    else if (c.start || c.back === 'gradient') {
      const a = rgb(c.start || theme.bg), b = c.back === 'gradient' ? rgb(c.end || theme.track) : a;
      ink = lightSurface(mix(a,b,0.5)) ? 'dark' : 'light';
    }
  }
  if (ink !== 'auto') {
    const { fg, fg2, track, accent } = ink === 'light' ? THEMES.night : THEMES.oat;
    Object.assign(palette, { fg, fg2, track, accent });
  }
  if (c.accent) palette.accent = c.accent;
  if (theme || c.material === 'none') {
    if (theme) {
      const [w, h] = SIZES[c.size];
      const opacity = independent && c.alpha >= 0 ? byte(255 * c.alpha / 100) : '';
      if (tint && c.back === 'gradient') gradient(w,h,radius,c.start || theme.bg,c.end || theme.track,opacity);
      else if (tint && c.back === 'image' && c.image) {
        rect(0,0,w,h,radius,theme.bg);
        put('img', [0,0,w,h,radius], c.image);
        if (c.shade) rect(0,0,w,h,radius,'#000000' + byte(c.shade * 2.55));
      } else rect(0, 0, w, h, radius, (tint && c.start || theme.bg) + opacity);
      if (paper) line(22, 6, w - 22, 6, 1, '#D8BC96' + opacity);
    }
    return { glass: null };
  }
  const plate = { glass: n1(radius) };
  if (!independent) return plate;
  return { ...plate, material: c.material, alpha: c.alpha < 0 ? null : Math.max(c.material === 'solid' ? 90 : 0, c.alpha) / 100, blur: c.blur < 0 ? null : c.blur / 100 };
}
function show(id) {
  const c = cfg[id];
  if (!scr || !c) return;
  if (!c.on || !screenFor(id)) {
    if (sent[id]) { desk.layer(id, null); delete sent[id]; }
    delete slide[id]; delete folding[id]; delete faces[id];
    return;
  }
  if (!visible(id) || !box[id]) return;
  drawScale = scaleOf(id);
  ops = []; zones[id] = [];
  const plate = background(bareTime(c) ? { ...c, material:'none' } : c);
  DRAW[kind(id)](c, id);
  palette = null;
  const [w,h] = SIZES[c.size].map(n1);
  const v = { w, h, level:'desktop', screen:c.screen || null, hit:!c.pass, ...plate, draw:ops };
  const signature = JSON.stringify(v);
  if (signature === sent[id]) return;
  desk.layer(id, sent[id] ? v : { ...v, ...xy(id) });
  sent[id] = signature;
}
/** 滑到新位置，稍稍冲过头再回来；省电时直接到位 */
function move(was) {
  for (const id of IDS) {
    if (!visible(id) || !sent[id]) { delete slide[id]; continue; }
    const a = slide[id]?.now ?? was[id], b = xy(id);
    if (!a || (Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1) || calm(id) || screenFor(id)?.full || a.screen !== cfg[id].screen) { delete slide[id]; desk.layer(id, b); } else slide[id] = { from: a, now: a, t: Date.now() };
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
const places = () => Object.fromEntries(IDS.filter(id => sent[id]).map(id => [id, { ...xy(id), screen:box[id].screen ?? '' }]));
/** 位置、大小、开关有变化：重新摆一遍 */
function relay(fix) {
  if (!scr) { save(); return; }
  const was = places();
  arrange(fix);
  subscriptions();
  save();
  IDS.forEach(show);
  move(was);
  topIcon();
  plan();
}

let timer = 0, seenDay = 0, seenHour = 0, seenMinute = -1;
function plan() {
  clearTimeout(timer);
  timer = 0;
  if (!scr) return;
  const now = Date.now(), upto = n => n - (now % n), wants = [];
  for (const id of IDS.filter(visible)) {
    const type = kind(id);
    if (type === 'clock') wants.push(upto(seconds(id) ? 1000 : 60000));
    if (type === 'agenda') wants.push(upto(60000));
    if (type === 'cal' || type === 'days' || type === 'weather') wants.push(Math.min(upto(HOUR / 4), 600000));
    if (months[id]?.turn) wants.push(Math.max(0, months[id].until - now));
  }
  for (const job of weatherJobs()) if (!job.busy && !scr.idle) wants.push(Math.max(0, job.next - now));
  if (wants.length) timer = setTimeout(tick, clamp(Math.min(...wants) + 15, 15, 600000));
}
function tick(force = false) {
  const minute = Math.floor(Date.now() / 60000), changed = force || seenMinute !== minute;
  seenMinute = minute;
  const day = today(), hour = Math.floor(Date.now() / HOUR);
  for (const id of IDS.filter(visible)) {
    const type = kind(id);
    if ((type === 'clock' && (changed || seconds(id))) || (type === 'agenda' && changed)) show(id);
    if (type === 'cal' && (day !== seenDay || months[id]?.until <= Date.now())) { delete months[id]; show(id); }
    if (type === 'days' && day !== seenDay) show(id);
    if (type === 'weather' && hour !== seenHour) show(id);
  }
  if (day !== agendaDay && stopCalendar) readAgenda();
  if (day !== seenDay) panel();
  seenDay = day; seenHour = hour;
  for (const job of weatherJobs()) if (!job.busy && !scr.idle && Date.now() >= job.next) loadWx(job);
  plan();
}

// ---------- 整套主题只包含外观和表盘，不带城市、倒数日、位置或权限 ----------
const styleKeys = type => type === 'clock' ? ['face','weight','info','animation','onlyDigits','tiles','colon','tracks','digitSize','spacing'] : type === 'spectrum' ? ['mode','density','ramp'] : [];
function styleOf(id) {
  const c = cfg[id], style = appearanceOf(c);
  for (const k of styleKeys(kind(id))) style[k] = c[k];
  return style;
}
const snapshot = () => Object.fromEntries(IDS.map(id => [id, styleOf(id)]));
let previousTheme = null;
function applyTheme(styles) {
  previousTheme = snapshot();
  const resize = new Set();
  for (const id of IDS) {
    const s = styles[id] ?? styles[kind(id)];
    if (!s) continue;
    if (s.face && s.face !== cfg[id].face && switchPreset(cfg[id],s.face)) resize.add(id);
    Object.assign(cfg[id], s);
    delete faces[id]; delete folding[id];
  }
  if (resize.size) relay(resize);
  else { IDS.forEach(show); save(); plan(); }
}
function readTheme(text) {
  if (typeof text !== 'string' || text.length > 24000) throw Error();
  const theme = JSON.parse(text);
  if (theme?.format !== 'desk-widgets/1' || !Object.keys(obj(theme.styles)).length) throw Error();
  const styles = {};
  for (const [id, v] of Object.entries(theme.styles)) {
    if (!/^(clock|days|cal|weather|music|agenda|spectrum)([2-9]|1[0-6])?$/.test(id) || !obj(v).material) throw Error();
    const clean = settings(kind(id), v), style = appearanceOf(clean);
    for (const k of styleKeys(kind(id))) style[k] = clean[k];
    for (const key of Object.keys(v)) if (!Object.hasOwn(style,key) || style[key] !== v[key]) throw Error();
    styles[id] = style;
  }
  return styles;
}
async function transfer(exporting) {
  try {
    if (!permitted('clipboard')) throw Error();
    if (exporting) {
      const ok = await desk.clipboard.writeText(JSON.stringify({ format:'desk-widgets/1', styles:snapshot() }));
      if (!ok) throw Error();
      oops = L('主题已复制到剪贴板', 'Theme copied');
    } else {
      applyTheme(readTheme(await desk.clipboard.readText()));
      oops = L('主题已导入，可撤销', 'Theme applied');
    }
  } catch { oops = L('请检查剪贴板权限和主题格式', 'Check clipboard permission and theme format'); }
  panel();
}

// ---------- 面板和菜单 ----------

let editColor = 'start', pendingRemove = '', tab = 'clock', section = 'content', undo = null, oops = '';
const sizeRow = id => ({ tag: 'select', text:L('组件尺寸','Widget size'), options: [...HAS[kind(id)]].map(s => SIZE_NAME[s]), value: SIZE_NAME[cfg[id].size], act: `size:${id}` });
const H12 = [L('24 小时', '24-hour'), L('12 小时', '12-hour')], SUN = [L('周一开始', 'From Monday'), L('周日开始', 'From Sunday')];
const SECTION = { content: L('内容', 'Content'), look: L('外观','Style'), bg: L('背景','Backdrop'), layout: L('布局','Layout'), theme: L('全局主题','Themes') };
const choices = (act, map, k, text = '') => ({ tag: 'select', act, options: Object.values(map), value: map[k], text, drop: !!text });
const keyOf = (map, value) => Object.keys(map).find(k => map[k] === value);
const button = (text, act) => ({ tag:'button', text, act });
const toggle = (text, check, act) => ({ tag:'switch', text, check, act });
const hint = text => ({ tag:'text', text, dim:true, size:11 });
const slider = (text, act, min, max, value, step = 1) => ({ tag:'slider', text, act, min, max, value, step, right:value + '%' });
const SWATCHES = ['#FFFFFF','#F4EFE8','#FFD77A','#FF9E60','#FF8091','#D5ADFF','#83CEFF','#7AF2BF',
  '#000000','#15161C','#59432C','#BA593C','#8B3952','#413468','#253A67','#173D41'];
const CHIP = { start:L('底色','Base'), end:L('结束色','End'), accent:L('强调色','Accent'), tile:L('翻牌','Tile'), digit:L('数字','Digits') };
const SURFACE = { none:L('无背景','None'), ...BACK, host:L('材质','Material') };
const surface = c => c.material === 'tint' ? c.back : c.material === 'none' ? 'none' : 'host';
const TIME_ONLY = L('只留数字','Digits only');
function colorFields(c) {
  if (section === 'bg') {
    if (bareTime(c) || c.material !== 'tint' || c.back === 'image') return [];
    return c.back === 'gradient' ? ['start','end'] : ['start'];
  }
  const fields = clockText(c) ? ['digit'] : [];
  if (hasTiles(c)) fields.push('tile');
  if (!bareTime(c) && (!c.ramp || c.ramp === 'accent')) fields.push('accent');
  return fields;
}
function colorControls(c) {
  const fields = colorFields(c);
  if (!fields.length) return [];
  if (!fields.includes(editColor)) editColor = fields[0];
  const value = c[editColor], rows = [];
  if (fields.length > 1) rows.push(choices('colorField',Object.fromEntries(fields.map(k => [k,CHIP[k]])),editColor));
  rows.push({tag:'row',icon:'E790',text:CHIP[editColor],right:value || L('自动','Auto'),color:value || 'fg2'});
  const draw = [];
  SWATCHES.forEach((ink,i) => {
    const x = i % 8 * 40 + 5, y = Math.floor(i / 8) * 34 + 2;
    draw.push(`rect ${x-1} ${y-1} 32 30 9 track`,`rect ${x} ${y} 30 28 8 ${ink}`);
    if (ink === value) draw.push(`poly 2 ${lightSurface(ink) ? '#141518' : '#FFFFFF'} ${x+8} ${y+14} ${x+13} ${y+19} ${x+22} ${y+9}`);
  });
  rows.push({tag:'canvas',w:320,size:76,act:'swatch',draw},
    {tag:'input',act:'colorValue',text:CHIP[editColor] + L(' · 输入 #RRGGBB 后回车',' · Enter #RRGGBB')});
  if (value) rows.push(button(L('恢复自动颜色','Use automatic color'),'clearColor'));
  return rows;
}
function appearance(id) {
  const c = cfg[id], rows = [];
  if (clockText(c)) {
    if (c.face !== 'digits') rows.push({ ...choices('weight',WEIGHT,c.weight),text:L('数字粗细','Digit weight') });
    rows.push(slider(L('数字大小','Digit size'),'digitSize',60,100,c.digitSize,5));
    if (!hasTiles(c)) {
      if (c.face !== 'digits') rows.push({ ...slider(L('时分间距','Extra spacing'),'spacing',0,24,c.spacing),right:c.spacing ? '+' + c.spacing : L('默认','Default') });
      if (c.face !== 'digits' || bareTime(c)) rows.push(toggle(L('显示冒号','Show colon'),c.colon,'colon'));
    }
    if (!bareTime(c) && ['matrix','led'].includes(c.face)) rows.push(toggle(L('显示未亮笔画','Show unlit segments'),c.tracks,'tracks'));
  }
  if (!bareTime(c) && !c.ramp) rows.push(choices(`ink:${id}`, INK, c.ink, L('文字明暗','Text contrast')));
  if (c.ramp) rows.push(choices('ramp',RAMP,c.ramp,L('频谱配色','Spectrum colors')));
  rows.push(...colorControls(c));
  rows.push({tag:'gap'},button(L('恢复此组件的外观和背景','Reset style and background'),'inherit:'+id));
  return rows;
}
function backdrop(id) {
  const c = cfg[id], m = c.material, mode = surface(c);
  if (bareTime(c)) return [hint(L('「只留数字」已隐藏全部背景，之前的设置仍保留。','Digits only hides the background. Your settings are saved.')),
    button(L('关闭「只留数字」并恢复背景','Turn off Digits only'),'onlyDigits:'+id+':0')];
  const rows = [choices('back',SURFACE,mode)];
  if (mode === 'host') {
    const keys = materials.filter(k => k !== 'tint' && k !== 'none');
    rows.push(choices('material:'+id,Object.fromEntries(keys.map(k=>[k,MATERIAL[k]])),keys.includes(m) ? m : 'follow',L('材质','Material')));
    if (!independent) rows.push(hint(L('独立玻璃材质需要 API 9','Individual glass settings require API 9')));
  } else if (mode === 'image') {
    rows.push(hint(L('图片放在 plugins-data/'+ID+' 中，输入文件名后回车。','Place the image in plugins-data/'+ID+' and enter its filename.')),
      {tag:'input', act:'picture', text:c.image || L('例如 bg.jpg','Example: bg.jpg')},
      slider(L('暗色遮罩','Dark overlay'),'shade',0,100,c.shade));
  } else if (mode !== 'none') {
    rows.push(choices('tone:'+id,TONE,c.tone,L('基础配色','Palette')), ...colorControls(c));
  }
  function intensity(key, label, min=0) {
    const v = c[key] < 0 ? min - 1 : Math.max(min,c[key]);
    rows.push({ ...slider(label,key+':'+id,min-1,100,v),right:v < min ? L('默认','Default') : v+'%' });
  }
  if (mode !== 'none') {
    if (independent && mode !== 'image') intensity('alpha',L('背景不透明度','Opacity'),m === 'solid' ? 90 : 0);
    if (independent && ['follow','liquid','frost'].includes(m)) intensity('blur',L('模糊度','Blur'));
    rows.push({ ...slider(L('圆角','Corner radius'),'radius:'+id,-1,40,c.radius),right:c.radius < 0 ? L('默认','Default') : c.radius+' px' });
  }
  if (c.face === 'flip') rows.push({ ...toggle(L('显示翻牌底板','Show flip tiles'),c.tiles,'tiles'),
    sub:L('单独控制数字后面的两张牌','Control the two tiles behind the digits') });
  return rows;
}
const screenLabels = () => Object.fromEntries(displays().map((s,i) => [s.home || !i ? '' : s.id, (s.home || !i ? L('主屏','Primary') : L('屏幕 ','Screen ') + (i+1)) + ' · ' + Math.round(s.w) + '×' + Math.round(s.h)]));
function layout(id) {
  const c = cfg[id], screens = screenLabels();
  const rows = [sizeRow(id),slider(L('独立缩放','Widget scale'), 'scale',50,200,c.scale,5),
    toggle(L('锁定位置','Lock position'),c.lock,'lock'),
    { ...toggle(L('鼠标穿透','Click through'),c.pass,'pass'), sub:L('可从顶栏图标关闭穿透','Use the top bar icon to turn this off') }];
  if (Object.keys(screens).length > 1 || c.screen) {
    if (!screenFor(id)) rows.push(hint(L('原屏幕已断开，重新接入会自动恢复','Disconnected display. Reconnect to restore.')));
    rows.push(button(L('移回主屏','Move to primary'),'home'));
    for (const key of Object.keys(screens).filter(Boolean)) rows.push({tag:'row',text:screens[key],check:key===c.screen,act:'screen:'+displays().findIndex(v => v.id === key)});
  }
  rows.push(button(L('为此组件找空位','Find open space'),'relocate'),{tag:'gap'},
    undo ? button(L('撤销恢复','Undo reset'),'undo') : button(L('恢复全部组件布局','Reset all positions'),'reset'));
  return rows;
}
function themeOptions() {
  const rows = [hint(L('一键更换全部组件的配色，保留内容和位置。','Apply a palette to every widget. Content and position stay intact.'))];
  for (const [key, theme] of Object.entries(THEMES)) rows.push({tag:'row', text:TONE[key], color:theme.accent, icon:'E790', act:'preset:'+key});
  rows.push(button(L('统一为当前外观','Use current style for all'),'useAll'),
    button(L('全部跟随主程序','Reset all styles'),'inheritAll'),
    hint(L('主题通过剪贴板交换，只含外观、图片文件名和表盘设置。','Clipboard themes include styles, image filenames and clock faces only.')),
    button(L('复制主题','Copy theme'),'export'), button(L('从剪贴板导入','Paste theme'),'import'));
  if (previousTheme) rows.push(button(L('撤销主题更改','Undo theme'),'undoTheme'));
  return rows;
}
function options(id) {
  if (section === 'look') return appearance(id);
  if (section === 'bg') return backdrop(id);
  if (section === 'layout') return layout(id);
  if (section === 'theme') return themeOptions();
  const c = cfg[id], type = kind(id), v = [];
  if (type === 'clock') {
    v.push(choices('face', FACE, c.face, L('表盘', 'Face')));
    if (clockText(c)) v.push({ ...toggle(TIME_ONLY,c.onlyDigits,'onlyDigits:'+id),
      sub:L('隐藏背景、翻牌、日期和秒，关闭即可恢复','Hide backgrounds, tiles, date and seconds') });
    if (!bareTime(c) && c.face !== 'hands' && c.face !== 'digits') {
      v.push(choices('info', INFO, !zh && c.info === 'lunar' ? 'week' : c.info, L('信息', 'Details')));
    }
    if (c.face === 'flip') v.push(toggle(L('翻页动画','Flip animation'), c.animation, 'animation'));
    if (c.face !== 'hands') v.push({ tag: 'select', options: H12, value: H12[+c.h12], act: 'h12' });
    if (!bareTime(c)) v.push(toggle(L('显示秒', 'Show seconds'),c.sec,'sec'));
    v.push({ tag:'input', act:'offset', text:L('固定时差，如 +08:00、-05:00','Fixed UTC offset, e.g. +08:00') });
    if (c.offset) v.push(button('UTC' + c.offset + L(' · 恢复本地时间',' · Use local time'), 'local'));
  }
  if (type === 'cal') {
    v.push({ tag: 'select', options: SUN, value: SUN[+c.sunday], act: 'sunday' });
    v.push({ tag: 'switch', text: L('突出周末', 'Highlight weekends'), check: c.weekends, act: 'weekends' });
    if (zh) v.push({ tag: 'switch', text: '农历和节气', sub: '「大」会写在每一天下面', check: c.lunar, act: 'lunar' });
  }
  if (type === 'weather') {
    const job = weather(c);
    if (c.size === 'm') v.push(choices('hours', HOURS, c.hours));
    v.push(toggle(L('显示更新时间','Show update time'), c.updated, 'updated'));
    v.push({ tag:'row', text:city(c) || L('城市','City'), sub:wxStatus(job), icon:'E707', right:L('默认城市','Default city'), open:`:settings:${ID}` },
      { tag:'input', text:L('仅此组件的城市，回车后联网','Override city · Enter to go online'), act:'city' });
    if (c.city) v.push(button(L('改用默认城市','Use default city'),'defaultCity'));
    if (city(c)) v.push(button(L('现在更新','Update now'),'fetch:'+id));
  }
  if (type === 'days') {
    const { events, pin } = c;
    v.push({ tag: 'switch', text: L('显示目标日期', 'Show target dates'), check: c.date, act: 'date' });
    v.push({ tag: 'input', text: L('添加：生日 05-20，按回车', 'Add: Birthday 05-20, then Enter'), act: 'add' });
    events.forEach((e, i) => {
      const n = when(e, today()), left = n - today();
      v.push({ tag: 'row', text: e.n, sub: `${dateOf(n)}${e.moon ? L(' · 农历', ' · lunar') : ''}${e.y == null ? L(' · 每年', ' · yearly') : ''}`, right: left > 0 ? L(`还有 ${left} 天`, `in ${left} d`) : left < 0 ? L(`过去 ${-left} 天`, `${-left} d ago`) : L('今天', 'Today'), check: i === pin, act: `pin:${i}` });
    });
    if (events[pin]) v.push({ tag: 'button', text: L(`删除「${events[pin].n}」`, `Delete "${events[pin].n}"`), act: 'del' });
    v.push({ tag: 'text', size: 11, dim: true, text: L('不写年份就是每年，农历写成「农历8-15」。勾上的排在最前', 'No year means every year. The checked one comes first') });
    v.push({ tag: 'switch', text: L('用节日补空位', 'Fill with holidays'), check: c.fest, act: 'fest' });
  }
  if (type === 'music') {
    v.push(toggle(L('显示装饰封面','Show artwork'), c.cover,'cover'),
      toggle(L('频谱律动','Audio spectrum'),c.spectrum,'spectrum'));
    if (c.spectrum && !permitted('spectrum')) v.push(hint(L('需要频谱权限','Spectrum permission required')));
  }
  if (type === 'spectrum') {
    v.push(choices('mode',MODES,c.mode),
      { ...choices('density',DENSITY,c.density), text:L('显示密度','Display density') },
      slider(L('灵敏度','Sensitivity'),'gain',20,300,c.gain,5),
      hint(permitted('spectrum') ? L('跟随系统声音，静音时回落。高密度由五段频谱插值。','System audio, interpolated from five bands.') : L('请在插件设置中允许频谱权限','Enable spectrum access in plugin settings')));
  }
  if (type === 'agenda') {
    v.push(toggle(L('包含明天','Include tomorrow'), c.tomorrow,'tomorrow'),
      toggle(L('显示已结束日程','Include past events'), c.past,'past'),
      hint(L('只读主程序已同步的日历，点击组件打开日历。','Read-only synced calendars. Click to open.')),
      button(L('重新读取','Refresh'),'agendaRefresh'));
  }
  return v;
}
function panel() {
  const type = kind(tab), group = instances(type), c = cfg[tab], on = IDS.filter(id => cfg[id].on).length;
  const nav = [];
  if (group.length > 1) nav.push(button(L('上一个','Previous'),'before'),button(L('下一个','Next'),'after'));
  if (IDS.length < MAX) nav.push(button(L('添加'+NAME[type],'Add '+TAB[type]),'new'));
  if (tab !== type) nav.push(button(pendingRemove === tab ? L('确认移除','Confirm') : L('移除','Remove'), 'remove'));
  desk.panel([
    {tag:'title',text:L('桌面小组件','Desktop widgets'),right:L(`已显示 ${on} 个`,`${on} visible`)},
    choices('tab',TAB,type,zh ? '' : 'Widget'),
    { ...toggle(label(tab),c.on,'on:'+tab), icon:ICON[type], sub:group.length > 1 ? `${group.indexOf(tab)+1} / ${group.length}` : '' },
    ...nav,
    {tag:'gap'}, choices('section',SECTION,section),
    ...(oops ? [{tag:'text',text:oops,size:12,color:'#E58F36'}] : []),
    ...options(tab),
    ...(section === 'content' ? [{tag:'gap'},{tag:'button',text:L('插件设置','Plugin settings'),open:`:settings:${ID}`}] : []),
  ]);
}
function menu(id) {
  if (!id) return desk.menu([{ text:L('管理小组件','Manage widgets'), icon:'ECA5', open:`:plugin:${ID}` }]);
  const type = kind(id), c = cfg[id], v = [];
  if (clockText(c)) v.push({text:bareTime(c) ? L('恢复完整表盘','Restore clock') : TIME_ONLY,icon:'E823',act:`onlyDigits:${id}:${c.onlyDigits?0:1}`});
  v.push({text:L('管理小组件','Manage widgets'),icon:'ECA5',act:'manage:'+id},
    {text:L('调整外观','Style'), act:'style:'+id,icon:'E790'},
    {text:L('更换背景','Background'), act:'background:'+id,icon:'EB9F'},
    {text:L('尺寸与布局','Size and layout'), act:'layout:'+id,icon:'E740'}, {sep:true});
  if (type === 'weather' && city(c)) v.push({text:L('现在更新','Refresh'),icon:'E72C',act:'fetch:'+id});
  v.push({text:c.lock ? L('解锁位置','Unlock') : L('锁定位置','Lock'), act:'toggleLock:'+id},
    {text:L('收起','Hide ') + label(id),icon:'ED1A',act:'on:'+id+':0'});
  desk.menu(v);
}
function open(id, view = 'content') {
  tab = id; section = view; oops = pendingRemove = editColor = '';
  panel(); desk.open(`:plugin:${ID}`);
}

function addWidget(type) {
  if (IDS.length >= MAX) return;
  let i = 2;
  while (cfg[type + i]) i++;
  tab = type + i;
  IDS.push(tab);
  cfg[tab] = settings(type, { ...FRESH[type], ...appearanceOf(cfg[type]), on:true });
  if (type === 'clock') Object.assign(cfg[tab], { face:'flip', size:'m' });
  section = 'content';
  undo = null;
  relay(tab);
}
function removeWidget(id) {
  if (id === kind(id)) return;
  if (pendingRemove !== id) { pendingRemove = id; return; }
  cfg[id].on = false;
  show(id);
  IDS.splice(IDS.indexOf(id),1);
  for (const map of [cfg,pos,box,zones,months,faces,folding,slide,sent]) delete map[id];
  pendingRemove = ''; tab = kind(id); undo = null;
  relay();
}
function moveScreen(id, target) {
  cfg[id].screen = target;
  delete pos[id]; delete slide[id]; undo = null;
  relay(id);
}
// 超大透明是一组快捷设置。离开时恢复原值，保留用户在该表盘下手动改过的项目。
function switchPreset(c, face) {
  if (face === 'big') {
    c.beforeBig = clockFields(c);
    Object.assign(c, BIG_PRESET);
    return true;
  }
  if (c.face !== 'big' || !c.beforeBig) return false;
  for (const [key,v] of Object.entries(BIG_PRESET)) if (c[key] === v) c[key] = c.beforeBig[key];
  delete c.beforeBig;
  return true;
}
function changeFace(id, face) {
  const c = cfg[id];
  if (!Object.hasOwn(FACE, face) || kind(id) !== 'clock' || c.face === face) return;
  delete folding[id]; delete faces[id];
  const resize = switchPreset(c,face);
  c.face = face;
  if (resize) relay(id);
  else { save(); show(id); plan(); }
}
function edit(id, patch) {
  Object.assign(cfg[id],patch);
  subscriptions(); save(); show(id); plan();
}
const toggles = { h12:'clock', sec:'clock', animation:'clock', tiles:'clock', colon:'clock', tracks:'clock', weekends:'cal', lunar:'cal', fest:'days', date:'days', updated:'weather', cover:'music', spectrum:'music', tomorrow:'agenda', past:'agenda' };
desk.on('act', ({act, text:raw}) => {
  const t = String(raw ?? ''), [a,b,d] = String(act).split(':');
  const type = kind(tab), c = cfg[tab], target = k => type === k ? tab : k;
  const set = patch => edit(tab,patch);
  oops = '';
  if (a !== 'remove') pendingRemove = '';
  if (['tab','section','before','after','new','remove','back','face'].includes(a)) editColor = '';
  if (a === 'tab') tab = keyOf(TAB,t) ?? tab;
  if (a === 'section') section = keyOf(SECTION,t) ?? section;
  if (a === 'manage' && IDS.includes(b)) return open(b);
  if (a === 'background' && IDS.includes(b)) return open(b,'bg');
  if (a === 'style' && IDS.includes(b)) return open(b,'look');
  if (a === 'layout' && IDS.includes(b)) return open(b,'layout');
  if (a === 'onlyDigits' && IDS.includes(b) && clockText(cfg[b])) edit(b,{onlyDigits:(d ?? t) === '1'});
  if (type === 'clock' && (a === 'digitSize' || a === 'spacing') && t) {
    set({[a]:a === 'spacing' ? int(+t,0,24,c.spacing) : int(+t,60,100,c.digitSize)});
  }
  if (a === 'new') addWidget(type);
  if (a === 'remove') removeWidget(tab);
  if (a === 'before' || a === 'after') {
    const group = instances(type);
    tab = group[(group.indexOf(tab) + (a === 'before' ? -1 : 1) + group.length) % group.length];
  }
  if (a === 'on' && IDS.includes(b)) {
    cfg[b].on = (d ?? t) === '1';
    if (cfg[b].on) tab = b;
    relay(b);
  }
  if (a === 'size' && IDS.includes(b)) {
    const keys = [...HAS[kind(b)]], s = d ?? keys.find(k => SIZE_NAME[k] === t);
    if (keys.includes(s)) { cfg[b].size = s; relay(b); }
  }
  if (a === 'scale' && t && Number.isInteger(+t)) {
    c.scale = clamp(+t,50,200); relay(tab);
  }
  if (a === 'toggleLock' && IDS.includes(b)) edit(b,{lock:!cfg[b].lock});
  if (a === 'lock' || a === 'pass') { set({[a]:t==='1'}); topIcon(); }
  if (a === 'home') moveScreen(tab,'');
  if (a === 'screen' && displays()[+b]?.id) moveScreen(tab,displays()[+b].id);
  if (a === 'relocate') moveScreen(tab,c.screen);
  if (IDS.includes(b) && ['material','ink','tone'].includes(a)) {
    const k = keyOf(({ material:MATERIAL, ink:INK, tone:TONE })[a], t);
    if (k) edit(b, a === 'tone' ? { tone:k, start:'', end:'' } : { [a]:k });
  }
  if (['alpha','blur','radius'].includes(a) && IDS.includes(b) && t && Number.isInteger(+t)) {
    const min = a === 'alpha' && cfg[b].material === 'solid' ? 90 : 0;
    edit(b,{[a]: +t < min ? -1 : clamp(+t,0,a === 'radius' ? 40 : 100)});
  }
  if (a === 'accent' && IDS.includes(b)) {
    if (hex(t.trim())) edit(b, {accent:hex(t.trim())});
    else oops = L('请输入六位色值，如 #FF9052','Use a hex color like #FF9052');
  }
  if (a === 'clearAccent' && IDS.includes(b)) edit(b,{accent:''});
  if (a === 'inherit' && IDS.includes(b)) {
    const patch = {...LOOK}, k = kind(b);
    for (const key of (k === 'clock' ? ['digitSize','spacing','weight','colon','tracks','tiles','onlyDigits'] : k === 'spectrum' ? ['ramp'] : [])) patch[key] = FRESH[k][key];
    edit(b,patch);
  }
  if (a === 'bare') set({material:'none'});
  if (a === 'back' && !bareTime(c)) {
    const mode = keyOf(SURFACE,t);
    if (mode === 'none') set({material:'none'});
    else if (mode === 'host' && surface(c) !== 'host') set({material:'follow'});
    else if (Object.hasOwn(BACK,mode)) set({ material:'tint',back:mode });
  }
  if (a === 'colorField') editColor = keyOf(CHIP,t) ?? editColor;
  if (a === 'colorValue' || a === 'swatch') {
    const [x,y] = t.split(',').map(Number);
    const ink = a === 'swatch' ? SWATCHES[Math.floor(x / 40) + 8 * Math.floor(y / 34)] : hex(t.trim());
    if (ink && colorFields(c).includes(editColor)) set({[editColor]:ink});
    else oops = L('请输入 #RRGGBB 格式的颜色','Enter a #RRGGBB color');
  }
  if (a === 'clearColor' && colorFields(c).includes(editColor)) set({[editColor]:''});
  if (a === 'picture') {
    if (picture(t.trim())) set({material:'tint',back:'image',image:t.trim()});
    else oops = L('图片名不能包含路径或空格，例如 bg.jpg','Use a filename such as bg.jpg, without spaces');
  }
  if (a === 'shade' && t && percent(+t) >= 0 && surface(c) === 'image') set({shade:+t});
  if (a === 'preset' && Object.hasOwn(TONE,b)) applyTheme(Object.fromEntries(TYPES.map(k => [k,{...LOOK,material:'tint',tone:b}])));
  if (a === 'useAll' || a === 'inheritAll') applyTheme(Object.fromEntries(TYPES.map(k => [k,a === 'useAll' ? appearanceOf(c) : LOOK])));
  if (a === 'undoTheme' && previousTheme) { applyTheme(previousTheme); previousTheme = null; }
  if (a === 'export' || a === 'import') return transfer(a === 'export');
  if (a === 'face') changeFace(IDS.includes(d) ? d : target('clock'), b ?? keyOf(FACE,t));
  if (a === 'weight' || a === 'info' || a === 'hours') {
    const key = keyOf(a === 'hours' ? HOURS : a === 'info' ? INFO : WEIGHT,t);
    if (key) edit(target(a === 'hours' ? 'weather' : 'clock'),{[a]:key});
  }
  if (a === 'offset' && type === 'clock') {
    const offset = t.trim().replace(/^UTC/i,'');
    if (offsetOK(offset)) set({offset});
    else oops = L('请输入 +08:00 或 -05:00 等固定时差','Enter a UTC offset like +08:00');
  }
  if (a === 'local' && type === 'clock') set({offset:''});
  if (Object.hasOwn(toggles,a)) edit(target(toggles[a]),{[a]:a === 'h12' ? t === H12[1] : t === '1'});
  if (a === 'sunday') edit(target('cal'),{sunday:t === SUN[1]});
  if (type === 'spectrum') {
    if (a === 'gain') set({gain:int(+t,20,300,c.gain)});
    if (['mode','ramp','density'].includes(a)) {
      const val = keyOf(({mode:MODES,ramp:RAMP,density:DENSITY})[a],t);
      if (val) set({[a]:val});
    }
  }
  if (a === 'agendaRefresh') readAgenda();
  if (a === 'fetch') refresh(IDS.includes(b) && kind(b) === 'weather' ? b : target('weather'));
  if ((a === 'city' || a === 'defaultCity') && type === 'weather') set({ city:a === 'city' ? cleanCity(t) : '' });
  if (type === 'days') {
    if (a === 'add') {
      const e = parseDay(t);
      oops = e ? (c.events.length >= 20 ? L('最多 20 个','Up to 20 dates') : '') : L('没看懂日期，写成「生日 05-20」或「考试 2027-06-07」','Use Birthday 05-20 or Exam 2027-06-07');
      if (e && !oops) set({events:[...c.events,e]});
    }
    if (a === 'pin' && c.events[+b]) set({pin:c.pin === +b ? -1 : +b});
    if (a === 'del' && c.events[c.pin]) set({events:c.events.filter((_,i) => i !== c.pin),pin:-1});
  }
  if (a === 'reset') {
    undo = JSON.stringify(pos);
    for (const id of IDS) if (!cfg[id].lock) delete pos[id];
    relay();
  }
  if (a === 'undo' && undo) {
    for (const id of IDS) delete pos[id];
    Object.assign(pos,JSON.parse(undo)); undo = null; relay();
  }
  panel();
});
desk.on('hide', () => {
  if (undo || oops || pendingRemove) { undo = null; oops = pendingRemove = ''; panel(); }
});

// ---------- 鼠标 ----------
let grab = null;
function click(id, act) {
  const type = kind(id);
  if (type === 'music' && act) return desk.open(':'+act);
  if (type === 'cal' && act) {
    const turn = (months[id]?.turn || 0) + (act === 'next' ? 1 : -1);
    months[id] = { turn:act === 'today' ? 0 : clamp(turn,-600,600), until:Date.now() + 180000 };
    show(id); return plan();
  }
  if (type === 'cal' || type === 'agenda') desk.open(':calendar');
  if (type === 'days') open(id);
  if (type === 'weather') {
    if (city(cfg[id]) && weather(cfg[id]).err !== 'city') refresh(id);
    else open(id);
  }
}
desk.on('layer', e => {
  const id = e.name, b = box[id], c = cfg[id];
  if (!b || !visible(id) || c.pass) return;
  if (e.type === 'enter' || (e.type === 'down' && e.button === 1)) menu(id);
  if (e.type === 'leave') menu();
  if (e.type === 'place') {
    delete slide[id];
    if (!c.lock) { [b.x,b.y] = [e.x,e.y]; inside(b,screenFor(id)); keep(id); save(); }
    else desk.layer(id,{ x:e.x, y:e.y });
    return desk.layer(id,xy(id));
  }
  if (e.button !== 0) return;
  if (e.type === 'down') {
    delete slide[id];
    const x = (e.x - b.x) / scaleOf(id), y = (e.y - b.y) / scaleOf(id);
    const z = zones[id]?.find(v => x >= v.x && x < v.x + v.w && y >= v.y && y < v.y + v.h);
    grab = { id, x, y, x0:e.x, y0:e.y, moved:false, act:z?.act };
    if (z) { press = { id,act:z.act }; show(id); }
  }
  if (e.type === 'move' && grab?.id === id) {
    const over = e.over && displays().find(s => s.id === e.over.screen);
    if (!grab.moved && (!over || over === screenFor(id)) && Math.hypot(e.x - grab.x0,e.y - grab.y0) < 5) return;
    grab.moved = true;
    if (press) { press = null; show(id); }
    if (c.lock) return;
    const point = over ? e.over : e;
    const hop = over && over !== screenFor(id);
    if (hop) {
      c.screen = over.home ? '' : over.id;
      b.screen = c.screen;
      [b.w,b.h] = dims(id);
    }
    b.x = point.x - grab.x * scaleOf(id); b.y = point.y - grab.y * scaleOf(id);
    inside(b,screenFor(id));
    if (hop) show(id);
    desk.layer(id,xy(id));
  }
  if (e.type === 'up' && grab?.id === id) {
    const g = grab; grab = null;
    if (press) { press = null; show(id); }
    if (g.moved && !c.lock) { undo = null; keep(id); save(); subscriptions(); plan(); }
    else if (!g.moved) click(id,g.act);
  }
});

// ---------- 其他事件 ----------
function topIcon() {
  const reachable = IDS.some(id => cfg[id].on && !cfg[id].pass && (!scr || screenFor(id)));
  desk.bar(desk.settings.icon === '0' && reachable ? null : {icon:'ECA5'});
}
desk.on('space', v => {
  const was = scr;
  scr = v;
  const layoutKey = JSON.stringify(displays().map(s => [s.id || '',s.w,s.h,s.scale,s.full]));
  if (laid !== layoutKey) {
    laid = layoutKey;
    if (grab && !visible(grab.id)) grab = press = null;
    if (!IDS.some(visible)) {
      clearTimeout(timer); clearTimeout(slideTimer); clearTimeout(flipTimer);
      timer = slideTimer = flipTimer = 0;
      for (const id of IDS) { delete slide[id]; delete folding[id]; delete faces[id]; }
      subscriptions(); topIcon(); panel(); return;
    }
    if (zoom !== zoomSet()) rezoom();
    if (!seenDay) seenDay = today();
    relay(); panel();
    if (was) tick();
  } else if (was?.saver !== v.saver || was?.idle !== v.idle) {
    subscriptions(); instances('music').forEach(show); instances('spectrum').forEach(show); tick(true);
  }
});
desk.on('set', () => {
  topIcon();
  if (scr && zoom !== zoomSet()) { rezoom(); relay(); }
  instances('weather').forEach(show); panel(); plan();
});
desk.on('media', v => {
  song = { title:String(v.title ?? '').trim(), artist:String(v.artist ?? '').trim(), playing:!!v.playing };
  subscriptions();
  instances('music').forEach(show);
});
desk.on('system.resume', () => {
  if (!scr) return;
  if (stopCalendar) readAgenda();
  tick(true);
});
desk.on('unload', () => {
  clearTimeout(timer); clearTimeout(flipTimer); clearTimeout(slideTimer);
  stopCalendar?.(); stopMeter?.();
});
topIcon();
menu();
panel();
