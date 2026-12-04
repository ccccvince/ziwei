"use client";

import { useEffect, useState } from "react";

export type AiProfileSelection = "auto" | "primary" | "backup";

type AiOption = {
  slot: Exclude<AiProfileSelection, "auto">;
  displayName: string;
  model: string;
};

export default function AiModelPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: AiProfileSelection;
  onChange: (value: AiProfileSelection) => void;
  disabled?: boolean;
}) {
  const [options, setOptions] = useState<AiOption[]>([]);

  useEffect(() => {
    let active = true;
    void fetch("/api/ai-options", { cache: "no-store" })
      .then((response) => response.ok ? response.json() as Promise<{ profiles?: AiOption[] }> : null)
      .then((payload) => {
        if (!active || !payload) return;
        const next = Array.isArray(payload.profiles) ? payload.profiles : [];
        setOptions(next);
      })
      .catch(() => {
        if (active) setOptions([]);
      });
    return () => { active = false; };
  }, [onChange]);

  return (
    <label className="ai-model-picker">
      <span>模型</span>
      <select aria-label="选择 AI 模型" value={value} onChange={(event) => onChange(event.target.value as AiProfileSelection)} disabled={disabled}>
        <option value="auto">自动选择</option>
        {options.map((option) => (
          <option value={option.slot} key={option.slot}>{option.displayName} · {option.model}</option>
        ))}
      </select>
    </label>
  );
}
