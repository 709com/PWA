// このファイルは、六番窓口「没案コーナー」です。
// このアプリを作る途中で、採用されなかった案を並べます（どれも本当にあった没案です）。
// 「復活希望」を押すと、公式LINEに送る文が用意されます。送るかどうかは本人が決めます。アプリは数を数えず、何も保存・送信しません。
(function () {
  'use strict';
  var root, api, h;
  var LIST = [
    { no: '一', name: '六角形のアイコン', plan: 'ホーム画面のアイコンを、金色の六角形にする案。', why: '作って並べてみたところ、四角い金縁のほうがよかったため。' },
    { no: '二', name: 'ラッパの伴奏', plan: '区歌カラオケの伴奏を、ラッパのような音で鳴らす案。', why: '聞いてみたら、だめでした。ピアノになりました。' },
    { no: '三', name: 'カラオケの前奏', plan: '歌い出しの前に、ちゃんとした前奏をつける案。', why: '「前奏いらないや」の一声により。いまは約2秒の間と、合図の音だけです。' },
    { no: '四', name: '速いオルゴール', plan: '寝かしつけのオルゴールを、もとの歌と同じ速さで鳴らす案。', why: '寝かしつけには速すぎたため。調べ直して、半分の速さ（1分間に56拍）になりました。' },
    { no: '五', name: '富士神社の標高で換算', plan: '高さを「富士神社（駒込）何個分」で表す案。', why: '標高を、公的な資料で確かめられなかったため。数字に自信がないものは出さない決まりです。' },
    { no: '六', name: '25メートルプール換算', plan: '広さを「25メートルプール何面分」で表す案。', why: '幅の決まりを、公式の規則で確かめられなかったため。' },
    { no: '七', name: '東京ドーム何杯分', plan: '体積を「東京ドーム何杯分」で表す案。', why: '確かめられた数字が、まだないため。見つかりしだい、復活の見込みがあります。' }
  ];
  function build() {
    var C = api.config, oa = 'https://line.me/R/oaMessage/' + encodeURIComponent('@' + C.LINE_URL.split('@')[1]) + '/?';
    root.replaceChildren(
      h('p', { text: 'このアプリを作る途中で、採用されなかった案たちです。どれも、本当にあった没案です。' }),
      h('ul', { class: 'bt-list' }, LIST.map(function (x) {
        var msg = '【復活希望】没案 第' + x.no + '号「' + x.name + '」の復活を希望します。';
        return h('li', { class: 'bt-card' },
          h('span', { class: 'bt-stamp', 'aria-label': '没', text: '没' }),
          h('p', { class: 'bt-no', text: '没案 第' + x.no + '号' }),
          h('h2', { text: x.name }),
          h('dl', null, h('dt', { text: '案' }), h('dd', { text: x.plan }), h('dt', { text: '没の理由' }), h('dd', { text: x.why })),
          h('a', { class: 'btn line', href: oa + encodeURIComponent(msg), target: '_blank', rel: 'noopener' }, '復活希望（公式LINEが開きます）'));
      })),
      h('p', { class: 'small', text: '「復活希望」を押すと、公式LINEに送る文が用意されます。送るかどうかは、あなたが決めます。このアプリは、押した回数を数えたり、保存したりしません。' }),
      h('p', { class: 'small', text: '希望の多い案は、作者に届きます。復活をお約束するものではありません。' }));
  }
  self.Bunkyo.register('botsu', {
    mount: function (el, a) {
      root = el; api = a; h = a.h;
      if (!document.getElementById('botsu-css')) document.head.append(h('link', { id: 'botsu-css', rel: 'stylesheet', href: './apps/botsu.css' }));
      build();
    }
  });
})();
