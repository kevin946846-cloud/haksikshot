// 집계 함수: 다른 사람 평가·투표·월드컵 결과가 서버에서 합산돼 내 화면에 맞게 보이는지
const { test, expect } = require("@playwright/test");
const { ctxOpts, openApp, db, cleanup, closeDialogs, openMenu } = require("../helpers");

async function rateMenu(page, id, stars, text) {
  await openMenu(page, id);
  await page.locator(`#detail [data-star="${stars}"]`).click();
  await page.locator("#rv-text").fill(text);
  await page.locator('#detail [data-a="submit"]').click();
  await expect(page.locator("#toast")).toContainText("평가를 등록했어요");
  await closeDialogs(page);
}

test("두 사람의 별점이 합쳐진 평균, 남의 후기 글, 남의 투표 수가 보인다", async ({ browser }, info) => {
  const A = await browser.newContext(ctxOpts(info.project.use)), B = await browser.newContext(ctxOpts(info.project.use));
  const a = await A.newPage(), b = await B.newPage();
  try {
    await openApp(a); await openApp(b);
    await rateMenu(a, "b16", 5, "E2E 집계 테스트 A");
    await db(a, async () => sb.from("votes").upsert({ user_id: me, week: wkKey(), menu_id: "b16", v: 1 }, { onConflict: "user_id,week,menu_id" }));
    await rateMenu(b, "b16", 3, "E2E 집계 테스트 B");

    await db(b, async () => { lastSig = ""; await hydrate(); });          // 30초 기다리지 않고 바로 다시 받기
    await openMenu(b, "b16");
    await expect(b.locator("#detail")).toContainText("4.0 · 평가 2개");  // (5 + 3) / 2
    await expect(b.locator("#detail")).toContainText("E2E 집계 테스트 A");
    await expect(b.locator("#detail h4", { hasText: "후기" })).toContainText("후기 2개");
    const votes = await db(b, () => votesFor("b16"));
    expect(votes).toMatchObject({ up: 1, down: 0, mine: 0 });            // A의 추천 1개, 내 투표 없음
  } finally {
    await cleanup(a).catch(() => {}); await cleanup(b).catch(() => {});
    await A.close(); await B.close();
  }
});

test("월드컵 결승까지 마치면 승·우승 수가 서버 집계에 반영된다", async ({ page }) => {
  await openApp(page);
  try {
    await page.locator(".tab", { hasText: /^랭킹$/ }).click();
    await page.locator('[data-wcstart="fav"]').first().click();
    for (let i = 0; i < 15; i++) {                                       // 16강 → 결승: 15경기
      const pick = page.locator("#wc-body [data-wcpick]").first();
      await expect(pick).toBeVisible({ timeout: 5_000 });
      await pick.click();
    }
    await expect(page.locator("#wc-body .wcwin")).toBeVisible();
    const champ = await db(page, () => wc.champ);
    await expect.poll(async () => db(page, async (id) => {
      const { data } = await sb.rpc("wc_stats");
      return data.filter((r) => r.theme === "fav" && r.menu_id === id).reduce((s, r) => s + r.champ, 0);
    }, champ)).toBeGreaterThan(0);
  } finally {
    await cleanup(page);
  }
});

test("'양' 평가: 다른 학생 2명의 평가가 집계돼 영양 추정과 근거 문구에 반영되고, 다수결을 따른다", async ({ browser }, info) => {
  const mk = async () => { const c = await browser.newContext(ctxOpts(info.project.use)); const p = await c.newPage(); await openApp(p); return [c, p]; };
  const [A, a] = await mk(), [B, b] = await mk(), [C, c] = await mk();
  const rate = (page, portion) => db(page, async (pt) => sb.from("reviews").upsert({ user_id: me, menu_id: "y5", stars: 4, body: "", feedback: { portion: pt } }, { onConflict: "user_id,menu_id" }), portion);
  const refresh = (page) => db(page, async () => { lastSig = ""; await hydrate(); });
  try {
    const base = await db(c, () => byId("y5").n.kcal);                    // 목살스테이크, 메뉴 이름 기준값
    await rate(a, "많음"); await rate(b, "많음");
    await refresh(c);
    // C(평가 안 함)의 화면: 남들 2명이 모두 '많음' → ×1.15
    expect(await db(c, () => portionInfo("y5"))).toMatchObject({ p: "많음", n: 2, src: "votes" });
    expect(await db(c, () => nut(byId("y5")).kcal)).toBe(Math.round(base * 1.15));
    await openMenu(c, "y5");
    const row = c.locator("#detail .nrow[data-portion]");
    await expect(row).toHaveAttribute("data-portion-n", "2");
    await expect(row).toContainText("학생 2명의 '양' 평가: 가장 많은 답 많음 → ×1.15");
    await expect(c.locator("#detail .nutri b").first()).toHaveText(String(Math.round(base * 1.15)));
    await closeDialogs(c);

    // C가 '적음'을 남기면 3명 중 다수(많음 2)는 그대로, 집계 수만 3
    await rate(c, "적음"); await refresh(c);
    expect(await db(c, () => portionInfo("y5"))).toMatchObject({ p: "많음", n: 3 });
    // B가 '적음'으로 바꾸면 적음 2 : 많음 1 → 다수결이 적음으로 (×0.85)
    await rate(b, "적음"); await refresh(c);
    expect(await db(c, () => portionInfo("y5"))).toMatchObject({ p: "적음", n: 3 });
    expect(await db(c, () => nut(byId("y5")).kcal)).toBe(Math.round(base * 0.85));
    // 서버 집계는 내 평가를 빼고 센다 (내 것은 화면이 더함 → 중복 집계 없음)
    const { data } = await db(c, async () => sb.rpc("menu_portion"));
    expect(data.find((r) => r.menu_id === "y5")).toMatchObject({ small: 1, large: 1 });
  } finally {
    for (const p of [a, b, c]) await cleanup(p).catch(() => {});
    await A.close(); await B.close(); await C.close();
  }
});
