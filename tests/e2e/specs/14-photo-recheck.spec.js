// AI 미확인 사진 (2026-12-17 Gemini 시간 초과로 사진이 계속 '미확인'으로 올라간 문제)
// 1) 7일 제한은 AI 확인된 사진에만: 미확인 사진이 있는 메뉴는 새 사진으로 바꿔 올릴 수 있음
// 2) 'AI로 다시 확인': 서버에 저장된 미확인 사진을 AI에 다시 보냄 (CI에는 Gemini 키가 없어 'AI 확인 어려움' 경로를 확인)
// 사진 행은 서버 함수만 쓸 수 있어 테스트가 지우지 못함 → 다른 테스트가 쓰지 않는 메뉴(i12)만 사용
const { test, expect } = require("@playwright/test");
const { openApp, db, cleanup, closeDialogs, openMenu, eat } = require("../helpers");

const MENU = "i12";
const verify = (page, body) => db(page, async (b) => {
  const c = document.createElement("canvas"); c.width = 32; c.height = 32;
  const x = c.getContext("2d"); x.fillStyle = "#c84"; x.fillRect(0, 0, 32, 32);
  return (await sb.functions.invoke("verify-photo", { body: { ...b, image: b.image === undefined ? c.toDataURL("image/jpeg", 0.8) : b.image } })).data;
}, body);

test("미확인 사진은 새 사진으로 바꿔 올릴 수 있고, 'AI로 다시 확인'은 AI가 안 되면 미확인 그대로", async ({ page }) => {
  await openApp(page);
  try {
    await eat(page, MENU, "점심");
    const food = { kind: "food", menuId: MENU, menuName: "테스트 메뉴", cat: "일품", n: {}, lang: "ko" };

    // AI 키가 없는 환경: 사진은 '미확인'으로 저장
    expect(await verify(page, food)).toMatchObject({ ok: true, verified: false });
    // 예전엔 '최근 7일 안에 올라온 사진이 있어요'로 막혔음 → 미확인 사진이면 다시 올릴 수 있음
    expect(await verify(page, food)).toMatchObject({ ok: true, verified: false });

    // 다시 확인: AI를 못 쓰면 실패 안내, 사진은 미확인 그대로
    const re = await verify(page, { kind: "recheck", menuId: MENU, lang: "ko", image: null });
    expect(re).toMatchObject({ ok: false, reason: expect.stringContaining("AI 확인이 어려워") });
    const row = await db(page, async (id) => (await sb.from("photos").select("verified").eq("menu_id", id).single()).data, MENU);
    expect(row).toEqual({ verified: false });
    // 미확인 사진이 없는 메뉴는 다시 확인할 게 없음 (AI까지 가지 않음)
    expect(await verify(page, { kind: "recheck", menuId: "i13", lang: "ko", image: null }))
      .toMatchObject({ ok: false, reason: expect.stringContaining("미확인 사진이 없어요") });

    // 화면: 미확인 사진이면 'AI로 다시 확인' 버튼, 사진 올리기도 열려 있음
    await closeDialogs(page);
    await db(page, () => hydrate());
    await openMenu(page, MENU);
    await expect(page.locator("#detail .stamp")).toContainText("AI 미확인");
    const btn = page.locator('#detail [data-a="recheck"]');
    await expect(btn).toContainText("AI로 다시 확인");
    await expect(page.locator('#detail input[data-a="photo"]')).toBeEnabled();
    await btn.click();
    await expect(page.locator("#detail .status.bad")).toContainText("AI 확인이 어려워");
    await expect(page.locator("#detail .stamp")).toContainText("AI 미확인");
  } finally { await cleanup(page); }
});
