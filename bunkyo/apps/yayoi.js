// このファイルは、三番窓口「弥生コンパス」です。
// 画面の土器から伸びる光が、「弥生式土器発掘ゆかりの地」の碑の方角を指し、碑までの距離を出します。
// 碑の位置と説明は data/yayoi.js にあります（公的な資料で確かめたもの）。
// 現在地と端末の向きは、その場の計算に使うだけです。保存も送信もしません。
(function () {
  'use strict';
  var Y = self.BK_YAYOI, root, api, h, S = null, st;
  function setKids(el) { el.replaceChildren.apply(el, [].slice.call(arguments, 1).filter(Boolean)); }
  function svgEl(tag, attrs) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    for (var i = 2; i < arguments.length; i++) e.append(arguments[i]);
    return e;
  }
  var R = Math.PI / 180;
  function distance(a, b) { // 2点の距離（メートル）
    var dl = (b.lat - a.lat) * R, dn = (b.lon - a.lon) * R, x = Math.sin(dl / 2), y = Math.sin(dn / 2);
    return 2 * 6371008 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * R) * Math.cos(b.lat * R) * y * y));
  }
  function bearing(a, b) { // 北から時計回りの角度
    var dn = (b.lon - a.lon) * R, y = Math.sin(dn) * Math.cos(b.lat * R);
    var x = Math.cos(a.lat * R) * Math.sin(b.lat * R) - Math.sin(a.lat * R) * Math.cos(b.lat * R) * Math.cos(dn);
    return (Math.atan2(y, x) / R + 360) % 360;
  }
  var DIR = ['北', '北北東', '北東', '東北東', '東', '東南東', '南東', '南南東', '南', '南南西', '南西', '西南西', '西', '西北西', '北西', '北北西'];

  function stop() {
    if (!S) return;
    if (S.watch != null) navigator.geolocation.clearWatch(S.watch);
    window.removeEventListener('deviceorientation', S.on); window.removeEventListener('deviceorientationabsolute', S.on);
    S = null;
  }
  function begin() {
    if (!navigator.geolocation) { st.msg = 'この端末では、現在地を調べる仕組みが使えませんでした。'; build(); return; }
    stop();
    S = { pos: null, head: null }; var mine = S;
    S.on = function (e) {
      var hd = null;
      if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) hd = e.webkitCompassHeading; // iPhone
      else if (e.absolute && e.alpha != null) hd = 360 - e.alpha;
      if (hd == null || S !== mine) return;
      S.head = hd; draw();
    };
    var DO = self.DeviceOrientationEvent;
    var ask = DO && DO.requestPermission ? DO.requestPermission().catch(function () { return 'denied'; }) : Promise.resolve(DO ? 'granted' : 'none');
    ask.then(function (r) {
      if (S !== mine) return;
      if (r === 'granted') { window.addEventListener('deviceorientation', S.on); window.addEventListener('deviceorientationabsolute', S.on); }
    });
    S.watch = navigator.geolocation.watchPosition(function (p) {
      if (S !== mine) return;
      S.pos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy };
      if (!S.beam) stage(); draw();
    }, function () {
      if (S !== mine || S.pos) return; // いちど分かったあとの一時的な失敗は、そのまま続ける
      stop(); st.msg = '現在地が分かりませんでした。位置情報の許可と、電波の状態をご確認ください。'; build();
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    st.msg = ''; setKids(root, h('div', { class: 'empty', text: '現在地を調べています…' }));
  }
  function stage() {
    S.beam = svgEl('g', null,
      svgEl('line', { x1: 150, y1: 150, x2: 150, y2: 6, class: 'yy-glow' }),
      svgEl('line', { x1: 150, y1: 150, x2: 150, y2: 6, class: 'yy-beam' }),
      svgEl('path', { d: 'M150 0 L141 18 H159 Z', class: 'yy-tip' }));
    S.north = svgEl('g', null, svgEl('text', { x: 150, y: 24, class: 'yy-n', 'text-anchor': 'middle' }, '北'), svgEl('line', { x1: 150, y1: 30, x2: 150, y2: 44, class: 'yy-tick' }));
    var dial = svgEl('svg', { viewBox: '0 0 300 300', class: 'yy-dial', role: 'img', 'aria-label': '土器から伸びる光が、碑の方角を指しています' },
      svgEl('circle', { cx: 150, cy: 150, r: 146, class: 'yy-ring' }), S.north, S.beam,
      // 弥生式土器（つぼ形）の線画。自作。
      svgEl('path', { class: 'yy-pot', d: 'M132 108 H168 M136 108 C137 122 141 126 141 134 C120 142 108 160 108 178 C108 202 126 216 150 216 C174 216 192 202 192 178 C192 160 180 142 159 134 C159 126 163 122 164 108' }),
      svgEl('path', { class: 'yy-pot2', d: 'M113 166 H187 M110 176 H190 M136 216 H164' }));
    S.dist = h('b'); S.unit = h('span'); S.dirTxt = h('p', { class: 'yy-dir' }); S.note = h('p', { class: 'small' });
    setKids(root, dial, h('p', { class: 'yy-dist' }, '碑まで ', S.dist, S.unit), S.dirTxt, S.note,
      h('button', { class: 'btn', type: 'button', onclick: function () { stop(); build(); } }, 'おわる'), about());
  }
  function draw() {
    if (!S || !S.beam || !S.pos) return;
    var d = distance(S.pos, Y), b = bearing(S.pos, Y), hd = S.head;
    S.beam.setAttribute('transform', 'rotate(' + (b - (hd || 0)).toFixed(1) + ' 150 150)');
    S.north.setAttribute('transform', 'rotate(' + (-(hd || 0)).toFixed(1) + ' 150 150)');
    if (d < 1000) { S.dist.textContent = String(Math.round(d)); S.unit.textContent = ' m'; }
    else { S.dist.textContent = (d / 1000).toLocaleString('ja-JP', { maximumFractionDigits: d < 100000 ? 1 : 0 }); S.unit.textContent = ' km'; }
    var near = d < Math.max(30, S.pos.acc || 0);
    S.dirTxt.textContent = near ? 'すぐそこです。碑は、目の前のはずです。' : '方角：' + DIR[Math.round(b / 22.5) % 16] + '（北から時計回りに ' + Math.round(b) + '度）';
    S.note.textContent = (hd == null ? '端末の向きが読めないため、画面の上を北として表示しています。' : '光の先が、碑の方角です。端末を平らに持ってください。') +
      '　現在地の誤差：約' + Math.round(S.pos.acc || 0) + 'm';
  }
  function about() {
    return h('div', null,
      h('h2', { class: 'yy-h', text: '指している場所' }),
      h('p', { text: Y.name + '（' + Y.address + '）' }),
      Y.story.map(function (t) { return h('p', { class: 'small', text: t }); }),
      Y.sources.map(function (s) {
        return h('div', { class: 'src' }, h('div', { text: s.what }), h('small', { text: '資料：' + s.title + '（' + Y.date + ' 確認）' }),
          h('a', { href: s.url, target: '_blank', rel: 'noopener', text: s.url }));
      }),
      h('p', { class: 'small', text: '方角と距離は目安です。磁石の向きは、建物の中や鉄のそばで狂うことがあります。歩きながらの操作はおやめください。' }));
  }
  function build() {
    setKids(root,
      st.msg ? h('div', { class: 'empty', text: st.msg }) : null,
      h('p', { text: 'どこにいても、土器から伸びる光が「' + Y.name + '」の方角を指します。碑までの距離も出します。' }),
      h('div', { class: 'box' }, h('p', { text: 'このあと、現在地と「動きと向き」を使ってよいか聞かれます。碑の方角と距離を、その場で計算するためだけに使います。保存も送信もしません。' })),
      h('button', { class: 'btn', type: 'button', onclick: begin }, '碑の方角をさがす'),
      about());
  }
  self.Bunkyo.register('yayoi', {
    mount: function (el, a) {
      root = el; api = a; h = a.h; st = { msg: '' };
      if (!document.getElementById('yayoi-css')) document.head.append(h('link', { id: 'yayoi-css', rel: 'stylesheet', href: './apps/yayoi.css' }));
      build();
    },
    unmount: stop
  });
})();
