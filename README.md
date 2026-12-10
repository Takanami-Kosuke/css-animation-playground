# CSS Animation Playground

CSS の `animation` プロパティと `@keyframes` をブラウザ上で試し、生成された CSS をそのままコピーできるツールです。HTML / CSS / JavaScript だけで動き、ビルドやサーバー側の処理はいりません。

## ファイル構成

```
index.html          画面の骨組み
css/style.css       見た目（ライト／ダークテーマ、レスポンシブ）
js/main.js          画面の描画とイベント処理（エントリーポイント）
js/state.js         設定の初期値・検証・localStorage 保存・共有 URL
js/generator.js     設定から CSS テキストを生成
js/presets.js       キーフレームのプリセット
js/defs.js          選択肢・ツールチップの文言などの定数
js/bezier.js        cubic-bezier() のグラフエディタ
js/tooltip.js       ツールチップ表示
js/ui.js            DOM 生成・クリップボードコピーなどの補助関数
```

## Cloudflare Workers への自動デプロイ

`wrangler.jsonc` で、リポジトリ直下を静的アセットとして配信する Worker を定義しています（ビルド不要）。配信しないファイルは `.assetsignore` に書きます。

初回だけ Cloudflare ダッシュボードで次の設定をします。

1. Workers & Pages → 作成 → 「Git リポジトリをインポート」で GitHub のこのリポジトリを選ぶ
2. ビルドコマンドは空欄、デプロイコマンドは既定の `npx wrangler deploy` のまま保存してデプロイ

以降は `main` へ push するたびに自動で再デプロイされます。プルリクエストにはプレビュー URL が付きます。

## レンタルサーバーへの公開手順

1. このフォルダの中身（`index.html`、`css/`、`js/`）を、フォルダ構成を保ったまま FTP などで公開ディレクトリ（例: `public_html/` や `public_html/animation/`）にアップロードします。
2. ブラウザでアップロード先の URL（例: `https://example.com/animation/`）を開きます。

`README.md` はアップロードしなくても動きます。

### 注意点

- JavaScript は ES モジュール（`<script type="module">`）で読み込んでいます。`.js` ファイルが `text/javascript` などの JavaScript の MIME タイプで配信されていれば動きます。一般的なレンタルサーバーでは設定はいりません。
- クリップボードへのコピーは HTTPS で公開したときに最も確実に動きます。HTTP の場合も代替の方法でコピーを試みます。
- `index.html` をパソコン上でダブルクリックして開くと、ブラウザの制限で ES モジュールが読み込まれず動きません。手元で確認するときは簡易サーバーを使ってください。

```sh
# このフォルダで実行し、http://localhost:8000/ を開く
python3 -m http.server 8000
```

## 機能

- 操作パネル（左）: 最上部の「animation」と「@keyframes」のタブで、編集する対象を切り替えます。その下にアニメーション名のタブが並び、編集するアニメーションを選べます。
  - 「+ add」でアニメーションを追加すると、カンマ区切りの複数アニメーションになります（最大 10 個）。2 つ以上あるときは、タブの「×」で削除できます。
  - 選択肢はボタンで選びます。各プロパティのブロックは開閉でき、見出しには初期値から変えた値だけが出ます。見出しのリセットボタンで初期値に戻せます。
  - 見出しの「?」ボタンにマウスを乗せると（キーボードではフォーカスすると）、CSS 仕様の初期値と日本語の説明が出ます。
- animation タブ: `animation-name` / `duration` / `timing-function` / `delay` / `iteration-count` / `direction` / `fill-mode` / `play-state` / `composition` を編集できます。
  - `timing-function` はキーワード、`cubic-bezier()`（曲線のハンドルをドラッグ。矢印キーでも動かせます）、`steps()` に対応しています。`cubic-bezier()` はプリセットからも選べます。
- @keyframes タブ: 名前（`animation-name` と同じ値）を変えられ、「プリセットから選択」で定番のキーフレームを読み込めます。
  - タイムラインか % のタブで編集するキーフレームを選びます。「+ Add keyframe」で追加し、タブの「×」で削除します。
  - 各キーフレームでは、位置（offset）と、チェックを入れたプロパティ（transform の translate / scale / rotate / rotateY / skew / perspective、opacity、background-color、border-radius、blur）を設定できます。GUI にないプロパティは「custom」欄に自由に書けます。
- プレビュー（右上）: 動かす形を、四角形・円・テキスト・画像のアイコンから選べます。設定を変えると自動で最初から再生し直します。点線の枠は要素の元の位置です。
  - 画像は PNG / JPG / GIF / WebP / SVG / AVIF に対応し、プレビュー枠へのドラッグ＆ドロップでも読み込めます。読み込んだ画像は保存されず、共有 URL にも含まれません。
  - 一時停止・再開と、最初からの再生はアイコンで操作します。一時停止しても、出力の `animation-play-state` は変わりません。
- CSS 出力（右下）: CSS（アニメーション指定）と `@keyframes` を別々のブロックで表示し、それぞれコピーできます。初期値と同じ値は常に省略します。
  - 各ブロックの shorthand のアイコンで、まとめた書き方と個別の書き方を切り替えられます。初期状態はオンです。
  - CSS のブロックでは、オンにすると `animation:` の 1 行にまとめ、オフにすると `animation-name` などのプロパティを個別に出力します。
  - `@keyframes` のブロックでは、オンにすると同じ内容のキーフレームをカンマでまとめ、キーフレームが 0% と 100% だけのときは `from` / `to` で書き、宣言が 1 つのブロックは 1 行で書きます。オフにすると % ごとに展開して出力します。
- 保存と共有: 設定はブラウザ（localStorage）に自動保存されます。「Share URL」で設定を埋め込んだ URL をコピーでき、その URL を開くと同じ設定が復元されます。ほかのページに埋め込んで表示したときは、「Share URL」のボタンを出しません。
- リセット: 「Reset」を 2 回クリックすると、すべての設定が初期状態に戻ります。
- テーマ: ヘッダーのアイコンで、OS の設定に合わせるか、ライトかダークに固定するかを選べます。初期状態では OS の設定に合わせ、選んだテーマはブラウザに保存されます。

## 対応ブラウザ

最新版の Chrome / Edge / Safari / Firefox。`animation-composition` は Chrome 112、Safari 16、Firefox 115 以降で動きます。

## 今後の拡張候補

- スクロール連動アニメーション（`animation-timeline` / `animation-range`）
