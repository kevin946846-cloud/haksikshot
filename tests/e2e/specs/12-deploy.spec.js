// 배포 점검 (강의노트 10): 헬스 체크가 DB까지 다녀와 200을 주는지, 운영 보안 헤더 설정이 그대로인지
const { test, expect } = require("@playwright/test");
const fs = require("fs"), path = require("path");

test("헬스 체크 /api/health: DB(메뉴)까지 읽고 200, 캐시하지 않음", async ({ request }) => {
  const r = await request.get("/api/health");
  expect(r.status()).toBe(200);
  expect(r.headers()["cache-control"]).toContain("no-store");
  const body = await r.json();
  expect(Array.isArray(body) && body.length).toBe(1);   // Compose에서는 PostgREST가 메뉴 1개를 돌려줌
});

test("Vercel 헬스 함수: DB가 되면 200, 안 되면 503 (서버리스 함수를 직접 불러 확인)", async () => {
  const h = require(path.join(__dirname, "..", "..", "..", "api", "health.js"));
  const call = async (fetchImpl) => {
    const saved = global.fetch; global.fetch = fetchImpl;
    const res = { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.c = c; return this; }, json(b) { this.b = b; } };
    try { await h({}, res); } finally { global.fetch = saved; }
    return res;
  };
  const up = await call(async () => ({ ok: true, json: async () => [{ id: "i1" }] }));
  expect(up.c).toBe(200); expect(up.b).toMatchObject({ ok: true, db: true }); expect(up.h["Cache-Control"]).toBe("no-store");
  const down = await call(async () => { throw Object.assign(new Error("x"), { name: "TimeoutError" }); });
  expect(down.c).toBe(503); expect(down.b).toMatchObject({ ok: false, detail: "db timeout" });
});

test("배포 설정: 비밀값 파일이 저장소에 없고, 보안 헤더와 헬스 함수가 배포 설정에 있음", async () => {
  const root = path.join(__dirname, "..", "..", "..");
  expect(fs.existsSync(path.join(root, ".env"))).toBe(false);
  expect(fs.existsSync(path.join(root, ".env.example"))).toBe(true);
  expect(fs.readFileSync(path.join(root, ".gitignore"), "utf8")).toMatch(/^\.env$/m);
  const v = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  const keys = v.headers.find((h) => h.source === "/(.*)").headers.map((x) => x.key);
  expect(keys).toEqual(expect.arrayContaining(["Content-Security-Policy", "X-Content-Type-Options", "X-Frame-Options"]));
  expect(fs.readFileSync(path.join(root, ".vercelignore"), "utf8")).not.toMatch(/^api\/?$/m);   // 헬스 함수가 배포에서 빠지지 않게
});
