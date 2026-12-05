// このファイルは、二番窓口「坂の水準器」です。
// スマホの傾きを測ります。ふつうの水準器として使え、傾きを文京区内の坂にたとえます。
// 坂の傾きの数字は data/saka.js にあります（公的な資料で確かめたものだけ）。
// 傾きは、その場の計算に使うだけです。保存も送信もしません。
(function () {
  'use strict';
  var root, api, h, S = null, st;
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  function setKids(el) { el.replaceChildren.apply(el, [].slice.call(arguments, 1).filter(Boolean)); }
  function svgEl(tag, attrs) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    for (var i = 2; i < arguments.length; i++) e.append(arguments[i]);
    return e;
  }

  function stop() {
    if (!S) return;
    window.removeEventListener('devicemotion', S.on);
    clearTimeout(S.wait); S = null;
  }
  function begin() {
    var DM = self.DeviceMotionEvent;
    if (!DM) { st.msg = 'この端末では、傾きを測る仕組みが使えませんでした。'; build(); return; }
    var ask = DM.requestPermission ? DM.requestPermission() : Promise.resolve('granted');
    ask.then(function (r) {
      if (r !== 'granted') { st.msg = '傾きを使う許可がありませんでした。もう一度押すか、端末の設定をご確認ください。'; build(); return; }
      listen();
    }).catch(function () { st.msg = '傾きを使う許可を確かめられませんでした。'; build(); });
  }
  function listen() {
    stop();
    S = { x: 0, y: 0, z: 0, got: false, zero: { flat: [0, 0], edge: 0 } };
    var mine = S;
    S.on = function (e) {
      var a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
      var k = IOS ? -1 : 1, f = S.got ? 0.12 : 1; // iPhoneは向きの決まりが逆。ゆれをならす
      S.x += (a.x * k - S.x) * f; S.y += (a.y * k - S.y) * f; S.z += (a.z * k - S.z) * f;
      if (!S.got) { S.got = true; stage(); }
      draw();
    };
    window.addEventListener('devicemotion', S.on);
    S.wait = setTimeout(function () { if (S === mine && !S.got) { stop(); st.msg = '傾きの信号が届きませんでした。この端末では使えないようです。'; build(); } }, 3000);
    st.msg = ''; setKids(root, h('div', { class: 'empty', text: '傾きを読んでいます…' }));
  }

  // いまの傾きを計算する。置き方は自動で見分ける（平らに置く／ふちを当てる）
  function read() {
    var g = Math.sqrt(S.x * S.x + S.y * S.y + S.z * S.z) || 1, D = 180 / Math.PI;
    var flat = Math.abs(S.z) / g > 0.8;
    if (flat) {
      var tx = Math.asin(Math.max(-1, Math.min(1, S.x / g))) * D - S.zero.flat[0], ty = Math.asin(Math.max(-1, Math.min(1, S.y / g))) * D - S.zero.flat[1];
      return { flat: true, tx: tx, ty: ty, deg: Math.sqrt(tx * tx + ty * ty), raw: [tx + S.zero.flat[0], ty + S.zero.flat[1]] };
    }
    var a = Math.atan2(S.x, S.y) * D, dev = ((a + 45) % 90 + 90) % 90 - 45; // いちばん近い「まっすぐ」からのずれ
    return { flat: false, signed: dev - S.zero.edge, deg: Math.abs(dev - S.zero.edge), raw: dev };
  }
  function simile(pct) { // 文京区内の坂にたとえる（確かめた数字があるものだけ）
    var L = (self.BK_SAKA && self.BK_SAKA.slopes) || [];
    if (!L.length) return pct < 0.9 ? '水平です。お見事。' : null; // 坂の数字がまだないので、たとえは出さない
    var top = L[L.length - 1];
    if (pct < 0.5) return 'ほぼ平らです。坂とは呼べません。';
    if (pct < L[0].pct * 0.6) return 'ゆるやかです。区内の坂には、まだ及びません。';
    if (pct > top.pct * 1.25) return top.name + '（' + top.pct + '％）より急です。区内に、これほどの坂は見当たりません。';
    var best = L[0];
    L.forEach(function (s) { if (Math.abs(s.pct - pct) < Math.abs(best.pct - pct)) best = s; });
    return 'いまの傾きは、' + best.name + '（' + best.pct + '％）くらいです。';
  }
  function stage() {
    S.num = h('b'); S.pct = h('span'); S.say = h('p', { class: 'sk-say' }); S.mode = h('p', { class: 'sk-mode' });
    S.bub = svgEl('circle', { r: 16, cx: 100, cy: 100, class: 'sk-bub' });
    S.line = svgEl('line', { x1: 20, y1: 100, x2: 180, y2: 100, class: 'sk-line' });
    var dial = svgEl('svg', { viewBox: '0 0 200 200', class: 'sk-dial', role: 'img', 'aria-label': '水準器' },
      svgEl('circle', { r: 92, cx: 100, cy: 100, class: 'sk-ring' }), svgEl('circle', { r: 20, cx: 100, cy: 100, class: 'sk-mid' }),
      svgEl('line', { x1: 8, y1: 100, x2: 192, y2: 100, class: 'sk-axis' }), svgEl('line', { x1: 100, y1: 8, x2: 100, y2: 192, class: 'sk-axis' }),
      S.line, S.bub);
    setKids(root, S.mode, dial,
      h('p', { class: 'sk-num' }, S.num, h('span', { text: '度' })), h('p', { class: 'sk-pct' }, S.pct), S.say,
      h('div', { class: 'row' },
        h('button', { class: 'btn line', type: 'button', onclick: function () { var r = read(); if (r.flat) S.zero.flat = r.raw; else S.zero.edge = r.raw; } }, 'いまを0にする'),
        h('button', { class: 'btn line', type: 'button', onclick: function () { S.zero = { flat: [0, 0], edge: 0 }; } }, '0をもどす')),
      h('button', { class: 'btn', type: 'button', onclick: function () { stop(); build(); } }, 'おわる'),
      notes());
  }
  function draw() {
    if (!S || !S.num) return;
    var r = read(), pct = Math.tan(r.deg * Math.PI / 180) * 100;
    S.num.textContent = r.deg.toFixed(1);
    S.pct.textContent = '勾配 ' + (pct > 999 ? '—' : pct.toFixed(1)) + '％（100m進むと ' + (pct > 999 ? '—' : pct.toFixed(1)) + 'm上がる傾き）';
    S.mode.textContent = r.flat ? '置き方：平らに置く（面の傾き）' : '置き方：ふちを当てる（線の傾き）';
    var level = r.deg < 0.5;
    S.bub.setAttribute('class', 'sk-bub' + (level ? ' ok' : ''));
    if (r.flat) { // 泡は、高いほうへ動く
      var k = 7, bx = Math.max(-76, Math.min(76, r.tx * k)), by = Math.max(-76, Math.min(76, -r.ty * k));
      S.bub.setAttribute('cx', 100 + bx); S.bub.setAttribute('cy', 100 + by); S.bub.setAttribute('visibility', 'visible');
      S.line.setAttribute('visibility', 'hidden');
    } else {
      S.bub.setAttribute('visibility', 'hidden'); S.line.setAttribute('visibility', 'visible');
      S.line.setAttribute('transform', 'rotate(' + (-r.signed).toFixed(2) + ' 100 100)');
      S.line.setAttribute('class', 'sk-line' + (level ? ' ok' : ''));
    }
    var s = r.deg > 45 ? '坂というより、崖です。' : simile(pct);
    if (S.say.textContent !== (s || '')) S.say.textContent = s || '';
  }
  function notes() {
    var K = self.BK_SAKA || {}, L = K.slopes || [];
    return h('div', null,
      h('p', { class: 'small', text: '目安です。工事や設計など、正確さが要る場面には使わないでください。ケースをつけていると、少しずれることがあります。平らだと分かっている場所で「いまを0にする」を押すと、ずれを直せます。' }),
      L.length ? h('h2', { class: 'sk-h', text: 'たとえに使っている坂' }) : null,
      L.map(function (s) {
        return h('div', { class: 'src' }, h('div', null, s.name + '：', h('b', { text: s.pct + '％' })),
          s.note ? h('small', { text: s.note }) : null, h('small', { text: '資料：' + s.src + '（' + K.date + ' 確認）' }),
          h('a', { href: s.url, target: '_blank', rel: 'noopener', text: s.url }));
      }),
      K.excluded ? h('p', { class: 'small', text: K.excluded }) : null);
  }
  function build() {
    setKids(root,
      st.msg ? h('div', { class: 'empty', text: st.msg }) : null,
      h('p', { text: 'スマホを坂や机に置くと、傾きを測ります。平らに置いても、ふちを当てても測れます。' }),
      h('div', { class: 'box' }, h('p', { text: 'このあと、端末から「動きと向き」を使ってよいか聞かれることがあります。傾きを、その場で計算するためだけに使います。保存も送信もしません。' })),
      h('button', { class: 'btn', type: 'button', onclick: begin }, '傾きを測りはじめる'),
      notes());
  }
  self.Bunkyo.register('saka', {
    mount: function (el, a) {
      root = el; api = a; h = a.h; st = { msg: '' };
      if (!document.getElementById('saka-css')) document.head.append(h('link', { id: 'saka-css', rel: 'stylesheet', href: './apps/saka.css' }));
      build();
    },
    unmount: stop
  });
})();
