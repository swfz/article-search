# AGENTS.md

このリポジトリは、複数の Algolia インデックスを横断検索する Next.js の UI です。記事データの収集・Algolia への登録は別の仕組みが担当し、このリポジトリからは行いません。

## 前提とセットアップ

- Node.js は `.node-version` のバージョンを使う。
- パッケージマネージャーは `package.json` の `packageManager` にある pnpm を使う。npm や yarn で lockfile を増やさない。
- 依存関係は次のコマンドで再現する。

```sh
pnpm install --frozen-lockfile
```

本番の Algolia に接続する場合は、次の公開環境変数が必要になる。値や秘密情報はコミットしない。

| 変数 | 用途 |
| --- | --- |
| `NEXT_PUBLIC_ALGOLIA_APP_ID` | Algolia application ID |
| `NEXT_PUBLIC_ALGOLIA_SEARCH_KEY` | 検索専用 API key。管理権限のある key は使わない |
| `NEXT_PUBLIC_ALGOLIA_INDICES` | 検索対象インデックスをカンマ区切りで指定 |
| `NEXT_PUBLIC_API_MOCKING` | `enabled` のとき MSW を有効化 |

## 開発・検証コマンド

```sh
pnpm dev          # MSWとhatenablog,tilを設定して開発サーバーを起動
pnpm build        # 静的サイトをout/へ生成
pnpm lint         # ESLint
pnpm lint:format  # Prettierの差分確認
pnpm typecheck    # TypeScriptの型検査
pnpm test         # MSWを使うVitest一式
pnpm test:coverage # Vitest一式＋カバレッジ計測(lines 70%未満で失敗。閾値は vitest.config.ts)
pnpm test:e2e     # Playwright の e2e。pnpm dev(MSW 有効)を起動して e2e/ を実行する。初回は pnpm exec playwright install chromium が必要
pnpm test:smoke   # 本番(https://article-search.pages.dev)へ実アクセスするスモークチェック。モックなし。監視用で、コミット前の必須検証ではない
```

コミット前に `pnpm lint`、`pnpm lint:format`、`pnpm typecheck`、`pnpm test`、`pnpm test:e2e`、`pnpm build` を実行する。挙動を変えた場合は `__tests__/` に対応するテストを追加し、バグ修正では再現ケースをリグレッションテストとして残す。スナップショットは差分の意味を確認してから更新する。

`pnpm dev` は `NEXT_PUBLIC_API_MOCKING=enabled` を設定するため、Algolia の認証情報なしで動かせる。検索語 `m`、`ms`、`msw` に対して fixture が返る。実サービスを確認するときだけ、必要な `NEXT_PUBLIC_ALGOLIA_*` を明示してモックなしで起動する。

## 構成

- `pages/`: Next.js Pages Router の画面とアプリ初期化。`pages/index.tsx` が Algolia client と検索 UI を組み立て、`pages/_app.tsx` が必要に応じてブラウザー用 MSW を起動する。静的 export では API Routes を配信できないため、`pages/api/hello.ts` を本番 API として利用しない。
- `mocks/`: 開発とテストで共有する Algolia API の MSW handlers、ブラウザー／Node の初期化、JSON fixture。
- `e2e/`: Playwright の e2e。`pnpm dev` の MSW を使い、検索から結果表示・コピーまでを実ブラウザーで確認する。
- `smoke/`: 本番に対するスモークチェック(`playwright.smoke.config.ts`)。`e2e/` と違い MSW を使わず、本番サイトと Algolia の実データで検索する。
- `__tests__/`: Vitest、Testing Library、Node 用 MSW による handler と UI のテスト。`__snapshots__/` には UI のスナップショットがある。
- `public/`: favicon と MSW の Service Worker。
- `styles/`: グローバル CSS と画面用 CSS Modules。
- `next.config.js`: `output: "export"` を指定する。`pnpm build` の成果物は追跡対象外の `out/` に出る。
- `.github/workflows/ci.yml`: push と pull request で build、ESLint、Prettier、型検査、テスト、e2e を別 job として実行する。
- `.github/workflows/slack.yml`: CI 完了後の通知。アプリケーションの検証ロジックではない。
- `.github/workflows/smoke.yml`: 本番の定期スモークチェック(監視)。下の「監視」節を参照。

Algolia のインデックス名はビルド時の `NEXT_PUBLIC_ALGOLIA_INDICES` から画面へ埋め込まれる。ブラウザーは検索時に Algolia へ直接リクエストする。開発とテストでは `mocks/handler.ts` が同じ API を横取りし、外部通信に依存しない。Cloudflare Pages は `pnpm build` で生成された静的な `out/` を配信する。

## 監視

本番にはサーバー側のログがないため、GitHub Actions による外形監視で異常を検知する。

| 項目 | 内容 |
| --- | --- |
| 方式 | `.github/workflows/smoke.yml` が `pnpm test:smoke` を実行し、本番トップページの表示、Algolia への検索リクエストの成功、結果カードの表示、ページ上の未捕捉例外がないことを確認する |
| 監視対象 URL | `https://article-search.pages.dev`(`SMOKE_BASE_URL` で上書き可) |
| 検索語 | `GitHub`(`SMOKE_QUERY` で上書き可。本番データで必ずヒットする語にする) |
| 間隔 | 毎時 17 分(cron `17 * * * *`)。手動実行は `workflow_dispatch`。入力 `query` にヒットしない語を渡すと、意図的に失敗させて通知経路を確認できる |
| 誤検知対策 | Playwright の retries を 1 にしてあるので、2 回続けて失敗したときだけ失敗扱いになる |
| 通知先 | 失敗時に既存の `SLACK_WEBHOOK_URL`(CI 通知と同じ Slack チャンネル)へ run の URL を送る。Actions の失敗としても残るので ci-watch などの巡回でも拾える |

確認方法:

```sh
pnpm test:smoke                                        # ローカルから本番を確認
gh workflow run smoke.yml -R swfz/article-search        # Actions 上で手動実行
gh workflow run smoke.yml -R swfz/article-search -f query=zzqqxxnotexist  # 意図的に失敗させて Slack 通知を確認
gh run list -R swfz/article-search --workflow smoke.yml --limit 5
```

失敗したときは、run に残るアーティファクト `smoke-test-results`(Playwright trace)と、下の「本番ログの取得」で調べる。Cloudflare の deploy 失敗、Algolia 側の障害、インデックスが空になった、のいずれかを最初に疑う。

## ログと失敗の調査

### ローカル

アプリのログは `lib/logger.ts` の `logger.debug/info/warn/error(msg, context?)` で `{"level","msg","ts","context"}` の 1 行 JSON として出る。新しいログは `console` を直接呼ばず logger を使う。

`pnpm dev` と各検証コマンドの標準出力を最初に確認する。ブラウザー側の例外、MSW の未処理リクエスト、Algolia のレスポンスは DevTools の Console と Network で確認する。静的出力だけを切り分ける場合は `pnpm build` のログと `out/` の生成有無を確認する。

### GitHub Actions

GitHub CLI は `gh auth status` が成功し、`swfz/article-search` と Actions を読み取れる認証が必要。対象ブランチの run と失敗ログは次で取得する。

```sh
gh run list -R swfz/article-search --workflow ci.yml --branch <branch>
gh run view -R swfz/article-search <run-id> --log-failed
gh pr checks -R swfz/article-search <pr-number>
```

Web UI では PR の Checks、またはリポジトリの Actions → ci → 対象 run から各 job のログを開く。`slack notification` の失敗はアプリ本体の CI と分けて、Actions → slack notification で確認する。

### Cloudflare Pages

PR の Checks にある `Cloudflare Pages` の Details から対象 deployment を開く。直接確認する場合は Cloudflare Dashboard → Workers & Pages → `article-search` → Deployments → 対象 commit の View details で Build log と deployment status を確認する。閲覧にはこの Cloudflare account と `article-search` project への権限が必要で、GitHub の認証だけでは見られない。

Cloudflare 側で失敗した場合は、同じ commit の GitHub Actions `build` と比較する。GitHub 側だけ成功する場合は Cloudflare の Node/pnpm、build command、環境変数を確認する。ただし、このリポジトリの作業から Cloudflare 設定、deploy、Algolia データを変更しない。設定変更や秘匿値が必要なら人へ引き継ぐ。

## 本番ログの取得

本番のエラーやログは、ブラウザーでのログインなしに次の手順で取得できる。トークンの値はリポジトリにも AGENTS.md にも書かず、実行する環境の環境変数で渡す。

### 監視(スモークチェック)の結果

| 必要なもの | 内容 |
| --- | --- |
| 認証 | `gh auth status` が成功すること(`GH_TOKEN` でも可) |
| スコープ | public リポジトリなので classic token は追加スコープ不要。fine-grained token なら `swfz/article-search` の Actions: Read |

```sh
gh run list -R swfz/article-search --workflow smoke.yml --limit 10 --json databaseId,conclusion,createdAt,url
gh run view -R swfz/article-search <run-id> --log-failed
gh run download -R swfz/article-search <run-id> -n smoke-test-results -D /tmp/smoke   # 失敗時の Playwright trace
```

### Cloudflare Pages のデプロイ状況とビルドログ

| 環境変数 | 内容 |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token。権限は Account → Cloudflare Pages → Read だけを付ける(Edit は付けない) |
| `CLOUDFLARE_ACCOUNT_ID` | `article-search` project があるアカウントの ID |

```sh
# 直近のデプロイ一覧(本番は environment が production)
curl -fsS -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
  "https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/pages/projects/article-search/deployments?env=production&per_page=5" \
  | jq '.result[] | {id, created_on, commit: .deployment_trigger.metadata.commit_hash, status: .latest_stage.status, url}'

# 特定デプロイのビルドログ
curl -fsS -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
  "https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/pages/projects/article-search/deployments/<deployment-id>/history/logs" \
  | jq -r '.result.data[] | "\(.ts) \(.line)"'
```

`wrangler` を使う場合も同じ 2 つの環境変数で `pnpm dlx wrangler pages deployment list --project-name article-search --environment production` が非対話で動く。どちらも読み取り専用の操作だけに使い、deploy や設定変更はしない。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
