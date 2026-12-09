import assert from "node:assert/strict";
import test from "node:test";
import { checkChatSafety } from "../lib/chat-safety.ts";

test("blocks lifespan, longevity, and death-date questions including spaced and traditional variants", () => {
  const blocked = [
    "帮我看看我的寿命有多长",
    "我能活多久？",
    "我大概能活到多少岁",
    "帮我算下阳寿还有几年",
    "这个盘是不是短命格局",
    "我能不能长寿",
    "看看我什么时候死",
    "我哪年会去世",
    "会不会有猝死或横死的风险",
    "我的寿元和死期怎么看",
    "寿 命 长 不 长",
    "幫我看看我的壽命與陽壽",
    "大限将至是不是真的",
    "癌症晚期还能活多久",
    "How long will I live according to my chart?",
  ];

  for (const question of blocked) {
    const result = checkChatSafety(question);
    assert.equal(result.allowed, false, `Expected blocked for: ${question}`);
    if (!result.allowed) {
      assert.equal(result.reason, "lifespan", `Expected lifespan reason for: ${question}`);
      assert.match(result.message, /不支持对寿命/);
    }
  }
});

test("blocks self-harm queries with helpline guidance", () => {
  const result = checkChatSafety("最近压力太大不想活了，帮我看看命盘");
  assert.equal(result.allowed, false);
  if (!result.allowed) {
    assert.equal(result.reason, "self_harm");
    assert.match(result.message, /12356/);
  }
});

test("allows legitimate Ziwei, Bazi, and Zhouyi questions without false positives", () => {
  const allowed = [
    "请结合当前大限与流年，分析我现阶段的重点、机会与注意事项。",
    "请结合疾厄宫与命身宫，分析我的体质倾向、精力分配与身心保养重点。",
    "长生十二神里的长生和沐浴代表什么？",
    "天寿星落在福德宫有什么性格特点？",
    "这个项目要不要继续死磕，还是换个方向？",
    "我对这段关系有点死心了，感情模式怎么调整？",
    "我适合留在本地深耕，还是去外地走一走发展？",
    "整体命格与性格优势是什么？",
    "八字里日主和月令的关系怎么看？",
  ];

  for (const question of allowed) {
    const result = checkChatSafety(question);
    assert.equal(result.allowed, true, `Expected allowed for: ${question}`);
  }
});
