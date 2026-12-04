import { STAR_NOTES } from "./star-notes";

const PALACE_NOTES: Record<string, string> = {
  命宫: "十二宫起点，看先天个性、行为模式与整体格局。",
  兄弟: "手足、同辈关系与早期人际环境。",
  夫妻: "婚姻与亲密关系的入口，需与福德宫同看。",
  子女: "子女缘分、创作与产出方式。",
  财帛: "资源获取、经营与消费方式。",
  疾厄: "体质倾向与需要留意的健康课题。",
  迁移: "外部环境、出行与对外发展。",
  朋友: "交友、合作与人脉圈子。",
  官禄: "职业、职责与组织位置。",
  田宅: "居住、家庭环境与资产积累。",
  福德: "内在需求、精神世界与福分来源。",
  父母: "长辈、师长与学习资源。",
};

const CONCEPT_NOTES: Record<string, string> = {
  三方四正: "目标宫与本宫、对宫、财帛方向、官禄方向组成的观察范围。",
  空宫: "本宫无主星，应借对宫并结合三方四正，不表示没有该方面的人生课题。",
  四化: "化禄、化权、化科、化忌，是解读盘面时的优先变量。",
  化禄: "侧重资源、收获与守成。",
  化权: "侧重主导、责任与刚直。",
  化科: "侧重专业、学习、名声与凭证。",
  化忌: "侧重阻滞、执着与需要谨慎处置的课题。",
  本命: "出生盘，看先天条件与长期倾向。",
  大限: "十年一换的运限，看阶段主题。",
  流年: "以年为单位的天干四化与宫位变化。",
  身宫: "后天发展重点所在，常与命宫合看。",
  命主: "由命宫支查出的主导星曜，提示先天关注方向。",
  身主: "由出生年支查出的主导星曜，提示后天承担主题。",
  主星: "紫微斗数十四主星，是各宫位判断的核心星曜。",
  辅星: "辅助星曜，提供协作、机会与修饰信息。",
  杂曜: "影响力更细节的星曜，需结合主星判断。",
  生年四化: "出生年天干带来的四化，作用终身。",
  亮度: "星曜庙旺利陷状态，影响其作用发挥。",
};

function buildGlossary() {
  const glossary: Record<string, string> = {};
  for (const [name, note] of Object.entries(STAR_NOTES)) {
    glossary[name] = `${note.summary} 可发挥：${note.strengths} 留意：${note.watch}`;
  }
  for (const [name, note] of Object.entries(PALACE_NOTES)) {
    glossary[name] = note;
    glossary[`${name}宫`] = note;
  }
  for (const [name, note] of Object.entries(CONCEPT_NOTES)) {
    glossary[name] = note;
  }
  return glossary;
}

export const ZIWEI_GLOSSARY: Record<string, string> = buildGlossary();
