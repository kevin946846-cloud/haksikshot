// 헬스 체크 (강의노트 10 · 6.3절): 서버가 살아 있고 DB까지 다녀올 수 있는지 한 번에 확인
// Vercel이 /api/health 로 띄우는 서버리스 함수. DB(Supabase)에 메뉴 1개를 읽어 보고 200/503을 돌려줌
// 공개 키(anon)만 쓰므로 비밀값이 필요 없음. 값은 Vercel 환경변수로 바꿀 수 있고, 없으면 config.js와 같은 공개 값
const URL_ = process.env.SUPABASE_URL || "https://wdbvebzuzomhwqjqnfja.supabase.co";
const KEY = process.env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndkYnZlYnp1em9taHdxanFuZmphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMxNjIwOTEsImV4cCI6MjEwODczODA5MX0.97ZFVu2YNP_8DDpATnSIliEfHme03_NmBtatlWaKwCA";   // config.js와 같은 공개 키

module.exports = async (req, res) => {
  const t0 = Date.now();
  let db = false, detail = "";
  try {
    const r = await fetch(`${URL_}/rest/v1/menus?select=id&limit=1`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(5000) });
    db = r.ok && Array.isArray(await r.json());
    if (!r.ok) detail = `db ${r.status}`;
  } catch (e) { detail = e.name === "TimeoutError" ? "db timeout" : "db unreachable"; }
  res.setHeader("Cache-Control", "no-store");
  res.status(db ? 200 : 503).json({
    ok: db, db, ms: Date.now() - t0,
    version: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
    ...(detail && { detail }),
  });
};
