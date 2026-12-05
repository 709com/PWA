// このファイルは、四番窓口「区歌カラオケ」です。
// 文京区歌の歌詞を出し、ピアノふうの伴奏（その場で計算して作る音）に合わせて歌えます。
// マイクは、歌の音の高さをその場で測るためだけに使います。録音・送信・保存はしません。
// 歌詞と旋律は data/kuka.js にあります（変えていません）。区の音源と編曲は使っていません。
(function () {
  'use strict';
  var K = self.BK_KUKA, root, api, h, st, P = null, night = null;
  var SR = 22050, U = 60 / K.bpm / 4, LEAD = 16; // LEAD：歌い出しまでの間（約2秒）
  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(n) { var m = /^([A-G])(\d)/.exec(n); return NOTE[m[1]] + 12 * (+m[2] + 1); }
  function setKids(el) { el.replaceChildren.apply(el, [].slice.call(arguments, 1).filter(Boolean)); }

  // ── 曲の組み立て（どの音を、いつ鳴らすか） ──
  function timeline(verses) {
    var bars = K.melody.split('|').map(function (s) { return s.trim().split(/\s+/); });
    var chords = K.chords.split('|').map(function (s) { return s.trim().split(/\s+/); });
    var back = [], guide = [], notes = [], lines = [], pos = LEAD, v;
    function backing(start, prog) { // 半小節ごとに、低い音→和音
      prog.forEach(function (pr, i) {
        pr.forEach(function (c, half) {
          var t = K.tones[c].split(' ').map(midi), p = start + i * 8 + half * 4;
          back.push([p, t[0] - 12 - (half === 0 || c === 'Dm' ? 0 : 5), 3.2, 0.55, 0.8]);
          t.slice(1).forEach(function (m) { back.push([p + 2, m, 1.7, 0.26, 0.8]); });
        });
      });
      return start + prog.length * 8;
    }
    [8, 12].forEach(function (q) { // 歌い出しの合図：最初の音（ソ）を、直前の2拍で2回
      back.push([q, midi('G4'), 3, 0.45, 0.9]); back.push([q, midi('G4') + 12, 3, 0.22, 0.9]);
    });
    for (v = 0; v < verses; v++) {
      if (v > 0) { // 間奏2小節
        [[0, 'E4'], [4, 'G4'], [8, 'D5'], [12, 'G4']].forEach(function (x) { back.push([pos + x[0], midi(x[1]) + 12, 3.6, 0.5, 1.1]); });
        pos = backing(pos, [['C', 'C'], ['G', 'G']]);
      }
      var p = pos, cur = null;
      K.lineAt.forEach(function (at, i) { lines.push({ u: pos + at, v: v, i: i }); });
      bars.forEach(function (b) {
        for (var j = 0; j < b.length; j += 2) {
          var n = +b[j + 1];
          if (b[j].slice(-1) === '+' && cur) { cur[2] += n; cur.note.len += n; }
          else if (b[j] !== 'R') {
            cur = [p, midi(b[j]) + 12, n * 0.95, 0.75, 1.1]; // ガイドは1オクターブ上
            cur.note = { u: p, len: n, m: midi(b[j]) };
            guide.push(cur); notes.push(cur.note);
          }
          p += n;
        }
      });
      pos = backing(pos, chords);
    }
    ['C3', 'G3', 'E4', 'C5'].forEach(function (m) { back.push([pos, midi(m), 14, 0.5, 0.9]); }); // 結びの和音
    return { back: back, guide: guide, notes: notes, lines: lines, end: pos, dur: pos * U + 3.5 };
  }

  // ── 音を計算で作る（ピアノふう。録音は使わない） ──
  function tone(cache, m, du, bright) {
    var key = m + '|' + du + '|' + bright; if (cache[key]) return cache[key];
    var f = 440 * Math.pow(2, (m - 69) / 12), dur = du * U, n = Math.floor(SR * (dur + 0.5)), s = new Float32Array(n);
    var life = 2.4 * Math.sqrt(262 / f), k, i;
    for (k = 1; k < 15; k++) {
      var fk = k * f * Math.sqrt(1 + 0.0004 * k * k); if (fk > 9000) break;
      var a = Math.exp(-k / (7 * bright)) / Math.pow(k, 0.9), d = Math.exp(-1 / (SR * life / (1 + 0.38 * (k - 1))));
      var w1 = 2 * Math.PI * fk / SR, w2 = w1 * 1.0007;
      for (i = 0; i < n; i++) { s[i] += a * (Math.sin(w1 * i) + 0.6 * Math.sin(w2 * i + 0.4)); a *= d; }
    }
    var at = 0.004 * SR, rel = Math.exp(-1 / (0.11 * SR)), g = 1, nd = Math.floor(dur * SR);
    for (i = 0; i < n; i++) { if (i < at) s[i] *= i / at; if (i >= nd) { g *= rel; s[i] *= g; } }
    return (cache[key] = s);
  }
  function mix(cache, events, len) {
    var out = new Float32Array(len), wet = new Float32Array(len);
    events.forEach(function (e) {
      var s = tone(cache, e[1], e[2], e[4]), off = Math.floor(e[0] * U * SR), n = Math.min(s.length, len - off), v = e[3];
      for (var i = 0; i < n; i++) out[off + i] += v * s[i];
    });
    [[0.037, 0.22], [0.061, 0.16], [0.109, 0.11], [0.173, 0.07]].forEach(function (x) { // 響きを少し
      var k = Math.floor(x[0] * SR), g = x[1];
      for (var i = k; i < len; i++) wet[i] += out[i - k] * g;
    });
    for (var i = 0; i < len; i++) out[i] += wet[i];
    return out;
  }
  function render(ctx, verses) {
    var tl = timeline(verses), len = Math.floor(tl.dur * SR), cache = {};
    var a = mix(cache, tl.back, len), b = mix(cache, tl.guide, len), peak = 0, i;
    for (i = 0; i < len; i++) peak = Math.max(peak, Math.abs(a[i] + b[i]));
    var bufs = [a, b].map(function (x) {
      for (i = 0; i < len; i++) x[i] *= 0.8 / peak;
      var buf = ctx.createBuffer(1, len, SR); buf.getChannelData(0).set(x); return buf;
    });
    tl.back = tl.guide = null;
    return { tl: tl, back: bufs[0], guide: bufs[1] };
  }

  // ── 声の高さを測る（その場の計算だけ） ──
  function pitch(buf, sr) {
    var n = buf.length, i, t, e = 0;
    for (i = 0; i < n; i++) e += buf[i] * buf[i];
    if (Math.sqrt(e / n) < 0.012) return 0; // 小さすぎる音は数えない
    var lo = Math.floor(sr / 1000), hi = Math.min(Math.floor(sr / 75), n >> 1), W = n - hi, v = new Float32Array(hi + 2), top = 0;
    for (t = lo - 1; t <= hi + 1; t++) {
      var ac = 0, m = 0;
      for (i = 0; i < W; i++) { ac += buf[i] * buf[i + t]; m += buf[i] * buf[i] + buf[i + t] * buf[i + t]; }
      v[t] = m ? 2 * ac / m : 0;
    }
    for (t = lo; t <= hi; t++) if (v[t] > v[t - 1] && v[t] >= v[t + 1] && v[t] > top) top = v[t];
    if (top < 0.6) return 0; // はっきりした音の高さがない
    for (t = lo; t <= hi; t++) {
      if (v[t] > v[t - 1] && v[t] >= v[t + 1] && v[t] >= 0.85 * top) {
        var den = v[t - 1] - 2 * v[t] + v[t + 1], x = t + (den ? 0.5 * (v[t - 1] - v[t + 1]) / den : 0);
        return 69 + 12 * Math.log2(sr / x / 440);
      }
    }
    return 0;
  }

  // ── 止める ──
  function stopPlay() {
    if (!P) return;
    cancelAnimationFrame(P.raf);
    (P.srcs || []).forEach(function (s) { try { s.onended = null; s.stop(); } catch (e) {} });
    if (P.stream) P.stream.getTracks().forEach(function (t) { t.stop(); });
    if (P.ctx) P.ctx.close().catch(function () {});
    P = null;
  }
  function stopNight() {
    if (!night) return;
    clearInterval(night.timer);
    (night.srcs || []).forEach(function (s) { try { s.stop(); } catch (e) {} });
    if (night.lock) night.lock.release().catch(function () {});
    document.removeEventListener('visibilitychange', night.relock);
    if (night.ctx) night.ctx.close().catch(function () {});
    night.el.remove(); night = null;
  }
  function newCtx() {
    var AC = self.AudioContext || self.webkitAudioContext; if (!AC) return null;
    var ctx = new AC(); if (ctx.resume) ctx.resume().catch(function () {});
    return ctx;
  }
  function play(ctx, r, guideOn, loop) {
    var gg = ctx.createGain(); gg.gain.value = guideOn ? 1 : 0; gg.connect(ctx.destination);
    var t0 = ctx.currentTime + 0.15;
    var srcs = [[r.back, ctx.destination], [r.guide, gg]].map(function (x) {
      var s = ctx.createBufferSource(); s.buffer = x[0]; s.loop = !!loop; s.connect(x[1]); s.start(t0); return s;
    });
    return { srcs: srcs, t0: t0, gg: gg };
  }

  // ── 歌う ──
  function start() {
    var ctx = newCtx();
    if (!ctx) { st.msg = 'この端末では、音を鳴らす仕組みが使えませんでした。'; build(); return; }
    P = { ctx: ctx, exp: 0, hit: 0, voiced: 0, ni: 0 };
    var mine = P;
    setKids(root, h('div', { class: 'empty', text: '伴奏を用意しています…' }));
    var mic = (st.score && navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
      ? navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } }).catch(function () { return null; })
      : Promise.resolve(null);
    mic.then(function (stream) {
      if (P !== mine) { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      P.stream = stream; P.noMic = st.score && !stream;
      if (stream) {
        P.an = ctx.createAnalyser(); P.an.fftSize = 2048;
        ctx.createMediaStreamSource(stream).connect(P.an);
        P.buf = new Float32Array(P.an.fftSize);
      }
      setTimeout(function () { // 「用意しています」を先に画面に出してから計算する
        if (P !== mine) return;
        var r = render(ctx, st.verses), pl = play(ctx, r, st.guide, false);
        P.tl = r.tl; P.srcs = pl.srcs; P.t0 = pl.t0; P.gg = pl.gg;
        pl.srcs[0].onended = function () { if (P === mine) finish(); };
        stage(); tick();
      }, 60);
    });
  }
  function lineEls(v) {
    return K.verses[v].map(function (parts) {
      return h('p', { class: 'ln' }, parts.map(function (x) {
        return Array.isArray(x) ? h('ruby', null, x[0], h('rt', null, x[1])) : x;
      }));
    });
  }
  function stage() {
    P.count = h('p', { class: 'kk-count', 'aria-live': 'off' });
    P.verse = h('p', { class: 'kk-verse' });
    P.box = h('div', { class: 'kk-lyrics' });
    P.live = h('p', { class: 'kk-live' });
    P.shown = -1;
    var gbtn = h('button', { class: 'btn line', type: 'button', onclick: function () {
      st.guide = !st.guide; P.gg.gain.value = st.guide ? 1 : 0; gbtn.textContent = 'ガイド（旋律）：' + (st.guide ? 'あり' : 'なし') + '　切り替える';
    } }, 'ガイド（旋律）：' + (st.guide ? 'あり' : 'なし') + '　切り替える');
    setKids(root, P.count, P.box, P.live,
      P.noMic ? h('p', { class: 'small', text: 'マイクが使えなかったので、採点なしで流しています。' }) : null,
      gbtn,
      h('button', { class: 'btn', type: 'button', onclick: function () { stopPlay(); build(); } }, 'やめる'));
    showVerse(0);
  }
  function showVerse(v) {
    P.shown = v; P.els = lineEls(v);
    P.box.replaceChildren.apply(P.box, [h('p', { class: 'kk-verse', text: (v === 0 ? '一番' : '二番') })].concat(P.els));
  }
  function tick() {
    if (!P) return;
    P.raf = requestAnimationFrame(tick);
    var t = P.ctx.currentTime - P.t0, u = t / U, L = P.tl.lines, i, cur = null;
    // 歌い出しまでの数え（3・2・1）
    var beat = Math.floor(u / 4), c = u < 0 ? '' : beat === 0 ? '・' : beat < 4 ? String(4 - beat) : '';
    if (P.count.textContent !== c) P.count.textContent = c;
    for (i = 0; i < L.length; i++) if (L[i].u - 2 <= u) cur = L[i]; // 少し早めに次の行へ
    if (!cur) cur = { v: 0, i: -1 };
    if (cur.v !== P.shown) showVerse(cur.v);
    P.els.forEach(function (el, j) {
      var cls = 'ln' + (j === cur.i ? ' now' : j < cur.i ? ' done' : '');
      if (el.className !== cls) el.className = cls;
    });
    if (!P.an || t - (P.last || 0) < 0.06) return;
    P.last = t;
    // 採点：いま鳴っているはずの音と、声の高さを比べる（オクターブの違いは問わない）
    var us = (t - 0.1) / U, N = P.tl.notes;
    while (P.ni < N.length && N[P.ni].u + N[P.ni].len <= us) P.ni++;
    var note = N[P.ni];
    if (!note || us < note.u || (us - note.u) * U < 0.12) return; // 休みと、音の変わり目は数えない
    P.an.getFloatTimeDomainData(P.buf);
    var p = pitch(P.buf, P.ctx.sampleRate), ok = false;
    P.exp++;
    if (p) {
      P.voiced++;
      // 歌の早い・遅い（とイヤホンの音の遅れ）を見込んで、前後0.3秒までの音とも比べる
      [0, -0.15, 0.15, -0.3, 0.3].forEach(function (dt) {
        var x = us + dt / U, j = P.ni;
        while (j > 0 && N[j].u > x) j--;
        while (j < N.length - 1 && N[j].u + N[j].len <= x) j++;
        var d = (((p - N[j].m) % 12) + 12) % 12; if (d > 6) d = 12 - d;
        if (d <= 1) ok = true;
      });
      if (ok) P.hit++;
    }
    var msg = p ? (ok ? '声：合っています' : '声：ひろえています') : '声：……';
    if (P.live.textContent !== msg) P.live.textContent = msg;
  }
  function finish() {
    var res = { verses: st.verses, score: null };
    if (P.an && P.exp > 20) {
      // 息つぎの分を見込んで、合っていた割合を1.25倍して100点満点に直す（目安）
      res.score = Math.min(100, Math.round(P.hit / P.exp * 125));
      res.heard = P.voiced > P.exp * 0.1;
    }
    res.noMic = P.noMic;
    stopPlay(); st.result = res; st.url = null; build();
    root.scrollIntoView({ block: 'start' });
  }
  function grade(s) { return s >= 90 ? '区歌師範' : s >= 75 ? '区歌上手' : s >= 60 ? '区歌認定' : null; }

  // ── 歌唱認定書（1枚の画像） ──
  function certify() {
    var R = st.result; if (!R || R.score == null) return;
    var W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var c = cv.getContext('2d'), M = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif', G = '"Hiragino Sans","Noto Sans JP",sans-serif';
    var INK = '#1b1a17', SHU = '#b3271f', SUB = '#5a5549';
    c.fillStyle = '#f6f1e3'; c.fillRect(0, 0, W, H);
    c.strokeStyle = INK; c.lineWidth = 7; c.strokeRect(38, 38, W - 76, H - 76);
    c.lineWidth = 2; c.strokeRect(56, 56, W - 112, H - 112);
    c.textBaseline = 'alphabetic';
    function text(s, x, y, font, align, color) { c.font = font; c.textAlign = align || 'center'; c.fillStyle = color || INK; c.fillText(s, x, y); }
    var d = api.today().replace(/-/g, ''), t = new Date();
    text('歌認第 ' + d + '-' + ('0' + t.getHours()).slice(-2) + ('0' + t.getMinutes()).slice(-2) + ' 号', W - 96, 128, '28px ' + G, 'right', SUB);
    text('歌 唱 認 定 書', W / 2, 270, '700 96px ' + M);
    c.fillStyle = INK; c.fillRect(W / 2 - 220, 300, 440, 3);
    text('あなたは、文京区歌（' + (R.verses === 2 ? '一番・二番' : '一番') + '）を', W / 2, 430, '46px ' + M);
    text('最後まで歌いきり、', W / 2, 500, '46px ' + M);
    text(String(R.score), W / 2 - 40, 720, '700 200px ' + M, 'center', SHU);
    c.font = '700 200px ' + M; var w = c.measureText(String(R.score)).width;
    text('点', W / 2 - 40 + w / 2 + 50, 716, '700 64px ' + M);
    text('「' + grade(R.score) + '」', W / 2, 850, '700 72px ' + M);
    text('の腕前であることを、ここに認定します。', W / 2, 940, '40px ' + M);
    text('文京区歌　作詞 ' + K.credit.words + '　作曲 ' + K.credit.music, W / 2, 1000, '26px ' + G, 'center', SUB);
    var wareki = new Intl.DateTimeFormat('ja-JP-u-ca-japanese', { timeZone: 'Asia/Tokyo', era: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(t);
    text(wareki, 110, 1100, '36px ' + M, 'left');
    text('文京区民アプリ　区歌カラオケ窓口', 110, 1156, '36px ' + M, 'left');
    c.save(); c.translate(880, 1100); c.rotate(-0.09); c.strokeStyle = SHU; c.lineWidth = 9; c.globalAlpha = 0.9;
    c.strokeRect(-70, -70, 140, 140);
    text('本', 0, -6, '700 60px ' + M, 'center', SHU); text('家', 0, 54, '700 60px ' + M, 'center', SHU);
    c.restore();
    text('この認定書は冗談です。効力はありません。採点は、音の高さをもとにした目安です。', W / 2, 1236, '21px ' + G, 'center', SUB);
    text('制作：ぶんきょう子育て.ネット　／　文京区の公式のものではありません', W / 2, 1270, '21px ' + G, 'center', SUB);
    cv.toBlob(function (blob) {
      var box = root.querySelector('#kuka-cert'); if (!box || !blob) return;
      if (st.url) URL.revokeObjectURL(st.url);
      st.url = URL.createObjectURL(blob);
      var file = new File([blob], 'kasho-ninteisho.png', { type: 'image/png' });
      var canShare = navigator.canShare && navigator.canShare({ files: [file] });
      box.replaceChildren(
        h('img', { src: st.url, alt: '歌唱認定書：文京区歌 ' + R.score + '点 ' + grade(R.score) }),
        canShare
          ? h('button', { class: 'btn', type: 'button', onclick: function () { navigator.share({ files: [file] }).catch(function () {}); } }, '画像を保存・共有する')
          : h('a', { class: 'btn', href: st.url, download: 'kasho-ninteisho.png' }, '画像を保存する'),
        h('p', { class: 'small', text: '画像を長押ししても保存できます。' }));
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 'image/png');
  }

  // ── 枕元モード（決めた時刻に区歌を鳴らす。画面をつけたままのときだけ動く） ──
  function startNight() {
    var m = /^(\d\d):(\d\d)$/.exec(st.alarm || ''); if (!m) return;
    var ctx = newCtx(); if (!ctx) return;
    var at = new Date(); at.setHours(+m[1], +m[2], 0, 0); if (at <= new Date()) at.setDate(at.getDate() + 1);
    var keep = ctx.createOscillator(), kg = ctx.createGain(); kg.gain.value = 0.0001; // 音の出口を眠らせないための、聞こえない音
    keep.connect(kg); kg.connect(ctx.destination); keep.start();
    var clock = h('p', { class: 'clock' }), info = h('p', { class: 'at' }), lockMsg = h('p'), btn = h('button', { type: 'button', onclick: stopNight }, 'やめる');
    var el = h('div', { class: 'kk-night', role: 'dialog', 'aria-label': '枕元モード' }, clock, info,
      h('p', { text: '画面は、このままにしてください。このアプリを閉じたり、画面を消したりすると鳴りません。' }),
      h('p', { text: '消音（マナー）モードや、音量がゼロのときも鳴りません。充電しながらお使いください。' }),
      h('p', { text: '大事な朝は、いつもの目覚ましも一緒にかけてください。' }),
      lockMsg, btn);
    document.body.append(el);
    night = { ctx: ctx, el: el, at: at, r: null };
    var mine = night;
    night.relock = function () {
      if (document.hidden || night !== mine) return;
      if (!navigator.wakeLock) { lockMsg.textContent = 'この端末では、画面をつけたままにする仕組みが使えません。設定の「自動ロック」を「なし」にしてください。'; return; }
      navigator.wakeLock.request('screen').then(function (l) { if (night === mine) { night.lock = l; lockMsg.textContent = ''; } else l.release(); })
        .catch(function () { lockMsg.textContent = '画面をつけたままにできませんでした。設定の「自動ロック」を「なし」にしてください。'; });
    };
    night.relock();
    document.addEventListener('visibilitychange', night.relock);
    setTimeout(function () { if (night === mine) night.r = render(ctx, 2); }, 300);
    var hm = function (d) { return d.getHours() + '時' + ('0' + d.getMinutes()).slice(-2) + '分'; };
    var beat = function () {
      var now = new Date(); clock.textContent = hm(now);
      if (night.srcs) return;
      info.textContent = hm(at) + 'に、文京区歌が鳴ります';
      if (now >= at && night.r) {
        if (ctx.resume) ctx.resume().catch(function () {});
        night.srcs = play(ctx, night.r, true, true).srcs;
        el.className = 'kk-night ring'; info.textContent = hm(at) + 'です。おはようございます'; btn.textContent = '止める';
      }
    };
    beat(); night.timer = setInterval(beat, 1000);
  }

  // ── 画面 ──
  function build() {
    var seg = function (items, key) {
      return h('div', { class: 'seg', role: 'group' }, items.map(function (it) {
        return h('button', { type: 'button', 'aria-pressed': String(st[key] === it[0]), onclick: function () { st[key] = it[0]; build(); } }, it[1]);
      }));
    };
    var R = st.result, res = null;
    if (R) {
      var g = R.score == null ? null : grade(R.score);
      res = h('div', { class: 'result' },
        R.score == null
          ? h('p', { text: R.noMic ? 'マイクが使えなかったので、採点はしていません。最後まで、おつかれさまでした。' : '採点なしで歌いました。最後まで、おつかれさまでした。' })
          : [h('p', { class: 'kk-score' }, h('b', { text: String(R.score) }), h('span', { text: ' 点' })),
            h('p', { text: g ? '「' + g + '」と認めます。' : (R.heard ? 'あと一歩です。認定は60点から。もう一度、窓口へどうぞ。' : '声がほとんど届きませんでした。マイクに近づいて、もう一度どうぞ。') }),
            h('p', { class: 'small', text: '採点は、音の高さだけを見た目安です。スピーカーの音をマイクがひろうと、甘く出ることがあります。イヤホンを使うと正確になります。' }),
            g ? h('button', { class: 'btn', type: 'button', onclick: certify }, '歌唱認定書にする') : null,
            h('div', { class: 'cert', id: 'kuka-cert' })]);
    }
    setKids(root,
      h('p', { class: 'kk-credit', text: '文京区歌　作詞 ' + K.credit.words + '　作曲 ' + K.credit.music }),
      st.msg ? h('div', { class: 'empty', text: st.msg }) : null,
      res,
      h('span', { class: 'lbl', text: '歌うところ' }),
      seg([[1, '一番だけ'], [2, '一番と二番']], 'verses'),
      h('span', { class: 'lbl', text: 'ガイド（旋律の音）' }),
      seg([[true, 'あり'], [false, 'なし']], 'guide'),
      h('span', { class: 'lbl', text: '採点' }),
      seg([[true, 'する'], [false, 'しない']], 'score'),
      st.score ? h('div', { class: 'box' },
        h('p', { text: 'このあと、マイクを使ってよいか聞かれます。歌の音の高さを、その場で測るためだけに使います。録音はせず、外に送らず、保存もしません。' })) : null,
      h('button', { class: 'btn', type: 'button', onclick: start }, R ? 'もう一度、歌う' : '伴奏をはじめる'),
      h('p', { class: 'small', text: '前奏はありません。約2秒の間と合図の音（ソを2回）のあと、歌い出しです。消音（マナー）モードだと、音が出ないことがあります。' }),
      h('div', { class: 'kk-lyrics' }, [h('p', { class: 'kk-verse', text: '一番' })].concat(lineEls(0), [h('p', { class: 'kk-verse', text: '二番' })], lineEls(1))),
      h('h2', { class: 'kk-h', text: '枕元モード' }),
      h('p', { text: '決めた時刻に、文京区歌（ガイドつき）が鳴ります。止めるまで、くり返します。' }),
      h('div', { class: 'box' },
        h('p', { text: 'できないこと：このアプリを閉じたり、画面を消したりすると鳴りません。画面をつけたまま、枕元に置く必要があります。ふつうの目覚ましの代わりにはなりません。' })),
      h('label', { class: 'lbl', for: 'kuka-time', text: '鳴らす時刻' }),
      h('input', { class: 'kk-time', id: 'kuka-time', type: 'time', value: st.alarm, onchange: function (e) { st.alarm = e.target.value; } }),
      h('button', { class: 'btn line', type: 'button', onclick: startNight }, 'この時刻に鳴らす（画面はつけたまま）'),
      h('h2', { class: 'kk-h', text: 'この窓口について' }),
      h('p', { class: 'small', text: '歌詞と旋律は、区が公表している資料のとおりです。変えていません。伴奏と合図の音は、このアプリのために新しく作りました。区が配っている音源と、楽譜の伴奏（編曲）は使っていません。' }),
      h('p', { class: 'small' }, '歌詞の資料（文京区のサイト）：', h('a', { href: K.lyricsUrl, target: '_blank', rel: 'noopener', text: K.lyricsUrl })));
  }

  self.Bunkyo.register('kuka', {
    mount: function (el, a) {
      root = el; api = a; h = a.h;
      st = st || { verses: 1, guide: true, score: true, alarm: '06:30', result: null, msg: '' };
      if (!document.getElementById('kuka-css')) document.head.append(h('link', { id: 'kuka-css', rel: 'stylesheet', href: './apps/kuka.css' }));
      build();
    },
    unmount: function () { stopPlay(); stopNight(); if (st && st.url) { URL.revokeObjectURL(st.url); st.url = null; } }
  });
})();
