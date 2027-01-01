import { defineConfig, devices } from "@playwright/test";

// 本番(Cloudflare Pages)に対する定期スモークチェック用の設定。
// pnpm dev を起動せず、SMOKE_BASE_URL のサイトへ実際にアクセスして Algolia の実データで検索する
export default defineConfig({
  testDir: "smoke",
  forbidOnly: !!process.env.CI,
  // 一時的なネットワーク揺らぎで誤検知しないよう 1 回だけ再試行する
  retries: 1,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: process.env.SMOKE_BASE_URL || "https://article-search.pages.dev",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
