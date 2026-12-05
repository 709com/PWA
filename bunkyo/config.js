// このファイルは「文京区民アプリ」の設定です。ここ1か所を直せば、タイルの開け閉め・お休み・版番号が変わります。
// 画面（app.js）と、通信なしで開く仕組み（sw.js）の両方がこのファイルを読みます。
//
// 【機能を1つ開けるとき】
//   1) apps/ にその機能のファイルを置く
//   2) 下の TILES の該当行の status を 'open' にし、files にファイル名を書く
//      （見た目のファイルなど、命令ではないファイルは assets に書く）
//   3) VERSION を上げ、sw.js の VERSION も同じ番号にする（使っている人に「新しい機能が届きました」と出る）
//   ほかの機能のファイルには手を入れなくて済みます。

const BK_CONFIG = {
  VERSION: '0.6.0',

  // 【お休みの切り替え】ここ1か所でアプリ全体を止められます。
  //   force: true にすると、すぐにお休み画面になる（手動）。
  //   from〜to の日付（日本時間。両端を含む）の間は、自動でお休み画面になる。
  //   すでにホーム画面に置いた人の端末でも、日付で自動的に止まります（通信なしでも止まる）。
  //   日付は見込みです。確定したら直してください。
  PAUSE: { force: false, from: '2027-04-18', to: '2027-04-25', reopen: '4月26日' },

  LINE_URL: 'https://line.me/R/ti/p/@t.709',
  SITE_URL: 'https://bunkyo-kosodate.net/',

  // 最初に必ず保存するファイル（通信なしで開くため）
  CORE_FILES: ['./', './index.html', './style.css', './config.js', './app.js', './data/units.js',
    './manifest.json', './icon-180.png', './icon-512.png'],

  // 6つのタイル。status は 'open'（開店）か 'soon'（準備中）。
  TILES: [
    { id: 'dome', no: '一', name: '東京ドーム換算機', desc: '何でも文京区の単位に',
      status: 'open', files: ['./apps/dome.js'],
      majime: '区内の公園をぜんぶ足すと、東京ドーム何個分でしょう。足りていると思いますか？' },
    { id: 'saka', no: '二', name: '坂の水準器', desc: 'いまの傾き、何度くらい？',
      status: 'open', files: ['./data/saka.js', './apps/saka.js'], assets: ['./apps/saka.css'],
      majime: '坂の多いまちです。ベビーカーや車いすで、困っている坂はありませんか？' },
    { id: 'yayoi', no: '三', name: '弥生コンパス', desc: '土器が、あの碑を指す',
      status: 'open', files: ['./data/yayoi.js', './apps/yayoi.js'], assets: ['./apps/yayoi.css'],
      majime: '足もとに歴史が眠るまちです。子どもに伝えたい場所は、どこですか？' },
    { id: 'kuka', no: '四', name: '区歌カラオケ', desc: '歌えたら、歌唱認定書',
      status: 'open', files: ['./data/kuka.js', './apps/kuka.js'], assets: ['./apps/kuka.css'],
      majime: '区歌を聞いたのは、いつが最後ですか？ 区のことを知る機会は足りていますか？' },
    { id: 'nenne', no: '五', name: '赤ちゃん寝かしつけ', desc: '文京区の音で、おやすみ',
      status: 'open', files: ['./data/kuka.js', './apps/nenne.js'], assets: ['./apps/nenne.css'],
      majime: '夜、頼れる場所はありますか？ 子育ての「あったらいいな」を教えてください。' },
    { id: 'botsu', no: '六', name: '没案コーナー', desc: '採用されなかった案たち',
      status: 'open', files: ['./apps/botsu.js'], assets: ['./apps/botsu.css'],
      majime: '区に出した意見が、その後どうなったか。見えるようになっていますか？' }
  ]
};

// 開いているタイルのファイルも、通信なしで使えるように保存する
BK_CONFIG.ALL_FILES = BK_CONFIG.CORE_FILES.concat(
  ...BK_CONFIG.TILES.filter((t) => t.status === 'open').map((t) => t.files.concat(t.assets || [])));

self.BK_CONFIG = BK_CONFIG;
