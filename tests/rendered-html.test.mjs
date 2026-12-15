import assert from "node:assert/strict";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the ZhiWei product shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(response.headers.get("permissions-policy"), "camera=(), microphone=(), geolocation=()");
  assert.equal(response.headers.get("strict-transport-security"), "max-age=31536000");
  const html = await response.text();
  assert.match(html, /<title>知微｜紫微斗数、八字与周易起卦<\/title>/i);
  assert.match(html, /知微/);
  assert.match(html, /<h1>排盘<\/h1>/);
  assert.match(html, /<h2>解读<\/h2>/);
  assert.match(html, /<h3>问盘<\/h3>/);
  assert.match(html, /普通<span[^>]*>解读<\/span>/);
  assert.match(html, /深度<span[^>]*>解读<\/span>/);
  assert.doesNotMatch(html, /选择 AI 模型/);
  assert.match(html, /辅星/);
  assert.match(html, /杂曜/);
  assert.match(html, /VIP 会员 · 每日 100 次解读 · 深度解读/);
  assert.match(html, /保存命盘/);
  assert.match(html, /出生地真太阳时/);
  assert.match(html, /我的命盘/);
  assert.match(html, /登录 \/ 注册/);
  assert.match(html, /示例命盘/);
  assert.doesNotMatch(html, /林清和/);
  assert.match(html, /打开反馈/);
  assert.match(html, /maxlength="500"/i);
  assert.match(html, /排盘计算在本地完成，不会自动上传您的生辰信息/);
  assert.match(html, /class="header-synastry-button"/);
  assert.match(html, />合盘<\/button>/);
  assert.match(html, /aria-controls="synastry"/);
  assert.match(html, /href="\/cases"[^>]*>档案<\/a>/);
  assert.match(html, /href="\/academy"[^>]*>学堂<\/a>/);
  assert.match(html, /href="\/vip"[^>]*>会员<\/a>/);
  assert.doesNotMatch(html, /先把出生信息填好|一起看看两张盘|先看盘上依据|一起聊聊这张盘/);
  assert.doesNotMatch(html, /管理后台/);
  assert.doesNotMatch(html, /倪派知识库 NH-|格局库 ziwei-doushu|评测参考 MingLi-Bench/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);
});

test("server-renders the Bazi chart and shared AI entry", async () => {
  const response = await render("/bazi");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<h1>八字排盘<\/h1>/);
  assert.match(html, /四柱命盘/);
  assert.match(html, /五行结构/);
  assert.match(html, /干支关系/);
  assert.match(html, /保存八字/);
  assert.match(html, /出生地真太阳时/);
  assert.match(html, /标准时间/);
  assert.match(html, /八字解读/);
  assert.match(html, /普通<span[^>]*>解读<\/span>/);
  assert.match(html, /深度<span[^>]*>解读<\/span>/);
  assert.doesNotMatch(html, /选择 AI 模型/);
  assert.match(html, /maxlength="500"/i);
  assert.match(html, /排盘计算在本地完成，不会自动上传您的生辰信息/);
  assert.match(html, /class="header-synastry-button"/);
  assert.match(html, />合盘<\/button>/);
  assert.match(html, /aria-controls="bazi-synastry"/);
  assert.doesNotMatch(html, /管理后台/);
  assert.doesNotMatch(html, /知识结构 bazi-skill|功能参考 china-testing\/bazi|界面参考 8Char-Uni-App/);
});

test("server-renders the Zhouyi casting entry and AI section", async () => {
  const response = await render("/zhouyi");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<h1>周易起卦<\/h1>/);
  assert.match(html, /三枚铜钱/);
  assert.match(html, /铜钱起卦/);
  assert.match(html, /手动录入/);
  assert.match(html, /周易解卦/);
  assert.match(html, /普通<span[^>]*>解读<\/span>/);
  assert.match(html, /深度<span[^>]*>解读<\/span>/);
  assert.doesNotMatch(html, /选择 AI 模型/);
  assert.match(html, /maxlength="500"/i);
  assert.match(html, /排盘计算在本地完成，不会自动上传您的生辰信息/);
  assert.match(html, /卦图与课程笔记均来自用户提供的附件/);
  assert.doesNotMatch(html, /管理后台/);
  assert.doesNotMatch(html, /课程笔记 · 用户附件摘要|起卦参考 · MIT|经文参考 · Apache-2\.0/);
});

test("server-renders primary and backup AI controls in the admin console", async () => {
  const response = await render("/admin");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /主接口/);
  assert.match(html, /备用接口/);
  assert.match(html, /深度解读/);
  assert.match(html, /未配置时复用当前接口/);
  assert.match(html, /自动启用备用接口/);
  assert.match(html, /前台显示名称/);
  assert.match(html, /OpenCode Zen · GPT/);
  assert.match(html, /OpenCode Zen · DeepSeek \/ GLM/);
  assert.match(html, /OpenCode Go · DeepSeek \/ GLM/);
  assert.match(html, /OpenCode Go · GPT 5\.6 Luna/);
  assert.match(html, /StepFun · Step 3\.7 Flash/);
  assert.match(html, /NVIDIA NIM（英伟达官方）/);
  assert.match(html, /应用切换/);
  assert.match(html, /邀请码管理/);
  assert.match(html, /注册方式/);
  assert.match(html, /需要邮箱验证码/);
  assert.match(html, /用户名称/);
  assert.match(html, /公告通知/);
  assert.match(html, /公告标题/);
  assert.match(html, /在前台显示/);
  assert.match(html, /用户反馈/);
  assert.match(html, /从左侧选择一条反馈查看完整往来/);
  assert.match(html, /Token 消耗构成/);
  assert.match(html, /按模型/);
  assert.match(html, /按耗费 \(\$\)/);
  assert.match(html, /输入 \/ 输出/);
  assert.match(html, /AI 耗费核算（USD）/);
  assert.match(html, /累计 AI 耗费 \(USD\)/);
  assert.match(html, /自定义模型美元单价（\$\/1M Tokens）/);
  assert.doesNotMatch(html, /AI 额度与总预算|每位用户每日调用次数/);
});

test("gates /admin behind login card on SSR when ADMIN_TOKEN is configured", async () => {
  const previous = process.env.ADMIN_TOKEN;
  process.env.ADMIN_TOKEN = "test-admin-secret";
  try {
    const response = await render("/admin");
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /请输入管理员口令/);
    assert.doesNotMatch(html, /AI 耗费核算（USD）/);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_TOKEN;
    else process.env.ADMIN_TOKEN = previous;
  }
});

test("server-renders the VIP member center page (/vip)", async () => {
  const response = await render("/vip");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /知微 · 会员中心/);
  assert.match(html, /unified-sub-header/);
  assert.match(html, /开通会员/);
  assert.match(html, /每日 100 次/);
  assert.match(html, /卡密兑换/);
  assert.match(html, /邀请各获 3 天 VIP/);
  assert.doesNotMatch(html, /ZWVIP888|历史名人名盘库对照/);
});
