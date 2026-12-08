import { identifyVisitor, recordUsageEvent } from "../../../lib/server/analytics";
import { isUserVipActive } from "../../../lib/server/auth";

export const runtime = "edge";

type SingleBirthForm = {
  chartType: "ziwei" | "bazi";
  name: string;
  calendar: "solar" | "lunar";
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  gender: "男" | "女";
  isLeap: boolean;
  fixLeap: boolean;
  trueSolar: boolean;
  birthPlace: string;
  longitude: string;
  algorithm: "default" | "zhongzhou";
  yearDivide: "normal" | "exact";
  dayDivide: "current" | "forward";
};

type ZiweiBaziForm = SingleBirthForm & {
  synastry?: boolean;
  companion?: SingleBirthForm;
};

type ZhouyiForm = {
  chartType: "zhouyi";
  name: string;
  question: string;
  method: "铜钱起卦" | "手动录入";
  values: number[];
  primaryNumber: number;
  primaryName: string;
  changedNumber?: number | null;
  changedName?: string | null;
  movingLines: number[];
  readingRule?: string;
  tosses?: ("正" | "背")[][];
  gender: string;
  calendar: string;
};

type ChartForm = ZiweiBaziForm | ZhouyiForm;

type ChartRow = {
  id: string;
  label: string;
  payload: string;
  createdAt: number;
  updatedAt: number;
};

function responseHeaders(setCookie: string | null) {
  const headers = new Headers({ "cache-control": "no-store" });
  if (setCookie) headers.set("set-cookie", setCookie);
  return headers;
}

function boundedInteger(value: unknown, min: number, max: number, field: string) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) throw new Error(`${field}格式不正确`);
  return String(parsed);
}

function parseSingleBirth(value: unknown, fallbackChartType: "ziwei" | "bazi", prefix = ""): SingleBirthForm {
  if (!value || typeof value !== "object") throw new Error(`${prefix}资料不完整`);
  const input = value as Record<string, unknown>;
  const chartType = input.chartType === "bazi" ? "bazi" : input.chartType === "ziwei" ? "ziwei" : fallbackChartType;
  const calendar = input.calendar === "lunar" ? "lunar" : "solar";
  const gender = input.gender === "女" ? "女" : "男";
  const algorithm = input.algorithm === "zhongzhou" ? "zhongzhou" : "default";
  const yearDivide = input.yearDivide === "exact" ? "exact" : "normal";
  const dayDivide = input.dayDivide === "forward" ? "forward" : "current";
  const longitude = Number(input.longitude ?? 120);
  if (!Number.isFinite(longitude) || longitude < 73 || longitude > 135) throw new Error(`${prefix}经度格式不正确`);

  return {
    chartType,
    name: typeof input.name === "string" ? input.name.trim().slice(0, 60) : "",
    calendar,
    year: boundedInteger(input.year, 1900, 2099, `${prefix}年份`),
    month: boundedInteger(input.month, 1, 12, `${prefix}月份`),
    day: boundedInteger(input.day, 1, 31, `${prefix}日期`),
    hour: boundedInteger(input.hour, 0, 23, `${prefix}小时`),
    minute: boundedInteger(input.minute, 0, 59, `${prefix}分钟`),
    gender,
    isLeap: Boolean(input.isLeap),
    fixLeap: input.fixLeap !== false,
    trueSolar: Boolean(input.trueSolar),
    birthPlace: typeof input.birthPlace === "string" ? input.birthPlace.trim().slice(0, 40) : "",
    longitude: String(longitude),
    algorithm,
    yearDivide,
    dayDivide,
  };
}

function parseForm(value: unknown): ChartForm {
  if (!value || typeof value !== "object") throw new Error("资料不完整");
  const input = value as Record<string, unknown>;
  if (input.chartType === "zhouyi") {
    const question = typeof input.question === "string" ? input.question.trim().slice(0, 500) : "";
    if (Array.from(question).length < 2) throw new Error("所问事项至少需要 2 个字");
    const method = input.method === "手动录入" ? "手动录入" : "铜钱起卦";
    if (!Array.isArray(input.values) || input.values.length !== 6 || !input.values.every((v) => [6, 7, 8, 9].includes(Number(v)))) {
      throw new Error("六爻爻值不完整");
    }
    const values = input.values.map(Number);
    const movingLines = Array.isArray(input.movingLines)
      ? input.movingLines.map(Number)
      : values.map((v, i) => (v === 6 || v === 9 ? i + 1 : 0)).filter(Boolean);
    const name = typeof input.name === "string" && input.name.trim()
      ? input.name.trim().slice(0, 60)
      : question.slice(0, 30);
    return {
      chartType: "zhouyi",
      name,
      question,
      method,
      values,
      primaryNumber: Number(input.primaryNumber || 1),
      primaryName: typeof input.primaryName === "string" ? input.primaryName : "",
      changedNumber: input.changedNumber ? Number(input.changedNumber) : null,
      changedName: typeof input.changedName === "string" ? input.changedName : null,
      movingLines,
      readingRule: typeof input.readingRule === "string" ? input.readingRule : "",
      tosses: Array.isArray(input.tosses) ? input.tosses as ("正" | "背")[][] : undefined,
      gender: "周易",
      calendar: "周易",
    };
  }

  const chartType = input.chartType === "bazi" ? "bazi" : "ziwei";
  const primary = parseSingleBirth(input, chartType);
  if (input.synastry === true) {
    const companion = parseSingleBirth(input.companion, chartType, "乙方");
    return {
      ...primary,
      synastry: true,
      companion,
    };
  }
  return primary;
}

function present(row: ChartRow) {
  return {
    id: row.id,
    label: row.label,
    form: JSON.parse(row.payload) as ChartForm,
    createdAt: new Date(Number(row.createdAt) * 1000).toISOString(),
    updatedAt: new Date(Number(row.updatedAt) * 1000).toISOString(),
  };
}

export async function GET(request: Request) {
  try {
    const visitor = await identifyVisitor(request, true);
    const type = new URL(request.url).searchParams.get("type");
    const condition = type === "bazi"
      ? "json_extract(payload, '$.chartType') = 'bazi'"
      : type === "zhouyi"
        ? "json_extract(payload, '$.chartType') = 'zhouyi'"
        : type === "synastry"
          ? "json_extract(payload, '$.synastry') = 1"
          : type === "ziwei"
            ? "COALESCE(json_extract(payload, '$.chartType'), 'ziwei') = 'ziwei'"
            : "1 = 1";
    const result = await visitor.db.prepare(
      `SELECT id, label, payload, created_at AS createdAt, updated_at AS updatedAt
       FROM saved_charts WHERE user_id = ? AND ${condition} ORDER BY updated_at DESC LIMIT 60`,
    ).bind(visitor.id).all<ChartRow>();
    return Response.json(
      { charts: (result.results ?? []).map(present) },
      { headers: responseHeaders(visitor.setCookie) },
    );
  } catch {
    return Response.json({ error: "云端命盘库暂时不可用。" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const visitor = await identifyVisitor(request);
    const body = await request.json() as Record<string, unknown>;
    const form = parseForm(body.form);
    const requestedId = typeof body.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : "";
    const isSynastry = form.chartType !== "zhouyi" && Boolean(form.synastry && form.companion);
    const defaultLabel = isSynastry && form.chartType !== "zhouyi" && form.companion
      ? `${form.name || "甲方"} × ${form.companion.name || "乙方"}`
      : form.name;
    const label = (typeof body.label === "string" && body.label.trim() ? body.label.trim() : defaultLabel).slice(0, 60) || (isSynastry ? "合盘档案" : "未命名命盘");
    const payload = JSON.stringify(isSynastry ? form : { ...form, name: label });
    const storedGender = isSynastry ? "合盘" : form.gender;
    const now = Math.floor(Date.now() / 1000);

    let id = requestedId;
    let createdAt = now;
    if (id) {
      const existing = await visitor.db.prepare(
        "SELECT created_at AS createdAt FROM saved_charts WHERE id = ? AND user_id = ?",
      ).bind(id, visitor.id).first<{ createdAt: number }>();
      if (!existing) return Response.json({ error: "没有找到这张命盘。" }, { status: 404, headers: responseHeaders(visitor.setCookie) });
      createdAt = Number(existing.createdAt);
      await visitor.db.prepare(
        `UPDATE saved_charts
         SET label = ?, gender = ?, calendar = ?, payload = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
      ).bind(label, storedGender, form.calendar, payload, now, id, visitor.id).run();
    } else {
      const isVip = isUserVipActive(visitor.account);
      const maxCharts = !visitor.account ? 5 : isVip ? 50 : 10;
      const count = await visitor.db.prepare(
        "SELECT COUNT(*) AS count FROM saved_charts WHERE user_id = ?",
      ).bind(visitor.id).first<{ count: number }>();
      if (Number(count?.count ?? 0) >= maxCharts) {
        return Response.json(
          {
            error: !visitor.account
              ? `未登录最多保存 ${maxCharts} 张命盘，请先登录账号。`
              : isVip
                ? `VIP 命盘保存已达 ${maxCharts} 张上限，请先删除不再需要的命盘。`
                : `普通账号最多保存 ${maxCharts} 张命盘，升级 VIP 可保存最多 50 张。`,
            code: "CHART_LIMIT_EXCEEDED",
          },
          { status: 409, headers: responseHeaders(visitor.setCookie) },
        );
      }
      id = crypto.randomUUID();
      await visitor.db.prepare(
        `INSERT INTO saved_charts
         (id, user_id, label, gender, calendar, payload, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(id, visitor.id, label, storedGender, form.calendar, payload, now, now).run();
    }

    await recordUsageEvent(visitor, "chart_save");
    return Response.json(
      { chart: present({ id, label, payload, createdAt, updatedAt: now }) },
      { headers: responseHeaders(visitor.setCookie) },
    );
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "命盘资料无法保存。";
    return Response.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const visitor = await identifyVisitor(request);
    const type = new URL(request.url).searchParams.get("type");
    const condition = type === "bazi"
      ? "json_extract(payload, '$.chartType') = 'bazi'"
      : type === "zhouyi"
        ? "json_extract(payload, '$.chartType') = 'zhouyi'"
        : type === "synastry"
          ? "json_extract(payload, '$.synastry') = 1"
          : type === "ziwei"
            ? "COALESCE(json_extract(payload, '$.chartType'), 'ziwei') = 'ziwei'"
            : "1 = 1";
    const existing = await visitor.db.prepare(`SELECT id FROM saved_charts WHERE user_id = ? AND ${condition}`).bind(visitor.id).all<{ id: string }>();
    await visitor.db.prepare(`DELETE FROM saved_charts WHERE user_id = ? AND ${condition}`).bind(visitor.id).run();
    for (let index = 0; index < (existing.results?.length ?? 0); index += 1) await recordUsageEvent(visitor, "chart_delete");
    return Response.json({ ok: true, deleted: existing.results?.length ?? 0 }, { headers: responseHeaders(visitor.setCookie) });
  } catch {
    return Response.json({ error: "云端命盘库暂时不可用。" }, { status: 503 });
  }
}
