# 清教学園 文化祭 鑑賞ガイド（SGfes Viewing Guide）

2027年度 清教学園 中高合同文化祭の公式オンライン鑑賞ガイドです。  
公開URL: https://sgfesonline.com

来場者がスマートフォンやPCから、企画情報・タイムテーブル・混雑状況・校内マップ・お知らせを確認できます。

## フォルダ構成

| 場所 | 内容 |
| --- | --- |
| `校内マップ/` | 校内マップ一式（HTML・図面・写真・スクリプト）。来年度はこのフォルダを差し替えるだけで更新できます |
| `スプレッドシート/` | 1枚の管理シート（`SGfes_データ管理.xlsx`）。来年度はこのファイルをコピーして使います |
| `資料/` | 配布資料の元PDF（式次第・しおり・パンフレットなど） |
| `写真/` | 写真素材（元データ） |
| `docs/` | 手順書（`管理シート.md`） |
| `src/` | サイト本体（React + TypeScript） |
| `public/` | サイトで配信する画像・アイコン・マニフェスト・Service Workerなど |
| `functions/` | Cloudflare Pages Functions（API） |
| `db/` | D1 のテーブル定義（`schema.sql`） |
| `gas/` | Google Apps Script（管理シートと D1 の同期など） |
| `scripts/` | ビルド用スクリプト（管理シートの生成・マップのコピーなど） |

マップの中身と更新方法は `校内マップ/README.md`、管理シートの列と手順は `docs/管理シート.md` にまとめています。

### `src/` の中身

| 場所 | 内容 |
| --- | --- |
| `src/pages/` | 画面（ホーム・タイムテーブル・クラス企画・混雑・マイタイムライン・FAQ・管理画面） |
| `src/sections/` | ホーム内の各セクション（挨拶・お知らせ・クラス企画・特設企画・同窓会・生徒専用など） |
| `src/modals/` | モーダル（クラス詳細・検索・設定・目次） |
| `src/components/` | 共通部品（ナビ・フッター・ポスター表示など） |
| `src/utils/` | データ取得・保存・i18n・設定などの処理 |
| `src/data/` | 初期データ（D1 が空のときに使う内容） |
| `src/assets/` | サイトに取り込む画像 |

### `public/` の画像

| 場所 | 内容 |
| --- | --- |
| `public/SGfes/` | ステージ企画・特設企画のポスター画像 |
| `public/classposter/` | クラス企画のポスター画像とPDF |
| `public/alumni/` | 同窓会企画のパンフレット画像とPDF |
| `public/images/` | ロゴ・盲導犬の写真など |

### `gas/` のスクリプト

| 場所 | 内容 |
| --- | --- |
| `gas/contentToD1.gs` | 管理シートの全タブを D1 へ送るメインのスクリプト。使い方は `docs/管理シート.md` |
| `gas/congestion/congestionSync.gs` | 混雑状況の `status` シートを D1 へ送る |
| `gas/congestion/congestionCode.gs` | 入力ページ（`Code.gs`）に同期処理を組み込んだ完成版 |
| `gas/student/studentScheduleToD1.gs` | 高校生スケジュールを D1 へ送る。説明は `gas/student/studentScheduleToD1.md` |

## 来年度の更新手順

1. `スプレッドシート/SGfes_データ管理.xlsx` をコピーし、 Google スプレッドシートとして開きます。
2. 拡張機能 → Apps Script に `gas/contentToD1.gs` を貼り付け、スクリプトプロパティに `ADMIN_PASSWORD` を入れます。
3. シートの `設定`・`年次設定`・各タブを今年度の内容に直します。
4. `cwPreviewContent` で件数を確認してから、`cwSyncContentToD1` を実行します。
5. `校内マップ/` を今年度のマップに差し替えます。
6. ポスター画像を `public/SGfes/`・`public/classposter/`・`public/alumni/` に差し替えます。クラス企画とステージ企画のポスターは、管理シートに Google ドライブのリンクを入れて `cwSyncPostersToD1` で D1 に送ることもできます（手順は `docs/管理シート.md`）。
7. 混雑状況は `status` シートと `gas/congestion/congestionSync.gs`、高校生スケジュールは `gas/student/studentScheduleToD1.gs` で更新します。
8. 変更を commit・push すると、Cloudflare Pages に自動でデプロイされます。

## 開発

Node.js 22.23.4 を使います（`.nvmrc` に記載）。Cloudflare Pages のビルドも同じバージョンです。

```bash
npm install
npm run dev
npm run lint
npm run build
npm run content:sheet
npm run content:sheet:live
```

- `npm run dev` はローカル確認用サーバー（ポート 3000）を起動します。
- `npm run lint` は型チェックを行います。
- `npm run content:sheet` は `src/data/defaultData.ts` から管理シートを作り直します。
- `npm run content:sheet:live` は公開中の `/api/content` から管理シートを作り直します。
- Functions を含めた確認は `npm run build` のあとに `npx wrangler pages dev dist --d1=DB` で行います。

## データのしくみ

- 公開URL: https://sgfesonline.com （Cloudflare Pages）
- データ: Cloudflare D1（`DB`）の `content` / `congestion` / `student_schedule` と `assets` テーブル
- 管理画面: `/user=alladmin`
- 主なAPI: `/api/content`・`/api/congestion`・`/api/assets/classposter/...`・`/api/assets/stageposter/...`・`/api/student/*`
- D1 に送ったポスターは `/classposter/...`・`/stageposter/...` の Functions から配信します。D1 に無いときは `public/` のファイルを使います。
- 管理シートからの送信先: `https://sgfesonline.com`

## 清教学園高等学校

- 制作・運営: 文化祭実行委員会 / 鑑賞ガイド開発チーム
