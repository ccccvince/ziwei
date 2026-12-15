"use client";

import Link from "next/link";
import { useState } from "react";
import { cleanAiExcerpt, todayIsoDate, type TimelineCategory } from "../../lib/timeline";

export default function SaveToTimelineButton({
  category,
  question,
  answer,
  chartLabel,
}: {
  category: TimelineCategory;
  question: string;
  answer: string;
  chartLabel?: string;
}) {
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function handleSave() {
    if (status === "saving" || status === "saved") return;
    setStatus("saving");
    try {
      const cleanQuestion = question.trim();
      const title = Array.from(cleanQuestion || "AI 问盘解读").slice(0, 72).join("");
      const prediction = cleanAiExcerpt(answer, 480);
      const response = await fetch("/api/timeline", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eventDate: todayIsoDate(),
          category,
          chartLabel: chartLabel?.trim() || null,
          title,
          prediction,
          reality: "",
          verdict: "watching",
          mood: "calm",
        }),
      });
      if (!response.ok) throw new Error("保存失败");
      setStatus("saved");
    } catch {
      setStatus("error");
      window.setTimeout(() => setStatus("idle"), 2600);
    }
  }

  if (status === "saved") {
    return (
      <Link
        href="/cases?tab=timeline"
        className="chat-copy-btn chat-timeline-btn is-saved"
        title="已收入专属人生时间轴手账，点击前往查看与复盘"
      >
        已入手账 ↗
      </Link>
    );
  }

  return (
    <button
      type="button"
      className="chat-copy-btn chat-timeline-btn"
      onClick={() => void handleSave()}
      disabled={status === "saving"}
      title="将本次 AI 提问与解读收入人生时间轴手账，日后复盘印证"
    >
      {status === "saving" ? "收入中…" : status === "error" ? "重试入手账" : "收入手账"}
    </button>
  );
}
