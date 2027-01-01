import { expect, test } from "@playwright/test";

// 本番で実データが確実にヒットする検索語。変える場合は SMOKE_QUERY で上書きする
const QUERY = process.env.SMOKE_QUERY || "GitHub";

test("本番のトップページが表示され、検索結果が返る", async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on("pageerror", (error) => pageErrors.push(error));

  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);

  await expect(
    page.getByRole("heading", { name: "Article Search" }),
  ).toBeVisible();

  const algoliaResponse = page.waitForResponse(
    (res) =>
      /algolia(net)?\.(net|com)/.test(res.url()) &&
      res.request().method() === "POST",
  );
  await page.getByPlaceholder("Search").fill(QUERY);
  expect((await algoliaResponse).ok()).toBe(true);

  await expect(page.getByTestId("hit-card").first()).toBeVisible({
    timeout: 15000,
  });
  expect(pageErrors).toEqual([]);
});
