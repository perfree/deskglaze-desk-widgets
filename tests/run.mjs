// 用假的 desk 和假时钟驱动 main.js：node tests/run.mjs [随机种子个数]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = fs.readFileSync(path.resolve(import.meta.dirname, '../main.js'), 'utf8');
const IDS = ['clock', 'days', 'cal', 'weather', 'music'];
const layerId = id => /^(clock|days|cal|weather|music|agenda|spectrum)([2-9]|1[0-6])?$/.test(id);
const flush = () => new Promise(r => setImmediate(r));
const clone = v => JSON.parse(JSON.stringify(v));
const INKS = 'fg|fg2|accent|track|#[0-9A-F]{6}([0-9A-F]{2})?', NUM = '-?\\d+(\\.\\d+)?';
const nums = n => `( ${NUM}){${n}}`;
const CLOCK_OP = new RegExp(`^(ring${nums(4)} (0(\\.\\d+)?|1(\\.0+)?) (${INKS})|poly ${NUM} (${INKS})( ${NUM} ${NUM}){2,200})$`);
const OP = new RegExp(`^(rect${nums(5)} (${INKS})|line${nums(5)} (${INKS})|circle${nums(3)} (${INKS})|icon${nums(3)} [0-9A-F]{4} (${INKS})|text${nums(5)} [lcr] (${INKS}) \\S[^;]*|sprite${nums(4)} \\d+ \\d+ \\d+ (sky|covers)\\.png)$`);

/** 一个装着插件的假主程序 */
function host({ api = 11, permissions = ['calendar','spectrum','clipboard'], stored = {}, settings = {}, lang = 'zh', at = new Date(2026, 11, 28, 9, 41, 7).getTime(), net = 'ok' } = {}) {
  const h = { now: at, net, layers: new Map(), timers: new Map(), stored: clone(stored), opened: [], fetches: [], draws: {}, moves: 0, panel: null, menu: null, bar: null, on: {}, logs: [], most: 0 };
  Object.assign(h,{ clip:'', schedule:[], reads:[], meter:new Set() });
  let seq = 0;
  class Clock extends Date { constructor(...a) { a.length ? super(...a) : super(h.now); } static now() { return h.now; } }
  const wait = (fn, ms, again) => { h.timers.set(++seq, { fn, at: h.now + Math.max(again ? 100 : 4, Number(ms) || 0), again: again && ms }); h.most = Math.max(h.most, h.timers.size); return seq; };
  const desk = {
    permissions,
    media: { onSpectrum(fn) { h.meter.add(fn); return () => h.meter.delete(fn); } },
    calendar: { async events(from,to) { h.reads.push([from,to]); return h.schedule; } },
    clipboard: { readText:async () => h.clip, writeText:async value => { h.clip = value; return true; } },
    lang, dark: true, api, settings: { city: '', unit: 'C', zoom: '100', icon: '1', ...settings },
    bar: v => { h.bar = v; }, menu: v => { assert(Array.isArray(v) && v.length <= 30); h.menu = clone(v); },
    panel: v => { for (const row of v) if (row.tag === 'select') assert(row.options.includes(row.value) && row.options.length <= 8, JSON.stringify(row)); assert(Array.isArray(v) && v.length < 200); const s = JSON.stringify(v); assert(!/NaN|undefined|null|Infinity/.test(s), s); h.panel = JSON.parse(s); },
    open: v => h.opened.push(v),
    on: (k, f) => { (h.on[k] ??= []).push(f); return () => { h.on[k] = h.on[k].filter(g => g !== f); }; },
    storage: { remove:k => delete h.stored[k], get: (k, d) => (k in h.stored ? clone(h.stored[k]) : d), set: (k, v) => { const s = JSON.stringify(v); assert(!/NaN|Infinity/.test(s)); h.stored[k] = JSON.parse(s); } },
    layer(id, v) {
      if (v === null) return void h.layers.delete(id);
      for (const k of ['x', 'y', 'w', 'h', 'glass']) if (k in v && !(k === 'glass' && v[k] === null)) assert(Number.isFinite(v[k]), `${id}.${k}=${v[k]}`);
      if (v.draw) { assert(v.draw.length <= 500); for (const o of v.draw) assert(OP.test(o) || (id.startsWith('clock') && CLOCK_OP.test(o)) || /^img [\d. ]+ [\w.-]+$/.test(o), `${id}: ${o}`); h.draws[id] = (h.draws[id] ?? 0) + 1; } else h.moves++;
      h.layers.set(id, { ...h.layers.get(id), ...v });
      assert(h.layers.size <= 16);
    },
  };
  const fetch = async url => {
    h.fetches.push({ url, at: h.now });
    if (h.net === 'off') throw new Error('offline');
    if (h.net === 'bad') return { ok: true, status: 200, json: async () => ({ current: {} }) };
    if (h.net === '500') return { ok: false, status: 500, json: async () => ({}) };
    if (url.includes('geocoding')) return { ok: true, status: 200, json: async () => (h.net === 'none' ? {} : { results: [{ name: '杭州', latitude: 30.29, longitude: 120.16 }] }) };
    const t0 = Math.floor(h.now / 3600e3) * 3600, time = Array.from({ length: 72 }, (_, i) => t0 + (i - 5) * 3600);
    return { ok: true, status: 200, json: async () => ({ utc_offset_seconds: 28800, current: { temperature_2m: 7.4, weather_code: 61, is_day: 1 }, hourly: { time, temperature_2m: time.map((_, i) => i % 9), weather_code: time.map((_, i) => [0, 2, 3, 45, 51, 63, 65, 71, 75, 95, 1234][i % 11]), is_day: time.map((_, i) => i % 2) }, daily: { temperature_2m_max: [11], temperature_2m_min: [-1.2] } }) };
  };
  vm.runInNewContext(src, { desk, fetch, Date: Clock, console: { log() {}, warn: (...a) => h.logs.push(a.join(' ')), error: (...a) => { throw new Error(a.join(' ')); } }, setTimeout: (f, ms) => wait(f, ms), setInterval: (f, ms) => wait(f, ms, true), clearTimeout: id => h.timers.delete(id), clearInterval: id => h.timers.delete(id) });
  h.send = (k, v = {}) => { for (const f of h.on[k] ?? []) f(clone(v)); };
  h.act = (act, text = '') => h.send('act', { act, text });
  h.set = v => { Object.assign(desk.settings, v); h.send('set', v); };
  h.space = (v = {}) => h.send('space', h.last = { w: 1920, h: 1080, scale: 1, full: false, saver: false, idle: false, bar: { x: 0, y: 6, w: 1920, h: 32, low: false, items: [] }, dock: { x: 600, y: 1000, w: 720, h: 72, pos: 0 }, ...v });
  h.run = async ms => {
    const end = h.now + ms;
    for (let n = 0; ; n++) {
      assert(n < 200000, '定时器停不下来');
      const [id, t] = [...h.timers].reduce((a, b) => (!a || b[1].at < a[1].at ? b : a), null) ?? [];
      if (!t || t.at > end) break;
      h.now = Math.max(h.now, t.at);
      t.again ? (t.at += t.again) : h.timers.delete(id);
      t.fn();
      await flush();
    }
    h.now = end;
    await flush();
  };
  h.mouse = (name, type, x, y, button = 0) => h.send('layer', { name, type, x, y, button });
  h.drag = (name, dx, dy, steps = 6) => {
    const l = h.layers.get(name), x = l.x + l.w / 2, y = l.y + 8;
    h.mouse(name, 'down', x, y);
    for (let i = 1; i <= steps; i++) h.mouse(name, 'move', x + (dx * i) / steps, y + (dy * i) / steps);
    h.mouse(name, 'up', x + dx, y + dy);
  };
  h.check = () => {
    assert(h.timers.size <= 3, `定时器 ${h.timers.size} 个`);
    for (const [id, l] of h.layers) { assert(layerId(id)); assert(l.level === 'desktop' && (l.glass === null || l.glass >= 0) && l.w > 0 && l.h > 0); }
  };
  return h;
}
const boxes = h => [...h.layers.values()];
const clash = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
const apart = h => { const v = boxes(h); for (let i = 0; i < v.length; i++) for (let j = 0; j < i; j++) assert(!clash(v[i], v[j]), '重叠'); };
const at = (h, id) => { const l = h.layers.get(id); return [Math.round(l.x), Math.round(l.y)]; };
const texts = (h, id) => h.layers.get(id).draw.filter(o => o.startsWith('text')).map(o => o.split(' ').slice(8).join(' '));
const tests = {
  async 频谱可单独展示且共用订阅() {
    const h = host(); h.space(); h.act('on:music','0');
    assert.equal(h.meter.size,0);
    h.act('on:spectrum','1'); assert.equal(h.meter.size,1);
    const value = amplitudes => [...h.meter].forEach(fn => fn(amplitudes));
    h.act('size:spectrum:w'); h.act('bare'); h.act('density','49');
    const get = () => h.layers.get('spectrum');
    assert.equal(get().w,520); assert.equal(get().glass,null);
    for (const mode of ['音柱','镜像','波形','环形']) {
      h.act('mode',mode); value([0,0,0,0,0]); const empty = get().draw.join(';');
      value([0.1,0.7,0.5,0.95,0.55]); assert.notEqual(empty,get().draw.join(';'));
      h.act('gain','80'); h.act('ramp','落日'); assert(get().draw.some(s => s.includes('#FFCA72')));
    }
    h.act('on:music','1'); h.act('spectrum','1'); h.send('media',{playing:true,title:'Test'});
    assert.equal(h.meter.size,1);
    const prev = h.draws.music;
    value([0.9,0.8,0.4,0.2,0.1]); assert(h.draws.music>prev);
    for (const off of [{idle:true},{saver:true},{full:true}]) {
      h.space(off); assert.equal(h.meter.size,0); h.space(); assert.equal(h.meter.size,1);
    }
    h.act('on:spectrum','0'); assert.equal(h.meter.size,1);
    h.send('media',{playing:false}); assert.equal(h.meter.size,0);
    const g = host({permissions:[]}); g.space(); g.act('on:spectrum','1');
    assert.equal(g.meter.size,0); assert(texts(g,'spectrum').some(t => t.includes('权限')));
  },
  async 多实例独立与迁移() {
    const h = host({ stored:{state:{cfg:{clock:{face:'digits'}},events:[{n:'旧事件',m:4,d:8}],pin:0}} });
    h.space(); assert(texts(h,'days').includes('旧事件'));
    h.act('new'); h.act('face','霓虹'); h.act('offset','+09:30'); h.act('scale','120');
    h.act('tab','倒数日'); h.act('new'); h.act('add','考试 03-12'); h.act('pin:0');
    assert(texts(h,'days2').includes('考试')); assert(texts(h,'days').includes('旧事件'));
    h.act('tab','天气'); h.act('city','杭州'); h.act('new'); h.act('city','成都'); await h.run(200);
    assert.equal(h.fetches.length,4); assert(h.fetches.some(r => r.url.includes(encodeURIComponent('成都'))));
    h.act('new'); h.act('city','成都'); await h.run(200); assert.equal(h.fetches.length,4);
    const g = host({stored:h.stored}); g.space(); await g.run(50);
    assert.equal(g.stored.state.cfg.clock.face,'digits');
    assert.equal(g.stored.state.cfg.clock2.face,'neon');
    assert.equal(g.stored.state.cfg.clock2.offset,'+09:30');
    assert.equal(g.stored.state.cfg.clock2.scale,120);
    assert.equal(g.stored.state.cfg.weather2.city,'成都');
    assert.equal(g.fetches.length,0); assert(texts(g,'days2').includes('考试'));
    g.act('after'); g.act('remove'); assert(g.layers.has('clock2'));
    g.act('remove'); assert(!g.layers.has('clock2')); assert(g.layers.has('clock'));
    for(let i=0;i<22;i++) g.act('new');
    assert.equal(Object.keys(g.stored.state.cfg).length,16); g.check();
  },
  async 日程按需读取() {
    const h = host(); h.space(); assert.equal(h.reads.length,0);
    h.schedule = [{title:'过去',start:h.now-10000,end:h.now-5000},{title:'晨会',start:h.now-2000,end:h.now+50000},
      {title:'明天全天',allDay:true,start:h.now+86400000,end:h.now+100000000}];
    h.act('on:agenda','1'); await h.run(20);
    const names = () => texts(h,'agenda');
    assert(names().includes('晨会') && names().includes('明天全天') && !names().includes('过去'));
    h.act('tomorrow','0'); h.act('past','1');
    assert(names().includes('过去') && !names().includes('明天全天'));
    h.schedule=[]; h.send('calendar.changed'); await h.run(20); assert(names().includes('暂无日程'));
    h.act('on:agenda','0'); h.send('calendar.changed'); assert.equal(h.reads.length,2);
    const g=host({permissions:[]});g.space();g.act('on:agenda','1');assert.equal(g.reads.length,0);
  },
  async 跨屏与穿透() {
    const screens = [{id:'primary',home:true,w:1920,h:1080,scale:1},{id:'second',home:false,w:1280,h:720,scale:1.5}];
    const h=host(); h.space({screens});
    h.act('lock','1'); const start=at(h,'clock'); h.drag('clock',-150,200); assert.deepEqual(at(h,'clock'),start);
    h.act('lock','0'); h.act('scale','125'); await h.run(500);
    const l=h.layers.get('clock'); h.mouse('clock','down',l.x+10,l.y+10);
    h.send('layer',{name:'clock',type:'move',button:0,x:1950,y:160,over:{screen:'second',x:55,y:160}});
    h.mouse('clock','up',55,160); assert.equal(h.layers.get('clock').screen,'second');
    assert.deepEqual(at(h,'clock'),[45,150]);
    h.act('pass','1'); assert.equal(h.layers.get('clock').hit,false);
    const g=host({stored:h.stored});g.space({screens});assert.deepEqual(at(g,'clock'),[45,150]);
    g.space({screens:[screens[0]]});assert(!g.layers.has('clock'));
    g.space({screens}); assert.equal(g.layers.get('clock').screen,'second');
    g.act('home'); assert.equal(g.layers.get('clock').screen,null);
    g.act('pass','0'); assert.equal(g.layers.get('clock').hit,true);
  },
  async 只留数字与翻页过渡() {
    const h=host({at:new Date(2026,11,31,23,59,59,950).getTime()}); h.space();
    h.act('sec','1'); h.act('h12','12 小时'); h.act('section','背景');
    h.act('back','图片'); h.act('picture','skyline.jpg');
    const saved=clone(h.stored.state.cfg.clock);
    h.mouse('clock','down',20,20,1);
    const item=h.menu.find(row=>row.text==='只留数字');
    assert(item); h.act(item.act);
    const clean = layer => {
      assert.equal(layer.glass,null);
      assert(layer.draw.length && layer.draw.every(op=>/^(poly|circle) /.test(op)),JSON.stringify(layer.draw.slice(0,2)));
    };
    clean(h.layers.get('clock'));
    assert.deepEqual(h.stored.state.cfg.clock,{...saved,onlyDigits:true});
    const n=h.draws.clock;
    for (let i=0;i<14;i++) { await h.run(36); clean(h.layers.get('clock')); }
    assert(h.draws.clock>n+5);
    const after=h.draws.clock;await h.run(3200);assert.equal(h.draws.clock,after);
    const g=host({stored:h.stored});g.space();clean(g.layers.get('clock'));
    assert(!g.panel.some(row=>['sec','info'].includes(row.act)));
    g.mouse('clock','down',20,20,1); g.act(g.menu.find(row=>row.text==='恢复完整表盘').act);
    assert.deepEqual(g.stored.state.cfg.clock,saved);
    assert(g.layers.get('clock').draw.some(op=>op.endsWith('skyline.jpg')));
    assert(texts(g,'clock').includes('上午'));
  },
  async 无底板数字样式() {
    const h=host(); h.space(); h.act('h12','12 小时'); h.act('sec','1');
    h.act('onlyDigits:clock','1');h.act('section','外观');h.act('colorValue','#73FDE0');
    for (const face of ['经典数字','翻页','点阵','极简','霓虹','数码管','超大透明']) {
      h.act('face',face);
      for (const size of ['s','m']) {
        h.act('size:clock:'+size);
        h.act('spacing','24');h.act('digitSize','85');h.act('weight','粗');
        h.act('colon','1');
        const layer=()=>h.layers.get('clock'), ops=layer().draw;
        assert.equal(layer().glass,null);
        assert(ops.some(o=>o.includes('#73FDE0')));
        assert(!ops.some(o=>/^(img|ring) |track/.test(o)));
        h.act('colon','0');
        if(face==='经典数字') {
          assert(ops.every(o=>o.endsWith('9:41')));
          assert(layer().draw.every(o=>o.endsWith('941')));
        } else {
          assert.equal(layer().draw.length,ops.length-2);
          assert.equal(texts(h,'clock').length,0);
        }
        if (face==='点阵') assert(ops.length<140);
        if (face==='数码管') assert(ops.length<30);
      }
    }
    h.act('face','指针'); assert(h.layers.get('clock').draw.some(o=>o.startsWith('rect ')));
    h.act('face','翻页');h.act('export');await flush();
    const g=host();g.space();g.clip=h.clip;g.act('import');await flush();
    assert.deepEqual(clone(g.layers.get('clock').draw),clone(h.layers.get('clock').draw));
    g.act('new'); g.act('onlyDigits:clock2','1'); g.act('onlyDigits:clock','0');
    assert(g.stored.state.cfg.clock2.onlyDigits && !g.stored.state.cfg.clock.onlyDigits);
    assert(!g.layers.get('clock2').draw.some(o=>o.startsWith('rect ')));
  },
  async 面板分区与独立调色() {
    const h=host();h.space();
    const action=k=>h.panel.find(r=>r.act===k);
    assert(action('onlyDigits:clock') && !action('weight'));
    h.act('section','外观');
    assert(action('weight') && action('digitSize') && !action('back') && !action('radius:clock'));
    h.act('section','背景');
    assert(action('back') && action('tiles') && !action('weight'));
    h.act('back','无背景');h.act('tiles','0');
    assert(!action('swatch') && !action('alpha:clock') && !action('radius:clock'));
    h.act('section','外观');h.act('swatch','20,50');
    assert.equal(h.stored.state.cfg.clock.digit,'#000000');
    assert.equal(h.stored.state.cfg.clock.material,'none');
    assert(!h.layers.get('clock').draw.some(op=>op.startsWith('rect ')));
    assert(texts(h,'clock').some(t=>t.includes('周')));
    h.act('clearColor');assert.equal(h.stored.state.cfg.clock.digit,'');
    h.act('section','布局');assert(action('size:clock') && action('scale') && action('reset'));
    for(const type of action('tab').options) {
      h.act('tab',type);
      for(const section of action('section').options) {
        h.act('section',section);
        if(section==='背景') for (const b of action('back').options) {
          h.act('back',b);
          assert.equal(action('back').value,b);
          assert(h.panel.filter(r=>r.tag==='input').length<=1);
          assert.equal(!!action('picture'),b==='图片');
          assert.equal(!!action('swatch'),['纯色','渐变'].includes(b));
        }
        assert(h.panel.filter(r=>r.tag==='input').length<=1);
      }
    }
  },
  async 主题背景与导入校验() {
    const h = host({settings:{city:'私有城市'}}); h.space();
    h.act('section','背景'); h.act('back','渐变'); h.act('colorValue','#15223a');
    h.act('colorField','结束色'); h.act('colorValue','#A14699'); h.act('alpha:clock','50');
    const draw=()=>h.layers.get('clock').draw;
    assert(draw()[0].endsWith('#15223A80') && draw().some(o => o.endsWith('#A1469980')));
    h.act('back','图片');h.act('picture','../bad.jpg');assert(!draw().some(o => o.startsWith('img ')));
    h.act('picture','skyline.jpg'); assert(draw().some(o => o.endsWith('skyline.jpg')));
    h.act('export'); await flush(); assert(h.clip.includes('skyline.jpg') && !h.clip.includes('私有城市'));
    h.act('preset:pine'); assert(IDS.every(id => h.layers.get(id).draw[0].endsWith('#0D2824')));
    h.act('import'); await flush(); assert(draw().some(o=>o.endsWith('skyline.jpg')));
    h.act('undoTheme'); assert(draw()[0].endsWith('#0D2824'));
    const x=JSON.parse(h.clip); x.styles.clock.image='../bad.jpg';h.clip=JSON.stringify(x);h.act('import');await flush();
    assert(draw()[0].endsWith('#0D2824')); assert.equal(h.stored.state.cfg.clock.image,'');
    h.check();
  },
  async 翻页动画与新增表盘() {
    const h=host({at:new Date(2026,11,31,23,59,59,950).getTime()});h.space();
    await h.run(500);assert(h.draws.clock>=6 && h.draws.clock<20); assert.equal(h.timers.size,1);
    h.space({idle:true});const n=h.draws.clock;await h.run(60000);assert(h.draws.clock<=n+1);
    h.space();
    for (const face of ['点阵','霓虹','超大透明']) {
      h.act('face',face);const l=h.layers.get('clock');
      if(face==='点阵')assert(l.draw.filter(o=>o.startsWith('circle')).length>=140);
      if(face==='霓虹')assert(l.draw.some(o=>o.startsWith('poly') && o.includes('19 ')));
      if(face==='超大透明')assert(l.w>500 && l.glass===null);
    }
    const g=host({stored:h.stored});g.space();g.act('face','翻页');
    assert.equal(g.layers.get('clock').w,324);
    assert.equal(g.stored.state.cfg.clock.material,'tint');
    g.act('section','外观');g.act('colorField','翻牌');g.act('colorValue','#343A58');
    g.act('colorField','数字');g.act('colorValue','#EFCA88');
    assert(g.layers.get('clock').draw.some(op=>op.includes('#343A58')));
    assert(g.layers.get('clock').draw.some(op=>op.includes('#EFCA88')));
  },
  async 数字表盘与日期() {
    for (const api of [5, 9, 11]) for (const face of ['flip', 'slim', 'led']) for (const size of ['s', 'm']) {
      const h = host({ api, at: new Date(2026, 11, 31, 23, 59, 59).getTime() });
      h.space();
      h.act('face:' + face); h.act('size:clock:' + size); h.act('sec', '1'); h.act('h12', '12 小时');
      h.act('info', '日期和农历'); h.act('weight', '粗');
      assert.equal(h.stored.state.cfg.clock.face, face);
      assert.equal(h.stored.state.cfg.clock.weight, 'heavy');
      const t = () => texts(h, 'clock');
      assert(t().includes('下午') && t().includes('59') && t().some(s => s.includes('周四')));
      await h.run(1050);
      assert(t().includes('上午') && t().includes('00') && t().some(s => s.includes('周五')));
      for (const zoom of ['70', '160']) {
        h.set({ zoom });
        const l = h.layers.get('clock');
        for (const op of l.draw.filter(o => o.startsWith('poly'))) {
          const [, pen, , ...pts] = op.split(' ');
          pts.forEach((s, i) => assert(+s >= pen / 2 && +s <= (i % 2 ? l.h : l.w) - pen / 2, op));
        }
      }
      h.space({ saver: true }); assert(!t().includes('00') && t().includes('上午'));
      h.act('info', '只看时间'); h.act('h12', '24 小时');
      assert.equal(t().length, 0);
      h.space(); h.check();
    }
    const h = host(); h.space(); h.act('size:clock:s'); h.act('face', '经典数字'); h.act('sec', '1'); h.act('h12', '12 小时');
    assert(texts(h, 'clock').includes('上午  07'));
  },
  async 外观重启及复位() {
    const h = host({ api: 11 }); h.space();
    h.act('face', '极简'); h.act('info', '日期和农历'); h.act('section', '外观');
    for (const id of IDS) {
      h.act('material:' + id, '主题色板'); h.act('tone:' + id, '松石绿'); h.act('radius:' + id, '0');
      h.act('accent:' + id, '#ffa40c');
      assert(h.layers.get(id).draw[0].endsWith(' 0 #0D2824'));
      h.act('accent:' + id, '#ff0000;circle 1 1 1 fg');
      assert.equal(h.stored.state.cfg[id].accent, '#FFA40C');
    }
    const g = host({ stored: h.stored, lang: 'en' }); g.space();
    assert(g.panel.find(e => e.act === 'info').value === 'Date and week');
    g.act('inherit:clock'); assert.equal(g.layers.get('clock').glass, 24);
    assert.equal(g.stored.state.cfg.clock.accent, '');
    assert.equal(g.stored.state.cfg.clock.face, 'slim');
    assert.equal(g.stored.state.cfg.days.accent, '#FFA40C');
    g.act('material:clock', 'No background'); g.act('ink:clock', 'Light');
    assert(g.layers.get('clock').draw[0].includes('#F6F4F1'));
  },
  async 组件内容与点击() {
    const h = host({ settings: { city: '杭州' } }); h.space(); await h.run(1000);
    const art = id => h.layers.get(id).draw.filter(o => o.startsWith('sprite')).length;
    h.act('hours', '未来 3 小时'); h.act('updated', '0');
    assert.equal(art('weather'), 4); assert(!texts(h, 'weather').some(t => t.includes('更新')));
    h.net = 'off'; await h.run(31 * 60e3); assert(texts(h, 'weather').some(t => t.includes('没连上')));
    h.act('date', '0'); assert(!texts(h, 'days').some(t => t.includes('年')));
    h.act('weekends', '1'); assert(h.layers.get('cal').draw.some(s => s.endsWith('accent 6')));
    h.act('cover', '0'); assert.equal(art('music'), 0);
    for (const [s, cx] of [['m', 162], ['s', 78]]) {
      h.act('size:music:' + s); await h.run(500);
      const l = h.layers.get('music');
      for (const type of ['down', 'up']) h.mouse('music', type, l.x + cx, l.y + 115);
    }
    assert.deepEqual(h.opened, [':playpause', ':playpause']);
  },
  async 独立外观与旧配置() {
    const h = host({ stored: { state: { cfg: { clock: { face: 'digits' }, cal: { material: 'bad', alpha: 101, blur: '50' } } } } });
    h.space();
    const look = (g, id) => { const { material, alpha, blur } = g.layers.get(id); return [material, alpha, blur]; };
    for (const id of IDS) assert.deepEqual(look(h, id), ['follow', null, null]);
    assert.equal(h.stored.state.cfg.clock.face, 'digits');
    h.act('section', '背景');
    const menu = h.panel.find(e => e.act === 'material:clock');
    assert(menu.drop && menu.options.includes('液态玻璃'));
    h.act('material:clock', '毛玻璃'); h.act('alpha:clock', '65'); h.act('blur:clock', '0');
    h.act('material:days', '液态玻璃'); h.act('blur:days', '100');
    h.drag('clock', -200, 80);
    const g = host({ stored: h.stored, lang: 'en' }); g.space();
    g.act('section', 'Backdrop');
    assert.deepEqual(look(g, 'clock'), ['frost', 0.65, 0]);
    assert.deepEqual(look(g, 'days'), ['liquid', null, 1]);
    assert.deepEqual(look(g, 'music'), ['follow', null, null]);
    g.act('alpha:clock', '-1');
    assert.deepEqual(look(g, 'clock'), ['frost', null, 0]);
    g.act('material:clock', 'Clear'); g.act('alpha:clock', '0');
    assert.deepEqual(look(g, 'clock'), ['clear', 0, 0]);
    assert(!g.panel.some(e => e.act === 'blur:clock'));
    g.act('material:clock', 'Solid'); g.act('alpha:clock', '99');
    assert.deepEqual(look(g, 'clock'), ['solid', 0.99, 0]);
    g.act('inherit:clock');
    assert.deepEqual(look(g, 'clock'), ['follow', null, null]);
  },
  async 自绘切换及旧主程序() {
    for (const api of [5, 9]) {
      const h = host({ api }); h.space(); h.act('section', '背景');
      for (const id of IDS) {
        h.act(`material:${id}`, '纸张（自绘）');
        h.act(`alpha:${id}`, '50');
        const l = h.layers.get(id);
        assert.equal(l.glass, null);
        assert(l.draw[0].endsWith(api >= 9 ? '#FFF6E580' : '#FFF6E5'));
        assert(l.draw.some(o => o.includes('#372D24')));
        h.act(`material:${id}`, '无底板');
        assert.equal(h.layers.get(id).glass, null);
        assert(!h.layers.get(id).draw.some(o => o.includes('#FFF6E5')));
        h.act(`material:${id}`, '跟随主程序');
        assert.equal(h.layers.get(id).glass, 24);
      }
      if (api < 9) {
        assert(!h.panel.some(e => e.act === 'alpha:clock' || e.act === 'blur:clock'));
        assert(h.panel.some(e => e.act === 'radius:clock'));
        assert(!('material' in h.layers.get('clock')));
      }
      h.check();
    }
  },
  async 默认布局不重叠也不压图标() {
    for (const [w, hh] of [[1920, 1080], [2560, 1440], [1536, 864], [1366, 768], [3840, 2160]]) {
      const h = host(); h.space({ w, h: hh, dock: { x: 0, y: hh - 80, w, h: 72, pos: 0 } }); await h.run(1000);
      assert.equal(h.layers.size, 5); apart(h);
      for (const l of boxes(h)) assert(l.x >= 230 && l.y >= 38 && l.x + l.w <= w && l.y + l.h <= hh - 80, `${w}x${hh}`);
    }
  },
  async 拖动后重启还在原位() {
    const h = host(); h.space(); await h.run(500);
    h.drag('weather', -900, 120); const p = at(h, 'weather'), q = at(h, 'clock'); await h.run(1000);
    const g = host({ stored: h.stored }); g.space(); await g.run(500);
    assert.deepEqual([at(g, 'weather'), at(g, 'clock')], [p, q]);
    // 主程序对齐后给的位置也要记住
    g.send('layer', { name: 'weather', type: 'place', x: 300, y: 400 });
    const k = host({ stored: g.stored }); k.space(); assert.deepEqual(at(k, 'weather'), [300, 400]);
    // 屏幕临时变小又变回来
    k.space({ w: 1024, h: 600 }); await k.run(1000); k.check(); for (const l of boxes(k)) assert(l.x >= 0 && l.x + l.w <= 1024 && l.y >= 0 && l.y + l.h <= 600);
    k.space(); await k.run(1000); assert.deepEqual(at(k, 'weather'), [300, 400]);
  },
  async 拖动时只挪位置() {
    const h = host(); h.space(); await h.run(500);
    const n = { ...h.draws }, l = h.layers.get('music'), x = l.x + 80, y = l.y + 5;
    h.mouse('music', 'down', x, y); for (let i = 0; i < 40; i++) h.mouse('music', 'move', x - i * 5, y); h.mouse('music', 'up', x - 195, y);
    assert.deepEqual(h.draws, n);
  },
  async 不重复画也不空转() {
    const h = host(); h.space(); await h.run(500);
    h.act('animation','0'); const n = { ...h.draws }; await h.run(3600e3);
    assert(h.draws.clock - n.clock <= 61 && h.draws.clock - n.clock >= 59, `一小时画了 ${h.draws.clock - n.clock} 次`);
    assert.deepEqual([h.draws.cal, h.draws.days, h.draws.music], [n.cal, n.days, n.music]);
    h.act('sec', '1'); const a = h.draws.clock; await h.run(60e3); assert(Math.abs(h.draws.clock - a - 60) <= 1);
    for (const s of [{ saver: true }, { idle: true }]) { h.space(s); const b = h.draws.clock; await h.run(120e3); assert(h.draws.clock - b <= 3); }
    h.space({ full: true }); assert.equal(h.timers.size, 0); const c = { ...h.draws }; await h.run(3600e3); assert.deepEqual(h.draws, c);
    h.space(); assert(h.draws.clock > c.clock); h.check();
  },
  async 过了零点换日子() {
    const h = host({ at: new Date(2026, 11, 31, 23, 58).getTime() }); h.space(); await h.run(500);
    assert(texts(h, 'days').includes('元旦') && texts(h, 'cal').includes('31'));
    await h.run(180e3); assert(texts(h, 'days').includes('今天') && texts(h, 'cal').includes('周五'));
  },
  async 天气() {
    const h = host(); h.space(); await h.run(2 * 3600e3); assert.equal(h.fetches.length, 0, '没填城市不联网');
    h.set({ city: '杭州' }); await h.run(1000); assert.equal(h.fetches.length, 2); assert(texts(h, 'weather').includes('7°'));
    await h.run(3600e3 * 3); const n = h.fetches.length; assert(n >= 7 && n <= 9, `${n} 次`);
    // 断网：旧数据还在，写明时间
    h.net = 'off'; await h.run(3 * 3600e3); assert(texts(h, 'weather').some(t => /^没连上，这是 \d\d:\d\d 的$/.test(t)) && texts(h, 'weather').includes('7°'));
    assert(h.fetches.length - n <= 11, `断网时试了 ${h.fetches.length - n} 次`);
    const g = host({ stored: h.stored, settings: { city: '杭州' }, at: h.now, net: 'off' }); g.space(); await g.run(1000); assert(texts(g, 'weather').includes('7°'), '重启后先显示旧的');
    for (const net of ['bad', '500']) { g.net = net; await g.run(3600e3); assert(texts(g, 'weather').includes('7°')); }
    g.net = 'ok'; await g.run(3600e3); assert(texts(g, 'weather').some(t => t.endsWith('更新')));
    g.set({ unit: 'F' }); assert(texts(g, 'weather').includes('45°'));
    g.net = 'none'; g.set({ city: '没有这个地方' }); await g.run(3600e3); assert(texts(g, 'weather').includes('找不到这个城市'));
    const k = g.fetches.length; g.act('on:weather', '0'); await g.run(86400e3); assert.equal(g.fetches.length, k, '关掉后不联网');
    // 全屏、没人用时不取
    const b = host({ settings: { city: 'x' } }); b.space({ idle: true }); await b.run(7200e3); b.space({ full: true }); await b.run(7200e3); assert.equal(b.fetches.length, 0);
  },
  async 倒数日() {
    const h = host(); h.space(); h.act('size:days:m'); h.act('tab', '倒数日');
    for (const t of ['生日 05-20', '考试 2027年6月7日', '妈妈生日 农历8-15', '在一起 2020-01-01', '12-28', '闰日 2-29']) h.act('add', t);
    assert.equal(h.stored.state.cfg.days.events.length, 6);
    for (const t of ['', '没有日期', '坏 13-40', '坏 2027-02-30', '坏 0-0']) h.act('add', t);
    assert.equal(h.stored.state.cfg.days.events.length, 6); assert(h.panel.some(e => e.text?.startsWith('没看懂日期')));
    assert(texts(h, 'days').includes('今天'));
    const row = n => h.panel.find(e => e.tag === 'row' && e.text === n);
    assert.equal(row('妈妈生日').sub, '2027年9月15日 · 农历 · 每年'); assert.equal(row('考试').right, '还有 161 天'); assert.equal(row('在一起').right, '过去 2553 天'); assert.equal(row('闰日').sub, '2027年2月28日 · 每年');
    h.act('pin:3'); assert(texts(h, 'days').includes('2553')); h.act('del'); assert.equal(h.stored.state.cfg.days.events.length, 5); assert.equal(h.stored.state.cfg.days.pin, -1);
  },
  async 农历和节气() {
    const h = host(); h.space(); h.act('size:cal:l');
    const want = { '2026-02-17': '春节', '2026-02-16': '除夕', '2025-07-25': '闰六月', '2033-12-22': '闰冬月', '2027-02-06': '春节', '2026-09-25': '中秋', '2021-12-21': '冬至', '2026-02-18': '雨水', '2008-05-21': '小满', '2024-04-04': '清明', '2025-04-04': '清明', '2027-04-05': '清明' };
    const c = {};
    vm.runInNewContext(src + '\nglobalThis.t = { note, dn, lunar, term, ymd };', Object.assign(c, { desk: { lang: 'zh', settings: {}, storage: { get: (k, d) => d, set() {} }, on() {}, bar() {}, menu() {}, panel() {} }, console }));
    for (const [d, t] of Object.entries(want)) assert.equal(c.t.note(c.t.dn(...d.split('-').map(Number))).t, t, d);
    // 每年正好 24 个节气
    for (let y = 2000; y < 2100; y++) { let n = 0; for (let i = c.t.dn(y, 1, 1); i < c.t.dn(y + 1, 1, 1); i++) { if (c.t.term(i)) n++; const l = c.t.lunar(i); assert(l && l.d >= 1 && l.d <= 30 && l.m >= 1 && l.m <= 12); } assert.equal(n, 24, y); }
  },
  async 播放按钮() {
    const h = host(); h.space(); h.send('media', { title: 'a;b "c" | d', artist: '', playing: true }); assert(texts(h, 'music').includes('a；b "c" | d'));
    const hit = x => { const l = h.layers.get('music'); h.mouse('music', 'down', l.x + x, l.y + 114); h.mouse('music', 'up', l.x + x, l.y + 114); };
    hit(178); hit(230); hit(282); assert.deepEqual(h.opened, [':prev', ':playpause', ':next']);
    h.drag('music', 100, 0); hit(10); assert.equal(h.opened.length, 3);
  },
  async 恢复布局可以撤销() {
    const h = host(); h.space(); await h.run(500); const p = at(h, 'cal'); h.drag('cal', -700, 200); const q = at(h, 'cal');
    h.act('reset'); await h.run(1000); assert.deepEqual(at(h, 'cal'), p); h.act('undo'); await h.run(1000); assert.deepEqual(at(h, 'cal'), q); h.check();
  },
  async 改大小不重叠() {
    const h = host(); h.space(); await h.run(500);
    for (const id of IDS) for (const s of 'sml') { h.act(`size:${id}:${s}`); await h.run(600); apart(h); }
    h.act('size:cal:m'); h.act('reset'); await h.run(600);
    for (const z of ['70', '130', '100']) { h.set({ zoom: z }); await h.run(600); apart(h); }
  },
  async 坏存档() {
    for (const state of [null, 5, 'x', [], { cfg: 1, pos: [] }, { cfg: { clock: { on: 'yes', size: 'xl', face: 7 }, cal: null }, pos: { clock: { side: 'q', x: 'a' }, cal: { side: 'l', x: null, y: 1 }, days: { side: 'r', x: 1e9, y: -1e9 } }, events: [null, { n: 1 }, { n: 'a', m: 99, d: 1 }, { n: 'ok', m: 2, d: 30 }], pin: 9, zoom: 'x' }]) {
      const h = host({ stored: { state, wx: state, place: state }, settings: { city: '杭州', zoom: 'abc' }, net: 'bad' }); h.space(); await h.run(5000); assert.equal(h.layers.size, 5); h.check();
    }
  },
  async 开机时正在全屏() { const h = host(); h.space({ full: true }); await h.run(5000); h.act('on:cal', '0'); assert.equal(h.layers.size, 0); h.space(); await h.run(1000); assert.equal(h.layers.size, 4); h.check(); },
};

/** 乱点一通 */
async function monkey(seed) {
  let s = seed * 7919 + 1;
  const rnd = n => { s = (s * 1103515245 + 12345) & 0x7fffffff; return Math.floor((s / 0x7fffffff) * n) % n; }, pick = v => v[rnd(v.length)];
  let h = host({ lang: seed % 3 ? 'zh' : 'en' });
  h.space();
  for (let i = 0; i < 260; i++) {
    const id = pick(IDS), l = h.layers.get(id);
    const todo = [
      () => l && h.drag(id, rnd(3000) - 1500, rnd(2000) - 1000, 1 + rnd(5)),
      () => { if (l) { const x = l.x + rnd(l.w), y = l.y + rnd(l.h), b = rnd(2); h.mouse(id, 'enter', x, y); h.mouse(id, 'down', x, y, b); if (rnd(4)) h.mouse(id, 'up', x, y, b); h.mouse(id, 'leave', x, y); } },
      () => h.menu.length && h.act(pick(h.menu).act ?? 'x'),
      () => { const e = pick(h.panel.filter(v => v.act)); h.act(e.act, e.tag === 'switch' ? String(rnd(2)) : e.tag === 'select' ? pick(e.options) : e.tag === 'slider' ? String(e.min + rnd(e.max - e.min + 1)) : pick(['生日 5-20', '农历12-30', 'x 1999-9-9', '???', ''])); },
      () => h.set(pick([{ zoom: String(70 + rnd(10) * 10) }, { city: pick(['', '杭州', 'Berlin']) }, { unit: pick(['C', 'F']) }, { icon: pick(['0', '1']) }])),
      () => h.space(pick([{}, { w: 1366, h: 768 }, { w: 800, h: 600, bar: undefined, dock: undefined }, { w: 3840, h: 1600 }, { saver: true }, { idle: true }, { full: true, bar: undefined, dock: undefined }, { dock: { x: 0, y: 200, w: 70, h: 600, pos: 1 } }, { bar: { x: 0, y: 1040, w: 1920, h: 34, low: true } }])),
      () => { h.net = pick(['ok', 'off', 'bad', '500', 'none']); },
      () => h.send('media', pick([{ title: '', artist: '', playing: false }, { title: '歌'.repeat(80), artist: 'x', playing: true }])),
      () => l && h.send('layer', { name: id, type: 'place', x: rnd(2000), y: rnd(1200) }),
      () => { h.send(pick(['show', 'hide', 'theme']), { dark: !rnd(2) }); },
      () => { h = host({ stored: h.stored, at: h.now, lang: seed % 3 ? 'zh' : 'en' }); h.space(); },
    ];
    pick(todo)();
    await h.run(pick([0, 5, 40, 700, 61e3, 1900e3]));
    h.check();
  }
}

let bad = 0;
const run = async (name, f) => { try { await f(); console.log(`✓ ${name}`); } catch (e) { bad++; console.error(`✗ ${name}\n${e.stack}`); } };
for (const [k, f] of Object.entries(tests)) await run(k, f);
const many = Number(process.argv[2] ?? 12);
if (many) await run(`随机操作 ${many} 轮`, async () => { for (let i = 0; i < many; i++) try { await monkey(i); } catch (e) { e.stack = `种子 ${i}\n${e.stack}`; throw e; } });
process.exit(bad ? 1 : 0);
