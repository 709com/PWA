// このファイルは、五番窓口「赤ちゃん寝かしつけ」です。
// 文京区らしい音を、その場の計算だけで作って流します（録音や既存の音源は使いません）。
// 実在の発車メロディー・放送・場内の音楽はまねていません。「それらしい雰囲気の音」です。
// 区歌のオルゴールは、旋律（data/kuka.js。変えていません）に、新しく作った伴奏をつけたものです。
// タイマーで、音が静かに消えます。何も保存せず、外にも送りません。
(function () {
  'use strict';
  var K = self.BK_KUKA, root, api, h, st, N = null;
  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(n) { var m = /^([A-G])(\d)/.exec(n); return NOTE[m[1]] + 12 * (+m[2] + 1); }
  function setKids(el) { el.replaceChildren.apply(el, [].slice.call(arguments, 1).filter(Boolean)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // 答弁ふう子守唄の文（すべて自作。実在の答弁ではありません）
  var TOUBEN = [
    'お尋ねの、ねむりについてでございますが、たいへん重要な課題であると、認識しております。',
    '現在、まぶたの重さにつきまして、関係部署と連携し、慎重に、調査を進めているところでございます。',
    '今後につきましては、ほかの自治体の、ねむりの動向を注視しながら、総合的に、検討してまいります。',
    'なお、夜泣きにつきましては、ご家庭の実情を、十分に踏まえ、適切に、対応してまいります。',
    'また、おふとんの活用につきましては、その効果を見きわめたうえで、前向きに、研究してまいります。',
    'いずれにいたしましても、おやすみに向けて、引き続き、ていねいに、取り組んでまいります。',
    '以上でございます。'
  ];

  var SOUNDS = [
    { id: 'orgel', name: '区歌のオルゴール', desc: 'ゆっくり、1分間に56拍。文京区歌　作詞 佐藤春夫　作曲 弘田龍太郎' },
    { id: 'car', name: '夜の車', desc: '遠くの通りを、ときどき車が通ります' },
    { id: 'kyukyu', name: '救急車が通る夜', desc: '遠くを通りすぎていきます。病院の多いまちの音' },
    { id: 'eki', name: '駅のホーム', desc: '後楽園駅のあたりの雰囲気。電車が来て、出ていきます' },
    { id: 'kansei', name: '遠くの歓声', desc: '東京ドームのほうから、風にのって' },
    { id: 'ev', name: '役所のエレベーター', desc: '静かに上がって、ポーンと着きます' },
    { id: 'touben', name: '答弁ふう子守唄', desc: '声：機械。役所の答弁のような文を、ゆっくり読みます' }
  ];

  // ── 音の部品 ──
  function noiseBuf(ctx) {
    var n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function noise(type, freq, q) { // ざーっという音を、こもらせて返す
    var s = N.ctx.createBufferSource(); s.buffer = N.noise; s.loop = true; s.loopStart = Math.random() * 2;
    var f = N.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
    var g = N.ctx.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); s.start();
    N.nodes.push(s);
    return { src: s, f: f, g: g };
  }
  function pan(node, from, to, t0, dur) { // 左から右へ（使えない端末ではそのまま）
    if (!N.ctx.createStereoPanner) { node.connect(N.out); return; }
    var p = N.ctx.createStereoPanner(); p.pan.setValueAtTime(from, t0); p.pan.linearRampToValueAtTime(to, t0 + dur);
    node.connect(p); p.connect(N.out);
  }
  function later(sec, fn) { var mine = N; N.timers.push(setTimeout(function () { if (N === mine) fn(); }, sec * 1000)); }
  function hum(level) { // まちの夜の、低いざわめき
    var a = noise('lowpass', 260); a.g.gain.value = level; a.g.connect(N.out);
  }

  var MAKE = {
    car: function () {
      hum(0.05);
      (function pass() {
        var t = N.ctx.currentTime, d = rnd(6, 10), dir = Math.random() < 0.5 ? 1 : -1, a = noise('lowpass', 300);
        a.f.frequency.setValueAtTime(260, t); a.f.frequency.linearRampToValueAtTime(rnd(700, 1000), t + d / 2); a.f.frequency.linearRampToValueAtTime(240, t + d);
        a.g.gain.setValueAtTime(0, t); a.g.gain.linearRampToValueAtTime(rnd(0.12, 0.22), t + d / 2); a.g.gain.linearRampToValueAtTime(0, t + d);
        pan(a.g, -dir, dir, t, d); a.src.stop(t + d + 0.1);
        later(rnd(5, 16), pass);
      })();
    },
    kyukyu: function () {
      MAKE.car();
      (function siren() {
        var c = N.ctx, t = c.currentTime + 0.1, d = 16, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), i;
        o.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 1500;
        for (i = 0; i * 0.65 < d; i++) { // 高い音と低い音を、かわりばんこに。通りすぎると少し低くなる
          var k = i * 0.65 < d / 2 ? 1.02 : 0.975;
          o.frequency.setValueAtTime((i % 2 ? 770 : 960) * k, t + i * 0.65);
        }
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + d / 2); g.gain.linearRampToValueAtTime(0, t + d);
        o.connect(f); f.connect(g); pan(g, -0.7, 0.7, t, d); o.start(t); o.stop(t + d + 0.1); N.nodes.push(o);
        later(rnd(45, 90), siren);
      })();
    },
    eki: function () {
      hum(0.045);
      function clack(t, vol) { // レールのつなぎ目の「ガタン・ゴトン」
        [0, 0.16].forEach(function (dt) {
          var a = noise('bandpass', 140, 1.2);
          a.g.gain.setValueAtTime(0, t + dt); a.g.gain.linearRampToValueAtTime(vol, t + dt + 0.01); a.g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.12);
          a.g.connect(N.out); a.src.stop(t + dt + 0.2);
        });
      }
      (function train() {
        var t = N.ctx.currentTime + 0.1, r = noise('lowpass', 180), s = noise('highpass', 3500), i, x;
        r.g.gain.setValueAtTime(0, t); r.g.gain.linearRampToValueAtTime(0.4, t + 7); r.g.gain.linearRampToValueAtTime(0.05, t + 11); // 入ってくる
        r.g.gain.setValueAtTime(0.05, t + 22); r.g.gain.linearRampToValueAtTime(0.35, t + 27); r.g.gain.linearRampToValueAtTime(0, t + 36); // 出ていく
        r.g.connect(N.out); r.src.stop(t + 37);
        for (i = 0, x = 3; x < 10.5; i++) { clack(t + x, 0.22); x += 0.55 + i * 0.12; }       // だんだん遅く
        for (i = 0, x = 23; x < 34; i++) { clack(t + x, 0.2); x += Math.max(0.45, 1.5 - i * 0.14); } // だんだん速く
        s.g.gain.setValueAtTime(0, t + 11); s.g.gain.linearRampToValueAtTime(0.03, t + 11.3); s.g.gain.linearRampToValueAtTime(0, t + 13); // ブレーキの空気
        s.g.connect(N.out); s.src.stop(t + 14);
        later(rnd(50, 80), train);
      })();
    },
    kansei: function () {
      var a = noise('bandpass', 650, 0.5), b = noise('bandpass', 1500, 0.7), g = N.ctx.createGain();
      a.g.gain.value = 0.14; b.g.gain.value = 0.05; a.g.connect(g); b.g.connect(g); g.gain.value = 0.5; g.connect(N.out);
      (function swell() { // ゆっくり寄せては返す
        var t = N.ctx.currentTime, d = rnd(6, 12);
        g.gain.setTargetAtTime(rnd(0.35, 0.65), t, d / 3); later(d, swell);
      })();
      later(rnd(8, 15), function hit() { // 遠くで「カッ」と当たって、少し遅れて歓声がふくらむ
        var c = N.ctx, t = c.currentTime + 0.1, k = noise('bandpass', 1900, 2);
        k.g.gain.setValueAtTime(0.12, t); k.g.gain.exponentialRampToValueAtTime(0.001, t + 0.06); k.g.connect(N.out); k.src.stop(t + 0.1);
        g.gain.setTargetAtTime(1.5, t + 0.5, 0.6); g.gain.setTargetAtTime(0.5, t + 3, 2.5);
        later(rnd(25, 55), hit);
      });
    },
    ev: function () {
      var c = N.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), w = noise('lowpass', 500);
      o.type = 'sawtooth'; o.frequency.value = 48; f.type = 'lowpass'; f.frequency.value = 170; g.gain.value = 0.05;
      o.connect(f); f.connect(g); g.connect(N.out); o.start(); N.nodes.push(o);
      w.g.gain.value = 0.02; w.g.connect(N.out);
      (function ride() {
        var t = c.currentTime + 0.1, d = rnd(9, 15);
        o.frequency.setTargetAtTime(74, t, 1.2); g.gain.setTargetAtTime(0.11, t, 1.2);          // 動きだす
        o.frequency.setTargetAtTime(48, t + d, 1.2); g.gain.setTargetAtTime(0.05, t + d, 1.2);  // 止まる
        [[784, 0], [659, 0.55]].forEach(function (x) {                                          // 着いた合図「ポーン」
          var b = c.createOscillator(), bg = c.createGain(), s = t + d + 3 + x[1];
          b.frequency.value = x[0]; bg.gain.setValueAtTime(0, s); bg.gain.linearRampToValueAtTime(0.07, s + 0.02); bg.gain.exponentialRampToValueAtTime(0.0005, s + 2.2);
          b.connect(bg); bg.connect(N.out); b.start(s); b.stop(s + 2.3); N.nodes.push(b);
        });
        [5, 10].forEach(function (x) {                                                          // 扉が開いて、閉まる
          var a = noise('bandpass', 700, 0.8), s = t + d + x;
          a.g.gain.setValueAtTime(0, s); a.g.gain.linearRampToValueAtTime(0.05, s + 0.3); a.g.gain.linearRampToValueAtTime(0, s + 1.8);
          a.g.connect(N.out); a.src.stop(s + 2);
        });
        later(d + rnd(16, 24), ride);
      })();
    },
    orgel: function () { // 計算に少し時間がかかるので、できてから鳴らす
      later(0.05, function () {
        var s = N.ctx.createBufferSource(); s.buffer = orgelBuf(N.ctx); s.loop = true; s.connect(N.out); s.start(); N.nodes.push(s);
        N.ready();
      });
      return true;
    },
    touben: function () {
      var S = self.speechSynthesis, i = 0, mine = N;
      var voice = S.getVoices().filter(function (v) { return /^ja/i.test(v.lang); })[0];
      (function say() {
        if (N !== mine) return;
        var u = new SpeechSynthesisUtterance(TOUBEN[i % TOUBEN.length]); i++;
        u.lang = 'ja-JP'; if (voice) u.voice = voice; u.rate = 0.7; u.pitch = 0.8; u.volume = Math.max(0.02, N.level());
        u.onend = function () { later(i % TOUBEN.length === 0 ? 6 : 1.6, say); };
        u.onerror = u.onend;
        S.speak(u);
      })();
      hum(0.03);
    }
  };

  // 区歌のオルゴール：1回ぶんを計算し、つなぎ目なしでくり返す（tools/orgel.py と同じ作り）
  function orgelBuf(ctx) {
    var SR = 22050, U = 60 / 56 / 4, ev = [], pos = 0, cache = {};
    K.melody.split('|').forEach(function (bar) {
      var b = bar.trim().split(/\s+/);
      for (var j = 0; j < b.length; j += 2) {
        if (b[j] !== 'R' && b[j].slice(-1) !== '+') ev.push([pos, midi(b[j]) + 12, 1]);
        pos += +b[j + 1];
      }
    });
    (K.chords + '|C C').split('|').forEach(function (c, i) { // 最後の1小節は、頭に戻るためのつなぎ
      var p = c.trim().split(/\s+/), a = K.tones[p[0]].split(' ').map(midi), b = K.tones[p[1]].split(' ').map(midi);
      ev.push([i * 8, a[0] + 12, 0.30]); ev.push([i * 8 + 4, (p[0] === p[1] ? b[2] : b[0]) + 12, 0.24]);
    });
    var len = Math.floor(41 * 8 * U * SR), out = new Float32Array(len), wet = new Float32Array(len), i, peak = 0;
    function tine(m) {
      if (cache[m]) return cache[m];
      var f = 440 * Math.pow(2, (m - 69) / 12), n = SR * 5, s = new Float32Array(n), life = 1.6 * Math.pow(523 / f, 0.35), w = 2 * Math.PI * f / SR;
      for (var k = 0; k < n; k++) {
        var t = k / SR;
        s[k] = Math.sin(w * k) * Math.exp(-t / life) + 0.22 * Math.sin(2 * w * k) * Math.exp(-t / (life * 0.4)) +
          0.05 * Math.sin(3.01 * w * k) * Math.exp(-t / (life * 0.2)) + 0.025 * Math.sin(5.43 * w * k) * Math.exp(-t / 0.04);
        if (k < 130) s[k] *= k / 130;
      }
      return (cache[m] = s);
    }
    ev.forEach(function (e) {
      var s = tine(e[1]), off = Math.floor(e[0] * U * SR), v = e[2];
      for (var k = 0; k < s.length; k++) out[(off + k) % len] += v * s[k]; // 余韻は頭に回りこませる
    });
    [[0.031, 0.25], [0.047, 0.18], [0.083, 0.12], [0.127, 0.08]].forEach(function (x) { // 箱の響き
      var d = Math.floor(x[0] * SR); for (var k = 0; k < len; k++) wet[(k + d) % len] += out[k] * x[1];
    });
    for (i = 0; i < len; i++) { out[i] += wet[i]; peak = Math.max(peak, Math.abs(out[i])); }
    for (i = 0; i < len; i++) out[i] *= 0.8 / peak;
    var buf = ctx.createBuffer(1, len, SR); buf.getChannelData(0).set(out); return buf;
  }

  // ── 流す・止める ──
  function stop() {
    if (!N) return;
    var n = N; N = null;
    clearInterval(n.tick); n.timers.forEach(clearTimeout);
    if (self.speechSynthesis) self.speechSynthesis.cancel();
    n.nodes.forEach(function (x) { try { x.stop(); } catch (e) {} });
    if (n.lock) n.lock.release().catch(function () {});
    document.removeEventListener('visibilitychange', n.relock);
    n.ctx.close().catch(function () {});
  }
  function start(id) {
    stop();
    var AC = self.AudioContext || self.webkitAudioContext;
    if (!AC || (id === 'touben' && !self.speechSynthesis)) { st.msg = 'この端末では、この音を鳴らす仕組みが使えませんでした。'; build(); return; }
    var ctx = new AC(); if (ctx.resume) ctx.resume().catch(function () {});
    var out = ctx.createGain(), an = ctx.createAnalyser(); an.fftSize = 512;
    out.connect(ctx.destination); out.connect(an);
    var total = st.min * 60, fade = Math.min(60, total / 5), t0 = Date.now();
    var bus = ctx.createGain(); bus.gain.value = id === 'orgel' ? 1 : 2.5; bus.connect(out); // まちの音は小さく作ってあるので持ち上げる
    N = { ctx: ctx, out: bus, an: an, id: id, nodes: [], timers: [], noise: noiseBuf(ctx), buf: new Uint8Array(512) };
    var mine = N;
    N.level = function () { var left = total - (Date.now() - t0) / 1000; return Math.max(0, Math.min(1, left / fade)); };
    N.relock = function () { // 画面をつけたままにする（消えると音が止まる端末があるため）
      if (document.hidden || N !== mine || !navigator.wakeLock) return;
      navigator.wakeLock.request('screen').then(function (l) { if (N === mine) N.lock = l; else l.release(); }).catch(function () {});
    };
    N.relock(); document.addEventListener('visibilitychange', N.relock);
    N.ready = function () { if (N === mine) { N.wait = false; build(); } };
    st.msg = ''; N.wait = !!MAKE[id]();
    N.tick = setInterval(function () {
      var left = total - (Date.now() - t0) / 1000;
      if (left <= 0) { stop(); st.msg = 'おやすみなさい。音は静かに消えました。'; build(); return; }
      out.gain.setTargetAtTime(N.level(), ctx.currentTime, 0.5); // 終わりが近づくと、少しずつ小さく
      var el = root.querySelector('#nn-left'), bar = root.querySelector('#nn-bar');
      if (el) el.textContent = 'あと ' + Math.floor(left / 60) + '分' + ('0' + Math.floor(left % 60)).slice(-2) + '秒';
      if (bar) { an.getByteTimeDomainData(N.buf); var pk = 0; for (var i = 0; i < 512; i++) pk = Math.max(pk, Math.abs(N.buf[i] - 128)); bar.style.width = Math.min(100, pk * 2) + '%'; }
    }, 500);
    build();
  }

  // ── 画面 ──
  function build() {
    var playing = N && SOUNDS.filter(function (s) { return s.id === N.id; })[0];
    setKids(root,
      st.msg ? h('div', { class: 'empty', text: st.msg }) : null,
      playing ? h('div', { class: 'result nn-now' },
        h('p', { class: 'nn-name', text: playing.name }),
        h('p', { id: 'nn-left', class: 'nn-left', text: N.wait ? '音を用意しています…' : 'あと ' + st.min + '分00秒' }),
        playing.id === 'touben' ? null : h('div', { class: 'nn-meter', 'aria-hidden': 'true' }, h('i', { id: 'nn-bar' })),
        h('p', { class: 'small', text: '時間が来ると、音は少しずつ小さくなって消えます。画面はつけたままにしてください（消えると、音が止まることがあります）。消音（マナー）モードだと、音が出ないことがあります。' }),
        h('button', { class: 'btn', type: 'button', onclick: function () { stop(); build(); } }, '止める')) : null,
      h('span', { class: 'lbl', text: '消えるまでの時間' }),
      h('div', { class: 'seg', role: 'group' }, [15, 30, 60].map(function (m) {
        return h('button', { type: 'button', 'aria-pressed': String(st.min === m), onclick: function () { st.min = m; if (N) start(N.id); else build(); } }, m + '分');
      })),
      h('span', { class: 'lbl', text: '音をえらぶ（押すと流れます）' }),
      h('ul', { class: 'nn-list' }, SOUNDS.map(function (s) {
        return h('li', null, h('button', { type: 'button', 'aria-pressed': String(!!N && N.id === s.id), onclick: function () { start(s.id); } },
          h('b', { text: s.name }), h('span', { text: s.desc })));
      }), h('li', null, h('div', { class: 'nn-wait' },
        h('b', { text: '質問の棒読み（30分）' }), h('span', { text: '声：作者。録音ができたら、ここに入ります（準備中）' })))),
      h('p', { class: 'small', text: '音はすべて、この端末の中で計算して作っています。録音や既存の音源は使っていません。実在の発車メロディー・放送・場内の音楽はまねていません。それらしい雰囲気の音です。' }),
      h('p', { class: 'small', text: '「答弁ふう子守唄」の文は自作です。実在の答弁や職員の言葉ではありません。声は、端末に入っている機械の声です。' }),
      h('p', { class: 'small', text: 'オルゴールの旋律は、区が公表している楽譜のとおりです。伴奏は新しく作りました。区の音源と編曲は使っていません。' }),
      h('p', { class: 'small', text: '赤ちゃんの耳のために、音量は小さめに、端末は少し離して置いてください。' }));
  }

  self.Bunkyo.register('nenne', {
    mount: function (el, a) {
      root = el; api = a; h = a.h;
      st = st || { min: 30, msg: '' };
      if (!document.getElementById('nenne-css')) document.head.append(h('link', { id: 'nenne-css', rel: 'stylesheet', href: './apps/nenne.css' }));
      build();
    },
    unmount: function () { stop(); if (st) st.msg = ''; }
  });
})();
