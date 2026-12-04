"use client";

import { memo } from "react";
import GlossaryText, { type GlossaryChartType } from "./GlossaryText";

const SECTION_PATTERN = /【([^】\n]{1,16})】/g;
const ADVICE_PARAGRAPH_PATTERN = /^(?:现实建议|行动建议|可执行建议|眼下可以|现实上可以|接下来可以|建议[：: ]|可以考虑)/;

function cleanAnswer(value: unknown) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n/g, "\n")
    .replace(/```(?:[a-zA-Z0-9_-]+)?\n?/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([\s\S]*?)\*\*/g, "$1")
    .replace(/__([\s\S]*?)__/g, "$1")
    .replace(/(^|[^\w])\*([^*\n]+)\*(?=$|[^\w])/g, "$1$2")
    .replace(/\s*\[(?:DOC-YI|BZ|NH|SUP|OS)[-_][a-zA-Z0-9_-]+\]/gi, "")
    .replace(/[（(]\s*(?:DOC-YI|BZ|NH|SUP|OS)[-_][a-zA-Z0-9_-]+\s*[）)]/gi, "")
    .replace(/^\s*[-_*=]{3,}\s*$/gm, "")
    .replace(/(^|\n)\s*[-*+]\s+/g, "$1　")
    .replace(/(^|\n)\s*#{1,6}\s+/g, "$1")
    .replace(/^\s*>\s?/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export default memo(function FormattedAiAnswer({
  value,
  text,
  chartType = "ziwei",
  streaming = false,
}: {
  value?: string;
  text?: string;
  chartType?: GlossaryChartType;
  streaming?: boolean;
}) {
  const raw = typeof value === "string" ? value : typeof text === "string" ? text : "";
  const answer = cleanAnswer(raw);
  const cursor = streaming ? <span className="streaming-cursor" aria-hidden="true" /> : null;
  const matches = [...answer.matchAll(SECTION_PATTERN)];

  if (!matches.length) {
    const paragraphs = answer.split(/\n{2,}/).map((item) => item.trim()).filter(Boolean);
    if (paragraphs.length <= 1) {
      return (
        <div className="answer-flow">
          <div className="answer-plain">
            <GlossaryText value={answer} chartType={chartType} />
            {cursor}
          </div>
        </div>
      );
    }

    const lastIdx = paragraphs.length - 1;
    const hasAdviceCard = !streaming && paragraphs.length >= 2 && (
      ADVICE_PARAGRAPH_PATTERN.test(paragraphs[lastIdx]) || paragraphs[lastIdx].includes("建议")
    );

    return (
      <div className="answer-flow">
        {paragraphs.map((paragraph, index) => {
          const isLead = index === 0;
          const isAdvice = hasAdviceCard && index === lastIdx;
          const className = isAdvice
            ? "answer-advice-card"
            : isLead
              ? "answer-lead"
              : "answer-paragraph";
          return (
            <p className={className} key={`${index}-${paragraph.slice(0, 12)}`}>
              <GlossaryText value={paragraph} chartType={chartType} />
              {index === lastIdx && cursor}
            </p>
          );
        })}
      </div>
    );
  }

  const introduction = answer.slice(0, matches[0].index).trim();
  const sections = matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    const end = matches[index + 1]?.index ?? answer.length;
    return { title: match[1], body: answer.slice(start, end).trim() };
  }).filter((section) => section.body);

  return (
    <div className="answer-document">
      {introduction && (
        <p className="answer-introduction answer-lead">
          <GlossaryText value={introduction} chartType={chartType} />
        </p>
      )}
      {sections.map((section, index) => (
        <section className={`answer-section answer-section-${index + 1}`} key={`${section.title}-${index}`}>
          <h4><i>{String(index + 1).padStart(2, "0")}</i>{section.title}</h4>
          <div>
            <GlossaryText value={section.body} chartType={chartType} />
            {index === sections.length - 1 && cursor}
          </div>
        </section>
      ))}
    </div>
  );
});
