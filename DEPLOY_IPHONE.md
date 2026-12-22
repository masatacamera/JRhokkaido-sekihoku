# 北鉄レーダー — iPhone導入ガイド（Cloudflare Pages）

PCの電源を切っていても、北海道の線路沿いで **実GPS・航空写真・JR北海道リアルタイム遅延情報** を使うための公開手順です。

## 1. GitHub へアップロード（Node.js不要・ブラウザだけで完結）
1. [GitHub](https://github.com/) で新しいリポジトリ（例: `hokkaido-rail-radar`）を作成します（Privateでも公開可能です）。
2. リポジトリ画面の **「uploading an existing file」** をクリックし、このフォルダの中身（`index.html`, `manifest.webmanifest`, `sw.js`, `_headers`, `css/`, `js/`, `icons/`, `functions/`）をまとめてドラッグ＆ドロップして **Commit changes** を押します。
   - ※ `start-server.ps1` はローカルWindows専用なので含めなくても問題ありません。

## 2. Cloudflare Pages で公開（無料枠）
1. [Cloudflare Dashboard](https://dash.cloudflare.com/) にログインします。
2. 左メニュー **「Workers & Pages」→「Create」→「Pages」→「Connect to Git」** を選択。
3. 先ほどの GitHub リポジトリ（`hokkaido-rail-radar`）を選択します。
4. ビルド設定は **すべて空欄のまま**（ビルドコマンド: なし / 出力ディレクトリ: `/` または空欄）で **「Save and Deploy」** をクリックします。
5. 数十秒で `https://hokkaido-rail-radar.pages.dev` のようなHTTPS URLが発行されます。
   - `functions/api/jr-status.js` が自動的にPages Functionとして認識され、JR北海道のリアルタイム遅延取得（`/api/jr-status`）もそのまま動作します。

## 3. iPhone でアプリとしてインストール
1. 発行された `https://〜.pages.dev` を iPhone の **Safari** で開きます。
2. 画面下部の **共有ボタン（□↑）** → **「ホーム画面に追加」** をタップします。
3. ホーム画面の **「北鉄レーダー」** アイコンから起動し、右上の **GPSボタン（◎）** を押して位置情報を許可すれば完了です！
