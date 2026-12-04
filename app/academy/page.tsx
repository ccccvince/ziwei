"use client";

import Link from "next/link";
import { useState } from "react";
import MobileAppTabBar from "../components/MobileAppTabBar";
import ThemeToggle from "../components/ThemeToggle";
import AccountPanel from "../components/AccountPanel";

type Article = {
  id: string;
  category: "tianji" | "zhouyi" | "patterns" | "palaces";
  title: string;
  subtitle: string;
  summary: string;
  content: string;
};

const ARTICLES: Article[] = [
  {
    id: "tj-1",
    category: "tianji",
    title: "倪海厦天纪：紫微看盘四步核心心法",
    subtitle: "先定大局，再看三方四正",
    summary: "看命盘先看命宫、身宫与福德宫定一生性格与精神归宿；再看官禄与财帛定事业财路；三看夫妻与迁移定内外缘分。",
    content: "倪师云：研习紫微斗数，切忌见树不见林。拿到一张命盘，首先看命宫有无主星，主星庙旺利陷如何。无主星则借对宫迁移宫安星，看其受外界牵引之势。次看身宫落于何宫，三十岁后身宫行事尤显关键。若命宫吉而身宫陷，先吉后凶；命宫陷而身宫旺，大器晚成。三看化禄、化权、化科、化忌落在何方，化忌所在即为今生之困顿与修炼关隘。",
  },
  {
    id: "tj-2",
    category: "tianji",
    title: "天纪精粹：什么是「同宫」与「三方四正」",
    subtitle: "地支三合与相冲的现实映射",
    summary: "命宫、财帛宫、官禄宫互为三合，迁移宫为对冲。四宫合称三方四正，犹如一人之体魄、行动、钱财与社会际遇。",
    content: "地支申子辰、巳酉丑、寅午戌、亥卯未各成三合。在命盘中，命宫、事业（官禄）宫、财帛宫永远互为三合，三足鼎立。对宫迁移宫直冲命宫，吉星朝照则出外遇贵，煞星冲射则出门多波折。看任何一宫吉凶，必须以目标宫为主，参看其三方四正之主星煞曜亮度，综合推断。",
  },
  {
    id: "zy-1",
    category: "zhouyi",
    title: "周易卦象：动爻与变卦如何参悟",
    subtitle: "观其变动，顺应天时",
    summary: "六爻安静以本卦卦辞为主；一爻动以该爻爻辞为主；两爻动以上观其转化次序，以变卦为归宿。",
    content: "《易》为变易。投掷三枚铜钱，老阴为六，老阳为九，遇六变七，遇九变八。动爻即事情发展之契机与转折点。若得乾卦九二爻动，爻辞曰“见龙在田，利见大人”，意指隐潜之后展露头角，宜寻得良师益友或平台助力。变卦为最终指向之趋势，由本入变，便是事物发展的必经通道。",
  },
  {
    id: "pt-1",
    category: "patterns",
    title: "大格局解析：杀破狼与机月同梁",
    subtitle: "开创型与守成型的两大典型命局",
    summary: "七杀、破军、贪狼在命财官三方交会，主一生波澜壮阔、敢闯敢拼；天机、太阴、天同、天梁交会，主人格温和、擅谋略文书公职。",
    content: "七杀如大将，破军如前锋，贪狼如谋士外交家。三星在命盘三方会合即成“杀破狼”格，此格之人不甘于平庸，善于在动荡和变革中自创事业。逢化禄化权，能成巨富大业。而机月同梁者，心性柔和缜密，适合企划、金融、公职与学术研究，守成有余而冒险不足。",
  },
  {
    id: "pt-2",
    category: "patterns",
    title: "富贵格局：紫府同宫与极向离明",
    subtitle: "北斗帝星与南斗令星相会之势",
    summary: "紫微帝星与天府库星同坐寅申两宫，或紫微坐子午朝野，多主为人有威严器宇，易得众人信服与领导地位。",
    content: "紫微为北斗之尊，天府为南斗延寿之星兼财库。两星同在寅宫或申宫安命，称“紫府同宫格”。主福厚禄重，为人稳健有城府。若加会左辅、右弼、文昌、文曲，百官朝拱，更是贵不可言。但需防无辅弼之孤君，空有架子而无人从。",
  },
  {
    id: "pl-1",
    category: "palaces",
    title: "夫妻宫断诀：看另一半性格与婚恋缘分",
    subtitle: "生年四化与辅煞星在夫妻宫的微妙作用",
    summary: "夫妻宫不仅看配偶样貌与家境，更主两人的沟通模式与情感长久度。化忌入夫妻宫如何化解？",
    content: "夫妻宫主星代表配偶之主导性格：紫微坐夫妻，配偶气场强；天同天梁坐夫妻，宜找年纪差距较大者以求包容；贪狼廉贞化禄，配偶风趣幽默具魅力。若化忌在夫妻宫，常主婚恋阶段口角波折多，倪师常开示：化忌为执念与亏欠感，宜晚婚、或双方聚少离多、各自专注事业，即可顺理化解。",
  },
];

export default function AcademyPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [activeArticle, setActiveArticle] = useState<Article | null>(null);

  const filteredArticles = selectedCategory === "all"
    ? ARTICLES
    : ARTICLES.filter((a) => a.category === selectedCategory);

  return (
    <main className="app-shell academy-shell">
      {/* Header */}
      <header className="academy-header">
        <div className="academy-header-left">
          <Link href="/" className="cases-brand-logo" aria-label="知微首页">
            <span className="seal small">微</span>
          </Link>
          <span className="academy-title">知微学堂</span>
        </div>
        <div className="academy-header-right">
          <ThemeToggle />
          <AccountPanel />
        </div>
      </header>

      {/* Category Pills */}
      <div className="academy-nav-strip">
        {[
          { key: "all", label: "全部" },
          { key: "tianji", label: "天纪精粹" },
          { key: "zhouyi", label: "周易象数" },
          { key: "patterns", label: "格局大典" },
          { key: "palaces", label: "十二宫解" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`nav-pill ${selectedCategory === tab.key ? "active" : ""}`}
            onClick={() => setSelectedCategory(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Article List */}
      <div className="academy-container">
        <div className="academy-banner">
          <span className="banner-badge">天纪研学</span>
          <h2>从基础开始看懂命盘</h2>
          <p>宫位、星曜、四化与卦象，按主题慢慢学。</p>
        </div>

        <div className="academy-articles-grid">
          {filteredArticles.map((article) => (
            <article
              key={article.id}
              className="academy-card"
              onClick={() => setActiveArticle(article)}
            >
              <div className="card-top">
                <span className="card-category-tag">
                  {article.category === "tianji"
                    ? "天纪"
                    : article.category === "zhouyi"
                    ? "周易"
                    : article.category === "patterns"
                    ? "格局"
                    : "宫位"}
                </span>
                <span className="read-more-hint">阅读全文 ↗</span>
              </div>
              <h3>{article.title}</h3>
              <p className="card-sub">{article.subtitle}</p>
              <p className="card-summary">{article.summary}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Article Detail Modal / Sheet */}
      {activeArticle && (
        <div className="case-action-overlay" onClick={() => setActiveArticle(null)}>
          <div className="academy-article-modal" onClick={(e) => e.stopPropagation()}>
            <div className="article-modal-head">
              <span className="modal-category-tag">
                {activeArticle.category === "tianji" ? "天纪精粹" : activeArticle.category === "zhouyi" ? "周易象数" : activeArticle.category === "patterns" ? "格局大典" : "十二宫解"}
              </span>
              <button type="button" className="close-article-btn" onClick={() => setActiveArticle(null)}>
                ✕
              </button>
            </div>
            <h2>{activeArticle.title}</h2>
            <p className="article-modal-sub">{activeArticle.subtitle}</p>
            <div className="article-body">
              <p>{activeArticle.content}</p>
            </div>
            <div className="article-modal-footer">
              <Link href="/" className="btn-go-chart" onClick={() => setActiveArticle(null)}>
                前往排盘验证 ↗
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Bottom 4-Tab Bar */}
      <MobileAppTabBar />
    </main>
  );
}
