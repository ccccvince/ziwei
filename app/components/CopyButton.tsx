"use client";

import { useState } from "react";

export function CopyButton({
  text,
  label = "复制",
  copiedLabel = "已复制 ✓",
  className = "chat-copy-btn",
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback using textarea execCommand if needed
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        // Ignore copy error
      }
    }
  };

  return (
    <button
      type="button"
      className={className}
      onClick={handleCopy}
      title="复制文本内容"
      aria-label="复制文本内容"
    >
      {copied ? copiedLabel : label}
    </button>
  );
}

export default CopyButton;
