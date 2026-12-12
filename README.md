# ボム処理（Bomb Disposal）

ポリスとボマーに分かれて爆弾のコードを切る、リアルタイム対戦型の正体隠匿カードゲームです。

## GitHub と Render を使って友達と遊ぶ方法

1. このプロジェクトを自分の **GitHub リポジトリ** にプッシュします。
2. [Render](https://render.com/) にログインし、**New +** → **Web Service** をクリックして GitHub リポジトリを連携します（`render.yaml` を使って **Blueprint** から自動作成することもできます）。
3. 設定を確認します（`render.yaml` がある場合は自動で入力されます）：
   - **Runtime**: `Node`
   - **Build Command**: `npm install --include=dev --legacy-peer-deps && npm run build`
   - **Start Command**: `npm start`
   - **Environment Variables**: `NODE_VERSION` = `22.20.0`
4. デプロイ完了後に発行される `https://〇〇.onrender.com` の URL を開きます。
5. ルームを作成し、「招待URLをコピー」からリンクを友達に送ればすぐに一緒に遊べます！

> **メモ**: Render の無料プラン（Free）はしばらくアクセスがないとスリープするため、最初の接続時に起動まで30秒ほどかかる場合があります。
