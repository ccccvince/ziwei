"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SubpageHeader from "../components/SubpageHeader";
import ChemistryPosterModal from "../components/ChemistryPosterModal";
import {
  calculateChemistryCard,
  CHEMISTRY_RELATIONS,
  decodeChemistryInvite,
  encodeChemistryInvite,
  type ChemistryInvitePayload,
  type ChemistryPersonInput,
  type ChemistryRelation,
  type ChemistryResult,
} from "../../lib/chemistry";
import { loadSharedBirth } from "../../lib/client/shared-birth";

function defaultPerson(name: string, year: string, month: string, day: string, hour: string, gender: "男" | "女"): ChemistryPersonInput {
  return {
    name,
    calendar: "solar",
    year,
    month,
    day,
    hour,
    minute: "0",
    unknownHour: false,
    gender,
    isLeap: false,
  };
}

function validatePerson(p: ChemistryPersonInput, label: string): string | null {
  const y = Number(p.year);
  const m = Number(p.month);
  const d = Number(p.day);
  if (!Number.isInteger(y) || y < 1900 || y > 2099) return `${label}出生年份请输入 1900–2099 之间的整数`;
  if (!Number.isInteger(m) || m < 1 || m > 12) return `${label}出生月份请输入 1–12`;
  if (!Number.isInteger(d) || d < 1 || d > 31) return `${label}出生日期请输入 1–31`;
  if (!p.unknownHour) {
    const h = Number(p.hour);
    if (!Number.isInteger(h) || h < 0 || h > 23) return `${label}出生小时请输入 0–23，或勾选「不知时辰」`;
  }
  return null;
}

export default function ChemistryPage() {
  const [relation, setRelation] = useState<ChemistryRelation>("partner");
  const [left, setLeft] = useState<ChemistryPersonInput>(() => defaultPerson("我", "1996", "5", "18", "10", "女"));
  const [right, setRight] = useState<ChemistryPersonInput>(() => defaultPerson("TA", "1995", "10", "8", "15", "男"));
  const [inviteInfo, setInviteInfo] = useState<ChemistryInvitePayload | null>(null);
  const [hideBirthOnShare, setHideBirthOnShare] = useState(true);
  const [referralCode, setReferralCode] = useState<string>("");
  const [result, setResult] = useState<ChemistryResult | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [posterOpen, setPosterOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [formCollapsed, setFormCollapsed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteToken = params.get("invite");
    const shared = loadSharedBirth();

    if (inviteToken) {
      const decoded = decodeChemistryInvite(inviteToken);
      if (decoded) {
        setInviteInfo(decoded);
        setRelation(decoded.relation);
        setLeft(decoded.person);
        if (shared?.year && shared?.month && shared?.day) {
          setRight((prev) => ({
            ...prev,
            name: shared.name?.trim() || "我",
            calendar: shared.calendar === "lunar" ? "lunar" : "solar",
            year: shared.year || prev.year,
            month: shared.month || prev.month,
            day: shared.day || prev.day,
            hour: shared.hour || prev.hour,
            minute: shared.minute || "0",
            gender: shared.gender === "女" ? "女" : "男",
          }));
        }
        return;
      }
    }

    if (shared?.year && shared?.month && shared?.day) {
      setLeft((prev) => ({
        ...prev,
        name: shared.name?.trim() || "我",
        calendar: shared.calendar === "lunar" ? "lunar" : "solar",
        year: shared.year || prev.year,
        month: shared.month || prev.month,
        day: shared.day || prev.day,
        hour: shared.hour || prev.hour,
        minute: shared.minute || "0",
        gender: shared.gender === "女" ? "女" : "男",
      }));
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ authenticated?: boolean; user?: { referralCode?: string } }>) : null))
      .then((data) => {
        if (active && data?.authenticated && data.user?.referralCode) {
          setReferralCode(data.user.referralCode);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function runCalculation(nextRelation = relation) {
    setError("");
    setNotice("");
    const errA = validatePerson(left, left.name.trim() || "甲方");
    if (errA) {
      setError(errA);
      return;
    }
    const errB = validatePerson(right, right.name.trim() || "乙方");
    if (errB) {
      setError(errB);
      return;
    }
    try {
      const card = calculateChemistryCard(left, right, nextRelation);
      setResult(card);
      setFormCollapsed(true);
      window.setTimeout(() => {
        document.getElementById("chemistry-result")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "排盘计算失败，请核对出生日期是否有效。");
    }
  }

  function handleRelationSwitch(next: ChemistryRelation) {
    setRelation(next);
    if (result) {
      try {
        setResult(calculateChemistryCard(left, right, next));
      } catch {
        // Ignore if inputs were partially cleared while result was open.
      }
    }
  }

  async function copyInviteLink() {
    setError("");
    const errA = validatePerson(left, left.name.trim() || "你的信息");
    if (errA) {
      setError(errA);
      return;
    }
    const token = encodeChemistryInvite({
      v: 1,
      relation,
      hideBirth: hideBirthOnShare,
      ref: referralCode || undefined,
      person: left,
    });
    const url = new URL(`${window.location.origin}/chemistry`);
    url.searchParams.set("invite", token);
    if (referralCode) url.searchParams.set("ref", referralCode);
    try {
      await navigator.clipboard.writeText(url.toString());
      setNotice("专属邀合链接已复制！发给对方，TA 只需填自己的生日即可看到你们的相处化学反应卡。");
    } catch {
      setNotice(`请手动复制链接：${url.toString()}`);
    }
  }

  function applyDemoPair() {
    const demos: Array<[ChemistryPersonInput, ChemistryPersonInput, ChemistryRelation]> = [
      [defaultPerson("林青", "1996", "3", "21", "9", "女"), defaultPerson("陈屿", "1994", "11", "14", "19", "男"), "partner"],
      [defaultPerson("小禾", "1998", "8", "5", "14", "女"), defaultPerson("阿宁", "1997", "1", "26", "7", "女"), "friend"],
      [defaultPerson("老周", "1991", "6", "12", "11", "男"), defaultPerson("苏言", "1995", "9", "29", "16", "女"), "work"],
    ];
    const [a, b, rel] = demos[Math.floor(Math.random() * demos.length)];
    setInviteInfo(null);
    setLeft(a);
    setRight(b);
    setRelation(rel);
    setError("");
    setNotice("");
    const card = calculateChemistryCard(a, b, rel);
    setResult(card);
    setFormCollapsed(true);
  }

  function renderPersonFields(
    label: string,
    roleTag: string,
    person: ChemistryPersonInput,
    setPerson: React.Dispatch<React.SetStateAction<ChemistryPersonInput>>,
    lockedMasked = false,
  ) {
    if (lockedMasked) {
      return (
        <div className="chemistry-person-card is-invited">
          <div className="chemistry-person-head">
            <span className="chemistry-person-badge">{roleTag}</span>
            <strong>{person.name || "发起人"}</strong>
            <em>已填好 · 隐藏出生细节</em>
          </div>
          <p className="chemistry-masked-note">
            对方已提前录入信息并选择隐藏具体出生日期，只需填写你的资料即可生成两人的相处化学反应卡。
          </p>
          <button
            type="button"
            className="chemistry-reset-invite"
            onClick={() => setInviteInfo(null)}
          >
            改为我自己双人输入
          </button>
        </div>
      );
    }

    return (
      <div className="chemistry-person-card">
        <div className="chemistry-person-head">
          <span className="chemistry-person-badge">{roleTag}</span>
          <strong>{label}</strong>
          <div className="chemistry-gender-pills" role="group" aria-label={`${label}性别`}>
            {(["女", "男"] as const).map((g) => (
              <button
                key={g}
                type="button"
                className={person.gender === g ? "active" : ""}
                onClick={() => setPerson((prev) => ({ ...prev, gender: g }))}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="chemistry-inline-row">
          <label className="chemistry-field is-name">
            <span>称呼</span>
            <input
              type="text"
              maxLength={20}
              placeholder={roleTag === "甲" ? "例如：我 / 小林" : "例如：TA / 搭档"}
              value={person.name}
              onChange={(e) => setPerson((prev) => ({ ...prev, name: e.target.value }))}
            />
          </label>

          <div className="chemistry-field is-cal">
            <span>历法</span>
            <div className="chemistry-cal-switch">
              {(["solar", "lunar"] as const).map((cal) => (
                <button
                  key={cal}
                  type="button"
                  className={person.calendar === cal ? "active" : ""}
                  onClick={() => setPerson((prev) => ({ ...prev, calendar: cal }))}
                >
                  {cal === "solar" ? "公历" : "农历"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="chemistry-date-grid">
          <label className="chemistry-field">
            <span>年</span>
            <input
              type="number"
              inputMode="numeric"
              min={1900}
              max={2099}
              value={person.year}
              onChange={(e) => setPerson((prev) => ({ ...prev, year: e.target.value }))}
            />
          </label>
          <label className="chemistry-field">
            <span>月</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={12}
              value={person.month}
              onChange={(e) => setPerson((prev) => ({ ...prev, month: e.target.value }))}
            />
          </label>
          <label className="chemistry-field">
            <span>日</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              value={person.day}
              onChange={(e) => setPerson((prev) => ({ ...prev, day: e.target.value }))}
            />
          </label>
          <label className="chemistry-field">
            <span>时</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={23}
              disabled={Boolean(person.unknownHour)}
              placeholder={person.unknownHour ? "略" : "0-23"}
              value={person.unknownHour ? "" : person.hour}
              onChange={(e) => setPerson((prev) => ({ ...prev, hour: e.target.value }))}
            />
          </label>
        </div>

        <label className="chemistry-checkbox">
          <input
            type="checkbox"
            checked={Boolean(person.unknownHour)}
            onChange={(e) => setPerson((prev) => ({ ...prev, unknownHour: e.target.checked }))}
          />
          <span>不知道对方准确出生时辰（按八字日柱与月令速测）</span>
        </label>
      </div>
    );
  }

  return (
    <main className="app-shell chemistry-shell">
      <SubpageHeader title="相处化学反应卡" activeKey="chemistry" useHeading />

      <div className="chemistry-container">
        <header className="chemistry-hero">
          <div className="chemistry-hero-text">
            <span className="section-kicker">免费轻合盘 · 本地演算零上传 · 支持邀 TA 同测</span>
            <h2>看看你们在一起会产生什么化学反应</h2>
            <p>
              结合双方八字日主、五行互补与紫微命宫主星，提炼成一张一眼看懂的相处角色卡——谁像军师、谁来点火、哪句最容易踩雷，一键出海报还能直接发给对方合。
            </p>
          </div>
          <div className="chemistry-hero-actions">
            <button type="button" className="chemistry-demo-btn" onClick={applyDemoPair}>
              试试示例组合
            </button>
            <Link href="/cases?tab=timeline" className="chemistry-sub-link">
              人生时间轴手账 ↗
            </Link>
          </div>
        </header>

        {inviteInfo && (
          <div className="chemistry-invite-banner" role="status">
            <strong>{inviteInfo.person.name || "你的好友"} 邀请你一起测一张「相处化学反应卡」</strong>
            <span>下方已载入对方信息，只需填好你的出生日期，点击生成就能看到你们的化学反应。</span>
          </div>
        )}

        <div className="chemistry-relation-bar" role="radiogroup" aria-label="选择相处关系场景">
          {CHEMISTRY_RELATIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={relation === item.id}
              className={`chemistry-relation-pill${relation === item.id ? " active" : ""}`}
              onClick={() => handleRelationSwitch(item.id)}
            >
              <strong>{item.label}</strong>
              <small>{item.desc}</small>
            </button>
          ))}
        </div>

        <section className={`chemistry-form-section${formCollapsed && result ? " is-collapsed" : ""}`}>
          {formCollapsed && result ? (
            <div className="chemistry-collapsed-bar">
              <div>
                <strong>{result.left.name} × {result.right.name}</strong>
                <span>{result.relationLabel} · {result.archetypeTitle}</span>
              </div>
              <button type="button" onClick={() => setFormCollapsed(false)}>修改双方资料 ▾</button>
            </div>
          ) : (
            <>
              <div className="chemistry-persons-grid">
                {renderPersonFields(
                  inviteInfo ? `${inviteInfo.person.name || "发起人"}（已载入）` : "甲方资料（可先填自己）",
                  "甲",
                  left,
                  setLeft,
                  Boolean(inviteInfo?.hideBirth),
                )}
                {renderPersonFields(
                  inviteInfo ? "你的出生资料" : "乙方资料（对方）",
                  "乙",
                  right,
                  setRight,
                  false,
                )}
              </div>

              {error && <p className="timeline-form-error" role="alert">{error}</p>}
              {notice && <p className="chemistry-notice" role="status">{notice}</p>}

              <div className="chemistry-submit-bar">
                <button type="button" className="chemistry-primary-btn" onClick={() => runCalculation()}>
                  生成相处化学反应卡 →
                </button>

                {!inviteInfo && (
                  <div className="chemistry-share-box">
                    <button type="button" className="chemistry-invite-btn" onClick={() => void copyInviteLink()}>
                      不知道 TA 生日？生成链接发给 TA 来合 ↗
                    </button>
                    <label className="chemistry-checkbox is-compact">
                      <input
                        type="checkbox"
                        checked={hideBirthOnShare}
                        onChange={(e) => setHideBirthOnShare(e.target.checked)}
                      />
                      <span>向对方隐藏我的具体出生日期</span>
                    </label>
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        {result && (
          <section id="chemistry-result" className="chemistry-result" aria-label="相处化学反应结果">
            <article className="chemistry-card-hero">
              <div className="chemistry-card-top">
                <span className="chemistry-seal" aria-hidden="true">{result.seal}</span>
                <div>
                  <span className="chemistry-rel-badge">{result.relationLabel}</span>
                  <h3>{result.archetypeTitle}</h3>
                  <p className="chemistry-subtitle">{result.archetypeSubtitle}</p>
                </div>
              </div>
              <p className="chemistry-oneliner">“{result.oneLiner}”</p>

              <div className="chemistry-duo-grid">
                <div className="chemistry-duo-card is-left">
                  <div className="chemistry-duo-head">
                    <strong>{result.left.name}</strong>
                    <span className="chemistry-role-tag">{result.left.roleTitle}</span>
                  </div>
                  <div className="chemistry-duo-meta">
                    <span>{result.left.stemTag}</span>
                    <span>{result.left.seasonTag}</span>
                    <span>{result.left.ziweiStarLabel}</span>
                  </div>
                  <p>{result.left.roleDesc}</p>
                </div>

                <div className="chemistry-duo-x" aria-hidden="true">×</div>

                <div className="chemistry-duo-card is-right">
                  <div className="chemistry-duo-head">
                    <strong>{result.right.name}</strong>
                    <span className="chemistry-role-tag is-warm">{result.right.roleTitle}</span>
                  </div>
                  <div className="chemistry-duo-meta">
                    <span>{result.right.stemTag}</span>
                    <span>{result.right.seasonTag}</span>
                    <span>{result.right.ziweiStarLabel}</span>
                  </div>
                  <p>{result.right.roleDesc}</p>
                </div>
              </div>

              <p className="chemistry-role-dynamic">{result.roleDynamic}</p>

              <div className="chemistry-dims-block">
                <div className="chemistry-dims-head">
                  <h4>四维相处风格刻度</h4>
                  <small>仅反映互动风格强弱，并非宿命打分</small>
                </div>
                <div className="chemistry-dims-grid">
                  {result.dimensions.map((dim) => (
                    <div className="chemistry-dim-item" key={dim.key}>
                      <div className="chemistry-dim-row">
                        <strong>{dim.label}</strong>
                        <span>{dim.value}</span>
                      </div>
                      <div className="chemistry-bar-track" aria-hidden="true">
                        <i className={`chemistry-bar-fill tone-${dim.key}`} style={{ width: `${dim.value}%` }} />
                      </div>
                      <p>{dim.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </article>

            <div className="chemistry-insights-grid">
              <article className="chemistry-insight-card is-highlight">
                <h4>✦ 默契高光</h4>
                <ul>
                  {result.highlights.map((text, idx) => (
                    <li key={idx}>{text}</li>
                  ))}
                </ul>
              </article>

              <article className="chemistry-insight-card is-pitfall">
                <h4>⚡ 容易踩的小坑</h4>
                <ul>
                  {result.pitfalls.map((text, idx) => (
                    <li key={idx}>{text}</li>
                  ))}
                </ul>
              </article>

              <article className="chemistry-insight-card is-tip">
                <h4>🍵 相处锦囊</h4>
                <ul>
                  {result.tips.map((text, idx) => (
                    <li key={idx}>{text}</li>
                  ))}
                </ul>
              </article>
            </div>

            <div className="chemistry-action-strip">
              <button type="button" className="chemistry-primary-btn" onClick={() => setPosterOpen(true)}>
                生成分享海报 (PNG)
              </button>
              <button type="button" className="chemistry-secondary-btn" onClick={() => void copyInviteLink()}>
                复制链接邀好友也来测
              </button>
              <Link href="/cases?tab=timeline" className="chemistry-secondary-btn">
                去人生时间轴记一笔 ↗
              </Link>
            </div>

            <details
              className="chemistry-evidence"
              open={evidenceOpen}
              onToggle={(e) => setEvidenceOpen(e.currentTarget.open)}
            >
              <summary>查看真实盘面演算依据（八字日主 / 干支交叉关系）</summary>
              <div className="chemistry-evidence-body">
                <p><strong>日主互动：</strong>{result.evidence.dayMasterRelation}</p>
                <p><strong>日支互动：</strong>{result.evidence.dayBranchRelation}</p>
                {result.evidence.crossRelations.length > 0 && (
                  <div>
                    <strong>检出的双盘干支关系：</strong>
                    <div className="chemistry-evidence-tags">
                      {result.evidence.crossRelations.map((rel, i) => (
                        <span key={i}>{rel}</span>
                      ))}
                    </div>
                  </div>
                )}
                <p className="chemistry-caveat">{result.evidence.caveat}</p>
              </div>
            </details>

            <aside className="chemistry-vip-bridge">
              <div>
                <span className="section-kicker">想要更深的专业逐宫对照？</span>
                <h4>解锁完整双人「紫微 / 八字深度合盘」+ AI 多轮问答</h4>
                <p>
                  化学反应卡帮你一眼看清相处风格；若想进一步核对双方夫妻宫四化飞星、十神喜忌与未来流年交集，可直接使用知微深度合盘。
                </p>
              </div>
              <div className="chemistry-vip-links">
                <Link href="/?synastry=1#synastry" className="app-primary-link">紫微深度合盘 ↗</Link>
                <Link href="/bazi?synastry=1#bazi-synastry" className="chemistry-secondary-btn">八字深度合盘 ↗</Link>
              </div>
            </aside>
          </section>
        )}
      </div>

      {posterOpen && result && (
        <ChemistryPosterModal
          result={result}
          referralCode={referralCode || undefined}
          onClose={() => setPosterOpen(false)}
        />
      )}
    </main>
  );
}
