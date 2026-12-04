"use client";

import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("zhiwei-theme");
      if (saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
        setTheme("dark");
        document.documentElement.setAttribute("data-theme", "dark");
      } else {
        setTheme("light");
        document.documentElement.removeAttribute("data-theme");
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const toggleTheme = () => {
    setTheme((current) => {
      const next = current === "light" ? "dark" : "light";
      try {
        if (next === "dark") {
          document.documentElement.setAttribute("data-theme", "dark");
          localStorage.setItem("zhiwei-theme", "dark");
        } else {
          document.documentElement.removeAttribute("data-theme");
          localStorage.setItem("zhiwei-theme", "light");
        }
        window.dispatchEvent(new CustomEvent("zhiwei:theme-changed", { detail: next }));
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onExternalToggle = () => toggleTheme();
    window.addEventListener("zhiwei:toggle-theme", onExternalToggle);
    return () => window.removeEventListener("zhiwei:toggle-theme", onExternalToggle);
  }, []);

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggleTheme}
      aria-label={theme === "light" ? "切换为玄墨夜览模式" : "切换为素宣日间模式"}
      title={theme === "light" ? "玄墨夜览" : "素宣日间"}
    >
      <span aria-hidden="true">{theme === "light" ? "墨" : "纸"}</span>
    </button>
  );
}
