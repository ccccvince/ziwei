"use client";

export type SharedBirthInput = {
  name: string;
  calendar: "solar" | "lunar";
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  gender: "男" | "女";
  isLeap: boolean;
  trueSolar: boolean;
  birthPlace: string;
  longitude: string;
  dayDivide?: "current" | "forward";
};

const SHARED_BIRTH_STORAGE_KEY = "zhiwei_shared_birth_input";

export function saveSharedBirth(input: Partial<SharedBirthInput>) {
  if (typeof window === "undefined") return;
  try {
    const existing = loadSharedBirth() || {};
    const merged = { ...existing, ...input };
    window.localStorage.setItem(SHARED_BIRTH_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage failure
  }
}

export function loadSharedBirth(): Partial<SharedBirthInput> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SHARED_BIRTH_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
