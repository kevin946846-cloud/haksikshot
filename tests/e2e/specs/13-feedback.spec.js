// 교수님 상세 검증(12/16) 지적 사항 재발 방지
// 11-01: 320px 영문 메뉴에서 Snacks 수량이 화면 오른쪽으로 잘림
// 11-02: 영문 가성비 추천 끝에 설명 없는 하이픈이 붙음
const { test, expect } = require("@playwright/test");
const { openApp, passIntro, cleanup } = require("../helpers");

const overflow = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return {
    page: d.scrollWidth - d.clientWidth,                                   // 페이지 전체 가로 넘침
    cats: [...document.querySelectorAll(".cat")].filter((b) => b.getBoundingClientRect().right > d.clientWidth + 0.5 || b.scrollWidth > b.clientWidth).map((b) => b.textContent),
  };
});

for (const width of [305, 320, 360, 390]) {
  test(`11-01: ${width}px 화면에서 5개 언어 모두 분류명·수량이 잘리지 않고 페이지가 옆으로 밀리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    await openApp(page, { keepIntro: true });
    try {
      for (const [lang, html] of [["en", "en"], ["zh", "zh-CN"], ["vi", "vi"], ["ja", "ja"], ["ko", "ko"]]) {
        await page.selectOption(".langsel:visible", lang);
        await expect(page.locator("html")).toHaveAttribute("lang", html);
        await passIntro(page);
        await expect(page.locator('.cat[data-c="분식"] small')).toHaveText("10/10");
        expect(await overflow(page), `${width}px ${lang}`).toEqual({ page: 0, cats: [] });
      }
    } finally { await cleanup(page); }
  });
}

test("11-01 C: 320px에서 분식·가격 높은 순을 고르고 한국어↔영어를 오가도 분류·정렬·수량이 유지된다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await openApp(page, { keepIntro: true });
  try {
    await page.selectOption(".langsel:visible", "en");
    await passIntro(page);
    await page.locator('.cat[data-c="분식"]').click();
    await page.locator('[data-sort="high"]').click();
    const snap = () => page.evaluate(() => ({
      cat: document.querySelector('.cat[aria-selected="true"]').dataset.c,
      sort: document.querySelector('.sortbar [aria-pressed="true"]').dataset.sort,
      ids: [...document.querySelectorAll("#menus .tile")].map((t) => t.dataset.open),
    }));
    const before = await snap();
    expect(before.ids).toHaveLength(10);
    await page.selectOption("header .langsel", "ko");
    expect(await snap()).toEqual(before);
    await page.selectOption("header .langsel", "en");
    expect(await snap()).toEqual(before);
    expect((await overflow(page)).page).toBe(0);
  } finally { await cleanup(page); }
});

test("11-02: 가성비 순위 표시는 변동 없음·NEW·상승·하락이 글로 구분되고, 기호로 끝나지 않는다", async ({ page }) => {
  await openApp(page, { keepIntro: true });
  try {
    await page.selectOption(".langsel:visible", "en");
    await passIntro(page);
    await page.locator(".tab", { hasText: /^For you$/ }).click();
    await page.locator('[data-goal="value"]').click();
    // 시험용 지난주 순위(브라우저 메모리에서만, 서버에 쓰지 않음): 1위 그대로, 2·3위 자리바꿈, 4위는 지난주에 없음
    const r = await page.evaluate(() => {
      const wk = wkKey(), pk = wkKey(Date.now() - 7 * DAY), cur = st.rankHist[wk].filter((id) => avail(byId(id))), saved = st.rankHist[pk];
      const read = () => ({
        hero: document.querySelector("#reco-hero .eyebrow").textContent.trim(),
        marks: [...document.querySelectorAll("#reco-list .vr .t > span:first-child")].slice(0, 3).map((e) => { const m = e.querySelector(".mv"); return m ? m.className.replace("mv ", "") + ":" + m.textContent.trim() : ""; }),
        note: document.querySelector("#reco-note").textContent,
      });
      const fake = cur.slice(); [fake[1], fake[2]] = [fake[2], fake[1]]; fake[3] = "zzz";
      st.rankHist[pk] = fake; renderReco(); const withPrev = read();
      delete st.rankHist[pk]; renderReco(); const noPrev = read();
      if (saved) st.rankHist[pk] = saved; renderReco();
      return { withPrev, noPrev };
    });
    expect(r.withPrev.hero).toMatch(/^#1 Best value · \S.* · No change$/);
    expect(r.withPrev.marks).toEqual(["up:1", "dn:1", "new:NEW"]);
    expect(r.withPrev.note).toContain("change from last week");
    expect(r.noPrev.hero).toMatch(/^#1 Best value · [^·]+$/);              // 지난주 기록이 없으면 표식·구분점 없음
    expect(r.noPrev.marks).toEqual(["", "", ""]);
    expect(r.noPrev.note).toContain("no ranking from last week yet");
    for (const t of [r.withPrev.hero, r.noPrev.hero]) expect(t).not.toMatch(/[·\-–]\s*$/);
  } finally { await cleanup(page); }
});
